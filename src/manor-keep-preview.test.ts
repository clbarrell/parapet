import {test} from 'node:test'
import {deepEqual,equal,match,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {keepForecast,keepProtection} from './manor-keep-preview.ts'

for(const replace of [true,false])test('keep shelter forecast matches '+(replace?'replacement':'independent construction'),()=>{
  const m=createManor(makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  Object.assign(m.resources,{food:1500,timber:1500,gold:1500,stone:1500})
  m.snapshot().upcoming.at=2700
  const site=replace?{x:0,z:-10}:{x:0,z:-31}
  if(!replace)equal(keepProtection(m,site).secure,false)
  equal(m.extendWall([{x:-10,z:-16},{x:-10,z:-40},{x:10,z:-40},{x:10,z:-16}]),undefined)
  m.update(230)
  const capacity=()=>m.refuges.reduce((n,r)=>n+r.capacity,0)
  const now=capacity()
  const before=JSON.stringify(m.snapshot())
  const status=keepProtection(m,site)
  ok(status.secure)
  match(status.text,/Charter on completion/)
  const forecast=keepForecast(m)({site,replace})
  equal(JSON.stringify(m.snapshot()),before)
  equal(m.build('keep',replace?undefined:site),undefined)
  const during=capacity()
  m.update(300)
  const after=capacity()
  deepEqual(forecast,{now,during,after})
})
