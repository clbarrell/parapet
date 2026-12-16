import { test } from 'node:test'
import { equal, ok } from 'node:assert/strict'
import { createManor, type ProjectKind } from './manor-sim.ts'

test('one household builds, grows and staffs the defended yard inside fifteen minutes',()=>{
  const m=createManor()
  const queue: ProjectKind[]=['cottage','market','quarry','wall','gatehouse']
  equal(m.jobs.idle,1)
  equal(m.assign('build',1),undefined)
  equal(m.assign('wood',1),'Free a worker from another job first.')
  for(let second=0;second<900;second++){
    if(m.jobs.idle && m.jobs.guard<4) m.militia(1)
    if(m.jobs.idle && m.jobs.stone<2) m.assign('stone',1)
    if(queue.length && !m.lock(queue[0])) equal(m.build(queue.shift()!),undefined)
    if(second===300) m.order(m.people.map(p=>p.id),'fields')
    if(second===320 || second===670) m.recall()
    if(second===640) m.order(m.people.map(p=>p.id),'gate')
    m.update(1)
  }
  equal(m.phase,'finished')
  equal(m.completed,3)
  equal(m.people.length,21)
  equal(m.jobs.stone,2)
  equal(m.buildings.find(b=>b.kind==='gatehouse')?.progress,1)
  ok(m.people.some(p=>p.xp>=25))
  ok(m.resources.food>0)
  m.update(10)
  equal(m.time,900)
})

test('watch extends warning, recall protects workers and post orders resume after a move',()=>{
  const m=createManor()
  equal(m.build('watch'),undefined)
  m.update(280)
  equal(m.phase,'warning')
  const all=m.people.map(p=>p.id)
  m.order(all,'fields')
  m.recall()
  m.update(30)
  equal(m.sheltered,15)
  m.order([all[0]],'move',{x:-15,z:9})
  m.update(90)
  equal(m.people[0].order,'fields')
  equal(m.completed,2)
  equal(m.recalled,false)
  ok(m.people.every(p=>!p.shakenUntil))
})

test('a costly raid leaves repairable farms and a functioning economy',()=>{
  const m=createManor()
  m.update(465)
  const farm=m.buildings.find(b=>b.kind==='farm'&&b.hp<100)!
  ok(farm)
  const before=m.rates.food
  const price=m.repairCost(farm.id)
  const timber=m.resources.timber
  equal(m.repair(farm.id),undefined)
  equal(m.resources.timber,timber-price)
  m.update(60)
  equal(farm.hp,100)
  ok(m.rates.food>before)
})

test('workers get from outside a completed palisade to shelter',()=>{
  const m=createManor()
  m.update(15)
  equal(m.build('wall'),undefined)
  m.update(150)
  equal(m.buildings.find(b=>b.kind==='wall')?.progress,1)
  m.recall()
  m.update(30)
  equal(m.sheltered,15)
})
