import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {reliefDrill} from './manor-drill.ts'
import {recordClip} from './manor-workshop-clip.ts'
import {guardRig} from './manor-melee.ts'
import {resident} from './architecture.ts'
import {personScale} from './manor-scale.ts'
import {swordTip} from './manor-sword.ts'
import {saddleHeight} from './manor-rider.ts'
import {foldLegs} from './manor-stride.ts'
import {Vector3} from 'three'

test('a guard catches and strikes a fleeing raider even as the target moves',()=>{
  for(const step of [1/30,.1]){
    const {sim}=reliefDrill()
    sim.enemies.splice(1)
    const guard=sim.people.find(p=>p.job==='guard')!,enemy=sim.enemies[0]
    Object.assign(guard,{x:-4,z:26})
    Object.assign(enemy,{x:-4,z:26.99,retreating:true,exit:{x:-4,z:61}})
    equal(sim.order([guard.id],'attack',enemy),undefined)
    for(let i=0;i<2/step;i++)sim.update(step)
    ok(enemy.hp<100)
    equal(guard.struckAt,enemy.hitAt)
  }
})

test('a skirmish cut reaches the torso on the damage frame and resets on regroup',()=>{
  const {sim,seek,poses}=recordClip('melee','isolated')
  seek(poses.find(p=>p.name==='Strike')!.time)
  const p=sim.people.find(p=>Math.abs(p.struckAt!-sim.time)<.001)!
  const e=sim.enemies.find(e=>e.id===p.meleeId)!
  equal(e.hitAt,p.struckAt)
  const model=resident('Swordsman',0,true,true)
  model.scale.setScalar(personScale)
  model.position.set(p.x,0,p.z)
  model.rotation.y=p.facing!
  const rig=guardRig(model,p.id)
  rig.pose(p,sim.time)
  model.updateMatrixWorld()
  const tip=swordTip(model,new Vector3())
  ok(Math.hypot(tip.x-e.x,tip.z-e.z)<.27)
  ok(tip.y>.5&&tip.y<1.2)
  seek(poses.at(-1)!.time)
  rig.pose(sim.people.find(q=>q.id===p.id)!,sim.time)
  equal(model.userData.rightArm.rotation.y,0)
})

test('a mounted cut reaches the wider melee gap without pulling boots off the stirrups',()=>{
  const {sim,seek,poses}=recordClip('melee','isolated')
  seek(poses.find(p=>p.name==='Strike')!.time)
  const p={...sim.people.find(p=>Math.abs(p.struckAt!-sim.time)<.001)!,mounted:true}
  const model=resident('Swordsman',0,true,true,false,{mounted:true})
  model.scale.setScalar(personScale)
  model.position.y=saddleHeight
  const rig=guardRig(model,p.id)
  const {legs}=model.userData
  legs[0].rotation.set(-.57,0,-.62)
  legs[1].rotation.set(-.57,0,.62)
  foldLegs(legs,.59,1)
  const before=legs[0].userData.boot.getWorldPosition(new Vector3())
  rig.pose(p,sim.time)
  model.updateMatrixWorld()
  const tip=swordTip(model,new Vector3())
  ok(Math.hypot(tip.x,tip.z-1.5)<.23)
  ok(tip.y>.8&&tip.y<1.33)
  ok(Math.abs(before.x)>.46)
  ok(before.distanceTo(legs[0].userData.boot.getWorldPosition(new Vector3()))<.001)
})
