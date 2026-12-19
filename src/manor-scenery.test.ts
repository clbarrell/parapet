import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {forestShapes,meadowShapes} from './manor-foliage.ts'
import {riverRibbon} from './manor-river.ts'
import {makeScenario,originalScenario} from './manor-scenario.ts'
import {groundSize} from './manor-surface.ts'
import {geography} from './manor-terrain.ts'

test('the river strip follows both banks of every bend, including the original valley',()=>{
  const crossing=(water:string)=>makeScenario(229,{estate:'crossing',landscape:'bend',water})
  for(const scenario of [originalScenario,crossing('east'),crossing('west')]){
    const {river}=geography(scenario)
    const ribbon=riverRibbon(river)
    const {position,uv}=ribbon.attributes
    // A single pair of faces per half unit carries the current and ripples.
    equal(ribbon.index!.count,groundSize*2*6)
    for(let i=0;i<position.count;i++){
      const offset=position.getX(i)-river(position.getZ(i))
      ok(Math.abs(offset-(uv.getX(i)-.5)*8)<.00001)
      ok(Math.abs(position.getY(i))<.00001)
    }
  }
})

test('shared foliage silhouettes have lit, nondegenerate facets at village scale',()=>{
  for(const shape of Object.values({...forestShapes,...meadowShapes})){
    const {position,normal,color}=shape.attributes
    equal(position.count,color.count)
    ok(color.array.every(c=>c>0&&Number.isFinite(c)))
    for(let i=0;i<normal.count;i++){
      const length=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))
      ok(Math.abs(length-1)<.00001)
    }
  }
  // Each primary silhouette uses a trunk and five crowns or three tiers.
  // The separate horizon meshes are repeated thousands of times per estate.
  const {trunk,bough,crown,skylineFir,fringeFir}=forestShapes
  const tree=trunk.attributes.position.count+Math.max(5*crown.attributes.position.count,3*bough.attributes.position.count)
  ok(tree/3<=250)
  ok(fringeFir.attributes.position.count/3<=36)
  ok(skylineFir.attributes.position.count/3<=16)
})
