import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,footprint} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'

function village(estate='woodland'){
  return createManor(makeScenario(40293,{estate,threat:'quiet'}))
}
test('woodcutters pick up timber and only bank it at the store, also across a save',()=>{
  const m=village()
  const initial=m.resources.timber
  for(let i=0;i<800&&!m.people.some(p=>p.cargoKind==='timber');i++)m.update(.1)
  const carrier=m.people.find(p=>p.cargoKind==='timber')!
  ok(carrier && carrier.batch!>0)
  equal(m.resources.timber,initial)
  const copy=village()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  for(const run of [m,copy]){
    run.update(45)
    ok(run.resources.timber>initial)
    ok(run.people.find(p=>p.id===carrier.id)!.deliveries)
  }
  deepEqual(JSON.parse(JSON.stringify(copy.snapshot())),JSON.parse(JSON.stringify(m.snapshot())))
})

test('farmers enter via the field gate while the watch pauses outside the fences',()=>{
  const m=village('breadbasket')
  const guard=m.people.find(p=>p.order==='fields'&&p.job==='guard')!
  const farms=m.buildings.filter(b=>b.kind==='farm')
  const d=footprint('farm')
  const inside=(p:{x:number,z:number})=>farms.some(b=>Math.abs(p.x-b.x)<d.x-.08&&Math.abs(p.z-b.z)<d.z-.08)
  const stops=new Set<string>()
  let harvested=false,carried=false
  for(let i=0;i<1100;i++){
    m.update(.1)
    ok(!inside(guard))
    if(guard.activity==='watching')stops.add(guard.x+','+guard.z)
    harvested ||= m.people.some(p=>p.job==='farm'&&p.activity==='working'&&inside(p))
    carried ||= m.people.some(p=>p.cargoKind==='food'&&!inside(p))
  }
  ok(stops.size>=3)
  ok(harvested&&carried)
  ok(m.people.some(p=>p.job==='farm'&&p.deliveries))
})

test('a spare resident supplies queued work and builders resume a furnished site after recall',()=>{
  const m=village()
  equal(m.build('cottage'),undefined)
  equal(m.build('cottage'),undefined)
  const [first,next]=m.queue
  m.update(2)
  equal(first.progress,0)
  ok(m.people.some(p=>p.job==='build'&&p.cargoKind==='timber'))
  for(let i=0;i<45&&!next.supplied;i++)m.update(1)
  ok(next.supplied && first.supplied)
  equal(next.progress,0)
  ok(m.people.some(p=>p.job==='idle'&&p.deliveries))
  m.recall()
  m.update(25)
  ok(m.people.filter(p=>p.job!=='guard').every(p=>p.sheltered&&!p.cargoKind))
  m.recall()
  m.update(1)
  ok(m.people.filter(p=>p.job==='build').every(p=>!p.cargoKind&&p.activity==='building'))
})

test('fishing, trade and quarry workers complete their own loads and release cargo on reassignment',()=>{
  for(const [estate,job,cargo] of [['crossing','fish','fish'],['quarry','stone','stone'],['crossing','trade','goods']] as const){
    const m=village(estate)
    const p=m.people.find(p=>p.job===job)!
    for(let i=0;i<160&&!p.cargoKind;i++)m.update(.5)
    equal(p.cargoKind,cargo)
    m.update(70)
    ok(p.deliveries)
    equal(m.setJob(p.id,'idle'),undefined)
    equal(p.cargoKind,undefined)
    equal(p.journey,undefined)
  }
})

test('builders can finish the narrow dock from its accessible boardwalk',()=>{
  const m=village()
  equal(m.build('dock'),undefined)
  const dock=m.queue[0]
  m.update(110)
  equal(dock.progress,1)
})

test('busy workers keep separate places at the stores and pass on the way to work',()=>{
  const m=createManor(makeScenario(9182,{estate:'woodland',landscape:'hill',stage:'fort',threat:'quiet'}))
  const workers=m.people.filter(p=>p.job!=='guard')
  const store=m.buildings.find(b=>b.kind==='store')!
  let busiest=0
  for(let i=0;i<1200;i++){
    m.update(.1)
    const nearby=workers.filter(p=>Math.hypot(p.x-store.x,p.z-store.z)<3.8)
    busiest=Math.max(busiest,nearby.length)
    for(let a=0;a<workers.length;a++)for(let b=0;b<a;b++){
      const p=workers[a],q=workers[b]
      ok(Math.hypot(p.x-q.x,p.z-q.z)>.65,p.name+' overlapping '+q.name+' at '+m.time)
    }
  }
  ok(busiest>=5)
  for(const p of workers)if(['wood','farm','trade'].includes(p.job))ok(p.deliveries,p.name+' stuck')
})

test('a second timber yard opens six more jobs and both crews deliver across a save',()=>{
  const start=()=>createManor(makeScenario(9182,{estate:'woodland',landscape:'forest',stage:'fort',threat:'quiet'}))
  const m=start()
  const site=m.nextSite('wood')!
  equal(m.build('wood',site),undefined)
  equal(m.jobCaps.wood,6)
  m.update(52)
  equal(m.jobCaps.wood,12)
  const previous=m.rates.timber
  for(let i=0;i<4;i++)equal(m.assign('wood',1),undefined)
  ok(m.rates.timber>previous)
  const saved=m.snapshot()
  const copy=start()
  copy.restore(JSON.parse(JSON.stringify(saved)))
  for(const game of [m,copy]){
    const yards=game.buildings.filter(b=>b.kind==='wood')
    equal(yards.length,2)
    const before=game.resources.timber
    game.update(68)
    ok(game.resources.timber>before)
    for(const yard of yards){
      const crew=game.woodCrew(yard)
      equal(crew.length,4)
      ok(crew.every(p=>p.assignment===yard.id||!p.assignment))
      ok((yard.loads??0)>=2)
    }
    equal(game.lock('wood'),undefined)
    yards[1].hp=0
    equal(game.jobCaps.wood,6)
    equal(game.woodCrew(yards[0]).length,6)
    equal(game.woodCrew(yards[1]).length,0)
  }
  deepEqual(copy.resources,m.resources)
})
