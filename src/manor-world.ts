import * as T from 'three'
import { building as house, campHearth, campTent, campStores, provisionCart, masonsYard, musterBuilding, timberLoad, tower, wall } from './architecture.ts'
import { footprint, type Building, type Person } from './manor-sim.ts'

import { river as channel } from './manor-terrain.ts'
import type { Scenario } from './manor-scenario.ts'

type Point = [number, number]
const groundSize = 224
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
function terrain(scenario?:Scenario){
  const variant=scenario&&!scenario.original?scenario:undefined
  const form=variant?.landscape
  const season=variant && seasons[variant.palette as keyof typeof seasons]
  const river=(z:number)=>channel(z,form)
  function height(x:number,z:number){
    const shore = Math.abs(x-river(z)) - 2.75
    if(shore<0) return Math.max(-1.8,shore*.9)
    const edge = Math.max(Math.abs(z)-30, -x-30, x-31, 0)
    const rolls=2.9+1.45*Math.cos(x*.19+z*.085)+1.2*Math.sin(z*.27-x*.05)
    let rise=rolls
    if(form==='hill')rise=rolls*(2.5-4.05*T.MathUtils.smoothstep(z,-40,-21)*(1-T.MathUtils.smoothstep(x,10,17)))
    if(form==='valley')rise=rolls*(1+Math.abs(Math.sin(x*.08))*1.9)
    if(form==='bend'||form==='crossroads')rise*=.5
    return Math.min(1,edge/15)*Math.min(1,shore/4)*rise
  }
  return {height,river,season,variant,form}
}
type Terrain=ReturnType<typeof terrain>

function paintMeadow({river,variant,season,form}:Terrain,lots:Building[]) {
  const paper = document.createElement('canvas')
  paper.width=paper.height=2048
  const ctx=paper.getContext('2d')!
  const rand=dice(1883^(variant?.seed??0))
  const unit=paper.width/groundSize
  ctx.translate(paper.width/2,paper.height/2)
  ctx.scale(unit,unit)
  ctx.fillStyle=season?.grass??'#87a660'
  ctx.fillRect(-112,-112,224,224)
  const swatch = (x:number,z:number,w:number,h:number,color:string,angle=0)=>{
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.ellipse(x,z,w,h,angle,0,tau)
    ctx.fill()
  }
  for(let i=0;i<12000;i++){
    const x=rand()*224-112,z=rand()*224-112
    const light=Math.sin(x*.28+z*.23)+Math.cos(z*.5)
    swatch(x,z,rand()*4+.5,rand()*2+.3,light+rand()>.8?'#e1c87416':'#38664612',rand()*tau)
  }
  // Worn edges outside the bridge, and sand and gravel along the stream.
  for(let i=-1120;i<=1120;i++){
    const z=i/10
    swatch(river(z),z,3.1+rand()*.4,.45,'#b4ac79a0')
    swatch(river(z),z,2.8+rand()*.14,.35,'#d5be8c')
  }
  const track=(width:number,points:Point[])=>{
    const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)))
    const samples=curve.getSpacedPoints(Math.ceil(curve.getLength()*5))
    ctx.lineCap=ctx.lineJoin='round'
    for(const [scale,color] of [[1.32,'#bfac7460'],[1.13,'#c1a575a0'],[.9,'#d7ba87']] as const){
      ctx.strokeStyle=color
      ctx.lineWidth=width*scale
      ctx.beginPath()
      for(const v of samples) ctx.lineTo(v.x,v.z)
      ctx.stroke()
    }
    for(const p of samples){
      const size=rand()*.29+.08
      swatch(p.x+(rand()-.5)*width,p.z+(rand()-.5)*width,size,size*.7,'#f2d8a658')
      swatch(p.x+(rand()-.5)*width*1.2,p.z+(rand()-.5)*width*1.2,size*.75,size*.48,'#a7855740')
    }
  }
  if(variant){
    const bend=(variant.layout-1.5)*.23
    track(form==='crossroads'?3:2.4,[[0,-9],[0,-3],[bend,3],[-bend,10],[bend,19],[0,29],[-2,43],[0,54],[-24,112]])
    track(form==='crossroads'?2.8:1.9,[[0,8],[7,8.5],[15,8],[20,6],[23,6],[30,6],[40,7],[54,3],[110,-14]])
    const west=form==='crossroads'||form==='valley'
    track(west?2.6:1.45,[[0,8],[-6,8.4],[-12,8],[-21,8.3],[-31,10],[-44,13],[-56,11],[-93,18]])
    track(1.55,[[-2,2],[-8,.1],[-11,-1],[-14,-5],[-16,-9],[-20,-11],[-28,-13],[-37,-20],[-64,-37]])
    track(1.25,[[0,-5.6],[4,-5.3],[6,-6.8]])
    track(1.25,[[.7,-1],[8,-.3],[12,-4],[14,-10],[18,-16],[17,-25],[15,-45]])
    for(const b of lots){
      if(['wall','gatehouse','keep','hall','store','watch'].includes(b.kind))continue
      const {x,z}=b,d=footprint(b.kind)
      const doorstep=z+d.z*.88
      if(b.kind==='farm'){
        const edge=x+d.x+.6
        track(1.2,[[edge,z],[edge+.3,(z+8)/2],[edge,8]])
      }else if(b.kind==='cottage'){
        track(.95,[[0,doorstep+.55],[x*.55,doorstep+.8],[x,doorstep]])
      }else{
        const join=z<0?(x<0?-12:13):b.kind==='dock'?21:x
        const jz=z<0?-3:8
        track(1.18,[[join,jz],[(join+x)/2+.4,(jz+doorstep)/2],[x,doorstep]])
      }
      for(let i=0;i<42;i++)swatch(x+(rand()-.5)*d.x*2,doorstep+rand()-.3,.62,.4,'#d1b37b48')
    }
    if(form==='crossroads')swatch(0,8,3.7,3,'#d6b585c0')
  }else{
    track(2.5,[[0,-9],[0,-3],[.4,3],[-.3,9],[.2,17],[-1.6,26],[2,36],[-2,52],[-14,67],[-24,112]])
    track(1.9,[[0,8],[7,8.5],[14,8.9],[20,8],[23,6],[30,6],[38,8],[47,5],[60,-8],[112,-20]])
    track(1.6,[[-2,2],[-8,.1],[-10,-1],[-14,-5],[-16,-9],[-20,-11],[-28,-13],[-37,-20],[-64,-37]])
    track(1.25,[[-9,.25],[-10,7],[-9.7,11],[-12,18],[-11.6,25],[-3,31]])
    track(1.3,[[0,-5.6],[4,-5.3],[6,-6.8]])
    track(1.3,[[.7,-1],[8,-.3],[12,-4],[14,-10],[18,-16],[17,-25],[15,-45]])
    for(const z of [1,6,11]) for(const s of [-1,1]) track(1.1,[[0,z+1.5],[s*2,z+2.1],[s*5,z+1.3]])
    for(const [x,z,w,h] of [[0,-8,5,3],[6,-8,2.7,2.4],[-17,-10,3.7,3.1],[0,8,3.2,2.6]]){
      for(let i=0;i<120;i++)swatch(x+(rand()-.5)*w*1.6,z+(rand()-.5)*h*1.6,.75,.54,'#c4a67650')
    }
  }
  // Surface grain independent of zoom. Mipmaps blend the fine marks at overview scale.
  const data=ctx.getImageData(0,0,paper.width,paper.height)
  for(let i=0;i<data.data.length;i+=4){
    const n=(rand()-.5)*13
    for(let j=0;j<3;j++)data.data[i+j]+=n
  }
  ctx.putImageData(data,0,0)
  const texture=new T.CanvasTexture(paper)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=4
  return texture
}

function landscape(scene:T.Scene,t:Terrain,lots:Building[]) {
  const {height,season}=t
  // Only the shoreline needs a finely spaced grid. The working terrace is flat.
  const surface=new T.PlaneGeometry(groundSize,groundSize,112,192).rotateX(-Math.PI/2)
  const coords=surface.attributes.position
  for(let i=0;i<coords.count;i++){
    const column=i%113,row=Math.floor(i/113)
    const x=column<48 ? -112+column*2.75 : column<80 ? 20+(column-48)*.4375 : 34+(column-80)*78/32
    const z=row<32 ? -112+row*2 : row<160 ? -48+(row-32)*.75 : 48+(row-160)*2
    coords.setXYZ(i,x,height(x,z),z)
    surface.attributes.uv.setXY(i,x/groundSize+.5,.5-z/groundSize)
  }
  surface.computeVertexNormals()
  const meadow=new T.Mesh(surface,new T.MeshStandardMaterial({map:paintMeadow(t,lots),roughness:1}))
  meadow.receiveShadow=true
  scene.add(meadow)
  const water=new T.Mesh(new T.PlaneGeometry(18,groundSize).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:season?.water??0x4b9fa3,roughness:.37}))
  water.position.set(26.5,-.36,0)
  water.receiveShadow=true
  scene.add(water)
}

// Wear paths into the flat village terrace, sampling by distance so faster play
// and faster displays leave the same amount of wear.
function footpaths(scene:T.Scene,{river}:Terrain) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=768
  const ctx=canvas.getContext('2d')!
  ctx.translate(384,384)
  ctx.scale(12,12)
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  const material=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.55,depthWrite:false})
  const paths=new T.Mesh(new T.PlaneGeometry(64,64).rotateX(-Math.PI/2),material)
  paths.position.y=.014
  paths.renderOrder=-1
  scene.add(paths)
  const previous=new Map<string,Point>()
  let refreshed=0
  return (people:Person[],time:number)=>{
    if(time-refreshed<.4)return
    refreshed=time
    let dirty=false
    for(const p of people){
      const [x,z]=previous.get(p.id)??[p.x,p.z]
      const distance=Math.hypot(p.x-x,p.z-z)
      previous.set(p.id,[p.x,p.z])
      if(distance<.05 || distance>4 || p.sheltered || p.onWall)continue
      for(let i=0;i<distance;i+=.28){
        const u=x+(p.x-x)*i/distance,v=z+(p.z-z)*i/distance
        if(Math.abs(v)>29.8 || u< -29.8 || u>river(v)-3.3)continue
        const stain=ctx.createRadialGradient(u,v,0,u,v,.63)
        stain.addColorStop(0,'#d5ae7824')
        stain.addColorStop(1,'#c29e6800')
        ctx.fillStyle=stain
        ctx.fillRect(u-.65,v-.65,1.3,1.3)
        dirty=true
      }
    }
    if(dirty)texture.needsUpdate=true
  }
}

function trainingYard(){
  const model=new T.Group(), yard=new Scenery(), random=dice(93)
  const oak=0x754528, rail=0x99643a, blue=0x315775, gold=0xe9b44d
  // Trodden earth with a lighter practice circle between the rails.
  yard.add(cube,0xb7925f,0,.009,0,7.12,.06,5.72)
  yard.add(pole,0xcba675,0,.045,.58,4.75,.02,4.2)
  for(let i=0;i<52;i++){
    const x=random()*6.6-3.3,z=random()*5.3-2.65
    yard.add(cube,i%3?0xd9b57f:0xaa8256,x,.061,z,.09+random()*.26,.008,.058,random()*tau)
  }
  for(const side of [-1,1]){
    const x=side*3.48
    for(const z of [-2.8,-.95,.95,2.8])yard.add(cube,oak,x,.52,z,.17,1.04,.17)
    for(const y of [.36,.77]){
      yard.add(cube,rail,x,y,0,.11,.14,5.62)
      yard.add(cube,rail,side*2.27,y,2.8,2.44,.14,.11)
    }
    yard.add(cube,oak,side*1.06,.52,2.8,.17,1.04,.17)
    yard.add(cube,gold,side*1.06,1,2.8,.2,.09,.2)
    // Padded practice figures in the household colours.
    const dx=side*1.65
    yard.add(cube,oak,dx,.88,.48,.18,1.66,.18)
    yard.add(cube,rail,dx,1.46,.48,1.52,.14,.14,side*.24)
    yard.add(pole,0xd09b52,dx,1.23,.48,.84,.92,.68)
    yard.add(pole,blue,dx,1.46,.48,.81,.29,.66)
    yard.add(pole,gold,dx,1.29,.48,.83,.06,.68)
    yard.add(foliage,0xe2b76e,dx,1.93,.48,.31,.33,.3)
    yard.add(pole,blue,dx,2.07,.48,.64,.15,.64)
    yard.add(cube,oak,dx,.14,.48,1.04,.16,.19)
    yard.add(cube,oak,dx,.14,.48,.19,.16,.94)
  }
  // Open-fronted shelter, with a striped canvas valance and a long bench.
  for(const x of [-2.77,2.77]){
    for(const z of [-2.79,-1.22])yard.add(cube,oak,x,1.19,z,.2,2.38,.2)
    yard.add(cube,oak,x,2.81,-2.79,.09,1.9,.09)
    yard.add(cube,blue,x+.34,3.34,-2.79,.68,.55,.06)
    yard.add(cube,gold,x+.34,3.34,-2.79,.24,.24,.08,0,Math.PI/4)
  }
  for(let i=-5;i<=5;i++){
    const shade=i%2?blue:0xf3dbab
    yard.add(cube,shade,i*.55,2.35,-1.99,.55,.11,2.06,0,0,.24)
    yard.add(cube,shade,i*.55,1.99,-.99,.55,.27,.08)
  }
  for(let i=0;i<7;i++)yard.add(cube,i%2?oak:rail,0,.2+i*.29,-2.78,5.52,.28,.11)
  yard.add(cube,rail,0,.48,-1.91,4.7,.12,.54)
  for(const x of [-2,0,2])yard.add(cube,oak,x,.25,-1.91,.18,.44,.48)
  yard.finish(model)
  return model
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

export function raiderCamp(x:number,z:number,height=terrain().height,stage=0){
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
  const {horse,legs}=stableHorse(3)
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

export function stableHorse(index:number){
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

function woodland(scene:T.Scene,{height,river,season,variant,form}:Terrain,lots:Building[]) {
  const rand=dice(4721^(variant?.seed??0))
  const land=new Scenery(), details=new Scenery()
  const orchard=new Scenery()
  const trunks:Point[]=[]
  const crowns:Point[]=[]
  const branches:Point[]=[]
  const onApproach=(x:number,z:number)=>(x< -21 && z>5 && z<18) || (z>18 && Math.abs(x)<6)
  const pick=<T,>(palette:T[])=>palette[Math.floor(rand()*palette.length)]
  function tree(x:number,z:number,scale:number) {
    if(onApproach(x,z))return
    if(variant){
      if(Math.abs(z-(x>15?6:8))<1.8 && x> -25 && x<30)return
      if(z<0 && Math.abs(x)>9 && Math.abs(x-(x>0?1:-1)*(11-z*.38))<1.65)return
    }
    const y=height(x,z)
    const broadleaf=rand()>(form==='forest' ? .78 : form==='hill' ? .57 : variant ? .21 : .38)
    trunks.push([x,z])
    orchard.add(pole,0x684931,x,y+scale*1.25,z,.38*scale,2.7*scale,.38*scale,rand()*tau,(rand()-.5)*.1)
    if(broadleaf){
      const colors=pick(season?.leaves??[[0x547b39,0x739640,0x88a848],[0x336643,0x4f803c,0x6d9846],
        [0x527236,0x89a33f,0xa9b146],[0x316044,0x427848,0x638c43]])
      for(let j=0;j<5;j++){
        crowns.push([x,z])
        const angle=j*2.4,spread=j===4?0:scale*.74
        const radius=scale*(.88+.33*rand())
        orchard.add(foliage,colors[j===4?2:j%2],x+Math.cos(angle)*spread,
          y+scale*(j===4?3.31:2.2+rand()*.56),z+Math.sin(angle)*spread,radius,radius*1.07,radius,rand()*tau,.33)
      }
    }else{
      for(let k=0;k<3;k++){
        branches.push([x,z])
        const radius=scale*(1.32-k*.24)
        orchard.add(fir,[0x275347,0x326652,0x4a815b][k],x,y+scale*(1.8+k*1.15),z,
          radius,scale*(2.36-k*.1),radius,rand()*tau)
      }
    }
  }
  const density=form==='forest'?1.68:form==='crossroads' ? .38 : form==='hill' ? .56 : 1
  for(let i=0;i<1400*density;i++){
    const x=rand()*142-71,z=rand()*140-70
    if(Math.abs(x)<31&&Math.abs(z)<32||Math.abs(x-river(z))<4.4||onApproach(x,z)) continue
    if(Math.cos(x*.23+z*.15)+Math.sin(z*.23)<-.82)continue
    const radius=1+rand()*1.2
    const y=height(x,z)
    const tint=pick([0x325a3b,0x4d773f,0x48754c])
    // Keep the southern campsite clear without changing the seeded tree sequence.
    if(Math.abs(x)<9 && Math.abs(z-51)<7)continue
    land.add(fir,tint,x,y+radius,z,radius,2.6*radius,radius)
    land.add(fir,0x58834b,x,y+1.9*radius,z,.72*radius,1.9*radius,.72*radius)
  }
  for(const [cx,cz,count,radius] of [[-22,-18,43,9],[-12,-23,20,5],[5,-25,22,5],[14,-21,15,4],
    [-28,8,21,6],[-28,23,18,5],[17,22,12,5],[30,-3,12,4],[-9,28,8,3]]){
    for(let i=0;i<count*density;i++){
      const a=rand()*tau,r=Math.sqrt(rand())*radius,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r
      if(Math.abs(x-river(z))<3.5||Math.hypot(x+17,z+10)<4||Math.abs(z-.42*x+1.4)<2.1)continue
      tree(x,z,.68+rand()*.78)
    }
  }
  for(const [x,z] of [[-8,4],[-7.9,11.8],[7.6,12.8],[12,.3],[16,3],[7,-13.1],[-5,-12.6],
    [-22,7],[-21,16],[16.1,13.9],[1.5,21.4],[3.6,23.2],[11.4,-18],[-9,17.9]])tree(x,z,.67+rand()*.28)
  if(variant){
    const clumps=form==='forest'?22:form==='bend'?10:6
    for(let i=0;i<clumps;i++){
      const cx=(i%2?-1:1)*(8+rand()*12),cz=rand()*50-24
      for(let n=0;n<6;n++){
        const x=cx+rand()*4-2,z=cz+rand()*4-2
        if(Math.abs(x)<10&&z<0 || Math.abs(z-8)<2 || Math.abs(x-14)<2&&z<0 || Math.abs(x+16)<4&&z>0)continue
        tree(x,z,.6+rand()*.68)
      }
    }
    if(form==='hill'||form==='valley'||variant.estate==='quarry'){
      for(let i=0;i<145;i++){
        const x=rand()*53-30,z=-31-rand()*5+Math.cos(x*.31)*2
        const r=rand()*2.6+.5
        land.add(rock,pick([0xa0a096,0xb8ac96,0x868576,0x968f86]),x,height(x,z)+r*.37,z,r,r*1.1,r,rand()*tau)
      }
    }
    if(form==='bend'||form==='valley'){
      for(let i=0;i<140;i++){
        const z=rand()*65-32,x=river(z)+2.7
        if(Math.abs(z-6)<2)continue
        for(let j=0;j<4;j++)land.add(fir,pick([0xb39e4d,0x9a9941,0x799345]),x+rand()*.48,.16,z+rand()*.5,.16,.52+rand()*.9,.14,0,rand()-.5)
      }
    }
    if(form==='crossroads'){
      for(const [x,z] of [[-2,9.8],[19,4.8],[-21,10.3]]){
        land.add(cube,0x664325,x,1,z,.13,2,.13)
        land.add(cube,0xb58450,x+.2,1.8,z,1.18,.26,.1)
        land.add(cube,0xb58450,x-.2,1.45,z,1.18,.26,.1)
      }
    }
  }
  for(let i=0;i<375;i++){
    const z=rand()*108-54,side=rand()<.5?-1:1,x=river(z)+side*(2.3+rand()*.97)
    if(Math.abs(z-6)<1.65)continue
    const r=.07+rand()*.41
    land.add(rock,pick([0x989680,0xc7b692,0x898976,0xb3a486]),x,height(x,z),z,r,r*.67,r*.89,rand()*tau)
    if(rand()<.37)land.add(foliage,0x568543,x+side*.65,.1,z,r*.92,r*.81,r,rand()*tau)
  }
  for(let i=0;i<690;i++){
    const z=rand()*120-60,x=river(z)+(rand()-.5)*4.4
    details.add(cube,pick([0x79bcb6,0x91c5bf,0x5eaaa8]),x,-.35,z,.024+rand()*.07,.008,.14+rand()*.63,.15*Math.cos(z*.2))
  }
  for(let i=0;i<860;i++){
    const x=rand()*68-34,z=rand()*68-34
    if(Math.abs(x-river(z))<3.5||Math.abs(x)<2.6||Math.abs(x)<10&&z<14&&z>-16||x<-11&&x>-21&&z>-2&&z<28)continue
    const y=height(x,z)
    const blossom=rand()>(season ? .53 : .8)
    for(let j=0;j<4;j++){
      const dx=x+rand()*.48,dz=z+rand()*.45
      details.add(fir,pick([0x809c44,0x638647,0x95ab4d]),dx,y+.08,dz,.06,.22+rand()*.16,.07,0,rand()-.5)
      if(blossom)details.add(rock,j%2?0xffefbe:season?.blossom??0xf9c453,dx,y+.22,dz,.065,.052,.06)
    }
  }
  // Cottage hedges and a communal well off the eastern side of the lane.
  const gardens=variant?lots.filter(b=>b.kind==='cottage').map(b=>[b.x,b.z]):[[-5,1],[5,6],[-5,11],[5,11]]
  for(const [x,z] of gardens){
    for(let i=0;i<8;i++)land.add(foliage,pick([0x588438,0x659443,0x719c3b]),
      x-1.6+i*.42,.27,z-1.57,.37,.27+rand()*.28,.38,rand()*tau)
  }
  for(let j=0;j<3;j++)for(let i=0;i<10;i++){
    const a=(i+j*.5)*tau/10
    land.add(cube,pick([0xafa58f,0xbcb19b,0x998e78]),2.45+.63*Math.sin(a),.12+j*.24,5+.63*Math.cos(a),
      .4,.23,.22,a)
  }
  for(const s of [-1,1]) {
    land.add(pole,0x754728,2.45+s*.59,1,5,.15,2,.15)
    land.add(cube,0x804d2c,2.45,2.03,5+s*.36,1.9,.12,.94,0,0,s*.53)
  }
  land.add(cube,0xaa7a47,2.45,1.45,5,1.56,.12,.12)
  land.add(pole,0x654436,2.45,.82,5,.045,1.23,.045)
  // Timber footbridge with exposed end caps, cross ties and uprights.
  for(let i=0;i<24;i++)land.add(cube,pick([0x956242,0xa8794b,0xb4885a]),22.48+i*.35,.05,6,.338,.16,2.58+rand()*.12)
  for(const s of [-1,1]){
    land.add(cube,0x61402b,26.5,-.12,6+s*.93,8.4,.29,.21)
    land.add(cube,0xa37143,26.5,.81,6+s*1.2,8.5,.11,.12)
    for(let j=0;j<6;j++)land.add(pole,0x765132,22.5+1.6*j,.02,6+s*1.18,.22,1.98,.22)
  }
  land.finish(scene)
  details.finish(scene,false)
  const trees=new T.Group()
  orchard.finish(trees)
  scene.add(trees)
  const originals=trees.children.map(mesh=>(mesh as T.InstancedMesh).instanceMatrix.array.slice())
  return (lots:Building[])=>{
    const occupied=lots.filter(b=>b.kind!=='wall').map(b=>({...b,size:footprint(b.kind)}))
    trees.children.forEach((part,i)=>{
      const mesh=part as T.InstancedMesh
      const roots=mesh.geometry===pole?trunks:mesh.geometry===fir?branches:crowns
      const matrix=new T.Matrix4()
      for(let n=0;n<mesh.count;n++){
        matrix.fromArray(originals[i],n*16)
        const [x,z]=roots[n]
        if(occupied.some(b=>Math.abs(b.x-x)<b.size.x+1.2 && Math.abs(b.z-z)<b.size.z+1.2)) matrix.makeScale(0,0,0)
        mesh.setMatrixAt(n,matrix)
      }
      mesh.instanceMatrix.needsUpdate=true
    })
  }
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

function gatehouse() {
  const group=wall(6,true,true)
  for(const s of [-1,1]){
    const turret=tower(true,true)
    turret.position.set(s*2.7,0,.13)
    turret.scale.set(.79,.94,.79)
    group.add(turret)
  }
  return group
}

function cottage(index:number) {
  const model=house('cottage',false)
  model.rotation.y=[.14,-.2,.06,-.09,.23,-.19][index%6]
  model.scale.setScalar(1.08)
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
  const t=terrain(scenario)
  const {season,form}=t
  scene.background=new T.Color(0xcee1ce)
  const sun=new T.DirectionalLight(season?.sun??0xffe6bc,form==='forest'?2.08:2.36)
  sun.position.set(form==='bend'?29:-32,scenario?.palette==='autumn'&&!scenario.original?37:50,23)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-42,right:42,top:40,bottom:-40,near:1,far:135})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.035
  sun.shadow.bias=-.00025
  sun.shadow.radius=2
  const sky=new T.HemisphereLight(season?.sky??0xe4f2ff,season?.earth??0xf9d6ba,1.72)
  scene.add(sun,sky)
  landscape(scene,t,lots)
  const wear=footpaths(scene,t)
  const clearSites=woodland(scene,t,lots)

  const wheels:T.Object3D[]=[]
  function building(kind:string,index=0,preview=false) {
    const model=new T.Group()
    switch(kind){
      case 'yard': return trainingYard()
      case 'range':
        model.add(musterBuilding(kind))
        model.scale.setScalar(1.32)
        break
      case 'stable': {
        const shed=musterBuilding(kind)
        shed.scale.set(1.68,1.34,1.15)
        shed.position.z=-1
        model.add(shed)
        const yard=new Scenery()
        yard.add(cube,0xb78c55,0,.012,1.2,6.2,.036,2.65)
        for(const side of [-1,1]){
          for(const z of [0,1.25,2.5])yard.add(cube,0x714124,side*3.08,.53,z,.14,1.06,.14)
          for(const y of [.33,.82])yard.add(cube,0x975d33,side*3.08,y,1.25,.14,.13,2.5)
          yard.add(cube,0xb9884b,side*2.65,.35,-.55,.68,.7,1.12)
          yard.add(cube,0xe0b863,side*2.65,.74,-.55,.72,.14,1.14)
        }
        yard.finish(model)
        break
      }
      case 'dock': return fishingDock()
      case 'keep':
        model.add(house('hall',true))
        model.scale.set(1.23,1.08,1.2)
        break
      case 'hall':
        model.add(house('hall',false))
        model.scale.set(1.24,1.1,1.22)
        break
      case 'farm': return field(index%2===0)
      case 'wall': return enclosure()
      case 'gatehouse': return gatehouse()
      case 'cottage': return cottage(index+(t.variant?.layout??0))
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
  return {building,clearSites,removeBuilding,update,wear,height:t.height}
}
