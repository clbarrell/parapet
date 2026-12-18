import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {connections,entrance,treeOnPlot} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {originalScenario} from './manor-scenario.ts'
import {canRotate,type Building} from './manor-sim.ts'

const hall:Building={kind:'hall',id:'hall',x:0,z:-10,hp:100,progress:1,repairing:false}
const keep:Building={...hall,kind:'keep',id:'keep',x:-15,z:-14}
const lane=Array.from({length:121},(_,i)=>({x:0,z:i/4-6}))

test('separate hall and keep connect to the lane from their own doors',()=>{
  equal(canRotate('keep'),false)
  const paths=connections([hall,keep],lane,[],()=>30)
  ok(paths.has(hall))
  const path=paths.get(keep)!.points
  equal(path[0].x,keep.x)
  ok(Math.abs(path[0].z-keep.z-2.79)<.001)
  equal(path.at(-1)!.x,0)
  ok(treeOnPlot(keep,keep.x+4,keep.z+3))
  ok(!treeOnPlot(keep,keep.x+8,keep.z))
})

test('both inherited and freestanding keeps block the main body and turrets but leave a clear approach',()=>{
  for(const site of [keep,{...keep,x:0,z:-10}]){
    const plots=site===keep?[hall,site]:[site]
    ok(connections(plots,lane,[],()=>30).has(site))
    const [,door]=entrance(site,0)!
    for(const mode of ['village','open','sealed'] as const){
      const route=createRoutes(originalScenario,plots,mode)
      const waypoints=route({x:site.x,z:site.z-6},door)
      ok(waypoints.length)
      ok(waypoints.some(p=>Math.abs(p.x-site.x)>=3.5))
      ok(route.clear(door.x,door.z))
      ok(!route.clear(site.x,site.z))
      for(const sign of [-1,1])ok(!route.clear(site.x+4*sign,site.z+2))
    }
  }
})
