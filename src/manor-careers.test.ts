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
