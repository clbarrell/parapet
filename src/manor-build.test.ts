import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { createManor, projects } from './manor-sim.ts'

test('custom lots respect the settlement, the lane and the hall entrance',()=>{
  const m=createManor()
  const stock={...m.resources}
  for(const at of [{x:5,z:1},{x:0,z:21},{x:10,z:-10},{x:24,z:18},{x:NaN,z:3}]) {
    ok(m.canPlace('cottage',at))
    ok(m.build('cottage',at))
  }
  ok(m.canPlace('wall',{x:8,z:0}))
  equal(m.canPlace('watch',{x:-6,z:-12}),undefined)
  equal(m.canPlace('cottage',{x:-6,z:-12}),undefined)
  ok(m.canPlace('cottage',{x:0,z:-5}))
  deepEqual(m.resources,stock)
  equal(m.queue.length,0)
})

test('a paid queue reserves plots, refunds waiting jobs once and keeps unique IDs',()=>{
  const m=createManor()
  equal(m.build('cottage'),undefined)
  const paid={...m.resources}
  const at={x:16,z:18}
  equal(m.build('cottage',at),undefined)
  const [first,second]=m.queue
  ok(m.build('watch',at))
  equal(m.resources.timber,paid.timber-projects.cottage.timber)
  ok(m.cancel(first.id))
  equal(m.cancel(second.id),undefined)
  ok(m.cancel(second.id))
  deepEqual(m.resources,paid)
  equal(m.build('cottage',at),undefined)
  ok(m.queue[1].id!==second.id)
  m.update(100)
  equal(m.queue.length,0)
  equal(m.beds,24)
})

test('builders travel to the active site, pause for shelter and resume there',()=>{
  const m=createManor()
  const at={x:16,z:18}
  equal(m.build('cottage',at),undefined)
  const [cottage]=m.queue
  m.update(1)
  equal(m.buildersOnSite,0)
  equal(cottage.progress,0)
  m.update(15)
  equal(m.buildersOnSite,2)
  const before=cottage.progress
  ok(before>0 && before<1)
  m.recall()
  m.update(15)
  equal(cottage.progress,before)
  m.recall()
  m.update(80)
  equal(cottage.progress,1)
  const settler=m.people[18]
  ok(Math.abs(settler.home.x-at.x+.767)<.001)
  ok(Math.abs(settler.home.z-at.z-2.21)<.001)
})

test('repairs keep buildings standing, reserve the initial price and restore health gradually',()=>{
  const m=createManor()
  const field=m.buildings.find(b=>b.kind==='farm')!
  field.hp=25
  equal(m.build('cottage'),undefined)
  const timber=m.resources.timber
  equal(m.repair(field.id),undefined)
  ok(m.repair(field.id))
  field.hp=10
  equal(m.cancel(field.id),undefined)
  equal(m.resources.timber,timber)
  equal(field.repairing,false)
  equal(m.repair(field.id),undefined)
  m.update(65)
  equal(field.progress,1)
  equal(field.repairing,true)
  ok(field.hp>10 && field.hp<100)
  m.update(32)
  equal(field.hp,100)
  equal(field.repairing,false)
})
