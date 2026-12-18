import {streetSpurs,type Street} from './manor-streets.ts'
import {dummyX,dummyZ} from './manor-yard.ts'
import {bullseyeY,firingZ,targetZ} from './manor-range.ts'
import {routeRadius} from './manor-bounds.ts'
import {buildingScale} from './manor-scale.ts'
import {barriers} from './manor-barriers.ts'
import {landUse} from './manor-landuse.ts'
import {cragGeometry} from './manor-crags.ts'
import {obscures} from './manor-cutaway.ts'
import {chainDistance} from './manor-extension.ts'
import {wallDistance} from './manor-enclosure.ts'
import {woodlandLayout,felledTrees} from './manor-woodland.ts'
import {manorRoads,mainRoadX} from './manor-roads.ts'
import {squareCorners,stallFits} from './manor-square.ts'
import * as T from 'three'
import { building as house, chapel, marketSquare, type Household, campHearth, campTent, campStores, provisionCart, masonsYard, timberLoad, tower, wall } from './architecture.ts'
import { localPoint, footprint, type Building } from './manor-sim.ts'

import { connections, pavedStreets, pavingPoints, cottageYaw, keepDepthScale, treeOnPlot } from './manor-paths.ts'
import { groundMaterial, groundWear } from './manor-ground.ts'
import { geography } from './manor-terrain.ts'
import { createSurface,groundSize } from './manor-surface.ts'
import type { Scenario } from './manor-scenario.ts'

type Point = [number, number]
const tau = Math.PI * 2

function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const cube = new T.BoxGeometry()
const foliage = new T.DodecahedronGeometry(1)
const rock = new T.IcosahedronGeometry(1)
const fir = new T.ConeGeometry(1, 1, 8)
const pole = new T.CylinderGeometry(.42, .5, 1, 7)
const matte = new T.MeshStandardMaterial({roughness: .98, flatShading: true})

// Group the small, stationary details by shape so a wood costs as few draws as a tree.
class Scenery {
  private sets = new Map<T.BufferGeometry, {matrix:T.Matrix4; color:number}[]>()
  private pose = new T.Object3D()

  add(shape:T.BufferGeometry, color:number, x:number, y:number, z:number, w:number, h:number, d:number,
      yaw=0, tilt=0, pitch=0) {
    const poses = this.sets.get(shape) ?? []
    this.pose.position.set(x,y,z)
    this.pose.scale.set(w,h,d)
    this.pose.rotation.set(pitch,yaw,tilt,'YXZ')
    this.pose.updateMatrix()
    poses.push({matrix:this.pose.matrix.clone(),color})
    this.sets.set(shape,poses)
  }

  finish(parent:T.Object3D, shadows=true) {
    const color = new T.Color()
    for(const [shape,poses] of this.sets) {
      const mesh = new T.InstancedMesh(shape, matte, poses.length)
      poses.forEach(({matrix,color:hex},i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,color.setHex(hex))
      })
      mesh.castShadow = shadows
      mesh.receiveShadow = true
      parent.add(mesh)
    }
  }
}

const seasons = {
  spring:{grass:'#88ad66',water:0x468fa1,sun:0xfff3d8,sky:0xe5f8ff,earth:0xf3e1bd,blossom:0xffb7c5,
    leaves:[[0x477838,0x79a24c,0xb6ce68],[0x4c7739,0x82a940,0x9ac363],[0x8ca665,0xedafae,0xffdfce]]},
  summer:{grass:'#a1ad5d',water:0x388e96,sun:0xffe3ae,sky:0xe7f6ff,earth:0xf9d2a1,blossom:0xf1c557,
    leaves:[[0x507333,0x83a13f,0xadc752],[0x3c643a,0x518233,0x75a144],[0x4e7a42,0x678738,0x98ac5e]]},
  autumn:{grass:'#ac9958',water:0x568e94,sun:0xffd39a,sky:0xe3f1ff,earth:0xf1c9a3,blossom:0xf6954d,
    leaves:[[0x993d2c,0xc85523,0xef893e],[0xc67e34,0xebaf36,0xfabd5c],[0x983d31,0xbc432b,0xd5702f],[0x757137,0x879043,0xc4aa4c]]},
  heath:{grass:'#839061',water:0x517e93,sun:0xffebc5,sky:0xc3dcff,earth:0xf1cccd,blossom:0xc6a0df,
    leaves:[[0x38614c,0x58804e,0x8ba659],[0x416762,0x497765,0x738e68],[0x6a7051,0x8e925b,0xb4ac68]]},
}
function terrain(scenario?:Scenario,lots:Building[]=[]){
  const variant=scenario&&!scenario.original?scenario:undefined
  const form=variant?.landscape
  const season=variant && seasons[variant.palette as keyof typeof seasons]
  return {...createSurface(variant,lots),season,variant,form}
}
type Terrain=ReturnType<typeof terrain>

function roadMap({river,variant,hasRiver}:Terrain) {
  const roads:T.Vector3[]=[]
  const paper = document.createElement('canvas')
  paper.width=paper.height=2048
  const ctx=paper.getContext('2d')!
  const rand=dice(1883^(variant?.seed??0))
  const unit=paper.width/groundSize
  ctx.translate(paper.width/2,paper.height/2)
  ctx.scale(unit,unit)
  // Linear mask. Red carries compacted soil, green the wheel lines,
  // blue the damp verge and gravel at the waterline.
  ctx.fillStyle='#000'
  ctx.fillRect(-groundSize/2,-groundSize/2,groundSize,groundSize)
  ctx.lineCap=ctx.lineJoin='round'
  if(hasRiver)for(let i=-groundSize*2.5;i<=groundSize*2.5;i++){
    const z=i/5
    for(const [w,c] of [[5,'#000024'],[4,'#000058'],[3.25,'#0000c4'],[3,'#0000ff']] as const){
      ctx.fillStyle=c
      ctx.beginPath()
      ctx.ellipse(river(z),z,w+rand()*.19,.22,0,0,tau)
      ctx.fill()
    }
  }
  for(const {width,line} of manorRoads(variant)){
    roads.push(...line)
    const normals=line.map((v,i)=>{
      const delta=line[Math.min(i+1,line.length-1)].clone().sub(line[Math.max(0,i-1)]).normalize()
      return new T.Vector3(-delta.z,0,delta.x)
    })
    ctx.globalCompositeOperation='lighten'
    for(const [scale,colour] of [[1.32,'#410000'],[1.13,'#730000'],[.94,'#b00000'],[.76,'#f30000']] as const){
      ctx.fillStyle=colour
      ctx.beginPath()
      for(const side of [-1,1]){
        for(let j=0;j<line.length;j++){
          const i=side===1?j:line.length-1-j
          const p=line[i],n=normals[i]
          const r=width*.44*scale*(1+.064*Math.sin(i*.21+side)+.065*Math.sin(i*.075)+rand()*.08)
          ctx.lineTo(p.x+side*n.x*r,p.z+side*n.z*r)
        }
      }
      ctx.fill()
    }
    if(width>=1.85)for(const side of [-1,1]){
      ctx.strokeStyle='#00ac00'
      ctx.lineWidth=.145
      ctx.beginPath()
      for(let i=0;i<line.length;i++){
        const p=line[i],n=normals[i],r=side*.47+Math.sin(i*.11)*.052
        const x=p.x+n.x*r,z=p.z+n.z*r
        if(Math.cos(i*.065+side)+rand()<-.25)ctx.moveTo(x,z)
        else ctx.lineTo(x,z)
      }
      ctx.stroke()
    }
    ctx.globalCompositeOperation='source-over'
  }
  const texture=new T.CanvasTexture(paper)
  texture.anisotropy=4
  return {texture,roads}
}

function landscape(scene:T.Scene,t:Terrain,traffic:T.Texture) {
  const {geometry:surface,season}=t
  const map=roadMap(t)
  const sample=landUse(t.variant)
  if(sample){
    const pos=surface.attributes.position
    const ground=new T.BufferAttribute(new Float32Array(pos.count*2),2)
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),z=pos.getZ(i)
      if(Math.max(Math.abs(x),Math.abs(z))>routeRadius)continue
      const {soil,stone}=sample(x,z)
      ground.setXY(i,soil,stone)
    }
    surface.setAttribute('landUse',ground)
  }
  const meadow=new T.Mesh(surface,groundMaterial(map.texture,season?.grass??'#87a660',traffic,dice(1943),t.variant))
  meadow.receiveShadow=true
  scene.add(meadow)
  if(!t.hasRiver)return map.roads
  // Follow the river centreline so pale shallows stay against the bank.
  const stream=new T.PlaneGeometry(8,groundSize,20,groundSize*2).rotateX(-Math.PI/2)
  const pos=stream.attributes.position
  const colours=new T.BufferAttribute(new Float32Array(pos.count*3),3)
  const deep=new T.Color(season?.water??0x4b9fa3),shallow=new T.Color(0x9dbda0)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setX(i,t.river(z)+x)
    const edge=T.MathUtils.smoothstep(Math.abs(x)+.14*Math.sin(z*2+x),1.12,2.7)
    const tint=deep.clone().lerp(shallow,edge*.77).multiplyScalar(.91+.065*Math.sin(z*1.4+x*.75)+.04*Math.cos(z*3.5-x))
    colours.setXYZ(i,tint.r,tint.g,tint.b)
  }
  stream.setAttribute('color',colours)
  const water=new T.Mesh(stream,new T.MeshStandardMaterial({vertexColors:true,roughness:.37}))
  water.position.y=-.36
  water.receiveShadow=true
  scene.add(water)
  return map.roads
}

const targetDisc=new T.CylinderGeometry(.5,.5,1,24)
function archeryRange(){
  const model=new T.Group(), lane=new Scenery(), random=dice(187)
  const oak=0x714225, rail=0xa16b3c, gold=0xefbb54, blue=0x264f70, linen=0xffebbe
  // Worn track, chalk shooting line and open entrance.
  lane.add(cube,0xb48c59,0,.006,0,6.92,.05,5.68)
  lane.add(pole,0xd2aa72,0,.03,.12,3.85,.018,5.42)
  for(let i=0;i<85;i++){
    const x=random()*6.7-3.35,z=random()*5.4-2.7
    lane.add(cube,i%3?0xe2bd86:0xa77c4b,x,.041,z,.08+random()*.24,.007,.05,random()*tau)
  }
  lane.add(cube,linen,0,.05,firingZ-.24,2.42,.015,.092)
  for(const side of [-1,1]){
    const x=side*3.42
    for(const z of [-2.75,-.92,.92,2.75]){
      lane.add(cube,oak,x,.51,z,.16,1.02,.16)
      lane.add(cube,rail,x,1.03,z,.18,.06,.18)
    }
    for(const y of [.35,.77])lane.add(cube,rail,x,y,0,.105,.13,5.5)
    // Standards frame the backstop, leaving the bullseye clear.
    lane.add(pole,oak,x,1.56,-2.75,.13,3.12,.13)
    lane.add(foliage,gold,x,3.17,-2.75,.11,.15,.11)
    lane.add(cube,blue,x-side*.38,2.61,-2.75,.76,.8,.045)
    lane.add(cube,gold,x-side*.38,2.63,-2.75,.32,.32,.065,0,Math.PI/4)
    lane.add(cube,gold,x-side*.38,2.26,-2.75,.76,.06,.06)
    lane.add(cube,oak,side*1.18,.16,firingZ-.24,.14,.32,.14)
    lane.add(cube,linen,side*1.18,.33,firingZ-.24,.15,.05,.15)
    // Splayed feet supporting the straw butt.
    lane.add(cube,oak,side*.49,.82,targetZ-.24,.16,1.84,.18,0,side*.32)
    lane.add(cube,rail,side*.65,.12,targetZ-.24,.18,.18,1.1)
  }
  for(let i=0;i<6;i++)lane.add(cube,i%2?rail:oak,0,.21+i*.31,-2.81,6.8,.29,.12)
  for(let row=0;row<2;row++)for(let col=-2;col<=2;col++){
    const x=col*1.22,y=.4+row*.73
    lane.add(cube,(col+row)%2?0xd49b44:0xe7b554,x,y,-2.47,1.2,.72,.54)
    for(const offset of [-.38,.38])lane.add(cube,0x926230,x+offset,y,-2.47,.045,.74,.56)
  }
  // Discs face the entrance, with the painted face at targetZ.
  for(const [diameter,depth,color] of [[2,.35,0x935228],[1.91,.06,0xefbc5b],[1.64,.03,0x82382a],
    [1.53,.02,linen],[1.15,.014,0xc33422],[.79,.009,linen],[.43,.004,0xb2281e]]){
    lane.add(targetDisc,color,0,bullseyeY,targetZ-depth,diameter,depth*1.4,diameter,0,0,Math.PI/2)
  }
  // Bound arrow tub beside the firing line.
  lane.add(pole,oak,-1.73,.38,1.83,.64,.76,.64)
  for(const y of [.16,.65])lane.add(pole,0x464344,-1.73,y,1.83,.68-y*.09,.09,.68-y*.09)
  for(let i=0;i<7;i++){
    const x=-1.73+Math.cos(i*2.4)*.17,z=1.83+Math.sin(i*2.4)*.17,y=1.19+random()*.23
    lane.add(cube,0x623822,x,(y+.62)/2,z,.034,y-.62,.034)
    lane.add(cube,i%2?linen:blue,x,y-.08,z,.085,.17,.052)
  }
  lane.finish(model)
  return model
}

function trainingYard(){
  const model=new T.Group(), yard=new Scenery(), random=dice(93)
  const oak=0x6f4025, rail=0xa46b3b, blue=0x274e72, gold=0xf2bb4e, iron=0x485262, steel=0xcbd3ce
  yard.add(cube,0xb48c5c,0,.005,0,7.12,.05,5.72)
  yard.add(targetDisc,0xcfa674,0,.032,.46,5.94,.015,4.48)
  for(let i=0;i<95;i++){
    const x=random()*6.7-3.35,z=random()*5.3-2.65
    yard.add(cube,i%3?0xe1bc86:0x98714b,x,.044,z,.08+random()*.26,.008,.05,random()*tau)
  }
  const dummies:T.Group[]=[]
  for(const side of [-1,1]){
    const x=side*3.48
    for(const z of [-2.8,-.95,.95,2.8])yard.add(cube,oak,x,.52,z,.17,1.04,.17)
    for(const y of [.36,.77]){
      yard.add(cube,rail,x,y,0,.11,.14,5.62)
      yard.add(cube,rail,side*2.27,y,2.8,2.44,.14,.11)
    }
    yard.add(cube,oak,side*1.06,.52,2.8,.17,1.04,.17)
    yard.add(cube,gold,side*1.06,1,2.8,.2,.09,.2)
    // Household standards and a rack of upright spears.
    const post=side*3.1
    yard.add(pole,oak,post,1.68,-2.64,.14,3.36,.14)
    yard.add(fir,gold,post,3.46,-2.64,.115,.3,.115)
    yard.add(cube,blue,post-side*.39,2.54,-2.64,.78,1.22,.06)
    yard.add(cube,gold,post-side*.39,2.6,-2.64,.36,.36,.08,0,Math.PI/4)
    yard.add(cube,gold,post-side*.39,2.05,-2.64,.78,.075,.08)
    for(let i=0;i<4;i++){
      const px=side*(1.38+i*.35)
      yard.add(pole,oak,px,1,-2.21,.078,2,.078)
      yard.add(pole,iron,px,1.98,-2.21,.108,.19,.108)
      yard.add(fir,steel,px,2.22,-2.21,.109,.35,.09)
    }
    for(const y of [.22,1.28])yard.add(cube,rail,side*1.96,y,-2.09,1.76,.14,.14)
    for(const u of [1.11,2.8])yard.add(cube,oak,side*u,.8,-2.35,.18,1.6,.38)
    // Crossed blades behind the shield.
    yard.add(cube,steel,0,1.36,-2.19,.15,2.54,.08,0,side*.76)
    yard.add(cube,gold,side*.63,.69,-2.12,.58,.1,.12,0,side*.76)
    yard.add(cube,oak,side*.81,.5,-2.18,.14,.49,.14,0,side*.76)
    yard.add(foliage,gold,side*.98,.33,-2.18,.105,.105,.105)

    // The bound straw figure pivots independently of its heavy timber base.
    const dx=side*dummyX
    yard.add(cube,oak,dx,.11,dummyZ,1.04,.15,.18)
    yard.add(cube,rail,dx,.13,dummyZ,.18,.17,.91)
    const pivot=new T.Group(), dummy=new Scenery()
    pivot.position.set(dx,.14,dummyZ)
    dummy.add(cube,oak,0,.69,0,.17,1.4,.17)
    dummy.add(cube,rail,0,1.06,0,1.48,.135,.135)
    for(const s of [-1,1]){
      dummy.add(pole,0xdfab59,s*.53,1.06,0,.32,.36,.32,0,Math.PI/2)
      dummy.add(pole,oak,s*.62,1.06,0,.34,.05,.34,0,Math.PI/2)
    }
    dummy.add(pole,0xe5ae55,0,.86,0,.84,.87,.72)
    for(const y of [.54,.64,1.23])dummy.add(pole,oak,0,y,0,.88-y*.11,.046,.76-y*.09)
    dummy.add(pole,side>0?0xa63e29:blue,0,.96,0,.81,.37,.71)
    dummy.add(cube,gold,0,.96,.327,.18,.18,.035,0,Math.PI/4)
    dummy.add(foliage,0xf0c175,0,1.55,0,.29,.3,.27)
    dummy.add(pole,iron,0,1.73,0,.61,.24,.58)
    dummy.add(pole,0x858b89,0,1.64,0,.7,.055,.69)
    dummy.finish(pivot)
    model.add(pivot)
    dummies.push(pivot)
  }
  for(const y of [.43,.89,1.35])yard.add(cube,rail,0,y,-2.65,6.2,.31,.15)
  for(const [size,color,z] of [[1.31,gold,-2],[1.18,blue,-1.94],[.39,gold,-1.88],[.27,iron,-1.82]]){
    yard.add(targetDisc,color,0,1.34,z,size,.09,size,0,0,Math.PI/2)
  }
  model.userData.dummies=dummies
  yard.finish(model)
  return model
}

function stableYard(){
  const stable=new T.Group(), s=new Scenery(), random=dice(501)
  const oak=0x704027,plank=0xa1683c,beam=0x57321f,blue=0x294e70,gold=0xeeb44b
  // Four open bays. Keep the mounting apron clear all the way to the road.
  s.add(cube,0xb78d5a,0,.005,0,5.87,.052,4.59)
  for(let bay=0;bay<4;bay++){
    const x=(bay-1.5)*1.42
    s.add(cube,0xc89d63,x,.03,1.13,1.17,.016,2.28)
    s.add(cube,0xd09c44,x,.04,-1.07,1.35,.058,2.02)
    for(let i=0;i<32;i++){
      const z=random()*4.22-2.03
      s.add(cube,i%4?0xeac782:0x995f35,x+random()*1.12-.56,z<0?.074:.043,z,.06+random()*.18,.009,.033,random()*tau)
    }
    // Feed mangers under the eaves with a loose pile of hay.
    for(const y of [.26,.52])s.add(cube,plank,x,y,-1.41,1.34,.23,.08)
    s.add(cube,oak,x,.66,-1.41,1.34,.08,.12)
    for(let j=-1;j<2;j++)s.add(rock,j?0xd6a74c:0xe8c164,x+j*.35,.61,-1.69,.39,.22+random()*.16,.33,j)
    for(let j=0;j<6;j++)s.add(cube,j%2?plank:0x94552e,x+(j-2.5)*.232,1.04,-2.11,.224,2,.1)
    for(const y of [.36,1.54])s.add(cube,oak,x,y,-2.18,1.42,.12,.08)
    s.add(cube,oak,x,.95,-2.19,.105,1.72,.08,0,bay%2?.82:-.82)
  }
  for(let i=-2;i<=2;i++){
    const x=i*1.42
    for(const z of [-2.08,-.05]){
      s.add(cube,beam,x,1.08,z,.15,2.16,.15)
      s.add(cube,0x88745d,x,.17,z,.2,.32,.2)
      s.add(cube,oak,x,1.97,z,.2,.17,.21)
    }
    for(const sign of [-1,1])if(Math.abs(i+sign)<=2)
      s.add(cube,plank,x+sign*.235,1.81,-.055,.11,.72,.115,0,-sign*.74)
    for(let j=0;j<4;j++)s.add(cube,j%2?plank:0x93572f,x,.23+j*.25,-1.06,.102,.235,1.96)
    s.add(cube,oak,x,1.13,-1.06,.15,.085,2.1)
    s.add(cube,beam,x,2.08,-1.06,.15,.17,2.46)
    // Tack hanging from the centre posts.
    if(Math.abs(i)===1){
      s.add(pole,oak,x,1.4,.1,.085,.32,.085,0,0,Math.PI/2)
      for(const side of [-1,1]){
        s.add(cube,0x452714,x+side*.063,1.12,.17,.037,.61,.04,0,side*.18)
        s.add(cube,gold,x+side*.11,.88,.18,.054,.055,.05)
      }
      s.add(cube,0x452714,x,.82,.17,.25,.04,.045)
    }
  }
  for(const z of [-2.09,-.04])s.add(cube,oak,0,2.1,z,5.86,.18,.19)
  for(const side of [-1,1]){
    const x=side*2.84
    // Pitched end walls with a ventilated upper section and king post.
    for(let j=0;j<5;j++)s.add(cube,j%2?plank:0x97572f,x,2.24+j*.15,-1.06,.11,.154,2.15-j*.42)
    s.add(cube,beam,x,2.5,-1.06,.15,.85,.145)
    for(let j=0;j<7;j++)s.add(cube,plank,x,1.62,-1.9+j*.28,.093,.92,.143)
    s.add(cube,oak,x,1.61,-1.06,.12,.117,2.02)
    s.add(cube,blue,side*2.75,1.54,.095,.38,.94,.044)
    s.add(cube,gold,side*2.75,1.58,.124,.199,.199,.023,0,Math.PI/4)
    s.add(cube,gold,side*2.75,1.14,.124,.38,.065,.023)
  }
  // Staggered baked-clay shingles over dark timber boards.
  const pitch=Math.atan(.7)
  for(const side of [-1,1]){
    s.add(cube,beam,0,2.52,-1.035+side*.61,5.83,.104,1.49,0,0,side*pitch)
    for(let row=0;row<6;row++){
      const d=.11+.203*row
      const count=row%2?15:14
      for(let i=0;i<count;i++){
        const edge=count===15&&(i===0||i===14)
        const x=(i-(count-1)*.5)*.411
        const tint=[0xac542f,0xc16537,0xbc6033,0xb75b31,0xd07443][Math.floor(random()*5)]
        s.add(cube,tint,edge?Math.sign(x)*2.774:x,3.034-d*.7,-1.035+side*d,edge?.2:.406,.072,.282,0,0,side*(pitch+.08))
      }
    }
    for(const end of [-1,1])s.add(cube,oak,end*2.873,2.57,-1.035+side*.61,.12,.15,1.51,0,0,side*pitch)
  }
  s.add(cube,0x88412a,0,3.03,-1.035,5.86,.14,.21)
  // A gilded horseshoe on a painted timber sign.
  s.add(cube,beam,0,2.04,.21,.85,.79,.1)
  s.add(cube,blue,0,2.04,.27,.75,.69,.03)
  for(let i=-5;i<=5;i++){
    const a=i*.39
    s.add(cube,gold,.21*Math.sin(a),2.07-.22*Math.cos(a),.307,.094,.079,.05,0,a)
  }
  for(const side of [-1,1])s.add(cube,gold,side*.19,2.19,.31,.129,.07,.06)
  s.finish(stable)
  return stable
}

function fishingDock(){
  const model=new T.Group(), pier=new Scenery()
  for(let i=0;i<20;i++){
    pier.add(cube,[0x97613c,0xb68253,0xb07949][i%3],-2.6+i*.28,.15,0,.267,.16,i>11?3.2:1.58)
  }
  for(const side of [-1,1]){
    for(const x of [-2.6,.76,2.65]){
      pier.add(pole,0x63412a,x,-.54,side*(x<0?.73:1.44),.22,2.5,.22)
      pier.add(pole,0xe7bb81,x,.71,side*(x<0?.73:1.44),.2,.04,.2)
    }
    pier.add(cube,0x634329,-1.25,1.1,side*.69,.13,1.93,.13)
    pier.add(cube,0x597d79,-1.25,2.19,side*.49,2.5,.13,1.2,0,0,-side*.45)
    pier.add(pole,0xa97541,1.33,.55,side*.88,.68,.68,.68)
    pier.add(pole,0x5c4935,1.33,.68,side*.88,.72,.08,.72)
    for(let j=0;j<4;j++)pier.add(rock,0xb1ced0,1.33,.94,side*.88+(j-1.5)*.12,.25,.08,.08,j*.12)
  }
  pier.add(cube,0x795136,-1.26,.59,-.48,1.96,.68,.46)
  pier.add(cube,0x6c4730,1.86,.28,-1.77,2,.15,.13,.08)
  pier.finish(model)
  return model
}

export function raiderCamp(x:number,z:number,height=geography().height,stage=0){
  const group=new T.Group()
  for(const side of [-1,1]){
    const shelter=campTent()
    shelter.position.set(x+side*2.4,height(x+side*2.4,z-2),z-2)
    shelter.rotation.y=-side*.53
    group.add(shelter)
  }
  if(stage>=1){
    const stores=campStores()
    stores.position.set(x+4.7,height(x+4.7,z+1.5),z+1.5)
    stores.rotation.y=-.7
    stores.sacks.forEach(s=>s.visible=stage>=2)
    group.add(stores)
  }
  if(stage>=2){
    const tent=campTent()
    tent.position.set(x-5.4,height(x-5.4,z+1.6),z+1.6)
    tent.rotation.y=1.4
    group.add(tent)
  }
  if(stage>=3){
    const cart=provisionCart()
    cart.position.set(x+1,height(x+1,z+3.5),z+3.5)
    cart.rotation.y=.85
    group.add(cart)
  }
  const fire=campHearth()
  fire.position.set(x,height(x,z),z)
  group.add(fire)
  return group
}

export function merchantWagon(){
  const group=new T.Group()
  const cart=provisionCart()
  cart.rotation.y=Math.PI
  const {horse,legs}=stableHorse(3,false)
  horse.position.z=2.09
  group.add(cart,horse)
  const cover=new Scenery()
  for(const s of [-1,1]){
    for(const z of [-.87,.87])cover.add(cube,0x634127,s*.63,1.34,z,.09,1.46,.09)
    cover.add(cube,0x714728,s*.5,.85,1.45,.07,.07,1.68)
    for(let j=-3;j<=3;j++){
      const stripe=j%2?0xf8e2aa:0xa44839
      cover.add(cube,stripe,s*.42,2.02,j*.31,.94,.08,.31,0,-s*.36)
      cover.add(cube,stripe,s*.84,1.73,j*.31,.07,.28,.31)
    }
  }
  cover.finish(group)
  return Object.assign(group,{
    travel(z:number){
      const step=Math.sin((z-9)*2.6)*.47
      legs.forEach((leg,i)=>leg.rotation.x=(i===1||i===2?-1:1)*step)
      horse.position.y=Math.abs(step)*.13
    }
  })
}

export function stableHorse(index:number,tacked=true){
  const coat=[0x915839,0x51372e,0xd8cbb4,0xc58950][index]
  const mane=[0x39271e,0x241d20,0x706458,0xf0d597][index]
  const horse=new T.Group(), body=new Scenery()
  body.add(foliage,coat,0,.92,0,.48,.45,1.06)
  body.add(foliage,coat,0,1.35,.66,.3,.62,.35,0,0,.38)
  body.add(foliage,coat,0,1.73,.98,.27,.26,.49,0,0,.32)
  body.add(foliage,0x442f23,0,1.59,1.3,.2,.19,.23)
  body.add(foliage,mane,0,.75,-.9,.13,.58,.16,0,0,.37)
  body.add(foliage,mane,0,1.5,.48,.19,.49,.16,0,0,.37)
  body.add(cube,0x476f86,0,1.08,-.12,.85,.36,.81)
  body.add(foliage,0x6b4126,0,1.29,-.12,.39,.105,.46)
  body.add(cube,0xf1c979,0,1.04,-.12,.87,.08,.8)
  if(index!==2)body.add(foliage,0xf1e3c6,0,1.85,1.19,.062,.114,.21,0,0,.45)
  if(tacked){
    const leather=0x502e21,brass=0xd9a94b
    body.add(foliage,leather,0,1.344,-.42,.37,.132,.16)
    body.add(foliage,leather,0,1.342,.198,.34,.118,.125)
    body.add(cube,leather,0,1.681,1.207,.44,.072,.41,0,0,.32)
    for(const side of [-1,1]){
      body.add(cube,leather,side*.438,1.11,.08,.045,.26,.1)
      body.add(cube,brass,side*.44,.988,.08,.062,.054,.22)
      body.add(cube,leather,side*.231,1.738,.94,.039,.061,.57,0,0,.51)
      body.add(rock,brass,side*.24,1.604,1.16,.06,.06,.06)
      body.add(cube,leather,side*.287,1.471,.928,.029,.036,.554,-side*.19,0,-.517)
      body.add(cube,leather,side*.239,1.467,.47,.029,.036,.547,side*.425,0,.5)
    }
  }
  const legs:T.Group[]=[]
  for(const side of [-1,1]){
    body.add(fir,0x68402b,side*.15,1.99,.8,.09,.34,.09)
    body.add(rock,0x221c19,side*.22,1.8,1.03,.052,.052,.052)
    for(const end of [-1,1]){
      const group=new T.Group(), leg=new Scenery()
      leg.add(pole,coat,0,-.37,0,.2,.84,.2)
      leg.add(cube,0x39291f,0,-.75,.02,.18,.15,.23)
      leg.finish(group)
      group.position.set(side*.23,.84,end*.55)
      horse.add(group)
      legs.push(group)
    }
  }
  body.finish(horse)
  return {horse,legs}
}

function woodland(scene:T.Scene,{height,river,season,variant,form,bridgeZ,hasRiver,side:bankSide}:Terrain,sites:ReturnType<typeof groundWear>['sites']) {
  const {grove,distant,rand}=woodlandLayout(variant,true)
  const land=new Scenery(), details=new Scenery()
  const signs:T.Group[]=[]
  const orchard=new Scenery()
  const trunks:Point[]=[]
  const crowns:number[]=[]
  const branches:number[]=[]
  const pick=<T,>(palette:T[])=>palette[Math.floor(rand()*palette.length)]
  const leaves=season?.leaves??[[0x547b39,0x739640,0x88a848],[0x336643,0x4f803c,0x6d9846],
    [0x527236,0x89a33f,0xa9b146],[0x316044,0x427848,0x638c43]]
  const skyline=new Scenery()
  for(const {x,z,radius,tint} of distant){
    const y=height(x,z)
    skyline.add(fir,tint,x,y+radius,z,radius,2.6*radius,radius)
    skyline.add(fir,0x58834b,x,y+1.9*radius,z,.72*radius,1.9*radius,.72*radius)
  }
  for(const {x,z,scale,broadleaf,yaw,tilt,palette,layers} of grove){
    const y=height(x,z)
    trunks.push([x,z])
    orchard.add(pole,0x684931,x,y+scale*1.25,z,.38*scale,2.7*scale,.38*scale,yaw,tilt)
    const colors=leaves[Math.floor(palette*leaves.length)]
    for(const [i,p] of layers.entries()){
      const r=p.radius
      if(broadleaf){
        crowns.push(trunks.length-1)
        orchard.add(foliage,colors[i===4?2:i%2],p.x,y+p.y,p.z,r,r*1.07,r,p.yaw,.33)
      }else{
        branches.push(trunks.length-1)
        orchard.add(fir,[0x275347,0x326652,0x4a815b][i],x,y+p.y,z,r,scale*(2.36-i*.1),r,p.yaw)
      }
    }
  }
  if(variant){
    if(form==='hill'||form==='valley'||variant.estate==='quarry'){
      // Preserve the detail stream of existing seeds after moving the ridge
      // to its own generator (five random samples per former boulder).
      for(let i=0;i<145*5;i++)rand()
    }
    if(hasRiver&&(form==='bend'||form==='valley')){
      for(let i=0;i<220;i++){
        const z=rand()*108-54,x=river(z)+bankSide*2.7
        if(Math.abs(z-bridgeZ)<2)continue
        for(let j=0;j<4;j++)land.add(fir,pick([0xb39e4d,0x9a9941,0x799345]),x+bankSide*rand()*.48,.16,z+rand()*.5,.16,.52+rand()*.9,.14,0,rand()-.5)
      }
    }
    if(form==='crossroads'){
      const [,east,west]=manorRoads(variant)
      for(const [x,z] of [[-2,9.8],[east.line[108].x,east.line[108].z-1.6],[west.line[126].x,west.line[126].z+1.6]]){
        const post=new Scenery(),sign=new T.Group()
        post.add(cube,0x664325,0,1,0,.13,2,.13)
        post.add(cube,0xb58450,.2,1.8,0,1.18,.26,.1)
        post.add(cube,0xb58450,-.2,1.45,0,1.18,.26,.1)
        post.finish(sign)
        sign.position.set(x,height(x,z),z)
        signs.push(sign)
        scene.add(sign)
      }
    }
  }
  if(hasRiver)for(let i=0;i<375;i++){
    const z=rand()*108-54,side=rand()<.5?-1:1,x=river(z)+side*(2.3+rand()*.97)
    if(Math.abs(z-bridgeZ)<1.65)continue
    const r=.07+rand()*.41
    land.add(rock,pick([0x989680,0xc7b692,0x898976,0xb3a486]),x,height(x,z),z,r,r*.67,r*.89,rand()*tau)
    if(rand()<.37)land.add(foliage,0x568543,x+side*.65,.1,z,r*.92,r*.81,r,rand()*tau)
  }
  if(hasRiver)for(let i=0;i<690;i++){
    const z=rand()*120-60,x=river(z)+(rand()-.5)*4.4
    details.add(cube,pick([0x79bcb6,0x91c5bf,0x5eaaa8]),x,-.35,z,.024+rand()*.07,.008,.14+rand()*.63,.15*Math.cos(z*.2))
  }
  for(let i=0;i<1360;i++){
    const x=rand()*108-54,z=rand()*108-54
    if(Math.abs(x-river(z))<3.5||Math.abs(x)<2.6||Math.abs(x)<10&&z<14&&z>-16||x<-11&&x>-21&&z>-2&&z<28)continue
    const blossom=rand()>(season ? .53 : .8)
    for(let j=0;j<4;j++){
      const dx=x+rand()*.48,dz=z+rand()*.45
      details.add(fir,pick([0x809c44,0x638647,0x95ab4d]),dx,height(dx,dz)+.08,dz,.06,.22+rand()*.16,.07,0,rand()-.5)
      if(blossom)details.add(rock,j%2?0xffefbe:season?.blossom??0xf9c453,dx,height(dx,dz)+.22,dz,.065,.052,.06)
    }
  }
  // Low clumps along the lane, with a few exposed stones. Keep them
  // within the existing verge and out of the middle of the road.
  const scatter=dice(9301^(variant?.seed??0))
  function verge(x:number,z:number){
    const grass=scatter()<.72
    for(let i=0;i<3+scatter()*4;i++){
      const u=x+(scatter()-.5)*.45,v=z+(scatter()-.5)*.31
      if(grass){
        const h=.09+scatter()*.16
        details.add(fir,scatter()<.5?0x73883d:0x99a74c,u,height(u,v)+h*.48,v,.046,h,.034,0,scatter()-.5)
      }else {
        const r=.035+scatter()*.073
        details.add(rock,scatter()<.5?0xb29a79:0xcab593,u,height(u,v)+.014,v,r,.45*r,r*.78,scatter()*tau)
      }
    }
  }
  for(let i=0;i<84;i++){
    const z=scatter()*27-2
    const bend=variant?(variant.layout-1.5)*.23:.3
    const x=(variant&&!variant.legacyLand?mainRoadX(variant,z):bend*Math.sin((z+.45)*.405))+(scatter()<.5?-1:1)*((form==='crossroads'?1.5:1.24)+scatter()*.49)
    if(Math.abs(z-8)>1.6 && Math.abs(z-1)>1.2 && Math.abs(z-5)>1)verge(x,z)
  }
  for(let i=0;i<14;i++){
    const a=scatter()*tau
    verge(2.45+1.08*Math.cos(a),5+.97*Math.sin(a))
  }
  // A communal well off the eastern side of the lane.
  const well=height(2.45,5)
  for(let j=0;j<3;j++)for(let i=0;i<10;i++){
    const a=(i+j*.5)*tau/10
    land.add(cube,pick([0xafa58f,0xbcb19b,0x998e78]),2.45+.63*Math.sin(a),well+.12+j*.24,5+.63*Math.cos(a),
      .4,.23,.22,a)
  }
  for(const s of [-1,1]) {
    land.add(pole,0x754728,2.45+s*.59,well+1,5,.15,2,.15)
    land.add(cube,0x804d2c,2.45,well+2.03,5+s*.36,1.9,.12,.94,0,0,s*.53)
  }
  land.add(cube,0xaa7a47,2.45,well+1.45,5,1.56,.12,.12)
  land.add(pole,0x654436,2.45,well+.82,5,.045,1.23,.045)
  if(hasRiver){
    const crossing=river(bridgeZ)
    // Timber footbridge with exposed end caps, cross ties and uprights.
    for(let i=0;i<24;i++)land.add(cube,pick([0x956242,0xa8794b,0xb4885a]),crossing-4.02+i*.35,.05,bridgeZ,.338,.16,2.58+rand()*.12)
    for(const s of [-1,1]){
      land.add(cube,0x61402b,crossing,-.12,bridgeZ+s*.93,8.4,.29,.21)
      land.add(cube,0xa37143,crossing,.81,bridgeZ+s*1.2,8.5,.11,.12)
      for(let j=0;j<6;j++)land.add(pole,0x765132,crossing-4+1.6*j,.02,bridgeZ+s*1.18,.22,1.98,.22)
    }
  }
  skyline.finish(scene,false)
  land.finish(scene)
  details.finish(scene,false)
  const trees=new T.Group()
  orchard.finish(trees)
  scene.add(trees)
  // Cut away only the foreground canopy. All layers of a tree share
  // one screen-space pattern, so overlapping leaves don't become opaque.
  // Keep the original depth materials for shadows and the woodland for routes.
  const canopy=matte.clone()
  canopy.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float cutaway; varying float fade;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n fade=cutaway;')
    shader.fragmentShader='varying float fade;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if(fade>0.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<fade)discard;`)
  }
  const roots=grove.map(({x,z,scale,broadleaf})=>{
    const y=height(x,z)
    return {x,z,scale,broadleaf,y,initial:y,removed:false,fade:0,target:0}
  })
  const batches=trees.children.map(part=>{
    const mesh=part as T.InstancedMesh
    const ids=mesh.geometry===pole?trunks.map((_,i)=>i):mesh.geometry===fir?branches:crowns
    const fade=new T.InstancedBufferAttribute(new Float32Array(mesh.count),1)
    mesh.geometry=mesh.geometry.clone()
    mesh.geometry.setAttribute('cutaway',fade)
    mesh.material=canopy
    return {mesh,ids,fade,original:mesh.instanceMatrix.array.slice()}
  })
  let plots:{x:number;y:number;z:number;size:{x:number;z:number}}[]=[]
  let last='',moving=false
  function reveal(yaw:number,slope:number,dt:number,preview?:{site:{x:number;z:number};size:{x:number;z:number}}){
    const key=[yaw,slope,preview?.site.x,preview?.site.z,preview?.size.x,preview?.size.z].join('/')
    if(key!==last){
      last=key
      const sin=Math.sin(yaw),cos=Math.cos(yaw)
      const targets=preview?[...plots,{...preview.site,y:height(preview.site.x,preview.site.z),size:preview.size}]:plots
      for(const tree of roots){
        tree.target=!tree.removed&&targets.some(lot=>obscures(tree,lot,sin,cos,slope)) ? 1 : 0
        if(tree.target!==tree.fade)moving=true
      }
    }
    if(!moving)return
    moving=false
    for(const tree of roots){
      const d=tree.target-tree.fade
      tree.fade+=Math.sign(d)*Math.min(Math.abs(d),dt*7)
      if(tree.target!==tree.fade)moving=true
    }
    for(const {ids,fade} of batches){
      for(let i=0;i<ids.length;i++)fade.array[i]=roots[ids[i]].fade
      fade.needsUpdate=true
    }
  }
  function clearTrees(lots:Building[],streets:Street[]){
    const wall=lots.find(b=>b.enclosure),enclosure=wall?.enclosure
    const chains=[...(wall?.dividers??[]),...lots.flatMap(b=>b.extension?[b.extension.addition]:[])]
    const occupied=lots.filter(b=>b.kind!=='wall').map(b=>({...b,size:footprint(b.kind,b.turns)}))
    const removed=felledTrees(trunks,...lots.filter(b=>b.kind==='wood'))
    const covered=(x:number,z:number)=>streets.some(s=>chainDistance(s.points,{x,z})<1.48)||removed.has(x+","+z)||
      !!enclosure&&wallDistance(enclosure.points,{x,z})<1.4||chains.some(c=>chainDistance(c.points,{x,z})<1.4)||occupied.some(b=>treeOnPlot(b,x,z,b.size))
    plots=occupied.map(({x,z,size})=>({x,z,size,y:height(x,z)}))
    for(const b of occupied)if(b.kind==='stable'){
      const {x,z}=localPoint(b,0,5.95)
      plots.push({x,z,y:height(x,z),size:{x:3.6,z:3}})
    }
    last=''
    for(const sign of signs){
      const {x,z}=sign.position
      sign.visible=!covered(x,z)
      sign.position.y=height(x,z)
    }
    for(const tree of roots){
      tree.removed=covered(tree.x,tree.z)
      tree.y=height(tree.x,tree.z)
    }
    sites(lots,trunks.filter((_,i)=>!roots[i].removed))
    const matrix=new T.Matrix4()
    for(const {mesh,ids,original} of batches){
      for(let n=0;n<mesh.count;n++){
        const root=roots[ids[n]]
        if(root.removed)matrix.makeScale(0,0,0)
        else {
          matrix.fromArray(original,n*16)
          matrix.elements[13]+=root.y-root.initial
        }
        mesh.setMatrixAt(n,matrix)
      }
      mesh.instanceMatrix.needsUpdate=true
    }
  }
  return {clearTrees,reveal,trees}
}

function field(ripe:boolean) {
  const group=new T.Group()
  const crops=new Scenery(), fence=new Scenery()
  const rand=dice(ripe?1505:1220)
  const palette=ripe?[0xe1ad48,0xeac258,0xeacb68,0xe1b345]:[0x83a548,0x76963d,0x96b049,0x8aae54]
  crops.add(cube,0x86603b,0,.01,0,8.45,.045,7.2)
  for(let i=0;i<17;i++) {
    const x=(i-8)*.47
    crops.add(cube,ripe?0xbe8734:0x6f8c3b,x,.16,0,.33,.27,6.95)
    for(let j=0;j<31;j++){
      const z=(j-15)*.225, h=(ripe?.55:.36)+rand()*.18
      crops.add(rock,palette[Math.floor(rand()*4)],x+(rand()-.5)*.07,h*.56,z,.19,h*.54,.22,rand()*.24,(rand()-.5)*.18)
      if(ripe)crops.add(rock,0xf6d479,x+(rand()-.5)*.26,h,z,.057,.15,.065,0,rand()*.4)
    }
  }
  for(const side of [-1,1]){
    const x=side*4.37
    for(let i=-2;i<=2;i++){
      fence.add(pole,0x795035,x,.39,i*1.85,.16,.82,.16)
      fence.add(pole,0x815636,i*1.46,.39,side*3.7,.15,.8,.15)
    }
    for(const y of [.29,.59]){
      fence.add(cube,0x9c7041,0,y,side*3.7,8.74,.1,.095)
      if(side<0)fence.add(cube,0xa67645,x,y,0,.09,.1,7.5)
      else for(const end of [-1,1])fence.add(cube,0x99673f,x,y,end*2.73,.1,.1,2.02)
    }
  }
  for(const [x,z] of [[-3.7,-2.8],[-3.1,-2.6],[-3.5,-1.93]]){
    fence.add(fir,0xeeb84c,x,.71,z,.59,1.65,.59)
    fence.add(pole,0x9f662e,x,.97,z,.49,.09,.49)
  }
  crops.finish(group,false)
  fence.finish(group)
  return group
}

function mill() {
  const model=new T.Group(), base=new Scenery()
  const drum=new T.CylinderGeometry(.74,1,1,12)
  base.add(drum,0xe8d3ae,0,2.45,0,1.85,4.9,1.85)
  base.add(drum,0x937656,0,.31,0,1.9,.62,1.9)
  base.add(fir,0x894537,0,5.48,0,1.92,1.86,1.92)
  base.add(cube,0x55362a,0,.75,1.76,.9,1.5,.2)
  base.add(cube,0x493536,1.57,2.53,0,.15,.74,.41)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    base.add(cube,0x735138,1.52*Math.sin(a),4.54,1.52*Math.cos(a),.87,.17,.16,a)
  }
  base.add(cube,0x66432d,0,4.37,1.7,.49,.46,1.24)
  base.finish(model)
  const wheel=new T.Group()
  wheel.name='sails'
  wheel.position.set(0,4.37,2.34)
  const sails=new Scenery()
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    sails.add(cube,0x704327,-1.75*Math.sin(a),1.75*Math.cos(a),0,.14,3.55,.16,0,a)
    sails.add(cube,0xffedbe,-2.23*Math.sin(a)+.44*Math.cos(a),2.23*Math.cos(a)+.44*Math.sin(a),0,.78,2.34,.07,0,a)
    for(let j=0;j<5;j++){
      const r=1.05+j*.58
      sails.add(cube,0x946239,-r*Math.sin(a)+.44*Math.cos(a),r*Math.cos(a)+.44*Math.sin(a),.05,.94,.065,.06,0,a)
    }
  }
  sails.add(rock,0x8f5c34,0,0,0,.38,.38,.31)
  sails.finish(wheel)
  model.add(wheel)
  model.rotation.y=.35
  return model
}

function enclosure() {
  const group=new T.Group()
  const addWall=(length:number,x:number,z:number,angle:number,gate=false)=>{
    const span=wall(length,false,gate)
    span.position.set(x,0,z)
    span.rotation.y=angle
    if(gate)span.name='timber-gate'
    group.add(span)
  }
  addWall(20,0,-6.5,Math.PI)
  for(const side of [-1,1]){
    addWall(13,10*side,0,side*Math.PI/2)
    addWall(7,6.5*side,6.5,0)
  }
  addWall(6,0,6.5,0,true)
  return group
}

export function surveyStakes(size:{x:number,z:number}){
  const lot=new T.Group()
  const stakes=new Scenery()
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      stakes.add(cube,0x85532e,size.x*side,.37,size.z*end,.12,.74,.12)
      stakes.add(cube,0xffe3a7,size.x*side,.68,size.z*end,.14,.12,.14)
    }
    stakes.add(cube,0xeac78f,side*size.x,.42,0,.04,.04,2*size.z)
    stakes.add(cube,0xeac78f,0,.42,side*size.z,2*size.x,.04,.04)
  }
  stakes.finish(lot,false)
  return lot
}

// The masonry stays full height. The portcullis closes during attacks and
// breaks away from its runners when the entrance is forced.
function gateWorks(group:T.Group){
  const grille=new Scenery(),scars=new Scenery(),debris=new Scenery()
  for(let i=-3;i<=3;i++){
    const x=i*.24,h=1.38+Math.sqrt(.86**2-x*x)
    grille.add(cube,0x48342c,x,h/2+.06,.78,.108,h-.12,.115)
    grille.add(cube,0x363334,x,.17,.78,.126,.22,.13)
    grille.add(cube,0x363334,x,.065,.78,.088,.088,.1,0,Math.PI/4)
  }
  for(const y of [.48,1.13,1.69]){
    grille.add(cube,0x48474a,0,y,.855,1.7,.114,.078)
    for(let i=-3;i<=3;i++)grille.add(cube,0xe2ac4e,i*.24,y,.91,.056,.056,.04,0,Math.PI/4)
  }
  const random=dice(5035)
  for(const side of [-1,1]){
    // Scars across the projecting jambs, loose stones and snapped bars.
    const x=side*.95
    scars.add(cube,0x503c33,x,.38,.97,.048,.72,.035,0,side*.18)
    scars.add(cube,0x503c33,x,.85,.97,.037,.34,.035,0,-side*.37)
    for(let i=0;i<5;i++){
      scars.add(cube,i%2?0xd2b292:0xaf886b,side*(.88+random()*.68),.095,1+random()*.65,
        .17+random()*.22,.19,.28,random()*3,random()*.6)
    }
    debris.add(cube,0x48342c,side*.77,.44,.82,.11,.91,.13,0,-side*.22)
    for(let i=0;i<7;i++){
      debris.add(cube,i%2?0xc4a482:0x927355,side*(.85+random()*1.48),.12,1.26+random()*.8,
        .29+random()*.23,.24,.35,random()*3,random()*.5)
    }
    debris.add(cube,0x48342c,side*1.29,.23,1.75,.12,.14,1.55,side*.76)
    debris.add(cube,0x434347,side*1.45,.29,1.78,.12,.1,1.24,side*1.53)
  }
  function layer(parts:Scenery){
    const layer=new T.Group()
    layer.visible=false
    parts.finish(layer)
    group.add(layer)
    return layer
  }
  return {grille:layer(grille),scars:layer(scars),debris:layer(debris)}
}

export function updateGatehouse(model:T.Group,hp:number,raid=false):boolean{
  const {grille,scars,debris}=model.userData.gateWorks as ReturnType<typeof gateWorks>
  const shut=raid&&hp>0,damaged=hp<75,broken=hp<=0
  if(grille.visible===shut&&scars.visible===damaged&&debris.visible===broken)return false
  grille.visible=shut
  scars.visible=damaged
  debris.visible=broken
  return true
}

export function gatehouse() {
  const group=wall(6,true,true)
  for(const s of [-1,1]){
    const turret=tower(true,true)
    turret.position.set(s*2.7,0,.13)
    turret.scale.set(.79,.94,.79)
    group.add(turret)
  }
  group.userData.gateWorks=gateWorks(group)
  return group
}

function cottage(index:number,home?:Household) {
  const model=house('cottage',false,home,index)
  model.rotation.y=cottageYaw(index)
  model.scale.setScalar(1.08)
  const edge=new Scenery(),random=dice(index+438)
  // Anchor the back hedge to the house so a newly finished or rotated
  // plot looks the same before and after saving the game.
  for(let i=0;i<8;i++){
    edge.add(foliage,[0x588438,0x659443,0x719c3b][(i+index)%3],
      -1.04+i*.30,.18,-1.16,.24,.18+random()*.17,.24,random()*tau)
  }
  for(const side of [-1,1]){
    for(let k=0;k<5;k++){
      const x=side*(1.19+random()*.22),z=random()*2.55-1.06
      for(let i=0;i<4;i++){
        const h=.12+random()*.18
        edge.add(fir,i%2?0x647a34:0x889d46,x+random()*.18,h*.47,z+random()*.23,.055,h,.04,0,random()-.5)
      }
    }
  }
  for(let i=0;i<12;i++){
    const r=.028+random()*.076
    edge.add(rock,i%2?0xbdac8c:0x988971,-1.21+random()*1.43,.02,1.23+random()*.8,r,.45*r,r*.79,random()*tau)
  }
  edge.finish(model,false)
  // Preserve the tone variation in the hand-laid roof tiles.
  const stains=[0xe1a451,0xa75a3b,0xc48446,0xc79d54,0xab5837,0x946139]
  const stain=new T.Color(stains[index%stains.length])
  const tile=new T.Color()
  model.traverse(part=>{
    if(!(part instanceof T.InstancedMesh) || !part.instanceColor)return
    for(let i=0;i<part.count;i++){
      part.getColorAt(i,tile)
      if(tile.r>.35&&tile.r>tile.g*3&&tile.b<.12)part.setColorAt(i,tile.lerp(stain,.76))
    }
  })
  return model
}

export function createManorWorld(scene:T.Scene,scenario?:Scenario,lots:Building[]=[]) {
  const t=terrain(scenario,lots)
  const {season,form}=t
  scene.background=new T.Color(0xcee1ce)
  const sun=new T.DirectionalLight(season?.sun??0xffe6bc,form==='forest'?2.08:2.36)
  sun.position.set(form==='bend'?29:-32,scenario?.palette==='autumn'&&!scenario.original?37:50,23).multiplyScalar(1.8)
  sun.castShadow=true
  // A diagonal view of the estate projects both axes onto the shadow map.
  const extent=Math.ceil(routeRadius*Math.SQRT2)
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:200})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.035
  sun.shadow.bias=-.00025
  sun.shadow.radius=2
  const sky=new T.HemisphereLight(season?.sky??0xe4f2ff,season?.earth??0xf9d6ba,1.72)
  scene.add(sun,sky)
  const {texture,wear,sites,pack,restore}=groundWear(t.river,t.side)
  const roads=landscape(scene,t,texture)
  let streetTargets:{x:number,z:number}[]=roads,lanes:ReturnType<typeof streetSpurs>=[]
  let streetLayout:Street[]=[]
  const crags=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true}))
  crags.castShadow=crags.receiveShadow=true
  crags.name='Hillside outcrops'
  let reliefKey=''
  let visibleTrees:Point[]=[]
  let approaches:ReturnType<typeof connections>
  let previewKey=''
  const {clearTrees,reveal,trees}=woodland(scene,t,(plots,trees)=>{
    visibleTrees=trees
    previewKey=''
    const paths=connections(plots,streetTargets,trees,t.river,t.variant?.layout,t.side,barriers(t.variant))
    approaches=paths
    sites(plots,trees,[...paths.values(),...pavedStreets(paths.values(),manorRoads(t.variant)),...lanes])
    const key=plots.map(b=>b.id+':'+Number(b.progress>0)+':'+(b.dividers?.length??0)).join('/')
    if(t.variant&&!t.variant.legacyLand&&reliefKey!==key){
      reliefKey=key
      crags.geometry.dispose()
      crags.geometry=cragGeometry(t.variant,t,plots,[...paths.values(),...lanes])
      crags.visible=crags.geometry.attributes.position.count>0
      if(!crags.parent)scene.add(crags)
    }
  })
  function clearSites(plots:Building[],streets:Street[]=[]){
    if(streets!==streetLayout){
      streetLayout=streets
      lanes=streetSpurs(streets)
      streetTargets=[...roads,...lanes.flatMap(s=>s.points)]
      reliefKey=''
    }
    t.fit(plots)
    clearTrees(plots,streets)
  }
  // Cache the snapped lot. Camera motion alone doesn't need another search.
  const guide=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffedac,transparent:true,opacity:.88,depthWrite:false}),512)
  guide.visible=false
  guide.frustumCulled=false
  scene.add(guide)
  function canPave(b:Building){return !!approaches?.has(b)}
  function previewPath(b?:Pick<Building,'kind'|'x'|'z'|'turns'>,paving=false){
    guide.visible=!!b
    if(!b)return
    const key=[paving,b.kind,b.x,b.z,b.turns,lots.length].join('/')
    if(key===previewKey)return
    previewKey=key
    guide.count=0
    let points:{x:number,z:number}[]
    if(paving){
      const branch=approaches.get(b as Building)
      if(!branch)return
      const links=pavedStreets(approaches.values(),manorRoads(t.variant),branch)
      points=[...pavingPoints(branch),...links.flatMap(l=>l.points)]
    }else{
      const extra={...b,progress:1}
      const d=footprint(b.kind,b.turns)
      const trees=visibleTrees.filter(([x,z])=>!treeOnPlot(b,x,z,d))
      const planned=lots.map(l=>l.progress?l:{...l,progress:1})
      const path=connections([...planned,extra],streetTargets,trees,t.river,t.variant?.layout,t.side,barriers(t.variant)).get(extra)
      if(!path)return
      points=path.points
    }
    const matrix=new T.Matrix4()
    let distance=0
    for(const [i,p] of points.entries()){
      const prev=points[i-1]
      if(prev)distance+=Math.hypot(p.x-prev.x,p.z-prev.z)
      if(i && distance<.39 && i!==points.length-1)continue
      const r=i===0||i===points.length-1?.19:.115
      matrix.makeScale(r,1,r).setPosition(p.x,t.height(p.x,p.z)+.09,p.z)
      guide.setMatrixAt(guide.count++,matrix)
      distance=0
    }
    guide.instanceMatrix.needsUpdate=true
  }

  const wheels:T.Object3D[]=[]
  function previewSquare(preview:T.Group,site:{x:number,z:number}){
    for(const stall of preview.children)if(stall.name==='Stall'){
      stall.visible=stallFits(site,stall.position)
    }
  }
  function building(kind:string,index=0,preview=false,home?:Household) {
    const model=buildingModel(kind,index,preview,home)
    model.scale.multiplyScalar(buildingScale(kind))
    return model
  }
  function buildingModel(kind:string,index:number,preview:boolean,home?:Household) {
    const model=new T.Group()
    switch(kind){
      case 'yard': return trainingYard()
      case 'range': return archeryRange()
      case 'stable': return stableYard()
      case 'dock': return fishingDock()
      case 'keep':
        model.add(house('hall',true))
        model.scale.set(1.23,1.08,keepDepthScale)
        break
      case 'hall':
        model.add(house('hall',false))
        model.scale.set(1.24,1.1,1.22)
        break
      case 'farm': return field(index%2===0)
      case 'wall': return enclosure()
      case 'gatehouse': return gatehouse()
      case 'chapel': return chapel()
      case 'square': {
        const site=lots[index]??{x:0,z:0}
        const floor=t.height(site.x,site.z)
        const level=(x:number,z:number)=>t.height(site.x+x,site.z+z)-floor
        return marketSquare(squareCorners.filter(c=>preview||stallFits(site,c)),level,preview)
      }
      case 'cottage': return cottage(index+(t.variant?.layout??0),home)
      case 'wood': {
        model.add(house('workshop',false))
        for(const s of [-1,1]){
          const logs=timberLoad()
          logs.position.set(s*2.35,0,.32)
          model.add(logs)
        }
        break
      }
      case 'store': {
        const stores=campStores()
        stores.sacks.forEach(sack=>sack.visible=true)
        stores.scale.setScalar(1.47)
        model.add(stores)
        break
      }
      case 'watch': return tower(false,false)
      case 'market': {
        const stall=house('market',false)
        stall.scale.setScalar(1.34)
        model.add(stall)
        break
      }
      case 'quarry': {
        const stones=new Scenery()
        const rand=dice(51)
        for(let i=0;i<23;i++){
          const r=.45+rand()*.96
          stones.add(rock,i%2?0xbab3a1:0x908c81,rand()*5.6-2.8,.2,-1.6-rand()*1.5,r,r*1.3,r,rand()*tau,.12)
        }
        stones.finish(model)
        const yard=masonsYard()
        yard.scale.setScalar(1.4)
        model.add(yard)
        break
      }
      case 'mill': {
        const windmill=mill()
        if(!preview)wheels.push(windmill.getObjectByName('sails')!)
        model.add(windmill)
        break
      }
    }
    return model
  }
  function update(seconds:number) {
    for(const wheel of wheels)wheel.rotation.z=.46-seconds*.48
  }
  function removeBuilding(model:T.Group){
    const index=wheels.findIndex(wheel=>model.getObjectById(wheel.id))
    if(index>=0) wheels.splice(index,1)
    scene.remove(model)
    model.traverse(part=>{if(part instanceof T.InstancedMesh)part.dispose()})
  }
  return {building,previewSquare,previewPath,canPave,reveal,trees,clearSites,removeBuilding,update,wear,pack,restore,height:t.height,fit:t.fit,side:t.side,bridgeZ:t.bridgeZ,river:t.river}
}
