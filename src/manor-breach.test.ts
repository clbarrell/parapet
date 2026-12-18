import {createRoutes} from './manor-routes.ts'
import {partHP,setPartHP} from './manor-wall-parts.ts'
import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {activeDivider,activeYard} from './manor-layers.ts'
import {contains} from './manor-enclosure.ts'

function expanded(){
  const m=createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(110)
  return m
}

function assault(order:'shelter'|'move'){
  const m=expanded()
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const inner=wall.dividers![0],store=m.buildings.find(b=>b.kind==='store')!
  const guards=m.people.filter(p=>p.job==='guard')
  wall.hp=1
  m.order(guards.map(p=>p.id),order,{x:-30,z:-28})
  m.update(m.nextRaid-m.time-15)
  m.recall()
  for(const e of m.enemies)e.objective=store
  m.update(15)
  const runners=m.people.filter(p=>p.refuge==='yard-1')
  ok(runners.length>0 && runners.every(p=>p.sheltered))
  for(let i=0;i<300&&wall.hp>0;i++)m.update(.1)
  equal(wall.hp,0)
  equal(inner.hp,100)
  equal(activeDivider(wall),0)
  ok(runners.every(p=>!p.sheltered && p.refuge!=='yard-1'))
  return {m,wall,inner,store,runners,guards}
}

test('Hold yard regroups at the surviving line and protects villagers retreating through the gate',()=>{
  const {m,wall,inner,store,runners,guards}=assault('shelter')
  const yard=activeYard(wall)!
  m.update(12)
  ok(guards.every(p=>contains(yard.points,p)))
  ok(guards.some(p=>p.onWall))
  ok(runners.some(p=>p.refuge==='yard-0'&&p.sheltered))
  ok(m.enemies.length && m.enemies.every(e=>!contains(yard.points,e)))
  ok(inner.hp!<100&&inner.hp!>0)
  m.update(120)
  equal(store.hp,100)
  equal(m.aftermath?.sheltered,21)
  ok(m.aftermath?.damaged.some(name=>name.startsWith('Outer gate ')))
  ok(m.aftermath?.damaged.includes('Inner 1 gate 1'))
})

test('a second breach opens the stores, indoor overflow remains exposed, and repairs target one wall at a time',()=>{
  const {m,wall,inner,store}=assault('move')
  inner.hp=10
  for(let i=0;i<300&&inner.hp>0;i++){
    equal(store.hp,100)
    m.update(.1)
  }
  equal(inner.hp,0)
  equal(activeYard(wall),undefined)
  equal(m.waitingForShelter,3)
  m.update(80)
  ok(store.hp<100)
  equal(m.aftermath?.sheltered,18)
  equal(m.repair(wall.id,0),undefined)
  ok(m.dividerLock(0))
  ok(m.repair(wall.id))
  const r=createManor(m.scenario)
  r.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const saved=r.buildings.find(b=>b.kind==='wall')!
  equal(saved.repairDivider,0)
  r.update(65)
  equal(saved.dividers![0].hp,100)
  equal(saved.hp,0)
  equal(activeDivider(saved),0)
  equal(r.repair(saved.id),undefined)
  r.update(65)
  equal(saved.hp,100)
  equal(activeYard(saved),saved.enclosure)
})

test('a north span falls before the newer south yard, preserving its residents and gate',()=>{
  const m=createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
  m.resources.timber=400
  equal(m.extendWall([{x:1,z:-16},{x:1,z:-24},{x:7,z:-24},{x:7,z:-16}]),undefined)
  m.update(104)
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(104)
  const w=m.buildings.find(b=>b.kind==='wall')!
  const guards=m.people.filter(p=>p.job==='guard')
  m.order(guards.map(p=>p.id),'shelter')
  m.update(m.nextRaid-m.time-25)
  const runner=m.people.find(p=>p.job!=='guard')!
  Object.assign(runner,{x:4,z:-20})
  m.recall()
  m.update(24.99)
  equal(runner.refuge,'yard-1')
  const south=m.people.filter(p=>p.refuge==='yard-2')
  ok(south.length>0)
  const span=m.wallParts(w).find(p=>p.at.x===4&&p.at.z===-24)!
  setPartHP(w,undefined,span.part,.5)
  for(const e of m.enemies)Object.assign(e,{x:4,z:-26,objective:m.buildings.find(b=>b.kind==='store')})
  m.update(.15)
  equal(partHP(w,undefined,span.part),.5)
  // Stop on the first impact, before the displaced villagers reach shelter.
  for(let i=0;i<60&&partHP(w,undefined,span.part)>0;i++)m.update(.05)
  equal(partHP(w,undefined,span.part),0)
  ok(!runner.sheltered && runner.refuge==='yard-0')
  ok(south.every(p=>p.sheltered&&p.refuge==='yard-2'))
  equal(m.wallParts(w).filter(p=>p.hp===0).length,1)
  const resumed=createManor(m.scenario)
  resumed.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const wall=resumed.buildings.find(b=>b.kind==='wall')!
  const sealed=createRoutes(m.scenario,resumed.buildings,'sealed')
  sealed.prepare();ok(sealed.clear(4,-24))
  ok(!sealed.clear(1,-20))
  resumed.update(7)
  equal(resumed.sheltered,21)
  ok(resumed.people.filter(p=>p.job==='guard').every(p=>p.z< -12&&p.z> -16))
  ok(resumed.enemies.some(e=>e.z> -24&&e.z< -16))
  ok(partHP(wall,0,'gate-0')<100)
  equal(partHP(wall,1,'gate-0'),100)
  resumed.update(150)
  const before=partHP(wall,0,'gate-0')
  equal(resumed.repair(wall.id,undefined,span.part),undefined)
  resumed.update(90)
  equal(partHP(wall,undefined,span.part),100)
  equal(partHP(wall,0,'gate-0'),before)
  sealed.prepare()
  ok(!sealed.clear(4,-24))
})
