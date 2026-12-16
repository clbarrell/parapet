import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {baseYard,chainDistance,hitsChain,surveyExtension} from './manor-extension.ts'
import {contains,survey} from './manor-enclosure.ts'
import {makeScenario} from './manor-scenario.ts'
import {createManor,type Building} from './manor-sim.ts'

const s=makeScenario(9182,{estate:'woodland',landscape:'hill'})
const wall:Building={kind:'wall',x:0,z:-9.5,id:'wall',hp:100,progress:1,repairing:false}
const buildings=[...createManor(s).buildings,wall]
const north=[{x:-6,z:-16},{x:-6,z:-22},{x:6,z:-22},{x:6,z:-16}]
const south=[{x:-10,z:-3},{x:-10,z:11},{x:6,z:11},{x:10,z:-3}]

test('same-span extension in either direction opens the back of the yard, charging only the new work',()=>{
  for(const chain of [north,[...north].reverse()]){
    const {plan,extension,error,enclosed}=surveyExtension(s,buildings,chain)
    ok(extension,error)
    const {divider,outer}=extension
    equal(enclosed,0)
    deepEqual(plan.points,chain)
    deepEqual(outer.points.slice(0,4),chain)
    deepEqual(divider.points,[chain[0],chain[3]])
    equal(outer.gates[0].z,-3)
    equal(plan.gates[0].z,-22)
    equal(divider.gates[0].z,-16)
    ok(plan.timber<outer.timber && extension.salvage<divider.timber)
    ok(contains(outer.points,{x:0,z:-18}))
    ok(!hitsChain(plan,{x:0,z:-16},{x:1,z:1}))
    equal(chainDistance(plan.points,{x:0,z:-16}),6)
  }
})

test('a southern ward protects one new cottage and keeps the old gatehouse in place',()=>{
  const stone:Building={...wall,kind:'gatehouse',id:'stone',z:-3}
  const {plan,extension,error,enclosed}=surveyExtension(s,[...buildings,stone],south)
  ok(extension,error)
  equal(enclosed,1)
  equal(plan.gates.length,3)
  deepEqual(extension.divider.gates,[{x:0,z:-3,angle:0,edge:0}])
  ok(plan.gates.every(g=>g.edge<plan.points.length-1))
  for(const gate of plan.gates){
    ok(!contains(extension.outer.points,{x:gate.x+Math.sin(gate.angle),z:gate.z+Math.cos(gate.angle)}))
  }
  ok(surveyExtension(s,[...buildings,stone],[{x:-3,z:-3},...south.slice(1)]).error)
})

test('off-road inherited gates and additional manual gates survive a second extension',()=>{
  const yard=survey(s,buildings,baseYard(wall).points,[{x:10,z:-9}]).plan
  const initial=[...buildings.slice(0,-1),{...wall,enclosure:yard}]
  const {extension,error}=surveyExtension(s,initial,north,[{x:2,z:-22}])
  ok(extension,error)
  equal(extension.outer.gates.length,3)
  equal(extension.addition.gates[0].x,2)
  const next=[...buildings.slice(0,-1),{...wall,enclosure:extension.outer,dividers:[extension.divider]}]
  const result=surveyExtension(s,next,south)
  ok(result.extension,result.error)
  equal(result.extension.outer.gates.length,5)
  ok(surveyExtension(s,next,[north[0],{x:-13,z:-20},{x:-10,z:-10}]).error)
})

test('no detached joins, shortcuts through the yard or gates buried by joins',()=>{
  ok(surveyExtension(s,buildings,[{x:0,z:-20},...north.slice(1)]).error)
  ok(surveyExtension(s,buildings,[north[0],{x:0,z:-10},north[3]]).error)
  ok(surveyExtension(s,buildings,[{x:0,z:-3},...south.slice(1)]).error)
})
