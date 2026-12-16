import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Cargo } from './manor-life.ts'
import type { Person } from './manor-sim.ts'

type Prop = Cargo|'mallet'
const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
const shapes=new Map<Prop,T.BufferGeometry>()

// One shared, vertex-coloured mesh per type of load. The origin is the
// point between the hands, so the same pose supports crates and baskets.
function shape(kind:Prop){
  const existing=shapes.get(kind)
  if(existing)return existing
  const parts:T.BufferGeometry[]=[]
  function part(g:T.BufferGeometry,hex:number,x:number,y:number,z:number){
    const geo=g.index?g.toNonIndexed():g
    const color=new T.Color(hex)
    const tint=new T.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
    for(let i=0;i<tint.count;i++)tint.setXYZ(i,color.r,color.g,color.b)
    geo.setAttribute('color',tint)
    geo.deleteAttribute('uv')
    parts.push(geo.translate(x,y,z))
  }
  const box=(color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>
    part(new T.BoxGeometry(w,h,d),color,x,y,z)
  const oak=0x8b4f29, rope=0xe0ba79
  if(kind==='mallet'){
    box(oak,0,.095,0,.054,.43,.054)
    box(0xc58d53,0,.28,0,.145,.145,.27)
    box(0x614434,0,.28,0,.15,.15,.075)
  }else if(kind==='timber'){
    for(const [y,z] of [[0,-.09],[0,.09],[.14,0]]){
      part(new T.CylinderGeometry(.088,.088,.99,8).rotateZ(Math.PI/2),oak,0,y,z)
      for(const side of [-1,1]){
        part(new T.CylinderGeometry(.076,.076,.011,8).rotateZ(Math.PI/2),rope,side*.495,y,z)
      }
    }
    for(const x of [-.2,.2])part(new T.TorusGeometry(.18,.02,4,10).rotateY(Math.PI/2),rope,x,.05,0)
  }else if(kind==='goods'){
    box(0xbc5650,0,.04,0,.56,.33,.38)
    box(rope,0,.04,0,.063,.34,.39)
    box(rope,0,.04,0,.57,.34,.063)
  }else if(kind==='stone'){
    box(oak,0,-.065,0,.64,.065,.4)
    for(const side of [-1,1])box(0x868687,side*.142,.057,0,.27,.18,.34)
    box(0xbcb6a7,0,.218,0,.44,.14,.28)
  }else{
    part(new T.CylinderGeometry(.32,.23,.26,10).scale(1,1,.71),0xc58d44,0,.01,0)
    for(const [r,y] of [[.318,.137],[.265,-.04]]){
      part(new T.TorusGeometry(r,.022,4,10).rotateX(Math.PI/2).scale(1,1,.71),oak,0,y,0)
    }
    if(kind==='food'){
      for(const [x,y,z,c] of [[-.15,.16,.02,0xf1ba3d],[.03,.16,.09,0xcf4d30],[.14,.17,-.04,0xf3c446],[-.03,.24,-.03,0xe58928]])
        part(new T.DodecahedronGeometry(.112),c,x,y,z)
    }else{
      for(const s of [-1,1]){
        part(new T.IcosahedronGeometry(1,1).scale(.235,.088,.08),0x94beca,s*.05,.185,s*.085)
        part(new T.ConeGeometry(.094,.16,4).rotateZ(s*Math.PI/2),0x427487,s*.3,.185,s*.085)
        box(0x333644,-s*.11,.26,s*.085,.041,.024,.04)
      }
    }
  }
  const merged=mergeGeometries(parts)
  shapes.set(kind,merged)
  return merged
}

export function createActivity(model:T.Group){
  const {leftArm,rightArm,head,legs,grip,figure}=model.userData
  // Only civilian models have the torso directly under the root. Pivot
  // it at the hips for reaching and lifting while keeping both feet planted.
  const waist=new T.Group()
  if(!figure){
    waist.position.y=.64
    for(const part of [...model.children]){
      if(legs.includes(part))continue
      part.position.y-=waist.position.y
      waist.add(part)
    }
    model.add(waist)
  }
  let held:T.Mesh|undefined
  let last:Prop|undefined
  return (p:Person,moving:boolean,time:number)=>{
    const phase=(p.age*2.37+p.name.length)*.83
    const wave=Math.sin(time*3.9+phase)
    const active=!p.woundedUntil && !p.fighting && !p.trainingNow && !p.sheltered
    const task=active?p.activity:undefined
    head.rotation.set(0,0,0)
    waist.rotation.x=0
    if(figure){
      if(!moving && task==='watching')head.rotation.y=.53*Math.sin(time*1.42+phase)
      return
    }
    leftArm.rotation.y=rightArm.rotation.y=0
    const loading=task==='loading'
    const unloading=task==='unloading'
    const progress=T.MathUtils.clamp(1-(p.wait??0)/1.25,0,1)
    const reaching=loading||unloading
    const lift=loading?progress:1-progress
    const drop=reaching?Math.sin(Math.PI*progress):0
    const bundle=active?(loading?p.pickup:p.cargoKind):undefined
    const building=task==='building' && !moving
    const prop:Prop|undefined=bundle??(building?'mallet':undefined)
    if(prop && prop!==last){
      if(!held){
        held=new T.Mesh(shape(prop),material)
        held.castShadow=held.receiveShadow=true
      }else held.geometry=shape(prop)
      if(prop==='mallet')grip.add(held)
      else model.add(held)
      last=prop
    }
    if(held)held.visible=!!prop && (!reaching || lift>=.46)
    if(bundle && held){
      // Let the hands dip below the waist during the transfer. As the
      // torso tips forward the bundle stays upright and clear of the coat.
      waist.rotation.x=.72*drop
      head.rotation.x=.13*drop
      const hold=reaching?T.MathUtils.smoothstep(lift,0,.45):1
      leftArm.rotation.set((-.46+.22*drop)*hold,.16*hold,0)
      rightArm.rotation.set((-.43+.23*drop)*hold,-.93*hold,0)
      held.position.set(0,.88-.27*drop,.35+.035*drop)
      held.rotation.set(0,0,0)
    }else if(building && held){
      const blow=T.MathUtils.smoothstep(Math.sin(time*5.4+phase),-.9,.8)
      waist.rotation.x=.15+.31*blow
      head.rotation.x=.14
      rightArm.rotation.set(-1.96+1.26*blow,-.35,0)
      leftArm.rotation.x=-.68
      held.position.set(0,0,0)
      held.rotation.set(1.57,0,0)
    }else if(task==='working' && !moving){
      const reach=.5+.5*wave
      waist.rotation.x=.1+reach*(p.job==='farm'?.58:.32)
      head.rotation.x=.18
      rightArm.rotation.set(-1.2+.85*reach,-.4,0)
      leftArm.rotation.x=-.55-.3*reach
    }
  }
}
