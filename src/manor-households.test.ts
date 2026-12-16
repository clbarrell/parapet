import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { createManor, type Manor } from './manor-sim.ts'
import { makeScenario } from './manor-scenario.ts'

const quiet=()=>createManor(makeScenario(214,{estate:'woodland',threat:'quiet',stage:'manor'}))
function resume(m:Manor){
  const copy=createManor(m.scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  return copy
}

test('repairing a cottage during grace restores productivity and keeps its family together',()=>{
  const m=quiet()
  const home=m.buildings.filter(b=>b.kind==='cottage')[1]
  const food=m.rates.food
  const family=m.household(home).residents
  home.hp=55
  equal(m.displaced,3)
  equal(m.damagedHomes,1)
  ok(m.rates.food<food)
  m.update(55)
  equal(Math.round(m.household(home).grace),65)
  equal(m.repair(home.id),undefined)
  m.update(75)
  equal(m.displaced,0)
  equal(m.departed,0)
  const control=quiet()
  control.update(m.time)
  equal(m.rates.food,control.rates.food)
  deepEqual(m.household(home).residents,family)
})

test('one civilian leaves an unrepaired home, arrivals wait for a usable bed and IDs stay unique',()=>{
  const m=quiet()
  const [guardHome,home]=m.buildings.filter(b=>b.kind==='cottage')
  const ids=m.people.map(p=>p.id)
  guardHome.hp=home.hp=45
  m.update(119)
  equal(m.departed,0)
  const copy=resume(m)
  copy.update(60)
  equal(copy.departed,1)
  equal(copy.jobs.guard,3)
  equal(copy.people.length,ids.length-1)
  equal(copy.displaced,5)
  equal(copy.repair(home.id),undefined)
  copy.update(65)
  equal(copy.displaced,3)
  equal(copy.people.length,ids.length)
  ok(!ids.includes(copy.people.at(-1)!.id))
  equal(new Set(copy.people.map(p=>p.id)).size,ids.length)
  equal(new Set(copy.people.map(p=>p.name)).size,ids.length)
  const restored=resume(copy)
  equal(restored.departed,1)
  deepEqual(restored.people.map(p=>p.homeId),copy.people.map(p=>p.homeId))
})

test('a ransacked field yields no harvest until repaired',()=>{
  const m=quiet()
  const farm=m.buildings.find(b=>b.kind==='farm')!
  farm.hp=55
  equal(m.rates.food,-m.people.length*1.3)
  equal(m.repair(farm.id),undefined)
  m.update(60)
  const control=quiet()
  control.update(m.time)
  equal(m.rates.food,control.rates.food)
})

test('early recall prevents the 45 second recovery period after a raid',()=>{
  for(const recall of [false,true]){
    const m=quiet()
    m.update(m.nextRaid-25)
    if(recall)m.recall()
    m.update(m.nextRaid-m.time-.1)
    const farmer=m.people.find(p=>p.job==='farm')!
    if(!recall)Object.assign(farmer,{x:m.raidTarget==='fields'?-15:1,z:8})
    m.update(.2)
    const copy=resume(m)
    copy.update(105)
    const report=copy.aftermath!
    ok(report)
    const worker=copy.people.find(p=>p.id===farmer.id)!
    if(recall){
      equal(report.shaken,0)
      equal(worker.shakenUntil,0)
    }else{
      ok(report.shaken>0)
      equal(worker.shakenUntil,report.at+45)
    }
    deepEqual(resume(copy).aftermath,report)
  }
})

test('farm jobs spread across working fields and wait for repairs when capacity drops',()=>{
  const m=createManor(makeScenario(29,{stage:'manor',estate:'breadbasket',threat:'quiet'}))
  const fields=m.buildings.filter(b=>b.kind==='farm')
  const farmers=m.people.filter(p=>p.job==='farm')
  const assigned=()=>fields.map(field=>farmers.filter(p=>p.assignment===field.id).length)
  m.update(.1)
  deepEqual(assigned(),[3,3,2])
  fields[1].hp=fields[2].hp=55
  m.update(.1)
  equal(m.jobCaps.farm,4)
  deepEqual(assigned(),[4,0,0])
  equal(farmers.filter(p=>p.task==='Waiting for repairs').length,4)
  fields[1].hp=100
  m.update(.1)
  equal(m.jobCaps.farm,8)
  deepEqual(assigned(),[4,4,0])
})
