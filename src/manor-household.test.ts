import { test } from 'node:test'
import { equal, ok, deepEqual } from 'node:assert/strict'
import { createManor, saleLots, type Commodity } from './manor-sim.ts'

test('selling a lot requires a working market and a trader and consumes only unreserved stock',()=>{
  const m=createManor()
  ok(m.sell('food'))
  equal(m.build('market'),undefined)
  ok(m.sell('food'))
  m.update(170)
  equal(m.completed,1)
  m.resources.stone=6
  for(const good of Object.keys(saleLots) as Commodity[]){
    const before={...m.resources}, lot=saleLots[good]
    equal(m.sell(good),undefined)
    deepEqual(m.resources,{...before,[good]:before[good]-lot.units,gold:before.gold+lot.gold})
  }
  ok(m.sell('stone'))
  equal(m.resources.stone,0)
  m.recall()
  ok(m.sell('food'))
  m.recall()
  while(m.jobs.trade)equal(m.assign('trade',-1),undefined)
  ok(m.sell('food'))
})

test('the stone gate makes one player-conferred honour available without changing jobs or wages',()=>{
  const m=createManor(), [a,b]=m.people
  a.xp=100
  ok(m.conferKnighthood(a.id))
  m.buildings.push({id:'gate',kind:'gatehouse',progress:1,hp:100,x:0,z:-3,repairing:false})
  m.update(1)
  equal(m.knight,undefined)
  ok(m.conferKnighthood(b.id))
  const pay=m.payroll
  equal(m.conferKnighthood(a.id),undefined)
  equal(m.knight,a)
  equal(a.job,'guard')
  equal(m.payroll,pay)
  b.xp=100
  ok(m.conferKnighthood(b.id))
  equal(m.knight,a)
  equal(m.snapshot().knight,a.id)
})
