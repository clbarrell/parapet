import {createRoutes} from './manor-routes.ts'
import {nearestSpan,createSurvey} from './manor-survey.ts'
import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {makeScenario,originalScenario} from './manor-scenario.ts'
import {geography} from './manor-terrain.ts'
import {bankYard,banks} from './manor-bank.ts'
import {createManor} from './manor-sim.ts'
import {survey,traceTerrain} from './manor-enclosure.ts'
import {wallParts} from './manor-wall-parts.ts'

const bend=makeScenario(16,{estate:'woodland',landscape:'bend',water:'east',stage:'manor'})

test('the river never grants free protection over the bridge, on dry land or in existing saves',()=>{
  for(const s of [originalScenario,{...bend,legacyBanks:true},makeScenario(16,{landscape:'forest',water:'dry',estate:'woodland'})]){
    deepEqual(banks(s),[])
    equal(bankYard(s),undefined)
  }
  const [north,south]=banks(bend)
  const {bridgeZ}=geography(bend)
  equal(north.at(-1)!.z,bridgeZ-3)
  equal(south[0].z,bridgeZ+3)
  deepEqual(traceTerrain(bend,[north.at(-1)!,south[0]],false).natural,[])
})

test('both banks shelter an editable enclosure with no timber, gate or breach target on the bend',()=>{
  for(const water of ['west','east']){
    const s={...bend,water}
    const m=createManor(s)
    const stakes=bankYard(s,m.buildings)!
    ok(stakes)
    const {plan,error}=survey(s,m.buildings,stakes)
    equal(error,undefined)
    ok(plan.natural!.length>1)
    const {river,side}=geography(s)
    for(const i of plan.natural!){
      const {x,z}=plan.points[i]
      ok(Math.abs(side*(river(z)-x)-3.35)<.001)
    }
    const length=stakes.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-stakes[i].x,p.z-stakes[i].z),0)
    equal(plan.gates.length,1)
    equal(plan.timber,Math.round(length*58/66))
    equal(m.buildEnclosure(stakes),undefined)
    equal(wallParts(m.queue[0]).length,stakes.length)
  }
})

test('the preset can turn inland around an occupied dock',()=>{
  const s=makeScenario(163,{estate:'crossing',landscape:'bend',water:'east',stage:'manor'})
  const m=createManor(s)
  ok(m.buildings.some(b=>b.kind==='dock'))
  const points=bankYard(s,m.buildings)!
  ok(points)
  equal(survey(s,m.buildings,points).error,undefined)
})

test('manual river ties seal the same yard as the preset and friendly traffic uses its gate',()=>{
  for(const water of ['west','east']){
    const s={...bend,water}
    const m=createManor(s),editor=createSurvey(m)
    editor.riverPlan()
    const plan=editor.result.plan
    const points=structuredClone(editor.draft.points)
    editor.undo()
    ok(!editor.sameRim(points[0],banks(s)[1][0]))
    for(const p of points)equal(editor.click(p,-1,!editor.bankAt(p)),undefined)
    ok(editor.draft.closed)
    deepEqual(editor.result.plan,plan)
    equal(editor.confirm(),undefined)
    m.queue[0].progress=1
    const outside={x:0,z:24},inside={x:0,z:-10}
    deepEqual(createRoutes(s,m.buildings,'sealed')(outside,inside),[])
    const g=plan.gates[0]
    const path=createRoutes(s,m.buildings,'open')(outside,inside)
    ok(nearestSpan([outside,...path],g,false).distance<1.5)
  }
})
