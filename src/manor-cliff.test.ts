import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {barriers,rimZ} from './manor-barriers.ts'
import {cliffYard,survey} from './manor-enclosure.ts'
import {createRoutes} from './manor-routes.ts'
import {wallParts} from './manor-wall-parts.ts'
import {wardGraph} from './manor-layers.ts'
import {surveyExtension} from './manor-extension.ts'

const s=makeScenario(9182,{estate:'woodland',landscape:'hill',stage:'manor',threat:'quiet'})
const below={x:0,z:-32},above={x:0,z:-22}

test('even before founding a yard, foot traffic must round the end of the escarpment',()=>{
  for(const mode of ['open','sealed','village'] as const){
    const route=createRoutes(s,[],mode)
    ok(route(below,above).some(p=>Math.abs(p.x)>11.5),mode)
    equal(route.clear(0,rimZ(barriers(s)[0],0)-1),false)
  }
})

test('the cliff closes a working yard without logs, gates or damageable spans on the drop',()=>{
  const m=createManor(s)
  const stakes=cliffYard(s,m.buildings)!
  const {plan,error}=survey(s,m.buildings,stakes)
  equal(error,undefined)
  const metres=stakes.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-stakes[i].x,p.z-stakes[i].z),0)
  equal(plan.timber,Math.round(metres*58/66))
  equal(plan.work,Math.round(metres*205/66))
  equal(plan.natural?.length,5)
  ok(survey(s,m.buildings,stakes,[{x:0,z:rimZ(barriers(s)[0],0)}]).error)
  const before=m.resources.timber
  equal(m.buildEnclosure(stakes),undefined)
  equal(m.resources.timber,before-plan.timber)
  m.update(147)
  const restored=createManor(s)
  restored.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const wall=restored.buildings.find(b=>b.kind==='wall')!
  equal(wall.progress,1)
  deepEqual(wall.enclosure?.natural,plan.natural)
  equal(wallParts(wall).length,4)
  const graph=wardGraph(wall)
  ok(graph.route(below,above).length)
  ok(graph.segments.every(p=>!plan.natural!.includes(p.edge)))
  deepEqual(createRoutes(s,restored.buildings,'sealed')(below,above),[])
  ok(createRoutes(s,restored.buildings,'open')(below,above).some(p=>p.z>=-3.5))
  restored.recall()
  restored.update(25)
  ok(restored.people.some(p=>p.sheltered))
  const extension=surveyExtension(s,restored.buildings,[stakes[1],{x:-10,z:7},{x:10,z:7},stakes[2]])
  ok(extension.extension,extension.error)
  equal(extension.extension.outer.natural?.length,5)
})

test('an existing timber yard can grow up to the cliff',()=>{
  const fort=makeScenario(9182,{estate:'woodland',landscape:'hill',stage:'fort'})
  const m=createManor(fort)
  const [rim]=barriers(fort)
  const chain=[{x:-2,z:-16},{x:-2,z:rimZ(rim,-2)},{x:7,z:rimZ(rim,7)},{x:7,z:-16}]
  const result=surveyExtension(fort,m.buildings,chain)
  ok(result.extension,result.error)
  equal(result.extension.addition.natural?.length,2)
  equal(result.extension.outer.natural?.length,2)
  ok(result.plan.gates.every(g=>!result.plan.natural!.includes(g.edge)))
})
