import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { createManor, type Job } from './manor-sim.ts'
import { estates, makeScenario, scenarioFromQuery, scenarioQuery, originalScenario, raidSchedule, stages, threats } from './manor-scenario.ts'

test('a seed reproduces its household, landscape, lots and both seasons of raids',()=>{
  const s=makeScenario(40293)
  const a=createManor(s), b=createManor(makeScenario(s.seed))
  deepEqual(a.scenario,b.scenario)
  deepEqual(a.buildings,b.buildings)
  deepEqual(a.people,b.people)
  deepEqual(a.snapshot().raids,b.snapshot().raids)
  deepEqual(raidSchedule(s),raidSchedule(makeScenario(s.seed)))
  const c=createManor(makeScenario(s.seed+1,s))
  ok(a.people[0].name!==c.people[0].name || a.people[0].age!==c.people[0].age)
  ok(a.buildings.find(b=>b.kind==='farm')!.x!==c.buildings.find(b=>b.kind==='farm')!.x)
})

test('only a requested lesson or original benchmark starts with two weakened raiders',()=>{
  for(const {id:threat} of threats){
    for(const {id:stage} of stages){
      const s=makeScenario(1,{stage,threat,tutorial:true})
      equal(s.tutorial,stage==='manor')
      const waves=raidSchedule(s)
      equal(waves[0].size===2,stage==='manor')
      ok(raidSchedule(makeScenario(1,{stage,threat})).every(x=>x.size>=3))
    }
  }
  for(const s of [originalScenario,makeScenario(120,{tutorial:true}),makeScenario(120)]){
    const m=createManor(s)
    m.update(m.nextRaid-(m.buildings.some(b=>b.kind==='watch')?59:29))
    equal(m.enemies.length===2,s.tutorial)
    equal(m.enemies[0].hp,s.tutorial?45:100)
  }
})

test('all six estates and five stages start housed and able to work across many layouts',()=>{
  for(let seed=1;seed<=16;seed++)for(const {id:estate} of estates)for(const {id:stage} of stages){
    const m=createManor(makeScenario(seed,{estate,stage}))
    equal(m.beds,m.people.length)
    equal(new Set(m.people.map(p=>p.name)).size,m.people.length)
    for(const job of Object.keys(m.jobs) as Job[])ok(m.jobs[job]<=m.jobCaps[job])
    ok(m.jobs.build>=2 && m.jobs.guard>=2)
    ok(m.people.some(p=>p.job!=='guard' && p.experience.guard>=25))
    if(stage==='castle')ok(m.buildings.some(b=>b.kind==='keep'))
    if(stage==='fort')ok(m.people.some(p=>p.archer) && m.people.some(p=>p.mounted))
    if(stage==='manor' && estate==='crossing')ok(m.jobs.fish)
    if(stage==='manor' && estate==='fallen')ok(m.buildings.some(b=>b.kind==='wall' && b.hp<100))
    if(stage==='manor' && estate==='quarry')ok(m.jobs.stone)
    if(stage==='manor' && estate==='border')equal(m.horses.length,2)
  }
})

test('the breadbasket can establish a timber industry even if all supplies are spent',()=>{
  const m=createManor(makeScenario(1,{estate:'breadbasket'}))
  equal(m.jobCaps.wood,0)
  equal(m.jobCaps.farm,12)
  m.resources.timber=m.resources.gold=0
  equal(m.build('wood'),undefined)
  m.update(50)
  equal(m.jobCaps.wood,6)
  equal(m.assign('wood',1),undefined)
  ok(m.rates.timber>0)
})

test('replay URLs preserve all overrides and original Bramblewick',()=>{
  for(const scenario of [
    originalScenario, makeScenario(0), makeScenario(4294967295,{tutorial:true}),
    makeScenario(97,{estate:'quarry',landscape:'forest',stage:'castle',threat:'quiet',difficulty:'hard'}),
  ]){
    const query=new URLSearchParams(scenarioQuery(scenario))
    deepEqual(scenarioFromQuery(query),scenario)
  }
  equal(scenarioFromQuery(new URLSearchParams('seed=-1')),undefined)
})
