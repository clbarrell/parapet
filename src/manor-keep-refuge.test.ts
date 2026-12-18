import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,type Building} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {entrance} from './manor-paths.ts'
import {refuges} from './manor-refuge.ts'

const scenario=makeScenario(9182,{stage:'village',estate:'woodland',landscape:'hill',threat:'quiet'})
function estate(){
  const m=createManor(scenario)
  const hall=m.buildings.find(b=>b.kind==='hall')!
  const keep:Building={...hall,id:'keep-0',kind:'keep',x:-10,z:-9,turns:1}
  m.buildings.push(keep)
  return {m,hall,keep}
}

test('an independent keep and hall admit residents through their own doors after a saved recall',()=>{
  const {m,hall,keep}=estate()
  m.recall()
  m.update(.5)
  const restored=createManor(scenario)
  restored.restore(JSON.parse(JSON.stringify(m.snapshot())))
  restored.update(30)
  const sites=restored.refuges
  deepEqual(sites.map(s=>s.capacity),[18,30])
  equal(restored.sheltered,20)
  for(const b of [hall,keep]){
    const site=sites.find(s=>s.id===b.id)!
    deepEqual(site.at,entrance(b,0)![1])
    ok(site.arrived>0)
    equal(site.arrived,site.assigned)
    for(const p of restored.people.filter(p=>p.refuge===b.id)){
      ok(p.sheltered&&!p.refugeSpot)
      ok(Math.hypot(p.x-site.at.x,p.z-site.at.z)<=.75)
    }
  }
  restored.recall()
  ok(restored.people.every(p=>!p.sheltered&&!p.refuge))
})

test('losing the keep during recall reroutes residents to available hall places',()=>{
  const {m,keep}=estate()
  m.recall()
  m.update(30)
  const moving=m.people.filter(p=>p.refuge===keep.id)
  ok(moving.length>0)
  keep.hp=0
  m.update(.1)
  ok(moving.every(p=>!p.sheltered&&p.refuge!==keep.id))
  m.update(20)
  equal(m.sheltered,18)
  equal(m.waitingForShelter,2)
})

test('a keep rebuilt on the hall site has one indoor refuge throughout construction',()=>{
  const {m,hall,keep}=estate()
  Object.assign(keep,{x:hall.x,z:hall.z,turns:0,progress:.8})
  deepEqual(refuges(m.buildings).map(s=>s.id),[hall.id])
  keep.progress=1
  deepEqual(refuges(m.buildings).map(s=>s.id),[keep.id])
  deepEqual(refuges([keep]).map(s=>s.capacity),[30])
})
