import { test } from 'node:test'
import { equal, ok } from 'node:assert/strict'
import { createManor } from './manor-sim.ts'

test('the warning shows a marching company that guards can intercept beyond the village',()=>{
  const m=createManor()
  m.update(60)
  equal(m.phase,'warning')
  equal(m.enemies.length,2)
  const west=m.enemies[0].x
  ok(west< -49)
  m.update(5)
  ok(m.enemies[0].x>west && m.enemies[0].x< -30)
  const guard=m.people.find(p=>p.job==='guard')!
  equal(m.order([guard.id],'move',{x:-39,z:10}),undefined)
  let intercepted=false
  for(let i=0;i<16;i++) {
    m.update(1)
    if(guard.x< -30 && guard.xp>0) intercepted=true
  }
  ok(intercepted)
  ok(guard.xp>0)
})

test('a wounded guard stays down until rested and receives no orders while wounded',()=>{
  const m=createManor()
  m.update(60)
  const guard=m.people[0], enemy=m.enemies[0]
  guard.hp=1
  Object.assign(guard,{x:enemy.x,z:enemy.z})
  m.order([guard.id],'move',enemy)
  m.update(.2)
  equal(guard.hp,1)
  m.update(1.2)
  equal(guard.hp,0)
  ok(guard.woundedUntil>m.time)
  ok(m.order([guard.id],'village'))
  const recovery=guard.woundedUntil
  m.update(recovery-m.time-.5)
  equal(guard.hp,0)
  m.update(130)
  ok(guard.hp>0)
  equal(guard.woundedUntil,0)
})

test('outer buildings can be ransacked before escaping raiders carry food off the map',()=>{
  const m=createManor()
  m.update(300)
  const watch=m.people.filter(p=>p.job==='guard')
  m.order(watch.map(p=>p.id),'move',{x:-51,z:-49})
  m.update(40)
  let sawCarriers=false
  for(let i=0;i<150 && m.completed===1;i++) {
    m.update(1)
    if(m.enemies.some(e=>e.retreating && e.loot>0)) {
      sawCarriers=true
      ok(m.buildings.some(b=>b.kind==='farm'&&b.hp<100))
      equal(m.buildings.find(b=>b.kind==='store')?.hp,0)
    }
  }
  equal(m.completed,2)
  ok(sawCarriers && m.loot>0)
  equal(m.enemies.length,0)
})

test('hold inside keeps guards behind the gate while raiders ransack outer buildings',()=>{
  const m=createManor()
  m.buildings.push({kind:'wall',id:'wall-test',x:0,z:-9.5,hp:100,progress:1,repairing:false})
  m.buildings.push({kind:'gatehouse',id:'gate-test',x:0,z:-3,hp:100,progress:1,repairing:false})
  const guards=m.people.filter(p=>p.job==='guard')
  m.order(guards.map(p=>p.id),'shelter')
  m.update(60)
  let damaged=false
  while(m.completed===0 && m.time<400) {
    m.update(1)
    ok(guards.every(p=>p.z< -3 && Math.abs(p.x)<10))
    if(m.buildings.some(b=>b.kind==='farm' && b.hp<100)) damaged=true
  }
  ok(damaged)
  equal(m.completed,1)
  ok(m.loot>0 && m.loot<=10)
  ok(guards.every(p=>p.hp===100))
  equal(m.buildings.find(b=>b.kind==='store')?.hp,100)
})

test('an undefended timber gate delays entry and gives way before storehouse looting',()=>{
  const m=createManor()
  m.update(300)
  const wall={kind:'wall' as const,id:'wall-test',x:0,z:-9.5,hp:100,progress:1,repairing:false}
  m.buildings.push(wall)
  m.order(m.people.map(p=>p.id),'move',{x:-51,z:-45})
  m.update(40)
  const store=m.buildings.find(b=>b.kind==='store')!
  let firstHit=0, breach=0
  while(m.time<480 && !breach) {
    m.update(.5)
    if(wall.hp<100 && !firstHit) firstHit=m.time
    equal(store.hp,100)
    if(wall.hp===0) breach=m.time
  }
  ok(firstHit && breach-firstHit>40)
  m.update(50)
  ok(store.hp<100 && m.loot>0)
})

test('mounted scouts reveal the camp on arrival and report numbers on return',()=>{
  const m=createManor(), guard=m.people[0]
  equal(m.camp,undefined); equal(m.intel,undefined)
  ok(m.order([guard.id],'scout'))
  m.buildings.push({kind:'stable',id:'stable-test',x:11,z:0,hp:100,progress:1,repairing:false})
  equal(m.order([guard.id],'scout'),undefined)
  for(let i=0;i<25 && !m.camp;i++) m.update(1)
  ok(m.camp && guard.x< -48)
  equal(m.intel,undefined)
  m.update(14)
  equal(m.intel?.count,2)
  equal(guard.order,'fields')
  m.update(140)
  equal(m.completed,1)
  equal(m.camp,undefined); equal(m.intel,undefined)
})

test('a tower identifies the marching strength before the warning, without revealing a hidden camp',()=>{
  const m=createManor()
  m.buildings.push({kind:'watch',id:'tower-test',x:-7,z:-7,hp:100,progress:1,repairing:false})
  equal(m.phase,'peace')
  equal(m.intel?.count,2)
  equal(m.camp,undefined)
  m.update(30)
  equal(m.phase,'warning')
  equal(m.enemies.length,2)
})

test('one guard at a time trains at the range and shoots from a protected wall post',()=>{
  const m=createManor()
  m.update(160)
  m.buildings.push({kind:'range',id:'range-test',x:-12,z:0,hp:100,progress:1,repairing:false})
  m.buildings.push({kind:'wall',id:'wall-test',x:0,z:-9.5,hp:100,progress:1,repairing:false})
  equal(m.allocate('archer',1),undefined)
  equal(m.allocate('archer',1),undefined)
  m.update(12)
  equal(m.people.filter(p=>p.trainingNow).length,1)
  m.update(70)
  const archers=m.people.filter(p=>p.archer)
  equal(archers.length,2)
  m.order(archers.map(p=>p.id),'shelter')
  m.update(322-m.time)
  ok(archers.every(p=>p.onWall && Math.abs(p.x)>=4 && p.z< -3))
  ok(Math.abs(archers[0].x-archers[1].x)>2)
  const enemy=m.enemies[0]
  Object.assign(enemy,{x:0,z:4})
  const before=enemy.hp
  m.update(.2)
  ok(enemy.hp<before)
  ok(archers.some(p=>p.aim===enemy))
})

test('direct attack pursues a named raider, and assist follows its moving resident',()=>{
  const m=createManor()
  const guard=m.people[0], ally=m.people[3]
  equal(m.order([guard.id],'assist',ally),undefined)
  m.update(40)
  ok(Math.hypot(guard.x-ally.x,guard.z-ally.z)<5)
  m.update(20)
  const enemy=m.enemies[0]
  equal(m.order([guard.id],'attack',enemy),undefined)
  m.update(15)
  ok(enemy.hp<45 || enemy.x< -30 && Math.hypot(enemy.x-guard.x,enemy.z-guard.z)<2)
})

test('stopping a loaded raider recovers all four resources before escape',()=>{
  const m=createManor()
  m.update(300)
  m.resources.stone=20
  m.order(m.people.map(p=>p.id),'move',{x:-51,z:-49})
  while(m.time<460 && !m.enemies.some(e=>e.retreating && e.cargo.stone)) m.update(.2)
  const carrier=m.enemies.find(e=>e.retreating && e.cargo.stone)
  ok(carrier && carrier.cargo.gold && carrier.cargo.food && carrier.cargo.timber)
  const before={...m.resources}
  carrier.hp=0
  m.update(.1)
  for(const k of ['food','timber','gold','stone'] as const) ok(m.resources[k]>=before[k]+carrier.cargo[k]-.1)
  m.update(80)
  ok(m.losses.gold && m.losses.stone && m.losses.timber && m.losses.food)
})

test('the tutorial raid can be repelled without orders or a wounded resident',()=>{
  const m=createManor()
  m.update(140)
  equal(m.completed,1)
  equal(m.loot,0)
  equal(m.buildings.find(b=>b.kind==='store')?.hp,100)
  ok(m.people.every(p=>p.hp>0 && !p.woundedUntil))
})

test('Scout availability matches orders before, during and after a scouting trip',()=>{
  const m=createManor(), ids=[m.people[1].id]
  function blocked(reason:string){
    const lock=m.scoutLock(ids)
    ok(lock?.includes(reason),lock)
    equal(m.order(ids,'scout'),lock)
  }
  blocked('Build a stable')
  m.buildings.push({kind:'stable',id:'stable-test',x:11,z:0,hp:100,progress:1,repairing:false})
  equal(m.scoutLock(ids),undefined)
  equal(m.order(ids,'scout'),undefined)
  blocked('walking')
  for(let i=0;i<10&&m.people[1].scoutStage==='approach';i++)m.update(1)
  blocked('mounting')
  m.update(2)
  blocked('riding')
  for(let i=0;i<20 && !m.camp;i++) m.update(1)
  blocked('returning')
  m.update(15)
  blocked('surveyed')
  m.update(61-m.time)
  blocked('marching')
  m.update(100)
  equal(m.scoutLock(ids),undefined)
})
