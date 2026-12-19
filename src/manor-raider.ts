import {personScale} from './manor-scale.ts'
import type {Enemy} from './manor-sim.ts'
import {Group} from 'three'

// Stable across deaths, changes to the village population, and save/load.
export function raiderGait(id:string){
  let seed=0
  for(const char of id)seed=Math.imul(seed,31)+char.charCodeAt(0)|0
  const variant=Math.imul(seed,0x9e3779b1)>>>0
  const phase=variant/4294967296*Math.PI*2
  return {phase,rate:(3.8+.26*Math.cos(phase))/personScale}
}

const ease=(x:number)=>{
  const t=Math.max(0,Math.min(1,x))
  return t*t*(3-2*t)
}

export function raiderRig(model:Group,id:string){
  const {legs,figure,leftArm,rightArm,head}=model.userData
  const {phase,rate}=raiderGait(id)
  // Pivot at the belt, leaving both boots planted through the chop.
  const waist=new Group()
  waist.position.y=.64
  for(const part of [...figure.children]){
    if(legs.includes(part))continue
    part.position.y-=.64
    waist.add(part)
  }
  figure.add(waist)
  function pose(e:Enemy,time:number,swing:number){
    const rhythm=time*(1.9+.23*Math.cos(phase))+phase
    const breath=Math.sin(rhythm)
    const ready=e.assaultSlot!==undefined&&e.assaultSlot>=3&&!e.fighting&&!e.retreating&&!swing
    const elapsed=time-(e.struckAt??-Infinity)
    const remaining=e.cooldown
    // A longer backswing or a quicker recovery changes the rhythm without
    // moving the damage frame. The previous impact stays fixed during a cut.
    const effort=Math.sin(phase+(e.struckAt??0)*1.7)
    const draw=.42+.085*effort
    const wind=e.fighting&&remaining>0?ease((draw+.21-remaining)/draw):0
    const chop=wind*ease((.2-remaining)/.2)
    const recover=1-ease((elapsed-.06)/(.45+.075*effort))
    const load=wind-chop
    const hit=chop+recover
    const sinceHit=time-(e.hitAt??-Infinity)
    const recoil=ease(sinceHit/.08)*(1-ease((sinceHit-.08)/.28))*(1-hit)
    const lean=-.32*recoil+.035*breath+(e.fighting?.10:ready?.05:0)-.22*load+.32*hit
    waist.rotation.set(lean,.08*breath+.36*load-.32*hit+.13*swing,-.08*load+.045*hit)
    waist.position.z=-.10*recoil
    waist.position.y=.64-.045*load-.025*hit
    rightArm.rotation.set(.06+.09*breath+.34*swing-.92*load+.38*hit,.10*load,.08+.15*load)
    leftArm.rotation.set(-.18-.68*swing-.45*load+.32*hit,0,-.08-.14*load)
    if(ready){
      waist.rotation.y+=.39*Math.sin(rhythm*.68)
      rightArm.rotation.z+=.19+.08*breath
    }
    // Lead the axe with the eyes. Waiting attackers glance along the rank.
    head.rotation.set(-.51*lean+.095*hit-.14*recoil,
      ready?.28*Math.sin(rhythm*.68+.55):-.69*waist.rotation.y,.1*recoil-.046*load)
    if(e.meleeId)rightArm.rotation.y-=.22*hit
    const planted=e.fighting||ready
    legs[0].rotation.x=swing+(planted?-.14:0)
    legs[1].rotation.x=-swing+(planted?.14:0)
  }
  return {phase,rate,pose}
}
