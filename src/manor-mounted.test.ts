import {makeScenario} from "./manor-scenario.ts"
import {createRoutes} from "./manor-routes.ts"
import { test } from 'node:test'
import {horsePost,mountingSpot,mountSeconds,ridingCourse} from './manor-riding.ts'
import { equal, ok, deepEqual } from 'node:assert/strict'
import { createManor, localPoint, horseCost, horseFeed, qualification, wages } from './manor-sim.ts'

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
  equal(a.mounted,false)
  equal(a.scoutStage,'approach')
  ok(m.specialise(b.id,'mounted'))
  equal(m.order([a.id],'fields'),undefined)
  equal(h.riderId,undefined)
  equal(a.mounted,false)
  equal(m.specialise(b.id,'mounted'),undefined)
  ok(m.scoutLock([a.id]))
  equal(m.order([a.id,b.id],'scout'),undefined)
  equal(b.order,'scout')
  for(let i=0;i<45&&b.order==='scout';i++)m.update(1)
  equal(m.intel?.count,2)
  equal(h.riderId,b.id)
  equal(m.specialise(b.id,'guard'),undefined)
  m.update(140)
  equal(m.order([a.id],'scout'),undefined)
  for(let i=0;i<45&&a.order==='scout';i++)m.update(1)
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

for(const turns of [0,1,2,3])test(`a novice approaches the assigned horse and mounts facing forward at ${turns*90}°`,()=>{
  const m=stableManor(),rider=m.people[0],stable=m.buildings.at(-1)!
  stable.turns=turns
  const spot=mountingSpot(stable,0),post=horsePost(stable,0)
  Object.assign(rider,localPoint(stable,0,-5))
  equal(m.specialise(rider.id,'mounted'),undefined)
  for(let i=0;i<120&&rider.mountProgress===undefined;i++)m.update(.1)
  equal(rider.mountProgress,0)
  equal(rider.x,spot.x);equal(rider.z,spot.z)
  equal(m.practiceStatus(rider),'Mounting')
  m.update(mountSeconds/2)
  ok(Math.abs(rider.mountProgress!-.5)<1e-6)
  equal(rider.mounted,false)
  equal(rider.practice.mounted,0)
  const d=Math.hypot(rider.x-post.x,rider.z-post.z)
  ok(d>0&&d<.68)
  deepEqual(rider.aim,localPoint({x:rider.x,z:rider.z,turns},0,1))
  m.update(mountSeconds/2)
  ok(rider.trainingNow&&rider.mounted)
  equal(rider.mountProgress,undefined)
  ok(Math.hypot(rider.x-post.x,rider.z-post.z)<.001)
})

test('a saved mount and ride resume the same circuit, then yield to orders',()=>{
  const m=stableManor(),rider=m.people[0],stable=m.buildings.at(-1)!
  Object.assign(rider,mountingSpot(stable,0))
  m.specialise(rider.id,'mounted')
  m.update(.6)
  ok(rider.mountProgress)
  const resume=()=>{
    const copy=createManor()
    copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
    return copy
  }
  const mounting=resume()
  for(const game of [m,mounting])game.update(3)
  const riding=resume()
  const points=[]
  for(let i=0;i<50;i++){
    for(const game of [m,mounting,riding])game.update(.1)
    points.push({x:rider.x,z:rider.z})
  }
  for(const key of ['x','z','course','aim','practice'] as const){
    deepEqual(mounting.people[0][key],rider[key])
    deepEqual(riding.people[0][key],rider[key])
  }
  ok(points.some(p=>p.x<stable.x-1.5)&&points.some(p=>p.x>stable.x+1.5))
  ok(points.every(p=>p.z>stable.z+3)&&points.some(p=>p.z>stable.z+7))
  const progress=rider.practice.mounted
  m.order([rider.id],'move',{x:0,z:0})
  m.update(2)
  equal(rider.course,undefined)
  equal(rider.practice.mounted,progress)
  equal(m.horses[0].riderId,rider.id)
})

test('the bell stops mounting and qualified riders skip mounting at the next practice',()=>{
  const m=stableManor(),rider=m.people[0],stable=m.buildings.at(-1)!
  Object.assign(rider,mountingSpot(stable,0))
  m.specialise(rider.id,'mounted')
  m.update(.5)
  ok(rider.mountProgress)
  m.recall()
  m.update(.1)
  equal(rider.mountProgress,undefined)
  equal(rider.mounted,false)
  equal(rider.practice.mounted,0)
  m.recall()
  rider.practice.mounted=qualification
  for(let i=0;i<100&&!rider.trainingNow;i++){
    m.update(.1)
    ok(rider.mounted)
    equal(rider.mountProgress,undefined)
  }
  ok(rider.trainingNow)
  stable.hp=0
  m.update(.1)
  ok(rider.mounted&&!rider.trainingNow)
  equal(rider.course,undefined)
})

test('a narrow forecourt shortens riding practice without crossing an obstacle',()=>{
  const stable={x:0,z:0}
  const course=ridingCourse(stable,0,(_,z)=>z<5)
  const depth=course.points.map(p=>p.z)
  ok(Math.max(...depth)<5 && Math.max(...depth)-Math.min(...depth)>1)
  const tight=ridingCourse(stable,0,(_,z)=>z<2.9)
  ok(tight.points.length>0&&tight.points.every(p=>p.z<2.9))
})

test('scouts finish a rotated round trip through the same stall, including saves at each transition',()=>{
  const m=stableManor(),rider=m.people[0],stable=m.buildings.at(-1)!
  stable.turns=1
  const post=horsePost(stable,0),side=mountingSpot(stable,0)
  equal(m.order([rider.id],'scout'),undefined)
  const stages=[]
  for(let i=0;i<500&&rider.scoutStage;i++){
    const stage=rider.scoutStage
    equal(m.horses[0].riderId,rider.id)
    equal(m.intel,undefined)
    equal(rider.mounted,['outbound','return','turn'].includes(stage))
    if(stages.at(-1)!==stage){
      stages.push(stage)
      const restored=createManor()
      restored.restore(JSON.parse(JSON.stringify(m.snapshot())))
      m.update(.1)
      restored.update(.1)
      deepEqual(JSON.parse(JSON.stringify(restored.people[0])),JSON.parse(JSON.stringify(rider)))
      continue
    }
    if(stage==='turn'){
      ok(Math.hypot(rider.x-post.x,rider.z-post.z)<.001)
      if(Math.abs(rider.turnProgress!-.5)<.1)ok(Math.abs(rider.aim!.x-rider.x)<.4)
    }
    m.update(.1)
  }
  deepEqual(stages,['approach','mount','outbound','return','turn','dismount'])
  ok(Math.hypot(rider.x-side.x,rider.z-side.z)<.001)
  equal(rider.mountProgress,undefined)
  equal(m.horses[0].riderId,undefined)
  equal(m.intel?.count,2)
})

test('a qualified scout rides out from their post and keeps the horse on return',()=>{
  const m=stableManor(),rider=m.people[0]
  rider.practice.mounted=qualification
  m.specialise(rider.id,'mounted')
  equal(m.order([rider.id],'scout'),undefined)
  equal(rider.scoutStage,'outbound')
  for(let i=0;i<400&&rider.scoutStage;i++){
    ok(rider.mounted)
    equal(rider.mountProgress,undefined)
    m.update(.1)
  }
  equal(m.intel?.count,2)
  equal(m.horses[0].riderId,rider.id)
  ok(rider.mounted)
})

test('a scout observes from outside the camp for a full second, including after reload',()=>{
  const m=stableManor(),rider=m.people[0]
  m.order([rider.id],'scout')
  for(let i=0;i<300&&!rider.observeUntil;i++)m.update(.1)
  ok(rider.observeUntil && rider.aim)
  const {x,z,aim}=rider
  equal(Math.hypot(x-aim.x,z-aim.z),4)
  m.update(.5)
  const copy=createManor()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  for(const game of [m,copy]){
    const p=game.people[0]
    game.update(.45)
    deepEqual({x:p.x,z:p.z,aim:p.aim},{x,z,aim})
    equal(game.camp,undefined)
    game.update(.05)
    deepEqual(game.camp,aim)
    equal(p.scoutStage,'return')
    equal(p.observeUntil,undefined)
    equal(game.intel,undefined)
  }
})

test('a cancelled scout clears mount state and releases a borrowed horse without a false report',()=>{
  for(const stage of ['mount','outbound','return','turn','dismount']){
    const m=stableManor(),rider=m.people[0]
    m.order([rider.id],'scout')
    for(let i=0;i<450&&rider.scoutStage!==stage;i++)m.update(.1)
    equal(rider.scoutStage,stage)
    m.order([rider.id],'fields')
    equal(m.horses[0].riderId,undefined)
    equal(rider.scoutStage,undefined)
    equal(rider.mountProgress,undefined)
    equal(rider.turnProgress,undefined)
    equal(rider.mounted,false)
    equal(m.intel,undefined)
  }
})

test('a blocked route to the stable stops scouting and leaves the guard available',()=>{
  const m=stableManor(),rider=m.people[0]
  const points=[{x:6,z:-5},{x:16,z:-5},{x:16,z:5},{x:6,z:5}]
  m.buildings.push({kind:'wall',id:'blocked',x:11,z:0,hp:100,progress:1,repairing:false,
    enclosure:{points,gates:[{x:16,z:0,angle:Math.PI/2,edge:1}],gold:0,timber:0,work:0}})
  m.buildings.push({kind:'cottage',id:'obstacle',x:16,z:0,hp:100,progress:1,repairing:false})
  equal(m.order([rider.id],'scout'),undefined)
  m.update(.1)
  equal(rider.order,'fields')
  equal(rider.scoutStage,undefined)
  equal(m.horses[0].riderId,undefined)
  equal(m.intel,undefined)
})

test('Stronghold 16 rides complete laps beside the palisade before returning to the fields',()=>{
  const m=createManor(makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  const rider=m.people.find(p=>p.specialty==='mounted')!
  const route=createRoutes(m.scenario,m.buildings)
  route.prepare()
  const xs:number[]=[]
  let laps=0,last=0
  for(let i=0;i<420;i++){
    m.update(.1)
    if(!rider.course)continue
    ok(rider.mounted&&route.rideable(rider.x,rider.z))
    xs.push(rider.x)
    if(rider.course.next<last)laps++
    last=rider.course.next
  }
  ok(Math.max(...xs)-Math.min(...xs)>5)
  ok(laps>=3)
  equal(rider.practice.mounted,.6)
  equal(rider.course,undefined)
  equal(rider.order,'fields')
  ok(rider.mounted&&!rider.trainingNow)
})
