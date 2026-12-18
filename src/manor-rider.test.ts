import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {Group} from 'three'
import {resident} from './architecture.ts'
import {ride,saddleHeight} from './manor-rider.ts'

test('scout turns with alternating steps, then leaves the horse planted through dismount',()=>{
  const model=resident('Rider',0,true,true)
  const mount={horse:new Group(),legs:Array.from({length:4},()=>new Group())}
  model.position.set(12,2,24)
  model.rotation.y=.8
  ride(model,mount,{scoutStage:'turn',turnProgress:.125},0,false)
  equal(mount.horse.rotation.y,.8)
  ok(mount.legs[0].scale.y<mount.legs[1].scale.y)
  model.position.y=2
  model.rotation.y=0
  ride(model,mount,{scoutStage:'turn',turnProgress:1},0,false)
  equal(model.position.y,2+saddleHeight)
  for(const mountProgress of [1,.75,.52,.25,.1,0]){
    model.position.set(12+.68*(1-mountProgress),2,24)
    ride(model,mount,{scoutStage:'dismount',mountProgress},3,true)
    equal(mount.horse.position.x,12)
    equal(mount.horse.position.y,2)
    equal(mount.horse.rotation.y,0)
    if(mountProgress===1)equal(model.position.y,2+saddleHeight)
    if(mountProgress===.75)ok(model.position.y>2+saddleHeight)
  }
  equal(model.position.y,2)
  equal(model.userData.legs[0].rotation.x,0)
})
