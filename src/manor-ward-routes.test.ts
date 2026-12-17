import {approachGates} from './manor-layers.ts'
import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {createRoutes} from './manor-routes.ts'
import {originalScenario} from './manor-scenario.ts'
import type {Building} from './manor-sim.ts'
import type {Enclosure} from './manor-enclosure.ts'

function crosswall(z:number):Enclosure{
  return {points:[{x:10,z},{x:-10,z}],gates:[{x:0,z,edge:0,angle:0}],timber:10,gold:0,work:10}
}

test('each breach opens only the lost yard and repairs seal it again on the same routing grid',()=>{
  const inner=crosswall(-3),middle=crosswall(3),outer=crosswall(9)
  outer.points.push({x:-10,z:3},{x:-10,z:-3},{x:-10,z:-16},{x:10,z:-16},{x:10,z:-3},{x:10,z:3})
  outer.gates.push({x:0,z:-16,edge:4,angle:Math.PI})
  const wall:Building={kind:'wall',id:'wall',hp:100,progress:1,repairing:false,
    x:0,z:9,enclosure:outer,dividers:[inner,middle]}
  const sealed=createRoutes(originalScenario,[wall],'sealed')
  const civilian=createRoutes(originalScenario,[wall])
  const watch=createRoutes(originalScenario,[wall],'open')
  const outside={x:0,z:12},home={x:0,z:-8}
  function check(outer:boolean,middle:boolean,inner:boolean){
    for(const [z,allowed] of [[6,outer],[0,middle],[-8,inner]] as const){
      equal(sealed(outside,{x:0,z}).length>0,allowed,'access to z='+z)
    }
    // A shared back gate remains part of the surviving perimeter.
    equal(sealed.clear(0,-16),inner)
    ok(civilian(outside,home).length)
    ok(watch(outside,home).length)
    for(const route of [sealed,watch,civilian]){
      for(const z of [9,3,-3])equal(route.clear(5,z),false)
    }
  }
  equal(approachGates(wall).length,1)
  equal(approachGates(wall)[0].z,9)
  check(false,false,false)
  wall.hp=0
  equal(approachGates(wall)[0].z,3)
  check(true,false,false)
  middle.hp=0
  check(true,true,false)
  inner.hp=0
  check(true,true,true)
  inner.hp=100
  check(true,true,false)
  wall.hp=100
  equal(approachGates(wall).length,1)
  equal(approachGates(wall)[0].z,9)
  check(false,false,false)
})
