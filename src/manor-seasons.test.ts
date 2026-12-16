import {test} from 'node:test'
import {deepEqual, equal, ok} from 'node:assert/strict'
import {createManor, type ProjectKind} from './manor-sim.ts'

test('the first summary pauses the same village until the player continues once',()=>{
  const m=createManor()
  ok(m.continueSeason())
  equal(m.raidCount,3)
  equal(m.build('stable'),undefined)
  m.update(899)
  equal(m.nextRaid,Infinity)
  equal(m.canContinue,false)
  ok(m.scoutLock([m.people[0].id]))
  equal(m.build('cottage'),undefined)
  m.update(10)
  equal(m.canContinue,true)
  equal(m.time,900)
  const construction=m.queue[0], stock={...m.resources}, guard=m.people[0]
  equal(m.continueSeason(),undefined)
  equal(m.phase,'peace')
  equal(m.time,900)
  equal(m.duration,1800)
  equal(m.raidCount,6)
  equal(m.queue[0],construction)
  equal(m.people[0],guard)
  deepEqual(m.resources,stock)
  equal(m.canContinue,false)
  ok(m.continueSeason())
  equal(m.order([guard.id],'scout'),undefined)
  m.update(30)
  equal(m.intel?.count,14)
  equal(m.camp?.x,-51)
  for(const [time,size,target] of [[1080,14,'fields'],[1360,18,'gate'],[1605,22,'fields']] as const) {
    equal(m.nextRaid,time)
    equal(m.raidTarget,target)
    m.update(time-29-m.time)
    equal(m.phase,'warning')
    equal(m.enemies.length,size)
    m.update(190)
    equal(m.phase,'peace')
  }
  m.update(300)
  equal(m.phase,'finished')
  equal(m.completed,6)
  equal(m.nextRaid,Infinity)
  equal(m.canContinue,false)
  ok(m.continueSeason())
  equal(m.time,1800)
})

test('a household that repairs after raids can support fourteen cottages and fifteen guards',()=>{
  const m=createManor()
  const q:ProjectKind[]=['cottage','market','farm','mill','quarry','wall','cottage','cottage','cottage','gatehouse']
  equal(m.guardLimit,9)
  m.assign('build',1)
  for(let i=0;i<1800;i++){
    if(i===900){
      equal(m.continueSeason(),undefined)
      q.push('cottage','cottage','cottage','cottage','farm')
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
  equal(m.guardLimit,15)
  equal(m.jobs.guard,15)
  equal(m.jobCaps.farm,16)
  equal(m.beds,42)
  equal(m.people.length,42)
  equal(new Set(m.people.map(p=>p.name)).size,42)
  ok(m.people.every(p=>p.name))
  equal(m.completed,6)
})

test('a second-season keep replaces the hall on completion and speeds recovery',()=>{
  const m=createManor()
  ok(m.lock('keep')?.includes('second season'))
  m.update(900)
  m.continueSeason()
  ok(m.build('keep'))
  const hall=m.buildings.find(b=>b.kind==='hall')!
  m.buildings.push({kind:'gatehouse',id:'stone-gate',progress:1,hp:100,x:0,z:-3,repairing:false})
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
