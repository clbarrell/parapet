import * as T from 'three'

export const swordDefaults={
  windUp:1.48, strikePitch:1.05, strikeYaw:-1.04, lunge:.25, shieldLift:.46,
  impactTime:.9, recoil:.23
}
type Tune=typeof swordDefaults

function field(key:keyof Tune,label:string,min:number,max:number,group='Sword arm'){
  return {key,label,group,min,max,step:.01,initial:swordDefaults[key]}
}
export const swordFields=[
  field('windUp','Wind-up (rad)',.3,2),
  field('strikePitch','Strike pitch (rad)',.1,1.7),
  field('strikeYaw','Strike yaw (rad)',-1.65,-.25),
  field('lunge','Lunge',0,.4,'Stance'),
  field('shieldLift','Shield lift (rad)',0,1,'Stance'),
  field('impactTime','Strike time (s)',.72,1.15,'Timing & response'),
  field('recoil','Dummy recoil (rad)',0,.55,'Timing & response'),
]

const rotation=new T.Euler()
const tip=new T.Vector3()
const local=new T.Vector3(),scale=new T.Vector3()

export function swordTip(model:T.Group,out:T.Vector3){
  const arm=model.userData.rightArm
  return out.copy(model.userData.bladeTip).sub(arm.position).applyMatrix4(arm.matrixWorld)
}

// Measure the padded torso independently of the timber stand and helmet.
// A negative distance means the point has entered the straw.
export function swordContact(point:T.Vector3,dummy:T.Group){
  dummy.worldToLocal(local.copy(point))
  const m=dummy.matrixWorld
  const radial=(Math.hypot(local.x,local.z)-.33)*scale.setFromMatrixColumn(m,0).length()
  const vertical=(Math.abs(local.y-.86)-.435)*scale.setFromMatrixColumn(m,1).length()
  return Math.min(Math.max(radial,vertical),0)+Math.hypot(Math.max(radial,0),Math.max(vertical,0))
}

function pose(beat:number,tune:Tune){
  const ease=T.MathUtils.smoothstep
  const wind=ease(beat,.12,.64)
  const cut=ease(beat,.64,tune.impactTime)
  const recover=ease(beat,tune.impactTime+.07,1.48)
  const lunge=cut-recover
  const raised=wind-cut
  rotation.set(-tune.windUp*raised+tune.strikePitch*lunge,.28*raised+tune.strikeYaw*lunge,0,'YXZ')
  return {lunge,guard:wind-recover}
}

// Evaluate a timeline sample without changing the displayed arm or figure.
export function sampleSwordTip(model:T.Group,beat:number,tune:Tune,out:T.Vector3){
  const {lunge}=pose(beat,tune)
  const shoulder=model.userData.rightArm.position
  out.copy(model.userData.bladeTip).sub(shoulder).applyEuler(rotation).add(shoulder)
  out.z+=tune.lunge*lunge
  return out.applyMatrix4(model.matrixWorld)
}

export function swordDrill(model:T.Group,beat:number,dummies:T.Group[],side:number,tune=swordDefaults){
  const {leftArm,rightArm,figure,legs,belt,head}=model.userData
  const {lunge,guard}=pose(beat,tune)
  leftArm.rotation.set(-tune.shieldLift*guard,.114*guard,-.097*guard)
  rightArm.rotation.copy(rotation)
  head.rotation.set(.045*guard,-.12*(guard-lunge)+.048*lunge,.055*guard)
  // Drive forward from a planted rear boot. The upper body carries most
  // of the lunge, leaving the hips centred between the two feet.
  if(belt)belt.position.z=.8*tune.lunge*lunge
  figure.position.z=(belt?.2:1)*tune.lunge*lunge
  legs[0].rotation.x=-.27*lunge
  legs[1].rotation.x=.09*lunge

  // Recompute contact from the neutral target, even while scrubbing backwards.
  const dummy=dummies[side>0?1:0]
  dummy.rotation.x=0
  const age=beat-tune.impactTime
  if(age<=0)return
  model.updateWorldMatrix(true,false)
  sampleSwordTip(model,tune.impactTime,tune,tip)
  if(swordContact(tip,dummy)<=0)dummy.rotation.x=-tune.recoil*Math.sin(age*16)*Math.exp(-age*6)
}
