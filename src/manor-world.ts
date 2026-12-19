import {breeze} from './manor-breeze.ts'
import {Scenery,standard,cube,foliage,rock,fir,pole,matte,dice,tau} from './manor-props.ts'
import {mill,field,fishingDock} from './manor-industries.ts'
import {riverSurface} from './manor-river.ts'
import {forestShapes,canopyMaterial,meadowShapes,meadowMaterial} from './manor-foliage.ts'
import type {Street,StreetMap} from './manor-streets.ts'
import {dummyX,dummyZ} from './manor-yard.ts'
import {bullseyeY,firingZ,targetZ} from './manor-range.ts'
import {routeRadius} from './manor-bounds.ts'
import {buildingScale,personScale} from './manor-scale.ts'
import {poseHorse} from './manor-rider.ts'
import {finishBuilding} from './manor-miniature.ts'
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
import { building as house, chapel, marketSquare, type Household, musterRack, campHearth, campTent, campStores, provisionCart, masonsYard, timberLoad, tower, wall } from './architecture.ts'
import { localPoint, footprint, type Building } from './manor-sim.ts'

import { connections, cottageYaw, keepDepthScale, treeOnPlot } from './manor-paths.ts'
import { groundMaterial, groundWear } from './manor-ground.ts'
import { geography } from './manor-terrain.ts'
import { createSurface,groundSize } from './manor-surface.ts'
import type { Scenario } from './manor-scenario.ts'

type Point = [number, number]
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
      ctx.strokeStyle='#00ee00'
      ctx.lineWidth=.205
      ctx.beginPath()
      for(let i=0;i<line.length;i++){
        const p=line[i],n=normals[i],r=side*.51+Math.sin(i*.11)*.052+Math.cos(i*.021)*.048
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

function landscape(scene:T.Scene,t:Terrain,traffic:T.Texture,time:{value:number}) {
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
  scene.add(riverSurface(t.river,season?.water??0x4b9fa3,time))
  return map.roads
}

const targetDisc=new T.CylinderGeometry(.5,.5,1,24)
// A sun-bleached shooting lane and a pair of scuffed circles around the
// pells. Each patch fades back into the soil through a ragged outer ring.
function yardSoil(group:T.Group,s:Scenery,range:boolean){
  const rand=dice(range?454:72),width=range?6.92:7.12
  s.add(cube,0xb68c59,0,.006,0,width,.05,5.68)
  const vertices:number[]=[],tints:number[]=[]
  const wash=new T.Color(0xffdfa2)
  for(const sign of range?[0]:[-1,1]){
    const centre=sign*dummyX,radius=range?2.22:1.66
    const disk=Array.from({length:19},(_,i)=>{
      const a=i*tau/19
      return [Math.sin(a)*radius*(.84+rand()*.15),Math.cos(a)*(range?2.68:2.29)*(.83+.16*rand())]
    })
    for(let i=0;i<disk.length;i++){
      const a=disk[i],b=disk[(i+1)%disk.length]
      for(const [p,w] of [[a,.35],[b,.35],[[0,0],0],[a,1],[b,1],[b,.35],[a,1],[b,.35],[a,.35]] as const){
        vertices.push(centre+w*p[0],.038,.12+w*p[1])
        tints.push(wash.r,wash.g,wash.b,w===1?0:w===0?.61:.39)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,4))
  g.computeVertexNormals()
  const dust=new T.Mesh(g,packedEarth)
  dust.receiveShadow=true
  dust.userData.ownGeometry=true
  group.add(dust)
  for(let i=0;i<133;i++){
    const x=rand()*(width-.19)-width/2,z=rand()*5.48-2.74
    const pile=Math.abs(x)>2.68||z< -1.5
    const length=pile?.08+rand()*.24:.043+rand()*.106
    s.add(cube,i%3?(pile?0xe8c07d:0xe3b97d):0x946338,x,.044,z,length,.008,pile?.037:.03,rand()*tau)
    if(i%3===0&&pile)s.add(rock,0xb19169,x+.05,.054,z-.11,.067,.047,.044,rand()*tau)
    if(Math.abs(x)>3.21||z< -2.37){
      for(let j=-1;j<=1;j++)s.add(fir,0x8a962d,x+j*.055,.103,z,.06,.17+rand()*.19,.046,rand()*tau,j*.51)
    }
  }
}
const packedEarth=new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:1})

function archeryRange(){
  const model=new T.Group(), lane=new Scenery(), random=dice(187)
  const oak=0x714225, rail=0xa16b3c, gold=0xefbb54, blue=0x264f70, linen=0xffebbe
  // Worn track, chalk shooting line and open entrance.
  yardSoil(model,lane,true)
  lane.add(cube,linen,0,.05,firingZ-.24,2.42,.015,.092)
  for(const side of [-1,1]){
    const x=side*3.42
    for(const z of [-2.75,-.92,.92,2.75]){
      lane.add(cube,oak,x,.51,z,.16,1.02,.16)
      lane.add(cube,rail,x,1.03,z,.18,.06,.18)
    }
    for(const y of [.35,.77])lane.add(cube,rail,x,y,0,.105,.13,5.5)
    for(let j=0;j<3;j++)lane.beam(rail,[x,.34,j*1.84-2.75],[x,.78,j*1.84-.91],.076)
    // Standards frame the backstop, leaving the bullseye clear.
    lane.add(pole,oak,x,1.56,-2.75,.13,3.12,.13)
    lane.add(foliage,gold,x,3.17,-2.75,.11,.15,.11)
    lane.add(standard,0xffffff,x,2.61,-2.75,.77,.8,.83,side>0?Math.PI:0)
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
  for(let i=0;i<92;i++){
    const x=random()*5.9-2.95
    lane.add(cube,i%3?0xeec269:0xc18532,x,.09+random()*1.38,-2.194,.025,.07+random()*.135,.021,0,.4-random()*.86)
  }
  // Discs face the entrance, with the painted face at targetZ.
  for(const [diameter,depth,color] of [[2,.35,0x935228],[1.91,.06,0xefbc5b],[1.64,.03,0x82382a],
    [1.53,.02,linen],[1.15,.014,0xc33422],[.79,.009,linen],[.43,.004,0xb2281e]]){
    lane.add(targetDisc,color,0,bullseyeY,targetZ-depth,diameter,depth*1.4,diameter,0,0,Math.PI/2)
  }
  for(let i=0;i<19;i++){
    const a=random()*tau,r=.1+.36*random()
    lane.add(cube,0x80341d,r*Math.cos(a),bullseyeY+r*Math.sin(a),targetZ,.016,.048,.012,0,random()*.87)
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
  yardSoil(model,yard,false)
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
    yard.beam(rail,[side*1.06,.29,2.8],[side*3.48,.8,2.8],.086)
    for(let i=-1;i<=1;i++)yard.add(cube,0x543c2c,x,.93+i*.053,2.8,.181,.04,.181)
    // Household standards and a rack of upright spears.
    const post=side*3.1
    yard.add(pole,oak,post,1.68,-2.64,.14,3.36,.14)
    yard.add(fir,gold,post,3.46,-2.64,.115,.3,.115)
    yard.add(standard,0xffffff,post,2.54,-2.64,.78,1.2,.9,side>0?Math.PI:0)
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
    pivot.userData.articulated=true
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
    // The ties compress the straw. Loose ends splay below the tabard.
    for(let i=0;i<17;i++){
      const a=i*tau/17
      dummy.add(cube,i%2?0xe5aa4b:0xf7c569,.327*Math.sin(a),.493,.29*Math.cos(a),.083,.21+random()*.186,.069,a,0,-.42)
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6
      dummy.add(rock,gold,.276*Math.sin(a),1.71,.248*Math.cos(a),.031,.03,.034)
    }
    for(const x of [-.094,.094])dummy.add(cube,0x69432e,x,1.528,.226,.035,.076,.035,0,Math.sign(x)*.28)
    dummy.add(cube,0x6e4228,0,1.416,.204,.104,.024,.022,0,.14)
    dummy.add(pole,0x734322,0,1.334,0,.53,.091,.47)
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
  // A short ventilated loft above the tie beam and a loading hatch. The
  // boards over the hay match the bays below, clear of all mounting lines.
  for(const side of [-1,1]){
    const x=side*.62
    s.add(cube,plank,x,2.917,-.819,.095,1.29,1.13)
    s.add(cube,beam,x,3.425,-.819,.121,.139,1.17)
    s.add(cube,beam,x,2.904,-.225,.134,1.23,.144)
    s.add(cube,0xa94e2b,side*.397,3.774,-.837,1.087,.113,1.59,0,-side*.658)
    s.add(cube,0x64341f,side*.397,3.754,-.02,1.093,.134,.096,0,-side*.658)
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const t=.094+j*.199
      s.add(cube,(k+j)%3?0xc36335:0xb45331,side*t,4.164-.771*t,-1.502+.326*k,.269,.071,.321,0,-side*.71)
    }
    s.add(cube,beam,side*.493,3.757,-.126,.096,.717,.08,0,side*.86)
    // Tether rings and a water pail at each outer corner.
    s.add(pole,0xb27945,side*2.573,.223,.479,.454,.39,.454)
    for(const y of [.106,.357])s.add(pole,0x504234,side*2.573,y,.479,.466-y*.16,.049,.466-y*.16)
    s.add(pole,0x4d8588,side*2.573,.424,.479,.329,.016,.329)
  }
  s.add(cube,plank,0,3.072,-1.419,1.297,.972,.099)
  for(let j=0;j<4;j++)s.add(cube,oak,0,3.615+j*.124,-1.404,1.014-j*.278,.151,.12)
  s.add(cube,0x783520,0,4.129,-.812,.176,.119,1.67)
  s.add(cube,beam,0,3.53,-.168,1.32,.121,.117)
  s.add(cube,0x40281b,0,3.097,-.349,1.129,.827,.09)
  s.add(cube,beam,0,2.704,-.118,1.398,.132,.54)
  for(let i=-3;i<=3;i++){
    s.add(rock,i%2?0xe9ae44:0xd89b3c,i*.138,2.836,-.152,.153,.173+random()*.164,.19,i*.34)
  }
  for(let j=0;j<4;j++)s.add(cube,plank,0,3.64+j*.129,-.174,1.024-j*.28,.112,.077)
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
  const rack=musterRack(stage)
  rack.position.set(x-1.986,height(x-1.986,z+1.392),z+1.392)
  rack.rotation.y=.41
  group.add(rack)
  const fire=campHearth()
  fire.position.set(x,height(x,z),z)
  group.add(fire)
  finishBuilding(group)
  return group
}

export function merchantWagon(){
  const group=new T.Group()
  const cart=provisionCart(true)
  cart.rotation.y=Math.PI
  const mount=stableHorse(3,false)
  const {horse}=mount
  horse.position.z=2.34
  horse.userData.articulated=true
  group.add(cart,horse)
  const cover=new Scenery()
  for(const s of [-1,1]){
    for(const z of [-.87,.87])cover.add(cube,0x634127,s*.63,1.34,z,.09,1.46,.09)
    cover.add(cube,0x523825,s*.52,.93,2.21,.095,.14,.28)
    cover.add(cube,0xb88744,s*.52,1.12,2.32,.065,.49,.095,0,s*.32)
    cover.add(rock,0xefbd64,s*.54,.98,2.25,.065,.063,.063)
    cover.add(cube,0x633623,s*.68,1.08,0,.065,.079,2.08)
    cover.add(cube,0xffcf63,s*.892,1.79,0,.042,.324,.324,0,0,Math.PI/4)
    cover.add(rock,0x813d57,s*.91,1.79,0,.042,.119,.119)
    for(const z of [-.85,0,.85])cover.add(cube,0xd7a556,s*.71,1,z,.038,.134,.09)
    for(let j=-3;j<=3;j++){
      const stripe=Math.abs(j)===2?0xf5d38c:j%2?0x753e66:0x915477
      cover.add(cube,stripe,s*.27,2.13,j*.31,.558,.069,.312,0,-s*.19)
      cover.add(cube,stripe,s*.69,1.967,j*.31,.41,.069,.312,0,-s*.67)
      cover.add(cube,stripe,s*.846,1.717,j*.31,.064,.264,.31)
      cover.add(pole,stripe,s*.846,1.596,j*.31,.274,.054,.256,0,Math.PI/2)
    }
  }
  cover.finish(group)
  finishBuilding(group)
  return Object.assign(group,{
    travel(z:number,time:number){
      // The cart faces local -Z. Settle into the stop even on a paused save.
      cart.wheels.rotation.x=(9-z)/.525
      poseHorse(mount,(9-z)*3.8/personScale,z>9,time)
    }
  })
}

export function stableHorse(index:number,tacked=true){
  const coat=[0x965338,0x59362d,0xd9c8a9,0xb77a43][index]
  const shade=[0x74351f,0x37242a,0xa38e76,0x8f552f][index]
  const mane=[0x38251e,0x20191e,0x605149,0xe2bb71][index]
  const leather=0x48291f, brass=0xe6af50, star=0xffe8c2
  const horse=new T.Group(), body=new T.Group(), neck=new T.Group(), tail=new T.Group()
  const barrel=new Scenery(), bridle=new Scenery(), plume=new Scenery()
  horse.add(body)
  body.add(neck,tail)
  horse.userData={body,neck,tail,phase:index*2.41}
  // Taper between the shoulders and rounded quarters. The head nods from
  // the withers and the tail sweeps from the base of the dock.
  barrel.add(foliage,coat,0,.94,-.06,.465,.419,.974)
  barrel.add(foliage,coat,0,1.006,.513,.452,.47,.475)
  barrel.add(foliage,coat,0,1.02,-.609,.464,.462,.482)
  barrel.add(foliage,shade,0,.684,-.02,.332,.152,.65)
  neck.position.set(0,1.27,.52)
  bridle.add(foliage,coat,0,.138,.14,.305,.574,.333,0,0,.46)
  bridle.add(foliage,coat,0,.471,.44,.258,.281,.412,0,0,.46)
  bridle.add(foliage,coat,0,.388,.686,.202,.212,.349,0,0,.47)
  bridle.add(foliage,0x493128,0,.274,.901,.194,.153,.199,0,0,.32)
  if(index!==2)bridle.add(foliage,star,0,.594,.676,index===0?.081:.049,.077,.31,0,0,.52)
  for(let i=0;i<6;i++){
    const y=i*.105
    bridle.add(foliage,mane,.015*Math.sin(i*2),.086+y,-.19+y*.52,.146,.148,.177,0,0,.52)
  }
  bridle.add(foliage,mane,.03,.705,.491,.136,.084,.165,.3,0,.63)
  tail.position.set(0,1.19,-.967)
  plume.add(foliage,mane,0,-.203,-.09,.125,.305,.127,0,0,.46)
  plume.add(foliage,mane,0,-.518,-.147,.158,.413,.148,0,0,.05)
  plume.add(foliage,mane,.051,-.799,-.125,.087,.216,.082,0,0,-.18)
  if(tacked){
    // Two lengths per rein. The bit moves with the bridle while the
    // other end rests over the pommel between the rider's hands.
    const reins=new T.InstancedMesh(cube,matte,4)
    const colour=new T.Color(leather)
    for(let i=0;i<4;i++)reins.setColorAt(i,colour)
    reins.castShadow=reins.receiveShadow=true
    horse.userData.reins=reins
    body.add(reins)
    barrel.add(foliage,leather,0,1.27,-.12,.446,.13,.52)
    barrel.add(foliage,leather,0,1.347,-.46,.364,.15,.142)
    barrel.add(foliage,leather,0,1.342,.198,.345,.113,.119)
  }else barrel.add(foliage,leather,0,1.056,.541,.49,.426,.218,0,0,.23)
  for(const side of [-1,1]){
    bridle.add(fir,coat,side*.142,.721,.308,.095,.298,.08,0,-side*.24,-.16)
    bridle.add(fir,shade,side*.142,.718,.339,.061,.21,.071,0,-side*.24,-.16)
    bridle.add(rock,0x261b17,side*.226,.524,.544,.049,.052,.062)
    bridle.add(rock,star,side*.256,.542,.564,.017,.018,.016)
    bridle.add(rock,0x211c1a,side*.131,.301,1.009,.038,.05,.046)
    bridle.add(cube,leather,side*.184,.383,.748,.04,.282,.053,0,0,.53)
    bridle.add(cube,leather,side*.238,.427,.44,.041,.057,.648,0,0,.421)
    bridle.add(rock,brass,side*.224,.278,.752,.056,.056,.055)
    if(tacked){
      barrel.add(cube,0x234b71,side*.405,1.044,-.113,.092,.455,.895,0,0,side*.12)
      barrel.add(cube,brass,side*.471,.874,-.112,.046,.054,.91,0,0,side*.12)
      barrel.add(cube,brass,side*.472,1.032,-.385,.036,.134,.134,0,0,.785)
      barrel.add(cube,leather,side*.456,1.112,.094,.052,.317,.106)
      barrel.add(cube,brass,side*.466,.969,.094,.077,.046,.217)
    }else{
      barrel.add(rock,brass,side*.452,1.07,.548,.065,.074,.08)
    }
  }
  bridle.add(cube,leather,0,.502,.796,.372,.054,.059,0,0,.53)
  bridle.finish(neck)
  plume.finish(tail)
  barrel.finish(body)
  const legs:T.Group[]=[]
  for(const side of [-1,1])for(const end of [-1,1]){
    const upper=new T.Group(),knee=new T.Group(),hoof=new T.Group()
    const thigh=new Scenery(),shin=new Scenery(),foot=new Scenery()
    const sock=(index+legs.length)%3===0
    thigh.add(foliage,coat,0,.004,0,.163,.341,.215,0,0,end*.11)
    thigh.add(pole,coat,0,-.23,0,.196,.42,.19)
    shin.add(rock,shade,0,0,0,.113,.112,.117)
    shin.add(pole,shade,0,-.152,0,.149,.305,.146)
    shin.add(pole,sock?star:shade,0,-.324,0,.153,.194,.15)
    foot.add(rock,0x321f1a,0,.01,.037,.113,.093,.142)
    foot.add(cube,0x30211d,0,-.029,.04,.164,.06,.199)
    thigh.finish(upper)
    shin.finish(knee)
    foot.finish(hoof)
    upper.add(knee)
    knee.add(hoof)
    upper.position.set(side*.239,.87,end*.58)
    knee.position.y=hoof.position.y=-.405
    upper.userData={knee,hoof}
    horse.add(upper)
    legs.push(upper)
  }
  return {horse,legs}
}

function woodland(scene:T.Scene,{height,river,season,variant,form,bridgeZ,hasRiver,side:bankSide}:Terrain,sites:ReturnType<typeof groundWear>['sites'],time:{value:number},traffic:T.Texture) {
  const {grove,distant,rand}=woodlandLayout(variant,true)
  const land=new Scenery(), details=new Scenery()
  const {grass,daisy}=meadowShapes
  const signs:T.Group[]=[]
  const orchard=new Scenery()
  const trunks:Point[]=[]
  const crowns:number[]=[]
  const branches:number[]=[]
  const pick=<T,>(palette:T[])=>palette[Math.floor(rand()*palette.length)]
  const leaves=season?.leaves??[[0x547b39,0x739640,0x88a848],[0x336643,0x4f803c,0x6d9846],
    [0x527236,0x89a33f,0xa9b146],[0x316044,0x427848,0x638c43]]
  const {trunk,bough,crown}=forestShapes
  const pine=[[0x224638,0x336248,0x507e51],[0x22493e,0x376155,0x49805c],
    [0x2c503c,0x406e46,0x638951],[0x254a42,0x315c50,0x417569]]
  const tint=new T.Color()
  // The pathfinder owns trunk locations. Shape the crowns and undergrowth
  // within that grove, and fade a whole family of shoots with its trunk.
  const stature=(yaw:number)=>.94+.19*Math.sin(3*yaw)
  const breadth=(yaw:number)=>.99+.13*Math.cos(4*yaw)
  for(const {x,z,scale,broadleaf,yaw,tilt,palette,layers} of grove){
    const y=height(x,z)
    trunks.push([x,z])
    const bark=tilt<0?0x714a32:0x64462f
    const wide=breadth(yaw),tall=stature(yaw)
    const base=scale*wide*(broadleaf?1:.65)
    orchard.add(trunk,bark,x,y,z,base,scale*tall,base,yaw,tilt)
    const colors=broadleaf?leaves[Math.floor(palette*leaves.length)]:pine[Math.floor(4*yaw/tau)]
    const spread=Math.cos(yaw),rise=Math.sin(yaw)
    for(const [i,p] of layers.entries()){
      if(broadleaf){
        crowns.push(trunks.length-1)
        const dx=p.x-x,dz=p.z-z
        const u=x+(dx*spread-dz*rise)*wide,v=z+(dx*rise+dz*spread)*wide
        const r=p.radius*wide*(1+tilt*1.3),h=p.radius*tall*(1.02+rise*.16)
        const hue=tint.setHex(colors[i===4?2:i%2]).multiplyScalar(1+tilt*2).getHex()
        orchard.add(crown,hue,u,y+p.y*tall,v,r,h,r*.94,p.yaw,.22*rise)
      }else{
        branches.push(trunks.length-1)
        const r=p.radius*wide*(1+tilt*2+Math.cos(p.yaw)*.055)
        const h=scale*tall*(2.3-i*.05+rise*.17)
        const hue=tint.setHex(colors[i]).multiplyScalar(1+tilt*2.8).getHex()
        orchard.add(bough,hue,x+rise*i*.05*scale,y+p.y*tall+rise*i*.09,z+spread*i*.08*scale,r,h,r,p.yaw,tilt)
      }
    }
    if(broadleaf&&Math.sin(yaw*4.1)>-.35){
      for(let i=0;i<2;i++){
        const a=yaw+i*1.03,u=x+.64*Math.cos(a),v=z+.64*Math.sin(a)
        const h=height(u,v)
        if(Math.abs(h-y)>.21)continue
        const r=Math.min(1,scale+.12)*(.51-i*.17)
        crowns.push(trunks.length-1)
        orchard.add(crown,leaves[0][i],u,h+r*.78,v,r,r*(i?1.15:1.48),r,a)
      }
    }
  }
  if(variant){
    if(form==='hill'||form==='valley'||variant.estate==='quarry'){
      // Preserve the detail stream of existing seeds after moving the ridge
      // to its own generator (five random samples per former boulder).
      for(let i=0;i<145*5;i++)rand()
    }
    if(form==='crossroads'){
      const [,east,west]=manorRoads(variant)
      for(const [x,z] of [[-2,9.8],[east.line[108].x,east.line[108].z-1.6],[west.line[126].x,west.line[126].z+1.6]]){
        const post=new Scenery(),sign=new T.Group()
        post.add(cube,0x664325,0,.98,0,.16,2.18,.16)
        post.add(cube,0x49443b,0,2.02,0,.2,.09,.2)
        post.add(cube,0xc6904e,0,2.08,0,.22,.07,.22)
        for(const side of [-1,1]){
          const h=side>0?1.78:1.4
          post.add(cube,side>0?0xb58450:0x935e37,.18*side,h,.11,1.05,.27,.09)
          post.add(cube,0x59351d,0,h,.17,.055,.055,.036)
          for(const slope of [-1,1])post.add(cube,0xf6d286,.56*side,h+.05*slope,.165,.137,.047,.02,0,-slope*side*.78)
        }
        post.finish(sign)
        sign.position.set(x,height(x,z),z)
        signs.push(sign)
        scene.add(sign)
      }
    }
  }
  const lanes=manorRoads(variant)
  function onLane(x:number,z:number,padding=.2){
    for(const {line,width} of lanes){
      const r2=(width*.5+padding)**2
      for(let n=0;n<line.length;n+=4){
        const p=line[n]
        if((p.x-x)**2+(p.z-z)**2<r2)return true
      }
    }
    return false
  }
  const skyline=new Scenery(),fringe=new Scenery()
  for(const {x,z,radius,tint} of distant){
    const a=x+z
    if(onLane(x,z,radius*.65))continue
    if(Math.max(Math.abs(x),Math.abs(z))>=routeRadius+20){
      skyline.add(forestShapes.skylineFir,tint,x,height(x,z),z,radius,radius,radius,a)
      continue
    }
    const w=radius*breadth(a)
    fringe.add(forestShapes.fringeFir,tint,x,height(x,z),z,w,radius*stature(a),w,a)
    // Low bracken and loose stones around the roots soften the
    // transition from meadow to forest beyond the edge of the estate.
    const u=x+w*.77*Math.cos(a-.84),v=z+w*.77*Math.sin(a-.84)
    details.add(grass,0x7d9643,u,height(u,v),v,.34,.55,.34,a)
    if(Math.sin(x+z*2)>.38)details.add(rock,0x847d6d,u,height(u,v),v,.31,.23,.42,a)
    // A few young firs gather at the edge of a stand, safely outside
    // the route grid. Leave both approaches to the raider camps clear.
    if(Math.cos(x*1.7+z)<.18)continue
    for(let n=0;n<2;n++){
      const u=x+Math.cos(a+n)*1.15*w,v=z+Math.sin(a+n)*1.15*w
      if(Math.max(Math.abs(u),Math.abs(v))<routeRadius+1||Math.abs(u-river(v))<4||onLane(u,v))continue
      if(Math.abs(u)<8&&v>routeRadius||bankSide*u< -routeRadius&&Math.abs(v-11)<5.5)continue
      const r=w*(.58-.22*n)
      fringe.add(forestShapes.fringeFir,n?0x3b6558:0x467548,u,height(u,v),v,r,r*.88,r,a+.72)
    }
  }
  // Never place reeds in a dock's working area. The dock can move as
  // players survey a site, so the final clearance happens in clearTrees.
  const shore=dice(0xad513^(variant?.seed??0))
  if(hasRiver)for(let i=0;i<520;i++){
    const z=shore()*108-54,side=shore()<.5?-1:1
    if(Math.abs(z-bridgeZ)<1.7)continue
    const x=river(z)+side*(2.22+shore()*1.05)
    const r=.058+shore()**2*.47
    const hue=[0x716e62,0xaa997a,0x918e7e,0xb6a78e][Math.floor(shore()*4)]
    details.add(rock,hue,x,height(x,z),z,r,r*.68,r*.9,shore()*tau,.17)
    if(shore()<.25){
      const u=x+side*.65
      details.add(foliage,0x568543,u,height(u,z),z,r*.95,r*.76,r,shore()*tau)
    }
    // Dense pockets of reed beds alternate with small gravel beaches.
    if(Math.cos(z*.68+side)+Math.sin(z*1.3+side)+shore()<.79)continue
    const bank=shore()<.63?side:bankSide
    const n=3+Math.floor(shore()*4)
    for(let j=0;j<n;j++){
      const v=z+shore()*.72,u=river(v)+bank*(2.35+shore()*.58)
      const h=.29+shore()*.46
      const reed=[0xc0a158,0x989a4b,0x769045][j%3]
      details.add(grass,reed,u,height(u,v),v,.19,h,.19,shore()*tau)
    }
  }
  for(let i=0;i<1530;i++){
    const x=rand()*108-54,z=rand()*108-54
    if(Math.abs(x-river(z))<3.5||Math.abs(x)<2.6||Math.abs(x)<10&&z<14&&z>-16||x<-11&&x>-21&&z>-2&&z<28||onLane(x,z))continue
    const bloom=rand()>(season ? .54 : .79)
    const count=3+Math.floor(4*rand())
    for(let j=0;j<count;j++){
      const u=x+(rand()-.5)*.91,v=z+(rand()-.5)*.79
      const y=height(u,v)
      const h=.13+rand()*.21,yaw=rand()*tau,r=.1+rand()*.085
      details.add(grass,pick([0x849d46,0x6d884a,0x99ab53]),u,y,v,r,h,r,yaw)
      if(bloom&&j%3!==0)details.add(daisy,j%2?0xffefbe:season?.blossom??0xf9c453,u,y,v,r,h,r,yaw)
    }
  }
  // Low clumps along the lane, with a few exposed stones. Keep them
  // within the existing verge and out of the middle of the road.
  const scatter=dice(9301^(variant?.seed??0))
  function verge(x:number,z:number){
    const grassy=scatter()<.72
    for(let i=0;i<3+scatter()*4;i++){
      const u=x+(scatter()-.5)*.45,v=z+(scatter()-.5)*.31
      if(grassy){
        const h=.09+scatter()*.16
        details.add(grass,scatter()<.5?0x73883d:0x99a74c,u,height(u,v),v,.125,h,.125,scatter()*tau)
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
  // The well is also the landmark for the market crossroads. Lay a
  // projecting stone coping, then a windlass, bucket and shingled roof.
  const well=height(2.45,5)
  land.add(pole,0x234342,2.45,well+.2,5,1.25,.4,1.25)
  for(let j=0;j<4;j++)for(let i=0;i<10;i++){
    const a=(i+j*.5)*tau/10,top=j===3
    const grey=pick(top?[0xdfc9a4,0xc8b899,0xcdbd99]:[0xaba18b,0xb9ae97,0x998b74])
    land.add(cube,grey,2.45+.63*Math.sin(a),well+(top?.71:.10+j*.21),5+.63*Math.cos(a),
      .397,top?.15:.202,top?.31:.22,a)
  }
  for(const s of [-1,1]) {
    land.add(cube,0x663922,2.45+s*.59,well+1,5,.156,2,.16)
    land.add(cube,0x44392f,2.45+s*.59,well+.9,5,.17,.095,.17)
    land.add(cube,0x573420,2.45,well+2.03,5+s*.36,1.93,.12,.94,0,0,s*.53)
    land.add(cube,0xc08b52,2.45,well+1.814,5+s*.76,1.98,.085,.083)
    for(let row=0;row<3;row++)for(let k=0;k<8;k++){
      const u=.135+row*.257
      land.add(cube,pick([0x98522f,0xab6744,0x8c4830,0x8e5032]),
        2.45+(k-3.5)*.244,well+2.34-u*.596,5+s*u,.238,.045,.342,0,0,s*.57)
    }
  }
  land.add(cube,0x66381d,2.45,well+2.34,5,2.04,.105,.16)
  land.add(pole,0x8e5e32,2.45,well+1.44,5,.14,1.66,.14,0,Math.PI/2)
  for(let i=-3;i<=3;i++)land.add(pole,i%2?0xc39562:0xcda56f,2.45+i*.041,well+1.44,5,.221,.04,.221,0,Math.PI/2)
  land.add(pole,0xcda56f,2.45,well+1.3,5.08,.035,.28,.035)
  land.add(pole,0x935930,2.45,well+1,5.08,.3,.32,.3)
  for(const side of [-1,1])land.add(pole,0x4c4438,2.45,well+1+side*.106,5.08,.308,.033,.308)
  land.add(cube,0x503623,3.23,well+1.28,5,.073,.4,.073)
  land.add(pole,0xb38852,3.34,well+1.1,5,.076,.25,.076,0,Math.PI/2)
  if(hasRiver){
    const crossing=river(bridgeZ)
    // Worn boards on cross ties. Peg the braces outside the clear deck.
    for(let i=0;i<24;i++){
      const x=crossing-4.02+i*.35
      land.add(cube,pick([0x956242,0xa8794b,0xb4885a]),x,.05,bridgeZ,.338,.16,2.58+rand()*.12)
      land.add(cube,pick([0xbd925d,0x8f613c]),x+.14*(rand()-.5),.131,bridgeZ+(rand()-.5),.023,.005,.58+rand()*.67)
      for(const s of [-1,1])land.add(cube,0x634334,x,.134,bridgeZ+s*.92,.052,.01,.052)
    }
    for(const s of [-1,1]){
      const z=bridgeZ+s*1.18
      land.add(cube,0x61402b,crossing,-.12,bridgeZ+s*.93,8.4,.29,.21)
      land.add(cube,0x6d4429,crossing,.82,z,8.47,.14,.156)
      land.add(cube,0xb28450,crossing,.907,z,8.51,.046,.178)
      for(let j=0;j<6;j++){
        const x=crossing-4+1.6*j
        land.add(pole,0x704728,x,.02,z,.246,2.08,.246)
        land.add(pole,0xb48954,x,1.06,z,.25,.048,.25)
        for(const level of [.24,.94])land.add(pole,0x493e34,x,level,z,.269,.07,.269)
        if(j===5)continue
        land.add(cube,0x8c572e,x+.8,.47,z,1.6,.087,.082,0,(j%2===0?1:-1)*.37)
      }
    }
  }
  const horizon=new T.Group()
  // The camera reaches a little past the estate. Cast shadows here while
  // keeping the rest of the distant forest out of the shadow map.
  fringe.finish(horizon)
  skyline.finish(horizon,false)
  const needles=new T.MeshLambertMaterial({vertexColors:true})
  for(const part of horizon.children)(part as T.InstancedMesh).material=needles
  scene.add(horizon)
  land.finish(scene)
  const meadow=new T.Group()
  meadow.name='Meadows and river banks'
  details.finish(meadow,false)
  scene.add(meadow)
  const breeze=meadowMaterial(time,traffic,routeRadius)
  const groundCover=meadow.children.map(child=>{
    const mesh=child as T.InstancedMesh
    if(mesh.geometry===grass||mesh.geometry===daisy)mesh.material=breeze
    return mesh
  })
  const trees=new T.Group()
  orchard.finish(trees)
  scene.add(trees)
  // Cut away only the foreground canopy. All layers of a tree share
  // one screen-space pattern, so overlapping leaves don't become opaque.
  // Keep the original depth materials for shadows and the woodland for routes.
  const canopy=canopyMaterial(time)
  const roots=grove.map(({x,z,scale,broadleaf,yaw})=>{
    const y=height(x,z)
    return {x,z,scale:scale*Math.max(stature(yaw),breadth(yaw)),broadleaf,y,initial:y,removed:false,fade:0,target:0}
  })
  const batches=trees.children.map(part=>{
    const mesh=part as T.InstancedMesh
    const stem=mesh.geometry===trunk
    const ids=stem?trunks.map((_,i)=>i):mesh.geometry===bough?branches:crowns
    const flex=new T.InstancedBufferAttribute(new Float32Array(mesh.count),1)
    if(!stem)for(let i=0;i<mesh.count;i++){
      const root=roots[ids[i]]
      flex.array[i]=Math.max(0,(mesh.instanceMatrix.array[i*16+13]-root.y)/root.scale-1)*.4
    }
    const fade=new T.InstancedBufferAttribute(new Float32Array(mesh.count),1)
    mesh.geometry=mesh.geometry.clone()
    mesh.geometry.setAttribute('cutaway',fade)
    mesh.geometry.setAttribute('flex',flex)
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
    // Re-seat cover after grading. Hide the shore beneath a newly built
    // pier and leave room for its skiff on either side of the river.
    const docks=occupied.filter(b=>b.kind==='dock')
    for(const mesh of groundCover){
      const data=mesh.instanceMatrix.array
      let dirty=false
      for(let i=0;i<mesh.count;i++){
        const j=i*16,x=data[j+12],z=data[j+14]
        const hidden=docks.some(b=>Math.abs(x-b.x)<3.5&&Math.abs(z-b.z)<2.45)
        const y=hidden?-10:Math.fround(height(x,z))
        if(y===data[j+13])continue
        data[j+13]=y
        dirty=true
      }
      if(dirty)mesh.instanceMatrix.needsUpdate=true
    }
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

// Stakes are visible in the queue. Only an active site gets a work platform
// and material stacks. Leave the centre open for builders and passing carts.
export function surveyStakes(size:{x:number,z:number},tall=false){
  const lot=new T.Group(),tools=new T.Group()
  const stakes=new Scenery(),work=new Scenery()
  const x=size.x,z=size.z
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      stakes.add(cube,0x85532e,x*side,.37,z*end,.12,.74,.12)
      stakes.add(cube,0xffe3a7,x*side,.68,z*end,.14,.12,.14)
    }
    for(const i of [-1,1]){
      stakes.beam(0xeac78f,[side*x,.28,0],[side*x,.48,i*z],.03)
      stakes.beam(0xeac78f,[0,.28,side*z],[i*x,.48,side*z],.03)
    }
  }
  const length=Math.min(2.1,x*.78),pile=z+(tall?.102:-.322)
  for(const sign of [-1,1]){
    work.add(cube,0x5a3825,sign*length*.31-x*.51,.076,pile,.148,.137,.686)
    for(let j=0;j<3;j++)work.add(cube,j%2?0xc78747:0xa36c3e,-x*.52,.18+.093*j,pile+sign*.119,length-.094*j,.083,.224)
    for(let j=0;j<3;j++)work.add(cube,0xc7b091,.84*x-.227*j,.14,pile+sign*.116,.215,.246,.209)
  }
  for(let j=0;j<2;j++)work.add(cube,0xbaa284,.84*x-.227*j,.365,pile,.211,.195,.317)
  if(tall){
    const rim=x+.299
    for(const end of [-1,1]){
      for(const u of [rim,rim-.422]){
        work.add(pole,0x784927,u,1.332,z*end*.753,.117,2.68,.121)
        work.add(pole,0xe5b863,u,1.686,z*end*.753,.148,.133,.146)
      }
      work.add(cube,0x976237,rim-.21,1.542,z*end*.753,.77,.127,.136)
      work.beam(0x996033,[rim,.168,z*end*.746],[rim,1.51,-z*end*.746],.083)
    }
    for(let i=0;i<3;i++)work.add(cube,0xc0894f,rim-.453+.224*i,1.638,0,.212,.093,z*1.66)
    work.add(cube,0x754728,rim,2.346,0,.097,.095,z*1.589)
    for(const u of [rim-.414,rim-.022])work.beam(0x895839,[u,.038,z*.989],[u,1.659,z*.812],.073)
    for(let i=0;i<6;i++)work.add(cube,0xad713e,rim-.211,.18+i*.251,z*(.967-i*.026),.41,.059,.064)
  }
  stakes.finish(lot,false)
  work.finish(tools)
  tools.visible=false
  lot.userData.tools=tools
  lot.add(tools)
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

// Use game seconds for the drop and the slower winch back up. Reaching a
// broken state clears the opening straight away, even halfway through a lift.
export function updateGatehouse(model:T.Group,hp:number,raid=false,time?:number):boolean{
  const {grille,scars,debris}=model.userData.gateWorks as ReturnType<typeof gateWorks>
  const shut=raid&&hp>0,damaged=hp<75,broken=hp<=0
  const last=grille.userData.time
  grille.userData.time=time
  const immediate=time===undefined||last===undefined||time<last||broken
  const travel=immediate?1:Math.max(0,time-last)/(shut?.53:1.38)
  const before=grille.userData.drop??0
  const drop=T.MathUtils.clamp(before+(shut?travel:-travel),0,1)
  if(drop===before&&scars.visible===damaged&&debris.visible===broken)return false
  grille.userData.drop=drop
  grille.position.y=2.32*(1-T.MathUtils.smoothstep(drop,0,1))
  grille.visible=drop>0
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
  return model
}

export function createManorWorld(scene:T.Scene,scenario?:Scenario,lots:Building[]=[]) {
  const t=terrain(scenario,lots)
  const {season,form}=t
  scene.background=new T.Color(0xcee1ce)
  // Raking morning light picks out the edges of the roof tiles. A cool
  // skylight and a small bounce on the opposite rim keep shaded faces legible.
  const sun=new T.DirectionalLight(season?.sun??0xffe6bc,form==='forest'?2.42:2.93)
  const side=form==='bend'?1:-1
  sun.position.set(side*38,scenario?.palette==='autumn'&&!scenario.original?32:43,18).normalize().multiplyScalar(111)
  sun.castShadow=true
  // A diagonal view of the estate projects both axes onto the shadow map.
  const extent=Math.ceil(routeRadius*Math.SQRT2)
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:200})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.048
  sun.shadow.bias=-.000205
  sun.shadow.radius=2
  const sky=new T.HemisphereLight(season?.sky??0xe4f2ff,season?.earth??0xf9d6ba,1.43)
  sky.color.lerp(new T.Color(0xabcfff),.61)
  sky.groundColor.lerp(new T.Color(0xdbab89),.58)
  const rim=new T.DirectionalLight(0xc2e1ff,.51)
  rim.position.set(-side*4,2,-4)
  scene.add(sun,sky,rim)
  const {texture,wear,sites,pack,restore}=groundWear(t.river,t.side)
  const landscapeTime={value:0}
  const roads=landscape(scene,t,texture,landscapeTime)
  let streetTargets:{x:number,z:number}[]=roads
  let streetLayout:Street[]=[]
  const crags=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true}))
  crags.castShadow=crags.receiveShadow=true
  crags.name='Hillside outcrops'
  let reliefKey=''
  let visibleTrees:Point[]=[]
  let network:ReturnType<StreetMap['network']>|undefined
  let previewKey=''
  const {clearTrees,reveal,trees}=woodland(scene,t,(plots,trees)=>{
    visibleTrees=trees
    previewKey=''
    const paths=network?.paths??connections(plots,streetTargets,trees,t.river,t.variant?.layout,t.side,barriers(t.variant))
    sites(plots,trees,network?.spurs??paths.values())
    const key=plots.map(b=>b.id+':'+Number(b.progress>0)+':'+(b.dividers?.length??0)).join('/')
    if(t.variant&&!t.variant.legacyLand&&reliefKey!==key){
      reliefKey=key
      crags.geometry.dispose()
      crags.geometry=cragGeometry(t.variant,t,plots,[...paths.values(),...network?.lanes??[]])
      crags.visible=crags.geometry.attributes.position.count>0
      if(!crags.parent)scene.add(crags)
    }
  },landscapeTime,texture)
  function clearSites(plots:Building[],map?:StreetMap,plotsChanged=true){
    network=map?.network(plots)
    const streets=map?.lines??[]
    // Another stretch of cobbles only affects the ground texture. Leave
    // the graded terrain, trees and instanced scenery in place.
    if(!plotsChanged&&streets===streetLayout&&network){
      sites(plots,visibleTrees,network.spurs)
      return
    }
    if(streets!==streetLayout){
      streetLayout=streets
      streetTargets=network?[...roads,...network.lanes.flatMap(s=>s.points)]:roads
      reliefKey=''
    }
    t.fit(plots)
    clearTrees(plots,streets)
    return true
  }
  // Cache the snapped lot. Camera motion alone doesn't need another search.
  const guide=new T.InstancedMesh(new T.CircleGeometry(1,12).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffedac,transparent:true,opacity:.88,depthWrite:false}),512)
  guide.visible=false
  guide.frustumCulled=false
  scene.add(guide)
  function previewPath(b?:Pick<Building,'kind'|'x'|'z'|'turns'>){
    guide.visible=!!b
    if(!b)return
    const key=[b.kind,b.x,b.z,b.turns,lots.length].join('/')
    if(key===previewKey)return
    previewKey=key
    guide.count=0
    const extra={...b,progress:1}
    const d=footprint(b.kind,b.turns)
    const trees=visibleTrees.filter(([x,z])=>!treeOnPlot(b,x,z,d))
    const planned=lots.map(l=>l.progress?l:{...l,progress:1})
    const path=connections([...planned,extra],streetTargets,trees,t.river,t.variant?.layout,t.side,barriers(t.variant)).get(extra)
    if(!path)return
    const points=path.points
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

  const wind=breeze(landscapeTime)
  function previewSquare(preview:T.Group,site:{x:number,z:number}){
    for(const stall of preview.children)if(stall.name==='Stall'){
      stall.visible=stallFits(site,stall.position)
    }
  }
  function building(kind:string,index=0,preview=false,home?:Household) {
    const model=buildingModel(kind,index,preview,home)
    if(!preview&&kind!=='wall')finishBuilding(model)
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
      case 'farm': return field(index%2===0,index,wind.crops())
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
        model.add(windmill)
        break
      }
    }
    return model
  }
  function removeBuilding(model:T.Group){
    wind.unregister(model)
    scene.remove(model)
    model.userData.shell?.geometry.dispose()
    model.traverse(part=>{
      if(part instanceof T.InstancedMesh)part.dispose()
      if(part instanceof T.Mesh&&part.userData.ownGeometry)part.geometry.dispose()
    })
  }
  return {building,previewSquare,previewPath,reveal,trees,clearSites,removeBuilding,animate:wind.register,update:wind.update,wear,pack,restore,height:t.height,fit:t.fit,side:t.side,bridgeZ:t.bridgeZ,river:t.river}
}
