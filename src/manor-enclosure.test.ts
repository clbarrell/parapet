import {manorRoads} from './manor-roads.ts'
import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {contains,hitsWall,survey,wallDistance} from './manor-enclosure.ts'
import {createManor} from './manor-sim.ts'
import {makeScenario,originalScenario,landscapes,estates} from './manor-scenario.ts'

const yard=[{x:-10,z:-16},{x:10,z:-16},{x:10,z:-3},{x:-10,z:-3}]
const dry=makeScenario(8,{landscape:'crossroads',estate:'woodland',water:'dry'})
const buildings=createManor(dry).buildings

test('the old hall yard fits across estates and landscapes at its original price',()=>{
  const variants=landscapes.flatMap(l=>estates.map(e=>makeScenario(9182,{landscape:l.id,estate:e.id})))
  for(const s of [originalScenario,...variants]){
    const {plan,error,enclosed}=survey(s,createManor(s).buildings,yard)
    equal(error,undefined,s.estate+' '+s.landscape)
    ok(enclosed>=2)
    deepEqual([plan.timber,plan.gold,plan.work],[58,12,205])
    equal(plan.gates.length,1)
    ok(Math.abs(plan.gates[0].x)<.02)
    equal(plan.gates[0].z,-3)
  }
})

test('road gates face outwards in either winding and extra gates snap to the closest span',()=>{
  const core=buildings.filter(b=>b.kind==='hall'||b.kind==='store')
  const expanded=yard.map(p=>p.z===-3?{...p,z:14}:p)
  for(const points of [expanded,[...expanded].reverse()]){
    const {plan,error}=survey(dry,core,points,[{x:2,z:-15}])
    equal(error,undefined)
    equal(plan.gates.length,4)
    equal(plan.gates[0].z,14)
    equal(plan.gates[3].x,2)
    equal(plan.gates[3].z,-16)
    for(const gate of plan.gates){
      const dx=Math.sin(gate.angle),dz=Math.cos(gate.angle)
      ok(!contains(points,{x:gate.x+dx,z:gate.z+dz}))
      ok(contains(points,{x:gate.x-dx,z:gate.z-dz}))
      ok(wallDistance(points,gate)<1e-6)
    }
  }
})

test('invalid loops, submerged spans, cramped gates and occupied lots fail before building',()=>{
  const wet=makeScenario(8,{estate:'woodland',landscape:'bend',water:'east'})
  ok(survey(wet,[],yard.map(p=>p.x>0?{...p,x:29}:p)).error)
  ok(survey(dry,buildings,[yard[0],yard[2],yard[1],yard[3]]).error)
  ok(survey(dry,buildings,yard.map(p=>({...p,x:p.x-5}))).error)
  ok(survey(dry,buildings,yard,[{x:1,z:-3}]).error)
  ok(survey(dry,buildings,yard,[{x:-10,z:-16}]).error)
  ok(survey(dry,buildings,yard.map(p=>p.z===-3?{...p,z:14}:p)).error)
})

test('a building pad may sit on either side but cannot straddle the fence or block a gate',()=>{
  const {plan}=survey(dry,buildings,yard)
  const size={x:1.5,z:1.5}
  ok(hitsWall(plan,{x:9,z:-10},size))
  ok(hitsWall(plan,{x:0,z:-.5},size))
  ok(!hitsWall(plan,{x:7,z:-10},size))
  ok(!hitsWall(plan,{x:13,z:-10},size))
})

test('the survey marks the exact crossing, offending pad or gate on the ground',()=>{
  const crossed=[{x:-10,z:-16},{x:10,z:4},{x:-10,z:4},{x:10,z:-16}]
  deepEqual(survey(dry,buildings,crossed).errorAt,{x:0,z:-6})
  deepEqual(survey(dry,buildings,yard,[{x:1,z:-2}]).errorAt,{x:1,z:-3})
  deepEqual(survey(dry,buildings,yard.map(p=>({...p,x:p.x-5}))).errorAt,{x:6,z:-8})
  deepEqual(survey(dry,buildings,yard.map(p=>p.z===-3?{...p,z:5}:p)).errorAt,{x:2.45,z:5})
})

test('a crossing on an exact road sample produces one gate in either winding',()=>{
  const p=manorRoads(dry)[0].line.find(p=>p.z>=-3)!
  const points=yard.map(s=>s.z===-3?{...s,z:p.z}:s)
  for(const loop of [points,[...points].reverse()]){
    const {plan,error}=survey(dry,buildings,loop)
    equal(error,undefined)
    equal(plan.gates.length,1)
    equal(plan.gates[0].x,p.x)
    equal(plan.gates[0].z,p.z)
  }
})
