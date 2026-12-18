import * as T from 'three'
import type {Person} from './manor-sim.ts'
import {personScale} from './manor-scale.ts'

export const saddleHeight=1.42-.64*personScale
export const ridingDefaults={seat:0,lean:.12,splay:.62,strideAngle:.53,rise:.09}
const ease=T.MathUtils.smoothstep
type Mount={horse:T.Group,legs:T.Group[]}

// Root motion comes from the guard's route. The horse remains at its own
// post until the near foot has borne the rider's weight and the far leg clears.
export function ride(model:T.Group,mount:Mount,rider:Pick<Person,'mountProgress'|'scoutStage'|'turnProgress'>,
    stride:number,moving:boolean,tune=ridingDefaults){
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
  // Step the horse around its forecourt pivot instead of spinning on planted hooves.
  const pivot=scoutStage==='turn'?Math.sin(4*Math.PI*(turnProgress??0)):0
  const trot=trotting?Math.sin(phase):0
  const bounce=trot*trot*tune.rise
  const seat=saddleHeight+tune.seat
  // The right leg (+Z-facing figure's -X side) arcs backwards over the croup.
  const sweep=ease(t,.34,.64)*(1-ease(t,.64,.91))
  legs[0].rotation.set(2.02*sweep-.28*over,0,-tune.splay*over)
  legs[1].rotation.set(-1.08*stepping+.8*push-.41*land,0,tune.splay*push)
  const reach=stepping*(1-over)
  figure.rotation.set(tune.lean*settle+.33*reach+.19*land+.042*trot,-1.05*(1-over),.18*reach)
  figure.position.z=-.15*push
  leftArm.rotation.x=-.52*reach-.06*trot
  rightArm.rotation.x=-.75*reach-.06*trot
  if(progress===undefined){
    mount.horse.position.copy(model.position)
    mount.horse.position.y+=bounce*.48
    mount.horse.rotation.y=model.rotation.y
    // Diagonal pairs alternate in a two-beat trot.
    mount.legs.forEach((leg,i)=>{
      const pair=i===1||i===2?-1:1
      leg.rotation.x=pair*(trot*tune.strideAngle+.16*pivot)
      // Keep the supporting pair grounded and tuck the returning hooves.
      const tuck=trotting?Math.max(0,-pair*Math.cos(phase))*.18:Math.max(0,pair*pivot)*.13
      leg.scale.y=(1+bounce*.48/.84-tuck)/Math.cos(leg.rotation.x)
    })
  }
  model.position.y+=seat*push+.18*rise+bounce-.045*land
}

export const scoutLabels={
  approach:'To stable',mount:'Mounting',outbound:'Scouting',
  return:'Returning',turn:'At stable',dismount:'Dismounting'
}
