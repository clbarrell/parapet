import { test } from 'node:test'
import { deepEqual,equal,ok } from 'node:assert/strict'
import { createManor,type Manor } from './manor-sim.ts'
import { makeScenario } from './manor-scenario.ts'

const saved=(m:Manor)=>JSON.parse(JSON.stringify(m.snapshot()))
function resume(m:Manor){
  const state=saved(m)
  const copy=createManor(state.scenario)
  copy.restore(state)
  deepEqual(saved(copy),saved(m))
  return copy
}

test('saving mid-construction, restoring and advancing leaves the same workers and new arrivals',()=>{
  const m=createManor(makeScenario(414,{estate:'fallen',threat:'quiet'}))
  const wall=m.buildings.find(b=>b.kind==='wall')!
  equal(m.build('cottage'),undefined)
  equal(m.repair(wall.id),undefined)
  m.update(8)
  const copy=resume(m)
  equal(copy.queue[1],copy.buildings.find(b=>b.id===wall.id))
  for(const run of [m,copy])run.update(126)
  equal(copy.people.length,21)
  deepEqual(saved(copy),saved(m))
})

test('saved mounted service, training, enemies and second season keep their references',()=>{
  const m=createManor(makeScenario(821,{stage:'fort'}))
  m.update(18)
  ok(m.people.some(p=>p.trainingNow))
  const copy=resume(m)
  for(const run of [m,copy])run.update(run.nextRaid-run.time+1)
  deepEqual(saved(copy),saved(m))
  const raid=resume(m)
  ok(raid.enemies.length)
  for(const enemy of raid.enemies)ok(raid.buildings.includes(enemy.objective))
  for(const run of [m,raid]){run.update(900);run.continueSeason();run.update(80)}
  const later=resume(raid)
  equal(later.duration,1800)
  deepEqual(saved(later),saved(m))
})

test('a travelling merchant offers one optional exchange with no market and resumes the same visit',()=>{
  const m=createManor(makeScenario(5,{estate:'woodland',threat:'quiet'}))
  m.update(65)
  const copy=resume(m)
  ok(copy.merchant)
  const before={...copy.resources}
  equal(copy.acceptOffer(0),undefined)
  equal(copy.resources.timber,before.timber-18)
  equal(copy.resources.gold,before.gold+10)
  equal(copy.merchant,undefined)
  ok(copy.acceptOffer(1))
  m.update(96)
  equal(m.merchant,undefined)
  const original=createManor()
  original.update(55)
  equal(original.merchant,undefined)
})
