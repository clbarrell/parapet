import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {baseYard} from './manor-extension.ts'
import {partHP,setPartHP} from './manor-wall-parts.ts'
import {wardGraph} from './manor-layers.ts'
import {assaultRoute} from './manor-assault.ts'

const scenario=makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'})
function setup(){
  const m=createManor(scenario)
  Object.assign(m.snapshot().upcoming,{at:70,size:8,intent:'Stores',fields:false})
  const guards=m.people.filter(p=>p.job==='guard')
  const house=m.buildings.find(b=>b.kind==='gatehouse')!
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const store=m.buildings.find(b=>b.kind==='store')!
  return {m,house,wall,store,guards}
}

test('a deserted gatehouse falls at its own opening, while excess raiders seek exposed loot',()=>{
  const {m,wall,house,store,guards}=setup()
  m.order(guards.map(p=>p.id),'move',{x:-45,z:-30})
  m.update(106)
  ok(house.hp<100&&house.hp>0)
  equal(partHP(wall,undefined,'gate-0'),house.hp)
  deepEqual(m.gatePressure,{attackers:3,defenders:0})
  ok(m.enemies.some(e=>e.diverted&&e.objective!==store))
  const copy=createManor(scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  copy.update(44)
  const gate=copy.buildings.find(b=>b.kind==='gatehouse')!
  const line=copy.buildings.find(b=>b.kind==='wall')!
  equal(gate.hp,0)
  equal(copy.breach?.gate,0)
  equal(partHP(line,undefined,'gate-0'),0)
  equal(wardGraph(line).wards[0].secure,false)
  copy.update(60)
  ok(copy.buildings.find(b=>b.kind==='store')!.hp<100)
  copy.resources.stone=15
  equal(copy.repair(line.id,undefined,'gate-0'),undefined)
  equal(copy.queue[0],gate)
  equal(copy.resources.stone,0)
  ok(copy.repair(gate.id))
  copy.update(80)
  equal(gate.hp,100)
  equal(partHP(line,undefined,'gate-0'),100)
  equal(wardGraph(line).wards[0].secure,true)
})

test('holding the same gate slows battering and protects the store',()=>{
  const {m,house,guards,store}=setup()
  m.order(guards.map(p=>p.id),'shelter')
  m.update(90)
  ok(m.gatePressure!.defenders>0&&house.hp<100)
  m.update(120)
  ok(house.hp>0)
  equal(store.hp,100)
  equal(m.completed,1)
})

test('a weak side gate offers a better entry than a staffed gatehouse',()=>{
  const {m,wall,house,guards,store}=setup()
  const yard=baseYard(wall)
  wall.enclosure={...yard,gates:[...yard.gates,{x:10,z:-9,angle:Math.PI/2,edge:1}]}
  m.update(15)
  const e=m.enemies[0]
  Object.assign(e,{x:0,z:5,objective:store})
  const choose=()=>assaultRoute(wardGraph(wall),wall,house,m.people,e)?.gate
  for(const p of guards)Object.assign(p,{x:0,z:-3})
  setPartHP(wall,undefined,'gate-1',20)
  equal(choose(),1)
  setPartHP(wall,undefined,'gate-0',1)
  equal(choose(),0)
})

test('relief borrows village patrols for one attack and leaves the field watch alone',()=>{
  const {m,guards}=setup()
  equal(m.gateRelief().length,0)
  m.update(14)
  const squad=m.gateRelief()
  ok(squad.length)
  equal(m.reinforceGate(),undefined)
  ok(squad.every(p=>p.order==='move'&&p.station!.z< -3))
  equal(guards[0].order,'fields')
  m.update(210)
  ok(squad.every(p=>p.order==='village'))
})

test('a stores raid splits off a party for an isolated keep and leaves with loot',()=>{
  const {m,guards}=setup()
  m.snapshot().upcoming.at=300
  Object.assign(m.resources,{timber:500,stone:500,gold:500,food:1500})
  equal(m.build('keep',{x:10,z:32}),undefined)
  m.order(guards.map(p=>p.id),'move',{x:-45,z:-30})
  m.update(300)
  const party=m.enemies.filter(e=>e.objective.kind==='keep')
  equal(party.length,2)
  ok(m.keepSecure)
  m.update(6)
  equal(m.keepSecure,false)
  ok(party.every(e=>!e.retreating&&e.cargo.gold===0))
  m.update(8)
  ok(party.every(e=>e.retreating&&e.cargo.gold>0))
  ok(m.keepSecure)
})
