import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { canRotate, createManor, footprint, localPoint } from './manor-sim.ts'

test('quarter turns follow the model and leave fixed buildings anchored',()=>{
  const at={x:5,z:8}
  deepEqual([0,1,2,3,4,-1].map(turns=>localPoint({...at,turns},2,3)),[
    {x:7,z:11},{x:8,z:6},{x:3,z:5},{x:2,z:10},{x:7,z:11},{x:2,z:10},
  ])
  const m=createManor()
  for(const kind of ['dock','wall','gatehouse','keep','hall','store'] as const){
    equal(canRotate(kind),false)
    deepEqual(footprint(kind,1),footprint(kind))
  }
  for(const kind of ['dock','wall','gatehouse','keep'] as const){
    deepEqual(m.snapSite(kind,{...at,turns:1}),m.snapSite(kind,at))
  }
  ok(m.canPlace('cottage',{x:16,z:18,turns:.5}))
  equal(m.build('cottage',{x:16,z:18,turns:4}),undefined)
  ok(!('turns' in m.queue[0]))
})

test('both rotated candidate and reserved footprints affect site clearance',()=>{
  const m=createManor()
  const at={x:-46,z:22}
  ok(m.canPlace('farm',at))
  const rotated=m.snapSite('farm',{...at,turns:1})
  equal(m.canPlace('farm',rotated),undefined)
  equal(m.build('farm',rotated),undefined)
  equal(m.queue[0].turns,1)
  ok(m.canPlace('cottage',{x:-46,z:15.5}))
  equal(m.canPlace('cottage',{x:-46,z:15}),undefined)
})

test('builders and new residents use the rotated cottage front across a save',()=>{
  const m=createManor()
  equal(m.build('cottage',{x:16,z:18,turns:-1}),undefined)
  m.update(17)
  equal(m.buildersOnSite,2)
  for(const p of m.people.filter(p=>p.job==='build'))ok(Math.abs(p.x-14)<.6)
  const copy=createManor()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const cottage=copy.queue[0]
  equal(cottage.turns,3)
  copy.update(140)
  const homes=copy.household(cottage).residents.map(p=>p.home)
  equal(homes.length,3)
  ok(homes.every(p=>Math.abs(p.x-13.79)<.001))
  equal(new Set(homes.map(p=>p.z)).size,3)
})
