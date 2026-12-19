import {test} from 'node:test'
import {deepEqual,equal,match,ok} from 'node:assert/strict'
import {makeScenario} from './manor-scenario.ts'
import {createManor,type Manor} from './manor-sim.ts'
import {queueVillageRepairs,villageRepairs} from './manor-recovery.ts'

function estate(){
  return createManor(makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false}))
}
const lot=(m:Manor,id:string)=>m.buildings.find(b=>b.id===id)!

test('preview leaves the village untouched and puts displaced homes and failed farms ahead of other work',()=>{
  const m=estate()
  for(const b of m.buildings)if(['keep','wall','gatehouse','watch','stable','yard','range'].includes(b.kind))b.hp=30
  lot(m,'store-0').hp=60
  lot(m,'cottage-0').hp=56
  lot(m,'farm-0').hp=55
  lot(m,'cottage-1').hp=55
  const before=structuredClone(m.snapshot())
  const plan=villageRepairs(m)
  deepEqual(m.snapshot(),before)
  deepEqual(plan.sites.map(b=>b.id),['cottage-1','farm-0','store-0','cottage-0'])
  equal(plan.skipped,0)
  equal(plan.timber,27)
  equal(plan.stone,0)
  equal(plan.reason,undefined)
  equal(queueVillageRepairs(m,plan),undefined)
  deepEqual(m.queue,plan.sites)
  ok(m.queue.every(b=>b.repairing))
  equal(m.resources.timber,before.resources.timber-plan.timber)
  equal(m.workLeft,45*.65)
  equal(villageRepairs(m).skipped,4)
  ok(villageRepairs(m).reason)
})

test('a waiting upper storey, repairs underway and new works are left in place',()=>{
  const m=estate()
  lot(m,'store-0').hp=85
  equal(m.repair('store-0'),undefined)
  equal(m.raiseStorey('cottage-0'),undefined)
  lot(m,'cottage-0').hp=40
  equal(m.build('wood'),undefined)
  m.queue.at(-1)!.hp=75
  lot(m,'wood-0').hp=40
  const queued=m.queue.slice(),work=m.workLeft,timber=m.resources.timber
  const plan=villageRepairs(m)
  equal(plan.skipped,3)
  deepEqual(plan.sites,[lot(m,'wood-0')])
  equal(queueVillageRepairs(m,plan),undefined)
  deepEqual(m.queue,[...queued,...plan.sites])
  equal(m.workLeft,work)
  equal(m.resources.timber,timber-plan.timber)
  equal(m.cancel('wood-0'),undefined)
  equal(m.resources.timber,timber)
})

test('an equally priced replacement site or a changed bill needs a new confirmation',()=>{
  const m=estate()
  lot(m,'farm-0').hp=60
  const a=villageRepairs(m)
  lot(m,'farm-0').hp=100
  lot(m,'farm-1').hp=60
  const b=villageRepairs(m)
  equal(a.timber,b.timber)
  match(queueVillageRepairs(m,a)!,/changed/)
  lot(m,'farm-1').hp=10
  const before=structuredClone(m.snapshot())
  match(queueVillageRepairs(m,b)!,/changed/)
  deepEqual(m.snapshot(),before)
})

test('a combined shortage, losing the crew or a raid blocks the entire order',()=>{
  const m=estate()
  lot(m,'cottage-0').hp=60
  lot(m,'farm-0').hp=60
  const plan=villageRepairs(m)
  m.resources.timber=11.5
  equal(queueVillageRepairs(m,plan),'Needs 1 timber.')
  equal(m.resources.timber,11.5)
  m.resources.timber=12
  while(m.jobs.build)equal(m.assign('build',-1),undefined)
  equal(queueVillageRepairs(m,plan),'Assign a builder first.')
  equal(m.assign('build',1),undefined)
  const state=structuredClone(m.snapshot())
  m.restore({...state,phase:'raid'})
  equal(queueVillageRepairs(m,plan),'Repairs need peacetime.')
  equal(m.queue.length,0)
  equal(m.resources.timber,12)
  m.restore({...state,phase:'warning'})
  equal(queueVillageRepairs(m,plan),undefined)
  equal(m.queue.length,2)
  equal(m.resources.timber,0)
})

test('a later refused repair rolls back the first active job and its reservation',()=>{
  const m=estate()
  lot(m,'cottage-0').hp=50
  lot(m,'farm-0').hp=60
  const plan=villageRepairs(m),timber=m.resources.timber,log=m.log.slice()
  const repair=m.repair
  m.repair=id=>id==='farm-0'?'Unavailable.':repair(id)
  equal(queueVillageRepairs(m,plan),'Unavailable.')
  equal(m.queue.length,0)
  equal(m.workLeft,0)
  equal(m.resources.timber,timber)
  deepEqual(m.log,log)
  equal(villageRepairs(m).skipped,0)
  m.repair=repair
  equal(queueVillageRepairs(m,plan),undefined)
})
