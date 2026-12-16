import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { createManor } from './manor-sim.ts'
import { makeScenario, raidSchedule, threats } from './manor-scenario.ts'

test('generated raids leave rebuilding time, change objectives and preserve opening pacing',()=>{
  for(const {id:threat} of threats)for(let seed=1;seed<=40;seed++){
    const plan=raidSchedule(makeScenario(seed,{threat}))
    const quiet=threat==='quiet'
    for(const start of [0,900]){
      const group=plan.filter(p=>p.at>=start && p.at<start+900)
      equal(group.length,quiet?2:3)
      ok(group[0].at-start>=(quiet?300:120))
      ok(group.at(-1)!.at-start<=724)
    }
    for(let i=1;i<plan.length;i++){
      ok(plan[i].at-plan[i-1].at>=(quiet?366:266))
      ok(plan[i].intent!==plan[i-1].intent)
    }
  }
})

test('the tower reveals a growing camp and reports the actual raid objective before the march',()=>{
  const seen=new Set()
  for(let seed=1;seed<=20 && seen.size<3;seed++){
    const m=createManor(makeScenario(seed,{estate:'border',threat:'quiet'}))
    m.update(m.nextRaid-121)
    equal(m.preparation,undefined)
    equal(m.intel,undefined)
    m.update(1)
    const early=m.preparation!
    ok(early.progress>0 && early.progress<1)
    const copy=createManor(m.scenario)
    copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
    deepEqual(copy.preparation,early)
    m.update(30)
    ok(m.preparation!.progress>early.progress)
    equal(m.phase,'peace')
    m.update(30)
    equal(m.phase,'warning')
    equal(m.preparation!.progress,1)
    equal(m.enemies.length,early.count)
    seen.add(early.intent)
    for(const e of m.enemies)equal(e.objective.kind+'s',early.intent.toLowerCase())
  }
  equal(seen.size,3)
})

test('a quiet valley has four opening raids followed by further threats',()=>{
  const m=createManor(makeScenario(95,{threat:'quiet'}))
  m.update(900)
  equal(m.completed,2)
  equal(m.intel,undefined)
  ok(m.nextRaid>=1200)
  m.update(900)
  equal(m.completed,4)
  ok(Number.isFinite(m.nextRaid) && m.nextRaid>1800)
  equal(m.enemies.length,0)
})
