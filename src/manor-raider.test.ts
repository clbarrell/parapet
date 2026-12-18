import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {reliefDrill} from './manor-drill.ts'
import {raiderGait} from './manor-raider.ts'

test('five raiders form two ranks and land three distinct opening cuts',()=>{
  const {sim}=reliefDrill()
  sim.enemies.splice(5)
  const first=new Map<string,number>()
  for(let frame=0;frame<150;frame++){
    sim.update(1/30)
    for(const e of sim.enemies){
      if(e.struckAt!==undefined&&!first.has(e.id))first.set(e.id,e.struckAt)
    }
  }
  const cuts=[...first.values()]
  equal(cuts.length,3)
  ok(cuts[1]-cuts[0]>.25&&cuts[2]-cuts[1]>.25)
  equal(new Set(sim.enemies.map(e=>raiderGait(e.id).phase)).size,5)
  for(const e of sim.enemies){
    equal(e.fighting,first.has(e.id))
    for(const other of sim.enemies)if(other!==e)ok(Math.hypot(e.x-other.x,e.z-other.z)>.8)
  }
  const fallen=sim.enemies.find(e=>e.fighting)!
  fallen.hp=0
  sim.update(2.8)
  ok(sim.enemies.some(e=>!first.has(e.id)&&e.struckAt!==undefined))
})
