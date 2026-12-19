import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Cargo } from './manor-life.ts'
import type { Person } from './manor-sim.ts'

type Prop = Cargo|'mallet'|'sickle'|'rod'|'hatchet'|'pick'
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
  if(kind==='sickle'){
    box(oak,0,.042,0,.052,.294,.052)
    for(let i=0;i<7;i++){
      const a=i*.4
      part(new T.BoxGeometry(.046,.096,.049).rotateZ(a),0xc8d5d8,.165*(Math.cos(a)-1),.181+.165*Math.sin(a),0)
    }
  }else if(kind==='rod'){
    part(new T.CylinderGeometry(.011,.026,1.88,5),0x895d3b,0,.76,0)
    for(const y of [.104,.188])box(rope,0,y,0,.051,.026,.051)
    box(rope,0,1.697,0,.036,.057,.036)
    // Hang the line beneath the tip at its resting angle. The red float
    // rises with the end of the rod when the fisher checks the hook.
    part(new T.CylinderGeometry(.009,.009,1.52,4).rotateX(-1.12),0xf7dea6,0,1.366,.684)
    part(new T.DodecahedronGeometry(.047),0xc1432d,0,1.038,1.368)
  }else if(kind==='hatchet'||kind==='pick'){
    part(new T.CylinderGeometry(.03,.037,.601,6),oak,0,.141,0)
    box(0x5c6470,0,.395,0,.115,.097,kind==='pick'?.36:.232)
    if(kind==='hatchet')box(0xc1ccca,0,.356,.119,.069,.157,.051)
    else part(new T.ConeGeometry(.053,.15,5).rotateX(Math.PI/2),0xa3b1b7,0,.395,.206)
  }else if(kind==='mallet'){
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
    for(let i=-1;i<=1;i++)box(i===0?0xb47843:0x985831,0,.035+i*.112,0,.56,.103,.385)
    for(const side of [-1,1])box(0x49312a,side*.211,.037,0,.046,.35,.405)
    box(0xa93434,0,.213,0,.396,.023,.269)
    box(rope,0,.229,0,.106,.019,.105)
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
  const angle=new T.Euler(),toolPose=new T.Quaternion()
  return (p:Person,moving:boolean,time:number)=>{
    const phase=(p.age*2.37+p.name.length)*.83
    const breath=Math.sin(time*(1.85+.15*Math.cos(phase))+phase)
    const glance=Math.sin(time*.91+phase)
    const active=!p.woundedUntil && !p.fighting && !p.trainingNow && !p.sheltered
    const task=active?p.activity:undefined
    head.rotation.set(active?.027*breath:0,active&&!moving?.144*glance:0,0)
    waist.rotation.set(0,0,0)
    if(figure){
      if(!moving && task==='watching')head.rotation.y=.53*Math.sin(time*1.42+phase)
      return
    }
    const swing=rightArm.rotation.x
    waist.rotation.set((moving?.064:0)+.026*breath,.15*swing,.04*swing)
    leftArm.rotation.set(-swing,0,-.028)
    rightArm.rotation.set(swing,0,.028)
    const loading=task==='loading'
    const unloading=task==='unloading'
    const progress=T.MathUtils.clamp(1-(p.wait??0)/1.25,0,1)
    const reaching=loading||unloading
    const lift=loading?progress:1-progress
    const drop=reaching?Math.sin(Math.PI*progress):0
    const bundle=active?(loading?p.pickup:p.cargoKind):undefined
    const building=task==='building' && !moving
    const working=task==='working'&&!moving
    const tool=building?'mallet':!working?undefined:p.job==='wood'?'hatchet':p.job==='stone'?'pick':p.job==='fish'?'rod':p.job==='farm'?'sickle':undefined
    const prop:Prop|undefined=bundle??tool
    if(prop && prop!==last){
      if(!held){
        held=new T.Mesh(shape(prop),material)
        held.castShadow=held.receiveShadow=true
      }else held.geometry=shape(prop)
      if(tool)grip.add(held)
      else model.add(held)
      last=prop
    }
    if(held)held.visible=!!prop && (!reaching || lift>=.46)
    if(bundle && held){
      // Let the hands dip below the waist during the transfer. As the
      // torso tips forward the bundle stays upright and clear of the coat.
      waist.rotation.set(.78*drop-.039,.055*swing,.038*swing)
      head.rotation.set(.095*drop,.063*glance,0)
      const hold=reaching?T.MathUtils.smoothstep(lift,0,.45):1
      const pitch=-.65*hold+.35*drop+.026*breath
      const grasp=bundle==='timber'?.39:bundle==='goods'||bundle==='stone'?.10:.18
      leftArm.rotation.set(pitch,grasp*hold,0,'YXZ')
      rightArm.rotation.set(pitch,-grasp*hold,0,'YXZ')
      // Keep the load centred between both palms through the full lift.
      held.position.copy(grip.position).applyQuaternion(rightArm.quaternion).add(rightArm.position)
      held.position.x=0
      held.position.applyQuaternion(waist.quaternion).add(waist.position)
      held.position.y+=.021
      held.position.z+=.039
      held.rotation.set(0,.055*swing,.034*swing)
    }else if(working || building){
      const beat=(time*(building?.84:p.job==='farm'?.58:.64)+phase) % 1
      const ease=T.MathUtils.smoothstep
      const wind=ease(beat,.03,.46)
      const cut=ease(beat,.46,.61)
      const release=ease(beat,.68,1)
      const lift=wind-cut,blow=cut-release
      const wave=Math.sin(beat*2*Math.PI)
      head.rotation.set(.15-.11*blow,0,0)
      if(tool==='rod'){
        waist.rotation.x=.092+.038*breath
        rightArm.rotation.set(-.77-.087*wave,-.22,0)
        leftArm.rotation.set(-.62,.73,0,'YXZ')
        angle.set(1.12+.069*wave-.26*lift,.036,0)
      }else if(tool==='sickle'){
        waist.rotation.set(.42+.32*blow,.35*lift-.43*blow,.04*wave)
        rightArm.rotation.set(-.74-.14*lift,.39*lift-.69*blow,.08,'YXZ')
        leftArm.rotation.set(-.65-.58*lift,.27,-.18)
        angle.set(2.33,.32*lift-.78*blow,-.19,'YXZ')
      }else if(tool){
        waist.rotation.set(.19-.17*lift+.32*blow,.28*lift-.28*blow,-.055*lift)
        rightArm.rotation.set(-.81-1.18*lift+.15*blow,-.34,.04,'YXZ')
        leftArm.rotation.set(-.51-.43*blow,.34,-.09)
        angle.set(1.18-1.44*lift+.81*blow,-.17,0)
      }else{
        waist.rotation.set(.32+.14*wave,.19*wave,0)
        leftArm.rotation.set(-.85-.32*wave,.42,0)
        rightArm.rotation.set(-.85+.32*wave,-.42,0)
      }
      if(!held||!tool)return
      held.position.set(0,0,0)
      // The hand follows the shoulder. A separate wrist turn presents the
      // cutting edge to the grain or workbench throughout the stroke.
      toolPose.setFromEuler(angle)
      held.quaternion.copy(waist.quaternion).multiply(rightArm.quaternion).invert().multiply(toolPose)
    }else if(!moving){
      const rest=task==='resting'||task==='sheltering'
      waist.rotation.x+=rest?.22:.041
      head.rotation.x+=rest?.25:0
      leftArm.rotation.x-=.09+.06*breath
      rightArm.rotation.x-=.09+.05*glance
    }
  }
}
