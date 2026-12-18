import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,localPoint,qualification,type Point} from './manor-sim.ts'
import {stanceZ,dummyX,dummyZ} from './manor-yard.ts'

for(const turns of [0,1,2,3])test(`man-at-arms enters, faces the dummy and leaves through the yard opening at ${turns*90}°`,()=>{
  const m=createManor(),p=m.people[0]
  m.update(150) // Two training turns and a patrol fit between the first two raids.
  const yard={kind:'yard' as const,id:'yard-test',x:12,z:0,hp:100,progress:1,repairing:false,turns}
  m.buildings.push(yard)
  const behind=localPoint(yard,0,-5),entrance=localPoint(yard,0,3)
  const near=(at:Point,radius:number)=>Math.hypot(p.x-at.x,p.z-at.z)<radius
  Object.assign(p,behind)
  equal(m.specialise(p.id,'arms'),undefined)
  let entered=false
  for(let i=0;i<100&&!p.trainingNow;i++){
    equal(p.practice.arms,0)
    m.update(.1)
    if(near(entrance,.9))entered=true
  }
  ok(entered && p.trainingNow)
  ok(near(localPoint(yard,dummyX,stanceZ),.001))
  deepEqual(p.aim,localPoint(yard,dummyX,dummyZ))
  m.update(30)
  equal(p.practice.arms,qualification)
  ok(!p.trainingNow)
  m.update(30)
  for(let i=0;i<150&&!p.trainingNow;i++)m.update(.1)
  ok(p.trainingNow)
  ok(near(localPoint(yard,-dummyX,stanceZ),.001))
  deepEqual(p.aim,localPoint(yard,-dummyX,dummyZ))
  const progress=p.practice.arms
  ok(progress>qualification)
  equal(m.order([p.id],'move',behind),undefined)
  let exited=false
  for(let i=0;i<100&&!near(behind,.1);i++){
    m.update(.1)
    if(near(entrance,.9))exited=true
  }
  ok(exited && near(behind,.1))
  equal(p.practice.arms,progress)
  equal(p.aim,undefined)
})
