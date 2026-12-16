import {test} from 'node:test'
import {deepEqual, equal, ok} from 'node:assert/strict'
import {createManor, type ProjectKind} from './manor-sim.ts'

test('the clock passes both old breaks and restores an active later raid',()=>{
  const m=createManor()
  m.update(899)
  equal(m.nextRaid,1080)
  equal(m.build('cottage'),undefined)
  const project=m.queue[0]
  m.update(11)
  equal(m.time,910)
  equal(m.queue[0],project)
  m.update(890)
  equal(m.phase,'peace')
  equal(m.completed,6)
  ok(m.nextRaid>1800 && Number.isFinite(m.nextRaid))
  m.update(m.nextRaid-m.time-10)
  equal(m.phase,'warning')
  ok(m.enemies.length>0)
  const copy=createManor()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  for(const run of [m,copy]){
    run.update(200)
    equal(run.completed,7)
    ok(run.nextRaid>run.time)
  }
  deepEqual(copy.snapshot().upcoming,m.snapshot().upcoming)
})

test('legacy season saves resume at the next seeded threat',()=>{
  const m=createManor()
  const raids=[]
  for(const at of [900,1800]){
    while(m.nextRaid<at){
      raids.push(m.snapshot().upcoming)
      m.update(m.nextRaid+170-m.time)
    }
    m.update(at-m.time)
    const saved=JSON.parse(JSON.stringify(m.snapshot()))
    delete saved.upcoming
    delete saved.previousRaidAt
    Object.assign(saved,{duration:at,phase:'finished',raids})
    const copy=createManor()
    copy.restore(saved)
    equal(copy.phase,'peace')
    equal(copy.nextRaid,m.nextRaid)
    copy.update(1)
    equal(copy.time,at+1)
  }
})

test('a household that repairs after raids can support fifteen cottages, five farms and fifteen guards',()=>{
  const m=createManor()
  const q:ProjectKind[]=['cottage','market','farm','mill','quarry','wall','cottage','cottage','cottage','gatehouse']
  m.assign('build',1)
  for(let i=0;i<2400;i++){
    if(i===900){
      q.push('cottage','cottage','cottage','cottage','farm','cottage','farm')
    }
    if(m.jobs.idle && m.jobs.farm<9)m.assign('farm',1)
    if(m.jobs.idle && m.jobs.stone<2)m.assign('stone',1)
    if(m.jobs.idle && m.jobs.guard<15)m.hireGuard()
    if(m.phase==='peace') {
      for(const b of m.buildings)if(b.hp<100 && !b.repairing && b.progress===1)m.repair(b.id)
      if(m.resources.timber>80 && m.resources.gold<50)m.sell('timber')
      if(q.length && !m.lock(q[0]))equal(m.build(q.shift()!),undefined)
    }
    m.update(1)
  }
  deepEqual(q,[])
  equal(m.jobs.guard,15)
  equal(m.jobCaps.farm,20)
  equal(m.beds,45)
  equal(m.people.length,45)
  equal(new Set(m.people.map(p=>p.name)).size,45)
  ok(m.people.every(p=>p.name))
  ok(m.completed>=7)
  const copy=createManor()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  deepEqual(copy.people.map(p=>p.name),m.people.map(p=>p.name))
})

test('an affordable keep replaces the hall on completion and speeds recovery',()=>{
  const m=createManor()
  ok(m.build('keep'))
  const hall=m.buildings.find(b=>b.kind==='hall')!
  Object.assign(m.resources,{food:150,timber:100,gold:100,stone:100})
  ok(m.build('keep',{x:15,z:7}))
  for(let i=0;i<4;i++){
    if(!m.jobs.idle)m.assign('wood',-1)
    m.assign('build',1)
  }
  equal(m.build('keep'),undefined)
  m.update(15)
  ok(m.buildings.includes(hall))
  const keep=m.buildings.find(b=>b.kind==='keep')!
  equal(keep.x,hall.x)
  equal(keep.z,hall.z)
  ok(keep.progress>0 && keep.progress<1)
  m.update(95)
  equal(keep.progress,1)
  ok(!m.buildings.includes(hall))
  ok(m.build('keep'))
  const guard=m.people[0]
  guard.hp=0
  guard.woundedUntil=m.time+30
  m.update(14)
  equal(guard.hp,0)
  m.update(2)
  ok(guard.hp>0)
})
