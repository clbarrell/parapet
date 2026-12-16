import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { makeScenario } from './manor-scenario.ts'
import { createManor } from './manor-sim.ts'
import { contains, survey } from './manor-enclosure.ts'
import { createRoutes } from './manor-routes.ts'

const points=[{x:-11,z:-17},{x:11,z:-17},{x:11,z:-3.5},{x:-11,z:-2.5}]
const extras=[{x:-11,z:-10}]

test('the survey quote reserves the footprint, charges once and refunds a waiting enclosure',()=>{
  const m=createManor()
  const initial={...m.resources}
  ok(m.buildEnclosure(points,extras))
  deepEqual(m.resources,initial)
  m.resources.timber=250
  equal(m.build('cottage'),undefined)
  const paid={...m.resources}
  const {plan}=survey(m.scenario,m.buildings,points,extras)
  equal(m.buildEnclosure(points,extras),undefined)
  const wall=m.queue[1]
  deepEqual(wall.enclosure,plan)
  equal(m.resources.timber,paid.timber-plan.timber)
  equal(m.resources.gold,paid.gold-plan.gold)
  ok(m.canPlace('watch',{x:0,z:-18.5}))
  ok(m.buildEnclosure(points))
  equal(m.cancel(wall.id),undefined)
  equal(m.canPlace('watch',{x:0,z:-18.5}),undefined)
  deepEqual(m.resources,paid)
})

test('a custom wall resumes during construction, routes through the side gate and anchors the upgrade',()=>{
  const m=createManor()
  m.resources.timber=250
  equal(m.buildEnclosure(points,extras),undefined)
  m.update(30)
  const restored=createManor()
  restored.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const wall=restored.queue[0]
  equal(wall,restored.buildings.find(b=>b.kind==='wall'))
  ok(wall.progress>0 && wall.progress<1)
  restored.update(140)
  equal(wall.progress,1)
  const [front,side]=wall.enclosure!.gates
  equal(wall.x,front.x)
  equal(wall.z,front.z)
  const route=createRoutes(restored.scenario,restored.buildings)
  const path=route({x:-12,z:side.z},{x:-9,z:side.z})
  ok(path.length && path.every(p=>Math.abs(p.z-side.z)<1.5))
  restored.buildings.push({id:'stone',kind:'quarry',progress:1,hp:100,x:16,z:-20,repairing:false})
  restored.resources.gold=100
  restored.resources.stone=100
  equal(restored.build('gatehouse'),undefined)
  const upgrade=restored.queue[0]
  deepEqual([upgrade.x,upgrade.z,upgrade.gateAngle],[front.x,front.z,front.angle])
})

test('a side gate attracts approaching raiders, who stay outside until a breach',()=>{
  const m=createManor()
  m.resources.timber=250
  equal(m.buildEnclosure(points,extras),undefined)
  const wall=m.queue[0]
  m.update(300)
  m.order(m.people.map(p=>p.id),'move',{x:-51,z:-45})
  m.update(40)
  let side=false
  while(wall.hp>0 && m.time<430){
    ok(m.enemies.every(e=>!contains(points,e)))
    if(m.enemies.some(e=>e.gateIndex===1 && e.fighting))side=true
    m.update(.5)
  }
  ok(side)
  equal(wall.hp,0)
  m.update(60)
  equal(m.completed,2)
  ok(m.loot>0)
})

test('the hilltop village can afford a three-gate loop and finish it between raids',()=>{
  const m=createManor(makeScenario(9182,{estate:'woodland',landscape:'hill'}))
  const loop=[[-10,-16],[8,-16],[12,-9],[9,0],[5,11],[-8,11],[-12,0]].map(([x,z])=>({x,z}))
  equal(m.buildEnclosure(loop),undefined)
  const wall=m.queue[0]
  equal(wall.enclosure!.gates.length,3)
  m.update(300)
  equal(wall.progress,1)
  equal(m.completed,1)
  while(m.completed===1 && m.time<600){
    if(wall.hp>0)ok(m.enemies.every(e=>!contains(loop,e)))
    m.update(1)
  }
  equal(m.completed,2)
})
