import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {Vector3} from 'three'
import {resident} from './architecture.ts'
import {archeryRig,bowDefaults,bowFields,releaseAt} from './manor-archery.ts'

test('live controls move local joints, cheek anchor and flight origin without rebuilding the rig',()=>{
  equal(new Set(bowFields.map(field=>field.key)).size,Object.keys(bowDefaults).length)
  for(const field of bowFields){
    equal(field.initial,bowDefaults[field.key])
    ok(field.min<=field.initial && field.initial<=field.max && field.step>0)
  }
  const model=resident('Archer',0,true,true,true)
  model.position.set(40,15,20)
  model.rotation.y=Math.PI/2
  const tune={...bowDefaults}
  const rig=archeryRig(model,tune)
  const start=rig.releasePoint.clone()
  const {leadShoulder,leadElbow,drawShoulder,drawElbow,grip,nock,tip,releasePoint}=rig
  Object.assign(tune,{gripReach:.78,gripHeight:1.15,drawDistance:.43,cheekHeight:1.25,releaseAt:1.56})
  rig.update(1.7,true,0)
  ok(releasePoint.distanceTo(start)>.01)
  const scrubbed=releasePoint.clone()
  rig.update(tune.releaseAt,true,0)
  ok(tip.distanceTo(scrubbed)<1e-6)
  ok(grip.distanceTo(new Vector3(-.065,1.15,.78))<1e-6)
  ok(Math.abs(nock.y-1.25)<1e-6 && Math.abs(grip.z-nock.z-.62)<1e-6)
  ok(leadShoulder.x>0 && drawShoulder.x<0)
  for(const [at,to] of [[leadShoulder,leadElbow],[leadElbow,grip],[drawShoulder,drawElbow],[drawElbow,rig.drawHand]]){
    ok(Math.abs(at.distanceTo(to)-.332)<1e-6)
  }
})

test('live timing moves the draw and release within the two-second cycle',()=>{
  const tune={...bowDefaults}
  const rig=archeryRig(resident('Archer',0,true,true,true),tune)
  rig.update(.8,true,0)
  const early=rig.grip.z
  tune.drawStart=.66
  tune.drawEnd=1.2
  rig.update(.8,true,0)
  ok(rig.grip.z<early)
  rig.update(1.5,true,0)
  const loose=rig.nock.z
  tune.releaseAt=1.55
  rig.update(1.5,true,0)
  ok(rig.nock.z<loose-.4)
  ok(rig.tip.distanceTo(rig.releasePoint)<1e-6)
})

test('archer extends the bow arm and anchors the string beside the cheek',()=>{
  const model=resident('Archer',0,true,true,true)
  const rig=archeryRig(model)
  rig.update(.55,true,0)
  const brace=rig.grip.z-rig.nock.z
  rig.update(1.25,true,0)
  const lead=new Vector3(.226,1.003,-.017).applyQuaternion(model.userData.figure.quaternion)
  const reach=lead.distanceTo(rig.grip)
  ok(reach>.64 && reach<.664)
  ok(rig.grip.y>lead.y)
  ok(rig.drawHand.distanceTo(new Vector3(-.16,1.22,.16))<.05)
  ok(rig.drawHand.distanceTo(rig.nock)<.06)
  ok(rig.grip.z-rig.nock.z>brace+.4)
  ok(rig.tip.distanceTo(rig.releasePoint)<1e-6)
})

test('bow hand stays up through release, string snaps forward and draw hand follows back',()=>{
  const model=resident('Archer',0,true,true,true)
  const rig=archeryRig(model)
  rig.update(releaseAt,true,0)
  const grip=rig.grip.clone(),hand=rig.drawHand.clone(),nock=rig.nock.clone()
  const yaw=model.userData.figure.rotation.y
  rig.update(1.55,true,0)
  ok(grip.distanceTo(rig.grip)<.001)
  ok(rig.nock.z>nock.z+.4 && rig.drawHand.z<hand.z-.15)
  rig.update(.1,true,0)
  equal(model.userData.figure.rotation.y,yaw)
  rig.update(releaseAt,true,0)
  ok(rig.tip.distanceTo(rig.releasePoint)<1e-6)
  rig.update(0,false,0)
  equal(Math.abs(model.userData.figure.rotation.y),0)
})
