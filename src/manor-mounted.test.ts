import { test } from 'node:test'
import { equal, ok, deepEqual } from 'node:assert/strict'
import { createManor, horseCost, horseFeed, qualification, wages } from './manor-sim.ts'

function stableManor(){
  const m=createManor()
  m.buildings.push({kind:'stable',id:'stable-test',x:11,z:0,hp:100,progress:1,repairing:false})
  return m
}

test('the first completed stable includes a horse, with food upkeep for every horse',()=>{
  const m=createManor()
  const original=m.rates.food
  ok(m.horseLock)
  equal(m.build('stable'),undefined)
  equal(m.horses.length,0)
  ok(m.buyHorse())
  m.update(165)
  equal(m.horses.length,1)
  equal(m.fodder,horseFeed)
  const food=m.rates.food
  ok(food<original)
  const stock={...m.resources}
  equal(m.buyHorse(),undefined)
  deepEqual(m.resources,{...stock,food:stock.food-horseCost.food,gold:stock.gold-horseCost.gold})
  equal(m.rates.food,food-horseFeed)
  m.resources.gold=0
  ok(m.buyHorse())
  m.resources.gold=100
  m.resources.food=0
  ok(m.buyHorse())
  m.resources.food=100
  equal(m.buyHorse(),undefined)
  equal(m.buyHorse(),undefined)
  equal(m.horses.length,m.horseLimit)
  equal(new Set(m.horses.map(h=>h.id)).size,4)
  const before={...m.resources}
  ok(m.buyHorse())
  deepEqual(m.resources,before)
})

test('mounted guards reserve a horse, qualify at the stable and cover ground faster',()=>{
  const m=stableManor(), [rider,foot]=m.people
  equal(m.specialise(rider.id,'mounted'),undefined)
  equal(m.wage(rider),wages.mounted)
  equal(m.horses[0].riderId,rider.id)
  ok(m.allocate('mounted',1))
  equal(rider.mounted,false)
  m.update(12)
  ok(rider.trainingNow && rider.mounted && rider.practice.mounted<qualification)
  m.update(27)
  equal(rider.practice.mounted,qualification)
  ok(!rider.trainingNow && rider.mounted)
  const [startX,startZ]=[rider.x,rider.z]
  foot.x=startX;foot.z=startZ
  m.order([rider.id,foot.id],'move',{x:-35,z:12})
  m.update(1)
  const distance=(p:typeof rider)=>Math.hypot(p.x-startX,p.z-startZ)
  ok(distance(rider)>distance(foot)*1.5)
  equal(m.allocate('mounted',-1),undefined)
  equal(m.horses[0].riderId,undefined)
  equal(rider.mounted,false)
  equal(m.allocate('mounted',1),undefined)
  equal(rider.mounted,true)
})

test('scouts borrow an available horse, return it and use a reserved horse when selected together',()=>{
  const m=stableManor(), [a,b]=m.people
  const h=m.horses[0]
  equal(m.order([a.id],'scout'),undefined)
  equal(h.riderId,a.id)
  equal(a.mounted,true)
  ok(m.specialise(b.id,'mounted'))
  equal(m.order([a.id],'fields'),undefined)
  equal(h.riderId,undefined)
  equal(a.mounted,false)
  equal(m.specialise(b.id,'mounted'),undefined)
  ok(m.scoutLock([a.id]))
  equal(m.order([a.id,b.id],'scout'),undefined)
  equal(b.order,'scout')
  m.update(24)
  equal(m.intel?.count,2)
  equal(h.riderId,b.id)
  equal(m.specialise(b.id,'guard'),undefined)
  m.update(140)
  equal(m.order([a.id],'scout'),undefined)
  m.update(24)
  equal(h.riderId,undefined)
  equal(a.mounted,false)
})

test('a ruined stable suspends services while the herd and learned riding persist',()=>{
  const m=stableManor()
  const stable=m.buildings.at(-1)!
  const hire=m.people.at(-1)!
  m.setJob(hire.id,'guard')
  m.specialise(hire.id,'mounted')
  m.update(40)
  const horse=m.horses[0]
  stable.hp=0
  ok(m.buyHorse())
  ok(m.scoutLock([hire.id]))
  equal(hire.mounted,true)
  m.setJob(hire.id,'idle')
  equal(horse.riderId,undefined)
  m.setJob(hire.id,'guard')
  ok(m.specialise(hire.id,'mounted'))
  stable.hp=100
  equal(m.horses.length,1)
  equal(m.horses[0],horse)
  equal(m.specialise(hire.id,'mounted'),undefined)
  equal(hire.mounted,true)
  hire.hp=0
  equal(hire.mounted,false)
  equal(horse.riderId,hire.id)
})
