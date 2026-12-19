import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {Vector3} from 'three'
import {resident} from './architecture.ts'
import {poseHorse,ride,saddleHeight} from './manor-rider.ts'
import {stableHorse} from './manor-world.ts'

test('scout turns with alternating steps, then leaves the horse planted through dismount',()=>{
  const model=resident('Rider',0,true,true)
  const mount=stableHorse(0)
  model.position.set(12,2,24)
  model.rotation.y=.8
  ride(model,mount,{scoutStage:'turn',turnProgress:.125},0,false)
  equal(mount.horse.rotation.y,.8)
  const clearance=mount.legs.map(leg=>leg.userData.hoof.getWorldPosition(new Vector3()).y)
  ok(clearance[0]>clearance[1]+.1)
  ok(clearance[3]>clearance[2]+.1)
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

test('trot plants the weight-bearing diagonal on a slope and clears the other two hooves',()=>{
  const mount=stableHorse(1)
  const ground=(x:number,z:number)=>.06*x+.08*z
  mount.horse.rotation.y=.75
  const foot=new Vector3()
  for(let i=0;i<48;i++){
    const phase=i*Math.PI/24
    poseHorse(mount,phase/.56,true,i/30,undefined,undefined,ground)
    mount.legs.forEach((leg,j)=>{
      leg.userData.hoof.getWorldPosition(foot)
      const lift=foot.y-.06-ground(foot.x,foot.z)
      const air=Math.max(0,(j===0||j===3?-1:1)*Math.cos(phase))
      ok(Math.abs(lift-.2*air*air)<.012,`hoof ${j}, step ${i}, lift ${lift}`)
    })
  }
})
