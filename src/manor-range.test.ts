import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,localPoint,type Point} from './manor-sim.ts'
import {firingZ,targetZ} from './manor-range.ts'

for(const turns of [0,1,2,3])test(`archer enters, aims and leaves through the range opening at ${turns*90}°`,()=>{
  const m=createManor(),p=m.people[0]
  const range={kind:'range' as const,id:'range-test',x:12,z:0,hp:100,progress:1,repairing:false,turns}
  m.buildings.push(range)
  const behind=localPoint(range,0,-5),entrance=localPoint(range,0,3)
  const near=(at:Point,radius:number)=>Math.hypot(p.x-at.x,p.z-at.z)<radius
  Object.assign(p,behind)
  equal(m.specialise(p.id,'archer'),undefined)
  let entered=false
  for(let i=0;i<100&&!p.trainingNow;i++){
    equal(p.practice.archer,0)
    m.update(.1)
    if(near(entrance,.9))entered=true
  }
  ok(entered && p.trainingNow)
  ok(near(localPoint(range,0,firingZ),.001))
  deepEqual(p.aim,localPoint(range,0,targetZ))
  const progress=p.practice.archer
  ok(progress>0)
  equal(m.order([p.id],'move',behind),undefined)
  let exited=false
  for(let i=0;i<100&&!near(behind,.1);i++){
    m.update(.1)
    if(near(entrance,.9))exited=true
  }
  ok(exited && near(behind,.1))
  equal(p.practice.archer,progress)
  equal(p.aim,undefined)
})
