import {Group,MathUtils} from 'three'
import type {Person} from './manor-sim.ts'
import {raiderGait} from './manor-raider.ts'

// Keep the original shoulder coordinates for the workshop's sword-tip probe.
export function guardRig(model:Group,id:string){
  const {legs,figure,leftArm,rightArm,head}=model.userData
  const belt=new Group(),torso=new Group()
  belt.position.y=.64
  torso.position.y=-.64
  for(const child of [...figure.children])if(!legs.includes(child))torso.add(child)
  belt.add(torso)
  figure.add(belt)
  model.userData.belt=belt
  const {phase,rate}=raiderGait(id)
  const ease=MathUtils.smoothstep
  function pose(p:Person,time:number){
    belt.rotation.set(0,0,0)
    belt.position.z=0
    rightArm.rotation.set(rightArm.rotation.x,0,0,'YXZ')
    leftArm.rotation.set(leftArm.rotation.x,0,0)
    const breath=Math.sin(time*3.4+phase)
    if(p.woundedUntil||p.trainingNow)return
    if(!p.meleeId||!p.fighting){
      if(p.mounted)return
      const watching=p.activity==='watching'
      belt.rotation.x=.017*breath
      leftArm.rotation.x-=.106+.033*breath+(watching?.19:0)
      rightArm.rotation.x+=.092+.049*breath
      rightArm.rotation.z=.072*breath
      return
    }
    const age=time-(p.struckAt??-Infinity)
    const effort=Math.sin((p.struckAt??0)*1.4+phase)
    const load=1-ease(p.cooldown,.16,.48+.07*effort)
    const cut=1-ease(p.cooldown,0,.16)
    const strike=cut+1-ease(age,.05,.41+.06*effort)
    const wind=load-cut
    const sinceHit=time-(p.hitAt??-Infinity)
    const recoil=ease(sinceHit,0,.085)*(1-ease(sinceHit,.085,.32))*(1-strike)
    // Brace the shield and roll the sword shoulder through the target.
    // Rotation and weight shift stay above the boots.
    belt.rotation.set(.07+.26*strike-.19*wind-.24*recoil+.035*breath,.18+.31*wind-.24*strike,-.09*wind+.05*strike)
    belt.position.z=.17*strike-.06*wind-.09*recoil
    head.rotation.y=-belt.rotation.y*.7
    head.rotation.x=-belt.rotation.x*.55
    leftArm.rotation.set(-.56-.25*recoil+.18*wind,-.04+.23*recoil,-.10)
    rightArm.rotation.set(.16-1.33*wind+.87*strike+.07*breath*(1-strike),-.36+.58*wind-.62*strike,.12*wind,'YXZ')
    if(p.mounted){
      // Cut down past the neck of the horse and stay in the stirrups.
      belt.rotation.x+=.47*strike
      belt.position.z+=.065*strike
      rightArm.rotation.y+=.3*strike
      head.rotation.x=-belt.rotation.x*.46
    }else{
      legs[0].rotation.x=-.25
      legs[1].rotation.x=.23
    }
  }
  return {phase,rate,pose}
}
