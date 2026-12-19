import {wardGraph} from './manor-layers.ts'
import {makeScenario} from './manor-scenario.ts'
import {createManor} from './manor-sim.ts'

// Rehearse the same intervention with and without delegated command.
// Stage only the initial raid. All orders, movement and fighting run live.
export function reliefDrill(){
  const scenario=makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet',tutorial:false})
  const sim=createManor(scenario)
  function requireOrder(reason:string|undefined){
    if(reason)throw Error('Relief drill: '+reason)
  }
  requireOrder(sim.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]))
  sim.update(110)
  const guards=sim.people.filter(p=>p.job==='guard')
  for(const guard of guards)requireOrder(sim.specialise(guard.id,'guard'))
  function station(index:number,name:string,company:string,group:typeof guards){
    const ward=sim.wards[index]
    requireOrder(sim.renameWard(ward.id,name))
    requireOrder(sim.createCompany(company,group.map(p=>p.id)))
    const id=sim.companies[index].id
    requireOrder(sim.appointCaptain(id,group[0].id))
    requireOrder(sim.defendWard(id,ward.id))
    requireOrder(sim.delegate(id,true))
  }
  station(0,'High Court','Hall Watch',guards.slice(0,-2))
  station(1,'South Ward','South Watch',guards.slice(-2))
  sim.update(15)
  const wall=sim.buildings.find(b=>b.kind==='wall')!
  const gate=wardGraph(wall).segments.find(s=>s.divider===undefined&&s.gate===0)!
  const store=sim.buildings.find(b=>b.kind==='store')!
  const state=structuredClone(sim.snapshot())
  state.phase='raid'
  state.recalled=true
  state.withdrawAt=state.time+100
  state.upcoming={at:state.time,size:6,fields:false,intent:'Stores'}
  state.enemies=Array.from({length:state.upcoming.size},(_,i)=>{
    const x=gate.x+(i%3-1)*1.4,z=gate.z+5+Math.floor(i/3)*1.5
    return {id:'raid-0-'+i,x,z,exit:{x,z:61},approach:{x,z},objective:store.id,
      obstruction:gate,gateIndex:gate.gate,hp:100,cooldown:0,fighting:false,retreating:false,
      loot:0,cargo:{food:0,timber:0,stone:0,gold:0}}
  })
  sim.restore(state)
  return {sim,camera:{x:0,y:1,z:0,yaw:.12,view:32}}
}

function commission(reason?:string){
  if(reason)throw Error('Town rehearsal: '+reason)
}

function growTown(truce:number){
  const scenario=makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
  const sim=createManor(scenario,{truce})
  const homes=sim.buildings.filter(b=>b.kind==='cottage')
  commission(sim.build('chapel'))
  for(const index of [0,4,1])commission(sim.raiseStorey(homes[index].id))
  sim.update(133)
  return sim
}

// A playable half-hour building study. Let working villagers build the
// first street, then hand over before the last upper storey is complete.
export function townDrill(){
  const sim=growTown(1680)
  // The rehearsal should permit a new district and a full circuit of stone
  // in the same session without waiting for a quarry stockpile.
  Object.assign(sim.resources,{timber:400,stone:520,gold:275})
  return {sim,camera:{x:-1,y:2,z:-.6,yaw:.24,view:36}}
}

// Compare the same town under two threats. Only the first raiding party's
// orders differ. The scout, the march and all subsequent waves run live.
export function scoutDrill(approach:'fields'|'stores'){
  const sim=growTown(0)
  commission(sim.build('square',{x:0,z:8}))
  commission(sim.streets.lay([{x:0,z:-3},{x:0,z:8},{x:-10,z:8}],false))
  sim.update(86)
  const fields=approach==='fields'
  const state=structuredClone(sim.snapshot())
  // The tower reports two minutes before contact. Let the rider beat it
  // home, with enough time left to complete a tower or one stone span.
  state.upcoming={at:state.time+161,size:18,fields,intent:fields?'Farms':'Stores'}
  sim.restore(state)
  sim.update(10)
  for(let i=0;i<3;i++)commission(sim.militia(-1))
  for(let i=0;i<2;i++)commission(sim.assign('build',1))
  for(let i=0;i<5;i++)commission(sim.assign('farm',1))
  const rider=sim.people.find(p=>p.job==='guard'&&p.specialty==='mounted')!
  commission(sim.order([rider.id],'scout'))
  sim.update(15)
  Object.assign(sim.resources,{food:110,timber:84,stone:49,gold:22})
  return {sim,camera:{x:-4,y:2,z:-.6,yaw:.24,view:40}}
}
