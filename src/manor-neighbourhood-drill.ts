import {makeScenario} from './manor-scenario.ts'
import {createManor} from './manor-sim.ts'

// Both rehearsals start with a real delivery around the green. Move only
// the two bends before the next load, keeping the gate and square fixed.
export function neighbourhoodDrill(shortcut:boolean){
  const scenario=makeScenario(229,{stage:'fort',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
  const sim=createManor(scenario,{truce:1680})
  const square={x:-12,z:3}
  const lane=(z:number)=>[{x:0,z:-3},{x:0,z},{x:square.x,z},square]
  function commission(reason?:string){
    if(reason)throw Error('Neighbourhood rehearsal: '+reason)
  }
  commission(sim.build('square',square))
  commission(sim.streets.lay(lane(8),false))
  sim.update(120)
  if(shortcut)commission(sim.streets.lay(lane(-1),false,0))
  sim.update(10)
  Object.assign(sim.resources,{food:175,timber:400,stone:520,gold:275})
  const trader=sim.people.find(p=>p.job==='trade')!
  return {sim,camera:{x:-5,y:1,z:1.5,yaw:.1,view:32},residentId:trader.id}
}
