import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { createManor, rank, river } from './manor-sim.ts'

test('a named trader retains their craft, guard training and every role across the alarm',()=>{
  const m=createManor()
  const trader=m.people.find(p=>p.job==='trade')!
  const id=trader.id
  m.update(15)
  const tradeXP=trader.xp
  ok(tradeXP>0)
  equal(m.setJob(id,'wood'),undefined)
  equal(m.setJob(id,'trade'),undefined)
  equal(trader.xp,tradeXP)
  m.recall()
  m.update(15)
  equal(trader.sheltered,true)
  equal(m.setJob(id,'guard'),undefined)
  equal(trader.sheltered,false)
  equal(trader.xp,0)
  equal(trader.previousJob,'trade')
  deepEqual(trader.jobsHeld,['trade','wood','guard'])
  equal(m.militia(-1),undefined)
  equal(trader.job,'trade')
  equal(trader.xp,tradeXP)
  m.update(1)
  equal(trader.sheltered,true)
  m.resources.gold=0
  m.resources.food=0
  equal(m.jobs.idle,1)
  equal(m.hireLock,undefined)
  equal(m.hireGuard(),undefined)
  equal(trader.job,'guard')
  equal(m.resources.gold,0)
  equal(m.resources.food,0)
})

test('builders earn experience on site and a ranked worker improves output',()=>{
  const m=createManor()
  const builder=m.people.find(p=>p.job==='build')!
  const trader=m.people.find(p=>p.job==='trade')!
  m.update(10)
  equal(builder.xp,0)
  equal(m.build('cottage'),undefined)
  m.update(1)
  equal(builder.xp,0)
  m.update(50)
  equal(m.queue.length,0)
  ok(builder.xp>0)
  const earned=builder.xp
  m.update(5)
  equal(builder.xp,earned)
  const before=m.rates.gold
  trader.xp=25
  equal(rank(trader),'Trader')
  ok(m.rates.gold>before)
  trader.xp=100
  equal(rank(trader),'Master trader')
})

test('fishing needs a finished dock on the shore clear of the bridge',()=>{
  const m=createManor()
  ok(m.assign('fish',1))
  ok(m.canPlace('dock',{x:15,z:-8}))
  ok(m.canPlace('dock',m.snapSite('dock',{x:0,z:6})))
  const lot=m.snapSite('dock',{x:19,z:15})
  equal(lot.x,river(15)-3)
  equal(m.build('dock',lot),undefined)
  equal(m.jobCaps.fish,0)
  m.update(60)
  equal(m.jobCaps.fish,3)
  const initial=m.rates.food
  equal(m.assign('fish',1),undefined)
  equal(m.rates.food-initial,6)
  m.update(10)
  ok(m.people.find(p=>p.job==='fish')!.xp>0)
})

test('schools only train assigned guards and rotate every 30 seconds on site',()=>{
  const m=createManor()
  const [a,b,c]=m.people
  ok(m.specialtyLock(a.id,'archer'))
  ok(m.allocationLock('arms',1))
  m.buildings.push({kind:'range',id:'range-test',x:12,z:0,hp:100,progress:1,repairing:false})
  m.update(150)
  ok(m.people.every(p=>p.practice.archer===0))
  equal(m.specialise(a.id,'archer'),undefined)
  equal(m.specialise(b.id,'archer'),undefined)
  m.update(1)
  equal(a.practice.archer,0)
  equal(m.practiceStatus(a),'On the way')
  equal(m.practiceStatus(b),'Awaiting turn')
  m.update(27)
  ok(/^Training · [0-9]+s$/.test(m.practiceStatus(a)))
  ok(a.practice.archer>0 && !a.archer)
  equal(b.practice.archer,0)
  m.update(22)
  equal(a.practice.archer,.2)
  equal(a.archer,true)
  ok(b.trainingNow)
  ok(m.practiceStatus(a).startsWith('On duty'))
  m.update(30)
  equal(b.practice.archer,.2)
  // The returning guard must walk through the opening to the firing line.
  for(let i=0;i<20&&!a.trainingNow;i++)m.update(.1)
  ok(a.trainingNow)
  equal(c.practice.archer,0)
  const saved=a.practice.archer
  equal(m.order([a.id],'move',{x:3,z:3}),undefined)
  m.update(10)
  equal(m.practiceStatus(a),'Assign a patrol')
  equal(a.practice.archer,saved)
  equal(m.specialise(a.id,'guard'),undefined)
  equal(a.archer,false)
  equal(m.allocate('archer',1),undefined)
  equal(a.archer,true)
  equal(a.practice.archer,saved)
})

test('the yard and range share guard coverage and preserve interrupted turns',()=>{
  const m=createManor()
  equal(m.build('yard'),undefined)
  m.update(150)
  m.buildings.push({kind:'range',id:'range-test',x:12,z:0,hp:100,progress:1,repairing:false})
  const [a,b,c]=m.people
  equal(m.specialise(a.id,'arms'),undefined)
  equal(m.specialise(b.id,'archer'),undefined)
  m.update(20)
  ok(a.trainingNow && b.trainingNow)
  c.hp=0
  m.update(1)
  equal(m.people.filter(p=>p.trainingNow).length,1)
  c.hp=100
  m.update(139)
  equal(m.phase,'warning')
  ok(a.practice.arms>=.2 && b.archer)
  ok(m.people.every(p=>!p.trainingNow))
  const saved=a.practice.arms
  ok(m.allocate('arms',-1))
  m.update(30)
  equal(a.practice.arms,saved)
})

test('assigned wages, projected lost trade and civilian career changes share the same payroll',()=>{
  const m=createManor()
  const trader=m.people.find(p=>p.job==='trade')!
  equal(m.hireGuard(),undefined)
  for(const p of m.people)if(p.job!=='guard' && p!==trader)p.xp=50
  const forecast=m.hireForecast
  equal(m.hireGuard(),undefined)
  equal(trader.job,'guard')
  ok(Math.abs(forecast-m.rates.gold)<1e-8)
  m.buildings.push({kind:'yard',id:'yard-test',x:12,z:0,hp:100,progress:1,repairing:false})
  const base=m.payroll
  equal(m.specialise(trader.id,'arms'),undefined)
  equal(m.wage(trader),2.5)
  ok(Math.abs(m.payroll-base-1.4)<1e-8)
  m.update(42)
  equal(trader.practice.arms,.2)
  equal(m.setJob(trader.id,'trade'),undefined)
  equal(m.wage(trader),0)
  equal(m.setJob(trader.id,'guard'),undefined)
  equal(trader.specialty,'guard')
  equal(trader.practice.arms,.2)
})

test('recruitment depends on workers and training costs, even above fifteen without a gatehouse',()=>{
  const m=createManor()
  m.resources.gold=200
  m.resources.food=200
  const workers=m.people.length-m.jobs.guard
  const pay=m.payroll
  for(let i=0;i<workers;i++){
    const recruit=m.nextRecruit!
    const job=recruit.job
    const forecast=m.hireForecast
    equal(m.hireGuard(),undefined)
    equal(recruit.job,'guard')
    equal(recruit.previousJob,job)
    ok(Math.abs(m.rates.gold-forecast)<1e-6)
  }
  ok(m.jobs.guard>15)
  equal(m.jobs.guard,m.people.length)
  equal(m.jobs.wood,0)
  equal(m.rates.timber,0)
  equal(m.resources.gold,200-workers*5)
  equal(m.resources.food,200-workers*4)
  ok(Math.abs(m.payroll-pay-workers*1.1)<1e-6)
  equal(m.hireLock,'No workers are available.')
  const copy=createManor()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  equal(copy.jobs.guard,m.jobs.guard)
  equal(copy.militia(-1),undefined)
  equal(copy.jobs.guard,m.jobs.guard-1)
  equal(copy.hireGuard(),undefined)
  equal(copy.resources.gold,m.resources.gold)
})
