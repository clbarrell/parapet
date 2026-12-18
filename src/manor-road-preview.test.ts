import {test} from 'node:test'
import {deepEqual,equal} from 'node:assert/strict'
import {roadPreview,survey} from './manor-enclosure.ts'
import {makeScenario} from './manor-scenario.ts'

const dry=makeScenario(8,{landscape:'crossroads',estate:'woodland',water:'dry'})

test('an open wall only marks gates on spans already drawn',()=>{
  const open=[{x:-4,z:-5},{x:-4,z:-1},{x:4,z:-1},{x:4,z:-5}]
  const preview=roadPreview(dry,open,[],false)
  deepEqual(preview.issues,[])
  deepEqual(preview.gates.map(g=>g.edge),[1])
  for(const loop of [open,[...open].reverse()]){
    const closed=roadPreview(dry,loop,[],true)
    equal(closed.gates.length,2)
    deepEqual(closed.gates,survey(dry,[],loop).plan.gates)
  }
})

test('the preview identifies both cramped crossings while the survey keeps its first error',()=>{
  const points=[{x:-1,z:-5},{x:4,z:-5},{x:4,z:-1},{x:-1,z:-1}]
  const {gates,issues}=roadPreview(dry,points,[],false)
  deepEqual(gates,[])
  deepEqual(issues.map(issue=>issue.at),[{x:0,z:-5},{x:0,z:-1}])
  const result=survey(dry,[],points)
  equal(result.error,issues[0].reason)
  deepEqual(result.errorAt,issues[0].at)
})
