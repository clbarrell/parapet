import {test} from 'node:test'
import {deepEqual,equal,match,ok} from 'node:assert/strict'
import {makeScenario} from './manor-scenario.ts'
import {createManor,footprint} from './manor-sim.ts'
import {geography,steepSite} from './manor-terrain.ts'
import {survey} from './manor-enclosure.ts'

test('foundation survey catches diagonal grades and interior ledges even with level corners',()=>{
  const lot={x:0,z:0},size=footprint('cottage')
  equal(steepSite((x,z)=>.3*x+.3*z,lot,size),false)
  equal(steepSite((x,z)=>.5*x+.5*z,lot,size),true)
  const ledge=(x:number)=>Math.max(0,1-Math.abs(x-.9)*2)
  equal(steepSite(ledge,lot,size),true)
  const shoulder=(x:number)=>Math.max(0,x-2)
  equal(steepSite(shoulder,lot,footprint('wood')),true)
  equal(steepSite(shoulder,lot,footprint('wood',1)),false)
})

test('a cottage needs gentler ground than the palisade on the same estate',()=>{
  const s=makeScenario(9182,{landscape:'valley',estate:'woodland',stage:'manor',threat:'quiet',water:'dry'})
  const m=createManor(s),{height}=geography(s)
  const cliff={x:-24,z:-23},slope={x:-17,z:-27}
  ok(Math.abs(height(slope.x-1,slope.z)-height(slope.x+1,slope.z))>.5)
  equal(m.canPlace('cottage',slope),undefined)
  const before={...m.resources}
  match(m.canPlace('cottage',cliff)??'',/steep/)
  match(m.build('cottage',cliff)??'',/steep/)
  deepEqual(m.resources,before)
  equal(m.queue.length,0)
  equal(survey(s,m.buildings,[{x:cliff.x,z:-24},{x:10,z:-24},{x:10,z:-3},{x:cliff.x,z:-3}]).error,undefined)
})
