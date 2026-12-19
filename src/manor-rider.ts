import * as T from 'three'
import type {Person} from './manor-sim.ts'
import {personScale} from './manor-scale.ts'

export const saddleHeight=1.42-.64*personScale
export const ridingDefaults={seat:0,lean:.12,splay:.62,strideAngle:.53,rise:.09}
const ease=T.MathUtils.smoothstep
type Mount={horse:T.Group,legs:T.Group[]}
type Ground=(x:number,z:number)=>number
const bit=new T.Vector3(),middle=new T.Vector3(),pommel=new T.Vector3()
const strap=new T.Object3D(),up=new T.Vector3(0,1,0),line=new T.Vector3()
function rein(mesh:T.InstancedMesh,index:number,a:T.Vector3,b:T.Vector3){
  strap.position.lerpVectors(a,b,.5)
  line.subVectors(b,a)
  strap.scale.set(.032,line.length()+.014,.032)
  strap.quaternion.setFromUnitVectors(up,line.normalize())
  strap.updateMatrix()
  mesh.setMatrixAt(index,strap.matrix)
}

// The stance hoof travels backwards relative to the body, the returning
// leg tucks at the carpus (or hock on a hind leg). Pose from route distance
// so changing speed, scrubbing a replay and pausing all plant the same feet.
export function poseHorse(mount:Mount,stride:number,moving:boolean,time:number,tune=ridingDefaults,turn?:number,ground?:Ground){
  const {horse,legs}=mount
  const {body,neck,tail,reins,phase:offset=0}=horse.userData
  const phase=stride*.56
  const trot=moving?Math.sin(phase):0
  const pivot=turn===undefined?0:Math.sin(4*Math.PI*turn)
  const bounce=trot*trot*tune.rise
  const suspension=bounce*.48
  const breath=Math.sin(time*1.8+offset)
  body.position.y=suspension
  neck.rotation.set(moving?.052*Math.cos(phase*2):.09+.085*breath,.048*Math.sin(time*1.15+offset),0)
  tail.rotation.set(.04+.055*breath+(moving?.36+.1*trot:0),0,
    (moving?.25*trot:.29*breath*Math.pow(Math.max(0,Math.cos(time*1.1+offset)),4)))
  if(reins){
    for(let i=0;i<2;i++){
      const side=i?1:-1
      bit.set(side*.224,.278,.752).applyQuaternion(neck.quaternion).add(neck.position)
      pommel.set(side*.139,1.605,.275)
      middle.lerpVectors(bit,pommel,.48)
      middle.y-=.065
      middle.x=side*.326
      rein(reins,2*i,bit,middle)
      rein(reins,2*i+1,middle,pommel)
    }
    reins.instanceMatrix.needsUpdate=true
  }
  const c=Math.cos(horse.rotation.y),s=Math.sin(horse.rotation.y)
  for(let i=0;i<legs.length;i++){
    const leg=legs[i],pair=i===1||i===2?-1:1
    const returning=moving?Math.max(0,-pair*Math.cos(phase)):Math.max(0,pair*pivot)
    const swing=pair*(trot*tune.strideAngle+.16*pivot)
    const lift=returning*returning*(moving?.20:.12)
    leg.position.y=.87+suspension
    const knee:T.Group=leg.userData.knee
    const front=i%2===1
    const bend=(front?1:-1)*(.12+.98*returning)
    leg.rotation.x=swing-bend*.5
    knee.rotation.x=bend
    // Keep the hoof level on contact, then roll the toe during recovery.
    leg.userData.hoof.rotation.x=-(swing+bend*.5)+returning*.28
    // Stretch only the leg's local vertical axis. The hock contributes a
    // separate depth offset which rotates with the thigh, outside that scale.
    const length=.405*(1+Math.cos(bend)),depth=.405*Math.sin(bend)
    const down=.81+suspension-lift
    const sin=Math.sin(leg.rotation.x),cos=Math.cos(leg.rotation.x)
    let slope=0
    if(ground){
      const dx=leg.position.x
      const dz=leg.position.z-(down*sin+depth)/cos
      slope=T.MathUtils.clamp(ground(horse.position.x+c*dx+s*dz,horse.position.z+c*dz-s*dx)-horse.position.y,-.15,.15)
    }
    leg.scale.y=(down-slope+depth*sin)/(length*cos)
  }
  return bounce
}

// Root motion comes from the guard's route. The horse remains at its own
// post until the near foot has borne the rider's weight and the far leg clears.
export function ride(model:T.Group,mount:Mount,rider:Pick<Person,'mountProgress'|'scoutStage'|'turnProgress'>,
    stride:number,moving:boolean,tune=ridingDefaults,time=0,ground?:Ground){
  const {mountProgress:progress,scoutStage,turnProgress}=rider
  const {figure,leftArm,rightArm,legs}=model.userData
  const t=progress??1
  const stepping=ease(t,.04,.34)
  const push=ease(t,.19,.58)
  const over=ease(t,.51,.88)
  const settle=ease(t,.75,1)
  const rise=push*(1-settle)
  // Slip the near boot free and soften the landing after the far foot touches down.
  const land=scoutStage==='dismount'?Math.sin(Math.PI*ease(t,0,.23)):0
  const phase=stride*.56
  const trotting=moving&&progress===undefined&&scoutStage!=='turn'
  const trot=trotting?Math.sin(phase):0
  if(progress===undefined){
    mount.horse.position.copy(model.position)
    mount.horse.rotation.y=model.rotation.y
  }
  const bounce=poseHorse(mount,stride,trotting,time,tune,scoutStage==='turn'?turnProgress:undefined,ground)
  const seat=saddleHeight+tune.seat
  // The right leg (+Z-facing figure's -X side) arcs backwards over the croup.
  const sweep=ease(t,.34,.64)*(1-ease(t,.64,.91))
  legs[0].rotation.set(2.02*sweep-.72*over,0,-tune.splay*over)
  legs[1].rotation.set(-1.08*stepping+.36*push-.41*land,0,tune.splay*push)
  const reach=stepping*(1-over)
  figure.rotation.set(tune.lean*settle+.33*reach+.19*land+.064*trot,-1.05*(1-over),.18*reach+.036*trot)
  figure.position.z=-.15*push
  leftArm.rotation.x=(-.62+1.56*push)*reach-.11*trot-.22*bounce
  rightArm.rotation.x=(-.75+1.5*push)*reach-.11*trot-.22*bounce
  model.position.y+=seat*push+.18*rise+bounce-.045*land
}

export const scoutLabels={
  approach:'To stable',mount:'Mounting',outbound:'Scouting',
  return:'Returning',turn:'At stable',dismount:'Dismounting'
}
