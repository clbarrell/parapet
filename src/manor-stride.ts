import {Group,MathUtils} from 'three'

// Local units, before personScale. The hips settle between steps. This
// leaves enough reach for the front heel and the trailing toe to meet the
// same floor rather than lifting the whole figure at full extension.
export const strideDrop=(swing:number)=>-.1*(swing/.52)**2

export function placeBoots(legs:Group[],stride:number,walking:boolean,drop:number,brace=false,
    model?:Group,height?:(x:number,z:number)=>number){
  const useSlope=walking&&height!==undefined&&model!==undefined
  const s=useSlope?Math.sin(model.rotation.y):0,c=useSlope?Math.cos(model.rotation.y):1
  for(let i=0;i<2;i++){
    const leg=legs[i]
    const {shin,boot,hipX}=leg.userData
    leg.position.x=hipX
    leg.scale.y=1
    const side=i?-1:1
    const pass=walking?Math.max(0,-side*Math.cos(stride)):0
    const toe=pass*pass
    const forward=walking?-.31*side*Math.sin(stride):brace?-.55*leg.rotation.x:.022
    let nominal=.556+drop-.135*toe
    let pitch=0,roll=0
    if(useSlope){
      // Two probes along each boot plus the ground under the hips give
      // a small support plane. Limit the reach at terrace and cliff edges.
      const across=hipX+shin.position.x+boot.position.x
      const scale=model.scale.y
      const x=model.position.x+scale*(c*across+s*forward)
      const z=model.position.z+scale*(c*forward-s*across)
      const r=.11*scale
      const heel=height(x-s*r,z-c*r),tip=height(x+s*r,z+c*r)
      const rise=((heel+tip)*.5-model.position.y)/scale+drop
      const along=MathUtils.clamp((tip-heel)/(2*r),-.48,.48)
      const cross=MathUtils.clamp((rise-forward*along)/across,-.38,.38)
      pitch=-Math.atan(along)
      roll=Math.atan(cross*Math.cos(pitch))
      nominal-=MathUtils.clamp(rise,-.125,.125)+.084*(Math.hypot(1,along,cross)-1)
    }
    // Intersect the thigh and shin lengths, keeping the knee forward.
    // The initial model-space limb has a slight natural bend.
    const a=shin.position,b=boot.position
    const upper=Math.hypot(a.y,a.z),lower=Math.hypot(b.y,b.z)
    // The belt conceals a small drop at the hip on the braced side.
    // Keep a wide stance from pulling the sole off the ground.
    const down=brace||useSlope?Math.min(nominal,Math.sqrt(Math.max(0,(upper+lower)**2-forward**2))):nominal
    leg.position.y=.64+down-nominal
    const reach=Math.hypot(forward,down)
    const axis=Math.atan2(forward,down)
    const bend=Math.acos(MathUtils.clamp((upper*upper+reach*reach-lower*lower)/(2*upper*reach),-1,1))
    const knee=Math.acos(MathUtils.clamp((upper*upper+lower*lower-reach*reach)/(2*upper*lower),-1,1))
    const top=Math.atan2(a.z,-a.y),bottom=Math.atan2(b.z,-b.y)
    leg.rotation.x=top-axis-bend
    shin.rotation.x=Math.PI-knee-top+bottom
    boot.rotation.set(-leg.rotation.x-shin.rotation.x+.39*toe+pitch,0,roll)
  }
}

export function foldLegs(legs:Group[],bend:number,saddle=0){
  for(const leg of legs){
    // Open the hips over the width of the saddle, bringing both boots
    // onto the stirrups outside the blanket as the rider settles.
    const {hipX}=leg.userData
    leg.position.y=.64
    leg.position.x=hipX+Math.sign(hipX)*.116*saddle
    leg.scale.y=1+.12*saddle
    leg.userData.shin.rotation.x=bend
    leg.userData.boot.rotation.x=-bend*.5
    leg.userData.boot.rotation.z=-leg.rotation.z*saddle
  }
}
