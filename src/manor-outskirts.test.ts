import {test} from 'node:test'
import {ok,equal,deepEqual} from 'node:assert/strict'
import {createSurface} from './manor-surface.ts'
import {woodlandLayout} from './manor-woodland.ts'
import {landUse} from './manor-landuse.ts'
import {makeScenario} from './manor-scenario.ts'
import {manorRadius,routeRadius} from './manor-bounds.ts'

test('the full outer village has soil, graded foundations and clearable trees',()=>{
  const s=makeScenario(16,{estate:'woodland',landscape:'forest',water:'dry'})
  const sample=landUse(s)!
  const surface=createSurface(s,[])
  for(const dx of [-1,1])for(const dz of [-1,1]){
    const x=dx*(manorRadius-3),z=dz*(manorRadius-3)
    ok(Object.values(sample(x,z)).every(Number.isFinite))
    surface.fit([{kind:'cottage',x,z,id:x+','+z,hp:100,progress:1,repairing:false}])
    ok(Math.abs(surface.height(x+1,z-1)-surface.height(x,z))<.001)
  }
  const {grove,distant}=woodlandLayout(s)
  ok(grove.some(p=>Math.abs(p.x)>40))
  ok(distant.every(p=>Math.max(Math.abs(p.x),Math.abs(p.z))>routeRadius))
  surface.geometry.dispose()
})

import {connections} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {createManor,type Building} from './manor-sim.ts'
import {survey} from './manor-enclosure.ts'
import {inSight,sightLines} from './manor-visibility.ts'
const estate=makeScenario(16,{estate:'woodland',stage:'manor',landscape:'crossroads',water:'dry',threat:'quiet'})

test('outlying houses reach a road beyond the old village limits on either side',()=>{
  for(const sign of [-1,1]){
    const home={kind:'cottage' as const,x:sign*(manorRadius-2),z:40,progress:1}
    const road={x:sign*40,z:44}
    const spur=connections([home],[road],[],()=>1000).get(home)
    ok(spur)
    deepEqual(spur.points.at(-1),road)
    const route=createRoutes(estate,[])
    deepEqual(route(road,home).at(-1),{x:home.x,z:home.z})
  }
})

test('the outermost wall blocks raiders but leaves room for a patrol past its gate',()=>{
  const r=manorRadius
  const wall:Building={id:'outer',kind:'wall',x:0,z:r,progress:1,hp:100,repairing:false,
    enclosure:{points:[{x:-r,z:-r},{x:r,z:-r},{x:r,z:r},{x:-r,z:r}],
      gates:[{x:0,z:r,angle:0,edge:2}],gold:0,timber:0,work:0}}
  const camp={x:r-2,z:routeRadius+8},inside={x:r-2,z:-10}
  deepEqual(createRoutes(estate,[wall],'sealed')(camp,inside),[])
  const path=createRoutes(estate,[wall],'open')(camp,inside)
  ok(path.some(p=>Math.abs(p.x)<1.5))
  deepEqual(path.at(-1),inside)
})

test('a town circuit leaves space for a working farm outside, with roads still reserved',()=>{
  const m=createManor(estate)
  const field={x:43,z:25}
  const loop=(r:number)=>[{x:-r,z:-r},{x:r,z:-r},{x:r,z:r},{x:-r,z:r}]
  equal(survey(estate,m.buildings,loop(33)).plan.gates.length,4)
  ok(survey(estate,m.buildings,loop(51)).error)
  ok(m.canPlace('farm',{x:46,z:25}))
  equal(m.canPlace('farm',{x:-40,z:-43}),'Leave the road open.')
  equal(m.build('farm',field),undefined)
  const farm=m.queue[0]
  m.update(120)
  equal(farm.progress,1)
  ok(inSight(sightLines(m),field))
  const farmer=m.people.find(p=>p.assignment===farm.id)
  ok(farmer)
  const before=farmer.deliveries??0
  m.update(90)
  ok((farmer.deliveries??0)>before)
  equal(survey(estate,m.buildings,loop(33)).error,undefined)
})
