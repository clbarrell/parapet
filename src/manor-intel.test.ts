import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {baseYard} from './manor-extension.ts'
import {setPartHP} from './manor-wall-parts.ts'

type Manor=ReturnType<typeof createManor>
function farmRaid(){
  const m=createManor(undefined,{truce:30})
  m.buildings.push({kind:'stable',id:'stable-test',x:11,z:0,hp:100,progress:1,repairing:false})
  Object.assign(m.snapshot().upcoming,{at:120,size:4,fields:true,intent:'Farms'})
  return m
}
const watch=(m:Manor)=>m.people.filter(p=>p.job==='guard').map(p=>p.id)
function reload(m:Manor){
  const copy=createManor(m.scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  return copy
}
function matchesMarch(m:Manor){
  equal(m.phase,'warning')
  const targets=m.scoutReport!.targets
  equal(targets.reduce((sum,t)=>sum+t.count,0),m.enemies.length)
  for(const t of targets){
    const assigned=m.enemies.filter(e=>e.objective===t.site)
    equal(assigned.length,t.count)
    deepEqual(assigned[0].approach,t.approach)
  }
}

test('only the rider actually sent can bring back a plan, even under tower coverage',()=>{
  const m=farmRaid()
  m.buildings.push({kind:'watch',id:'watch-test',x:-7,z:-7,hp:100,progress:1,repairing:false})
  m.snapshot().upcoming.at=90
  const ids=watch(m),rider=m.people[1]
  equal(m.specialise(rider.id,'mounted'),undefined)
  equal(m.scoutCandidate([ids[0]]),undefined)
  equal(m.scoutCandidate(ids),rider)
  equal(m.order(ids,'scout'),undefined)
  equal(rider.order,'scout')
  equal(m.scoutCandidate(ids),undefined)
  for(let i=0;i<250&&!m.camp;i++)m.update(.1)
  ok(rider.returning)
  equal(m.intel?.source,'tower')
  equal(m.scoutReport,undefined)
  const cancelled=reload(m)
  cancelled.order(ids,'gate')
  cancelled.update(12)
  equal(cancelled.scoutReport,undefined)
  equal(cancelled.intel?.source,'tower')
  const observed=m.time
  for(let i=0;i<200&&!m.scoutReport;i++)m.update(.1)
  const report=m.scoutReport!
  equal(report.name,rider.name)
  equal(report.id,rider.id)
  ok(report.at>observed && report.at<=m.time)
  equal(m.intel?.source,'scout')
  equal(m.scoutCandidate(ids),undefined)
})

test('a new farm cannot reshuffle observed parties, even across saves on the ride home and during the march',()=>{
  const m=farmRaid()
  m.order(watch(m),'scout')
  for(let i=0;i<25&&!m.camp;i++)m.update(1)
  ok(m.camp)
  equal(m.scoutReport,undefined)
  m.buildings.push({kind:'farm',id:'late',x:-18,z:23,hp:100,progress:1,repairing:false})
  const copy=reload(m)
  copy.update(24)
  const report=copy.scoutReport!
  deepEqual(report.targets.map(t=>[t.site.id,t.count,t.crossing]),[
    ['farm-0',2,undefined],['farm-1',2,undefined],
  ])
  const waiting=reload(copy)
  deepEqual(waiting.scoutReport,report)
  waiting.update(90-waiting.time)
  matchesMarch(waiting)
  matchesMarch(reload(waiting))
})

test('a legacy scout keeps credit for the count and another ride can add individual targets',()=>{
  const m=farmRaid()
  m.order(watch(m),'scout')
  m.update(38)
  ok(m.scoutReport)
  const old=JSON.parse(JSON.stringify(m.snapshot()))
  delete old.raidSites
  delete old.scoutRecord
  const copy=createManor()
  copy.restore(old)
  equal(copy.intel?.source,'scout')
  equal(copy.intel?.detailed,false)
  equal(copy.scoutReport,undefined)
  equal(copy.order(watch(copy),'scout'),undefined)
  copy.update(39)
  equal(copy.intel?.detailed,true)
  equal(copy.scoutReport?.targets.length,2)
})

test('a late scout in a legacy save reports the marching force, not newer cottages',()=>{
  const m=farmRaid()
  Object.assign(m.snapshot().upcoming,{fields:false,intent:'Cottages'})
  m.update(78)
  m.order(watch(m),'scout')
  m.update(15)
  equal(m.phase,'warning')
  equal(m.scoutReport,undefined)
  m.buildings.push({kind:'cottage',id:'late',x:10,z:26,hp:100,progress:1,repairing:false})
  const old=JSON.parse(JSON.stringify(m.snapshot()))
  delete old.raidSites
  delete old.scoutRecord
  delete old.raidHits
  const copy=createManor()
  copy.restore(old)
  copy.update(26)
  matchesMarch(copy)
  ok(copy.scoutReport!.targets.every(t=>t.site.kind==='cottage'&&t.site.id!=='late'))
})

test('ransacked and unfinished farms are passed over and the store is the fallback',()=>{
  const m=farmRaid()
  const farms=m.buildings.filter(b=>b.kind==='farm')
  farms[0].hp=55
  farms[1].progress=.5
  m.order(watch(m),'scout')
  m.update(45)
  equal(m.intel?.intent,'Stores')
  const [target]=m.scoutReport!.targets
  equal(target.site.kind,'store')
  equal(target.count,4)
  m.update(45)
  matchesMarch(m)
})

test('a stores assault can split off a smaller party for a keep and adapt to new defences',()=>{
  const m=createManor(makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  Object.assign(m.snapshot().upcoming,{at:160,size:8,intent:'Stores',fields:false})
  m.buildings.push({kind:'keep',id:'exposed',x:10,z:32,hp:100,progress:1,repairing:false})
  m.order(watch(m),'scout')
  m.update(45)
  const leading=()=>m.scoutReport!.targets[0]
  deepEqual(m.scoutReport!.targets.map(t=>[t.site.kind,t.count,t.crossing?.gate]),[
    ['store',6,0],['keep',2,undefined],
  ])
  const wall=m.buildings.find(b=>b.kind==='wall')!,yard=baseYard(wall)
  wall.enclosure={...yard,gates:[...yard.gates,{x:10,z:-9,angle:Math.PI/2,edge:1}]}
  setPartHP(wall,undefined,'gate-1',20)
  equal(leading().crossing?.gate,1)
  setPartHP(wall,undefined,'gate-1',0)
  equal(leading().crossing,undefined)
  setPartHP(wall,undefined,'gate-1',20)
  m.order(watch(m),'move',{x:-45,z:-30})
  m.update(55)
  matchesMarch(m)
  const predicted=leading().crossing
  m.update(60.1)
  equal(m.phase,'raid')
  equal(predicted?.gate,1)
  deepEqual(m.enemies[0].obstruction,predicted)
})

test('the debrief counts this raid’s actual strikes, even after a diversion and reload',()=>{
  const m=farmRaid()
  const [first,second]=m.buildings.filter(b=>b.kind==='farm')
  second.hp=82
  m.order(watch(m),'scout')
  m.update(43)
  const report=m.scoutReport!
  m.order(watch(m),'move',second)
  m.update(95)
  ok(first.hp<=55)
  equal(second.hp,82)
  ok(m.enemies.length && m.enemies.every(e=>e.objective.kind==='store'))
  deepEqual(m.scoutReport!.targets.map(t=>t.site.id),[first.id,second.id])
  const copy=reload(m)
  copy.update(90)
  equal(copy.completed,1)
  equal(copy.scoutReport,undefined)
  equal(copy.intel,undefined)
  deepEqual(copy.aftermath!.scout,{name:report.name,targets:[
    {id:first.id,count:2,hit:true},{id:second.id,count:2,hit:false},
  ]})
  deepEqual(reload(copy).aftermath!.scout,copy.aftermath!.scout)
})

test('a defensive post covers the approach until an ordinary move or the all clear',()=>{
  const m=createManor()
  m.update(60)
  const guard=m.people[0],at={x:-50,z:9}
  Object.assign(guard,at)
  equal(m.order([guard.id],'move',{...at,defendId:'farm-0'}),undefined)
  const copy=reload(m),posted=copy.people[0]
  equal(posted.station?.defendId,'farm-0')
  equal(m.order([guard.id],'move',at),undefined)
  equal(guard.station?.defendId,undefined)
  m.update(.5)
  copy.update(.5)
  // The raiders are ten units away, outside a normal move's response.
  equal(guard.x,at.x)
  ok(posted.x<at.x-1)
  copy.update(200)
  equal(copy.completed,1)
  equal(posted.station,undefined)
  equal(posted.order,'fields')
})
