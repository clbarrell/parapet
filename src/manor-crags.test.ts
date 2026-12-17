import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {cragGeometry} from './manor-crags.ts'
import {makeScenario} from './manor-scenario.ts'
import {createSurface} from './manor-surface.ts'
import {createManor,type Building} from './manor-sim.ts'

const scene=makeScenario(9182,{estate:'woodland',stage:'fort',landscape:'hill',water:'dry'})

test('hillside detail is deterministic and leaves the playable surface unchanged',()=>{
  const m=createManor(scene)
  const surface=createSurface(scene,m.buildings)
  const ground=surface.geometry.attributes.position.array.slice()
  const a=cragGeometry(scene,surface,m.buildings,[])
  const b=cragGeometry(scene,surface,m.buildings,[])
  ok(a.attributes.position.count>0)
  for(const key of ['position','normal','color']){
    const values=a.attributes[key].array
    ok(values.every(Number.isFinite))
    deepEqual(values,b.attributes[key].array)
  }
  deepEqual(ground,surface.geometry.attributes.position.array)
})

test('a reserved plot clears nearby outcrops without rerolling the other side of the hill',()=>{
  const slope={height:(x:number)=>x*.81,river:()=>1000}
  const plot:Building={kind:'farm',id:'plot',x:13,z:-5,progress:0,hp:100,repairing:false}
  function sample(lots:Building[]){
    const points=cragGeometry(scene,slope,lots,[]).attributes.position
    let near=0
    const far:number[]=[]
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),z=points.getZ(i)
      if(Math.hypot(x-plot.x,z-plot.z)<2)near++
      if(x< -15)far.push(x,points.getY(i),z)
    }
    return {near,far}
  }
  const before=sample([]),after=sample([plot])
  ok(before.near>0)
  equal(after.near,0)
  ok(before.far.length>0)
  deepEqual(before.far,after.far)
})
