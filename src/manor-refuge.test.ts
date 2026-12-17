import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {refuges,refugeAt} from './manor-refuge.ts'
import {createManor,type Building} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {createRoutes} from './manor-routes.ts'
import {contains,wallDistance} from './manor-enclosure.ts'
import {activeYard,activeDivider} from './manor-layers.ts'
import {surveyExtension} from './manor-extension.ts'

const scenario=makeScenario(9182,{estate:'woodland',landscape:'hill'})
const fort=():Building=>({kind:'wall',x:0,z:-9.5,id:'wall',hp:100,progress:1,repairing:false})

test('only a completed intact enclosure adds refuge beyond the hall or keep',()=>{
  const buildings=createManor(scenario).buildings
  const hall=buildings.find(b=>b.kind==='hall')!
  const [indoor]=refuges(buildings)
  equal(indoor.capacity,18)
  ok(indoor.at.z>hall.z+2.2)
  const wall=fort()
  buildings.push(wall)
  const sites=refuges(buildings)
  const yard=refugeAt(sites,hall)!
  ok(yard.capacity>1)
  const routes=createRoutes(scenario,buildings)
  routes.prepare()
  ok(routes.clear(indoor.at.x,indoor.at.z))
  equal(yard.spots!.length,yard.capacity)
  for(const [i,spot] of yard.spots!.entries()){
    equal(refugeAt(sites,spot),yard)
    ok(routes.clear(spot.x,spot.z))
    ok(yard.spots!.slice(0,i).every(q=>Math.hypot(q.x-spot.x,q.z-spot.z)>=1.5))
    ok(Math.hypot(spot.x-indoor.at.x,spot.z-indoor.at.z)>=1.5)
  }
  wall.progress=.99
  equal(refuges(buildings).length,1)
  wall.progress=1;wall.hp=0
  equal(refuges(buildings).length,1)
  buildings.push({...hall,kind:'keep',id:'keep',progress:.92})
  equal(refuges(buildings)[0].capacity,18)
  buildings.at(-1)!.progress=1
  equal(refuges(buildings)[0].capacity,30)
})

test('retained dividers create separate refuges, removal opens a shared yard',()=>{
  const wall=fort(),buildings=[...createManor(scenario).buildings,wall]
  const north=[{x:-6,z:-16},{x:-6,z:-22},{x:6,z:-22},{x:6,z:-16}]
  const south=[{x:-10,z:-3},{x:-10,z:11},{x:6,z:11},{x:10,z:-3}]
  for(const chain of [north,south.reverse()]){
    const {extension,error}=surveyExtension(scenario,buildings,chain)
    ok(extension,error)
    wall.enclosure=extension.outer
    ;(wall.dividers??=[]).push(extension.divider)
  }
  const sites=refuges(buildings)
  equal(sites.length,4)
  deepEqual(refuges(JSON.parse(JSON.stringify(buildings))),sites)
  const at=(z:number)=>refugeAt(sites,{x:0,z})!
  equal(new Set([at(-19).id,at(-6).id,at(1).id]).size,3)
  const before=at(-6).capacity
  // An old save lacks divider conditions. Each intact gate must face out
  // of the restored court even when the survey reversed direction.
  wall.hp=0
  for(const index of [1,0]){
    equal(activeDivider(wall),index)
    const yard=activeYard(wall)!
    equal(activeYard(wall),yard)
    equal(refuges(buildings).length,index+2)
    ok(yard.gates.length)
    for(const g of yard.gates){
      ok(wallDistance([yard.points[g.edge],yard.points[(g.edge+1)%yard.points.length]],g)<1e-5)
      equal(contains(yard.points,{x:g.x+Math.sin(g.angle),z:g.z+Math.cos(g.angle)}),false)
      equal(contains(yard.points,{x:g.x-Math.sin(g.angle),z:g.z-Math.cos(g.angle)}),true)
    }
    wall.dividers![index].hp=0
  }
  equal(activeYard(wall),undefined)
  equal(refuges(buildings).length,1)
  wall.dividers![0].hp=100
  equal(activeDivider(wall),0)
  wall.hp=100
  wall.dividers![1].hp=100
  equal(activeYard(wall),wall.enclosure)
  wall.dividers!.shift()
  const joined=refuges(buildings)
  equal(joined.length,3)
  equal(refugeAt(joined,{x:0,z:-19}),refugeAt(joined,{x:0,z:-6}))
  ok(refugeAt(joined,{x:0,z:-6})!.capacity>before)
})
