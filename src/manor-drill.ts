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

// A playable half-hour building study. Let working villagers build the
// first street, then hand over before the last upper storey is complete.
export function townDrill(){
  const scenario=makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
  const sim=createManor(scenario,{truce:1680})
  const homes=sim.buildings.filter(b=>b.kind==='cottage')
  function commission(reason?:string){
    if(reason)throw Error('Town rehearsal: '+reason)
  }
  commission(sim.build('chapel'))
  for(const index of [0,4,1]){
    commission(sim.raiseStorey(homes[index].id))
    commission(sim.pave(homes[index].id))
  }
  for(const index of [3,5,6])commission(sim.pave(homes[index].id))
  sim.update(133)
  // The rehearsal should permit a new district and a full circuit of stone
  // in the same session without waiting for a quarry stockpile.
  Object.assign(sim.resources,{timber:400,stone:520,gold:275})
  return {sim,camera:{x:-1,y:2,z:-.6,yaw:.24,view:36}}
}
