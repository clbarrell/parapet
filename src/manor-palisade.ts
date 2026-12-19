import {towerPoint} from './manor-wall-parts.ts'
import * as T from 'three'
import type {Enclosure, Gate, Stake} from './manor-enclosure.ts'

type Height = (x:number,z:number)=>number
const wood=[0x946344,0xa5724e,0xb28158,0x895a3e,0x9e6c48,0x805139,0xb8875e,0x96613d]
const split=[0xd5a16a,0xc39160,0xe2ba83,0xc99a6e]
const slate=[0x425f83,0x506d90,0x3c5577,0x567491,0x476380]
const oak=0x805436,bark=0x62402e,edge=0xbd885d,iron=0x566166,brass=0xe2ac4e,navy=0x224f78

// A folded swallowtail, with a woven gold stripe by the staff. Both flags
// catch the same wind regardless of the entrance's orientation.
function pennant(){
  const vertices:number[]=[],colors:number[]=[]
  const folds=[[0,0,0],[.1,.013,.034],[.17,.026,.064],[.34,.05,.091],
    [.58,-.014,-.04],[.78,-.025,-.086],[1.12,.035,.02]]
  for(let i=1;i<folds.length-1;i++){
    const shade=new T.Color(i===2?0xf8c266:i%2?0x2867a1:0x1f538c)
    for(const [j,t] of [[i-1,0],[i-1,1],[i,0],[i,0],[i-1,1],[i,1]]){
      const [x,y,z]=folds[j]
      vertices.push(x,y-.48*t,z)
      colors.push(shade.r,shade.g,shade.b)
    }
  }
  // The last two triangles fork at the previous fold.
  const [x,y,z]=folds.at(-2)!,[end,h,d]=folds.at(-1)!
  vertices.push(x,y,z,x,y-.24,z,end,h,d,x,y-.24,z,x,y-.48,z,end,h-.48,d)
  const shade=new T.Color(0x2c66a3)
  for(let i=0;i<6;i++)colors.push(shade.r,shade.g,shade.b)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  geometry.userData.flag=true
  return geometry
}

// Grade each post from buried, damp timber up to the sun-bleached cut.
// Colour follows the grain without adding a second skirt of logs.
function stake(){
  const geometry=new T.CylinderGeometry(.49,.5,1,8,1,true)
  const points=geometry.attributes.position
  const dye=new T.BufferAttribute(new Float32Array(points.count*3),3)
  for(let i=0;i<points.count;i++){
    const grain=.96+.085*Math.cos(i%9*Math.PI*1.5)
    const top=points.getY(i)>0
    dye.setXYZ(i,grain*(top?1.11:.51),grain*(top?1.13:.46),grain*(top?1.15:.43))
  }
  geometry.setAttribute('color',dye)
  return geometry
}

const shapes={
  drum:()=>new T.CylinderGeometry(.5,.5,1,16),
  beam:()=>new T.BoxGeometry(),
  trunk:stake,
  tip:()=>new T.ConeGeometry(.5,1,8,1,true),
  marker:()=>new T.CylinderGeometry(.5,.5,1,8),
  cloth:pennant,
}
type Shape = keyof typeof shapes

// Batch by profile across every span. Gates have independent visibility
// when the wall is ruined or the mason replaces the main gatehouse.
type Blocked=(x:number,z:number)=>boolean
function timbers(group:T.Group,tint?:number,blocked?:Blocked){
  let section=0
  const batches=new Map<Shape,{matrix:T.Matrix4,color:number,section:number}[]>()
  const pose=new T.Object3D()
  function frame(start:Stake,yaw:number,height:Height){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const ground=(u:number,v=0)=>height(start.x+c*u+s*v,start.z-s*u+c*v)
    function part(color:number,u:number,y:number,v:number,w:number,h:number,d:number,
      tilt=0,pitch=0,shape:Shape='beam',turn=yaw){
      pose.position.set(start.x+c*u+s*v,y,start.z-s*u+c*v)
      pose.rotation.set(pitch,turn,tilt,'YXZ')
      pose.scale.set(w,h,d)
      pose.updateMatrix()
      const batch=batches.get(shape)??[]
      batch.push({matrix:pose.matrix.clone(),color,section})
      batches.set(shape,batch)
    }
    function beam(color:number,a:number,b:number,y1:number,y2:number,v:number,h:number,d:number){
      part(color,(a+b)/2,(y1+y2)/2,v,Math.hypot(b-a,y2-y1),h,d,Math.atan2(y2-y1,b-a))
    }
    return {ground,part,beam,yaw}
  }
  function finish(){
    const color=new T.Color(),wash=new T.Color(tint)
    for(const [shape,parts] of batches){
      const side=shape==='cloth'?T.DoubleSide:T.FrontSide
      const material=tint
        ? new T.MeshBasicMaterial({side,transparent:true,opacity:shape==='marker'?.95:.52,depthWrite:false})
        : new T.MeshStandardMaterial({side,roughness:.94,flatShading:true,vertexColors:shape==='cloth'||shape==='trunk'})
      const mesh=new T.InstancedMesh(shapes[shape](),material,parts.length)
      parts.forEach((part,i)=>{
        color.setHex(part.color)
        if(tint && shape!=='marker'){
          const at=part.matrix.elements
          if(blocked)wash.setHex(blocked(at[12],at[14])?0xff4230:0x75f48b)
          color.lerp(wash,.83)
        }
        mesh.setMatrixAt(i,part.matrix)
        mesh.setColorAt(i,color)
      })
      mesh.userData.edges=parts.map(p=>p.section)
      mesh.castShadow=mesh.receiveShadow=!tint
      mesh.computeBoundingSphere()
      group.add(mesh)
    }
  }
  return {frame,finish,edge(i:number){section=i}}
}
type Frame=ReturnType<ReturnType<typeof timbers>['frame']>

// A board d units inside the wall meets its neighbour at d*tan(turn/2).
// Run boards lengthwise so the handrail and every board meet at each bend.
function walk({ground,part,beam,yaw}:Frame,a:number,b:number,left:number,right:number){
  const length=b-a
  const bays=Math.ceil(length/1.65)
  const start=a+left*.7,end=b-right*.7
  const at=(v:number,t:number)=>T.MathUtils.lerp(a+left*v,b-right*v,t)
  for(let i=0;i<=bays;i++){
    const t=i/bays,next=(i+1)/bays
    const y=ground(T.MathUtils.lerp(start,end,t),-.7)
    const x=at(1.05,t)
    part(bark,x,y+1.96,-1.05,.11,.55,.11)
    part(edge,x,y+2.26,-1.05,.13,.055,.13)
    const foot=ground(x,-.17)-.2,rise=y+1.65-foot
    part(oak,x,foot+rise/2,-.545,.15,Math.hypot(rise,.75),.15,0,Math.atan2(-.75,rise))
    if(i===bays)break
    const h=ground(T.MathUtils.lerp(start,end,next),-.7)
    beam(bark,at(.92,t),at(.92,next),y+1.66,h+1.66,-.92,.16,.17)
    beam(oak,x,at(1.05,next),y+2.21,h+2.21,-1.05,.085,.09)
    for(let j=0;j<6;j++){
      const d=.04+j*.196
      beam(wood[(i*3+j*5)%wood.length],at(d,t),at(d,next),y+1.79,h+1.79,-d,.12,.187)
    }
  }
  if(left!==0){
    part(edge,a+left*.55,ground(start,-.7)+1.855,-.55,.21,.043,1.15*Math.hypot(1,left),
      0,0,'beam',yaw-Math.atan(left))
  }
}

function span(frame:Frame,a:number,b:number,preview:boolean,left:number,right:number,breach?:number){
  const {ground,part,beam}=frame
  const length=b-a
  if(length<.04)return
  if(!preview){
    const trim=length/Math.max(length,1.16*(Math.max(0,left)+Math.max(0,right)))
    walk(frame,a,b,left*trim,right*trim)
  }
  const count=Math.ceil(length/.27),step=length/count
  for(let i=0;i<count;i++){
    const x=a+step*(i+.5),base=ground(x,.15)
    const sample=Math.sin(x*81.13+i*12.52)*43758.54
    const variation=sample-Math.floor(sample)
    const broken=breach===undefined?0:Math.max(0,2.18-Math.abs(x-breach))
    const top=base+2.32+variation*.14+.085*Math.sin(x*1.6)+.04*Math.sin(x*4)-broken*.723
    const bottom=base-.32
    const depth=.30+.026*variation,tip=.31+.09*((variation*11)%1)
    part(wood[Math.floor(variation*wood.length)],x,(bottom+top)/2,.15,step*1.04,top-bottom,depth,0,0,'trunk')
    part(split[Math.floor(variation*29)%split.length],x,top+tip/2,.15,step*1.03,tip,depth*.98,broken*(variation-.5),0,'tip')
    if(!preview && variation>.54){
      // Short marks follow the grain, stopping below the light cut edge.
      part(oak,x,base+1.05,.15+depth/2,.025,.36+variation*.56,.012)
      part(edge,x-.048,top-.21,.14+depth/2,.022,.31,.012)
    }
  }
  // Keep the footing on the protected side. Only a horizontal waler
  // and its occasional iron bindings break up the outward face.
  const bays=Math.ceil(length/2.25)
  for(let i=0;i<bays;i++){
    const l=a+length*i/bays,r=l+length/bays
    const y=ground(l,.15),h=ground(r,.15)
    beam(bark,l,r,y+1.73,h+1.73,.31,.145,.115)
    if(preview)continue
    beam(oak,l,r,y+.46,h+.46,-.055,.19,.14)
    beam(wood[0],l,r,y+(i%2?.5:1.56),h+(i%2?1.56:.5),-.09,.15,.14)
    part(iron,l,y+1.73,.34,.115,.24,.108)
    part(0x9b9682,l,y+1.73,.399,.061,.061,.03,Math.PI/4)
  }
}

// Leaves are built in the same world coordinates as the growing palisade.
// Rotate each batch around its actual hinge so even angled gates swing in.
function hangDoors(door:T.Group,g:Gate,height:Height){
  const groundAt=(u:number)=>height(g.x+u*Math.cos(g.angle),g.z-u*Math.sin(g.angle))
  const lintel=Math.max(groundAt(-1.65),groundAt(0),groundAt(1.65))+2.22
  const leaves=[-1,1].map(sign=>{
    const leaf=new T.Group()
    const batch=timbers(leaf)
    const {part,beam,ground}=batch.frame(g,g.angle,height)
    const pivot=1.49*sign
    const x=g.x+pivot*Math.cos(g.angle),z=g.z-pivot*Math.sin(g.angle)
    for(let j=0;j<7;j++){
      const u=sign*(j+.5)*.213
      const foot=ground(u)-.065
      part(wood[(j*3+1)%8],u,(foot+lintel)/2,0,.205,lintel-foot,.14)
    }
    for(const face of [-1,1]){
      beam(edge,sign*1.38,sign*.11,lintel-1.79,lintel-.32,face*.09,.16,.075)
      for(const h of [lintel-.31,lintel-1.79]){
        part(0x343539,sign*.76,h,face*.137,1.47,.155,.068)
        for(const u of [.18,1.26])part(brass,sign*u,h,face*.18,.067,.067,.032,Math.PI/4)
      }
      part(bark,sign*.063,lintel-1.05,face*.106,.112,2.12,.065)
      part(iron,sign*.2,lintel-1.04,face*.16,.185,.24,.068)
    }
    batch.finish()
    door.add(leaf)
    return (angle:number)=>{
      const theta=-angle*sign
      leaf.rotation.y=theta
      leaf.position.set(x-x*Math.cos(theta)-z*Math.sin(theta),0,z+x*Math.sin(theta)-z*Math.cos(theta))
    }
  })
  let angle=-1
  door.userData.swing=(open:boolean,dt:number)=>{
    const target=open?Math.PI/2:0
    if(angle===target||dt<=0)return false
    angle=angle<0?target:T.MathUtils.clamp(target,angle-dt*3.6,angle+dt*3.6)
    for(const turn of leaves)turn(angle)
    return true
  }
  door.userData.swing(true,1)
}

function entrance({ground,part,beam}:Frame,preview:boolean){
  // A level lintel clears the uphill side. The feet land independently.
  const eave=Math.max(ground(-1.65),ground(0),ground(1.65))+2.62
  for(const side of [-1,1]){
    const x=side*1.65
    for(const v of [-.43,.43]){
      const y=ground(x,v)
      part(bark,x,(y+eave-.23)/2,v,.30,eave-y+.23,.36)
      if(preview)continue
      const face=Math.sign(v)
      part(0x96745b,x,y-.12,v,.46,.63,.5)
      part(0xc3a081,x,y+.29,v,.4,.18,.45)
      part(0xddbb8e,x,y+.418,v,.45,.078,.51)
      part(wood[0],x,(y+eave)/2,v+face*.18,.21,eave-y-.8,.053)
      for(const h of [y+.57,eave-.55]){
        part(iron,x,h,v,.34,.128,.44)
        part(brass,x,h,v+face*.231,.072,.072,.04,Math.PI/4)
      }
      beam(oak,x,x*.64,eave-1.03,eave-.34,v,.19,.2)
      part(edge,x,eave-.39,v,.4,.15,.42)
      part(0xb27b4b,x,eave-.28,v,.5,.08,.51)
    }
    part(oak,0,eave-.15,side*.43,4.05,.41,.38)
    part(bark,0,eave,side*.74,4.23,.14,.15)
    part(navy,0,eave+.225,side*.39,4.22,.09,.98,0,side*.555)
    if(!preview){
      // Stepped fascia and a blue escutcheon on both approaches.
      part(edge,0,eave-.293,side*.617,3.89,.061,.064)
      part(bark,0,eave-.14,side*.62,3.73,.18,.035)
      // Hang the arms from the lintel. The point and crown match the
      // gatehouse device even when seen from inside the yard.
      part(bark,0,eave-.11,side*.745,.59,.29,.29)
      part(brass,0,eave-.219,side*.904,.623,.427,.087)
      part(brass,0,eave-.369,side*.904,.438,.438,.084,Math.PI/4)
      part(navy,0,eave-.229,side*.953,.538,.365,.038)
      part(navy,0,eave-.365,side*.953,.376,.376,.036,Math.PI/4)
      crown(part,0,eave-.32,side*.982)
      for(const u of [-1.65,-.84,.84,1.65])part(brass,u,eave-.15,side*.648,.078,.078,.045,Math.PI/4)
      for(let row=0;row<3;row++)for(let j=0;j<12;j++){
        const tile=(j*3+row*2+Math.floor(j/3))%slate.length
        part(slate[tile],(j-5.5)*.35,eave+.15+row*.157+tile*.004,side*(.67-row*.262),
          .342,.07,.35,0,side*.555)
      }
      for(const end of [-1,1])part(edge,end*2.105,eave+.213,side*.39,.077,.116,.991,0,side*.555)
      part(oak,x,eave-.19,0,.23,.19,1.38)
    }
    part(oak,x,eave+.94,0,.067,1.18,.067)
    part(brass,x,eave+1.53,0,.116,.116,.116,Math.PI/4)
    part(0xffffff,x,eave+1.41,0,1,1,1,0,0,'cloth',-.36)
  }
  part(iron,0,eave+.53,0,4.34,.12,.185)
}

function crown(part:Frame['part'],x:number,y:number,v:number){
  part(brass,x,y,v,.314,.134,.036)
  for(const i of [-1,0,1])part(brass,x+.12*i,y+.086,v,.071,i?.119:.201,.031)
}

// Subdivide the triangulated footprint so the wash hugs rolling ground
// even in a concave yard. Split shared edges at the same midpoint.
export function yardWash(points:Stake[],height:Height,color:number){
  const corners=points.map(p=>new T.Vector2(p.x,p.z))
  const positions:number[]=[]
  function face(a:T.Vector2,b:T.Vector2,c:T.Vector2){
    const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a)
    if(Math.max(ab,bc,ca)>1){
      if(bc>ab && bc>=ca)[a,b,c]=[b,c,a]
      else if(ca>ab)[a,b,c]=[c,a,b]
      const mid=a.clone().lerp(b,.5)
      face(a,mid,c)
      face(mid,b,c)
      return
    }
    for(const p of [a,b,c])positions.push(p.x,height(p.x,p.y)+.046,p.y)
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(corners,[]))face(corners[a],corners[b],corners[c])
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:true,opacity:.14,
    side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
  mesh.material.forceSinglePass=true
  mesh.renderOrder=-1
  return mesh
}

export function palisadeReverse(plan:Enclosure){
  return T.ShapeUtils.area(plan.points.map(p=>new T.Vector2(p.x,p.z)))>0
}

// Keep broken timber close to the shoulders of the actual navigation gap.
function splinters({ground,part,yaw}:Frame,x:number,r:number){
  for(const sign of [-1,1]){
    for(let j=0;j<3;j++){
      const u=x+sign*(r-.14-j*.24),v=.15+j*.09,h=[.82,.39,.19][j],y=ground(u,v)
      part(wood[2*j],u,y+h/2-.1,v,.24,h+.2,.24,.08*sign,0,'trunk')
      part(split[j],u,y+h+.07,v,.19,.19,.21,.48*sign,0,'tip')
      part(split[j+1],u+.082*sign,y+h+.1,v-.035,.043,.34-j*.052,.059,-.22*sign)
    }
    for(let j=0;j<4;j++){
      const u=x+sign*(r-.28-j*.1),v=(j%2?1:-1)*(.45+.12*j)
      part(wood[j+1],u,ground(u,v)+.1,v,1.02+.13*j,.15,.19,.08*sign,0,'beam',yaw+sign*(1.25+j*.24))
      const chip=u-sign*.24
      part(split[j],chip,ground(chip,v)+.031,v,.32,.06,.092,0,.12,'beam',yaw-.86*j)
    }
  }
}

// Shared ashlar palette with the keep. The timber and stone pieces use
// the same instance batches so span picking and damage retain their IDs.
const limestone=[0xc3aa92,0xd2baa1,0xb79f8e,0xe1ccb0,0xc7b09a,0xcdb69e]
const coping=0xe8d4b4,course=0x9b8475,footing=0x837367

// Free-standing trestles straddle the existing defences until work finishes.
// The hoist brings dressed blocks up from the sheltered side of the wall.
export function masonryScaffold(tower:boolean):T.Group{
  const group=new T.Group()
  group.name=tower?'Tower scaffold':'Curtain scaffold'
  const batch=timbers(group)
  const {part,beam}=batch.frame({x:0,z:0},0,()=>0)
  const half=tower?1.56:1.04,deck=tower?4.7:3.36
  const back=-1.67,front=tower?1.65:1.04,rope=0xd8b07b
  for(const z of [back,front]){
    for(const x of [-half,half]){
      part(bark,x,deck/2+.14,z,.135,deck+1.24,.135)
      for(const y of [deck/2,deck,deck+.62]){
        part(rope,x,y,z,.165,.11,.165)
        part(oak,x,y-.17,z,.16,.095,.16)
      }
    }
    for(const h of [deck/2,deck]){
      part(oak,0,h-.14,z,2*half+.4,.17,.14)
      beam(wood[2],-half,half,h-deck/2,h-.15,z-.08,.105,.085)
      beam(wood[0],half,-half,h-deck/2,h-.15,z+.08,.105,.085)
    }
    part(edge,0,deck+.62,z,2*half+.36,.092,.093)
  }
  for(const x of [-half,half]){
    for(const h of [deck/2,deck])part(bark,x,h-.145,(front+back)/2,.14,.18,front-back+.44)
  }
  const boards=tower?12:10
  for(let i=0;i<boards;i++){
    const step=(front-back)/boards
    part(wood[(i*3)%wood.length],0,deck,back+step*(i+.5),2*half+.24+i%3*.05,.11,step-.015)
  }
  // Stacked blocks, two loose planks and the lifting tackle.
  for(let i=0;i<5;i++){
    part(limestone[i],.38+i%2*.45,deck+.19+Math.floor(i/2)*.27,.37,.43,.26,.51)
  }
  for(let i=0;i<2;i++)part(split[i],-.61,deck+.1+i*.08,.04,.17,.08,1.59,0,0,'beam',.13+i*.32)
  part(oak,-half,deck+.9,back,.17,1.88,.17)
  part(edge,-half,deck+1.67,back-.33,.17,.16,1.64)
  part(iron,-half,deck+1.67,back-.99,.19,.2,.16)
  part(rope,-half,deck+1.08,back-.99,.042,1.12,.042)
  part(footing,-half,deck+.44,back-.99,.58,.32,.46)
  part(rope,-half,deck+.44,back-.99,.063,.35,.49)
  batch.finish()
  return group
}

function stair({ground,part,beam}:Frame,x:number,run:number){
  const top=ground(x,-.7)+3.2,foot=ground(x+run,-1.64)
  if(top<=foot+.6)return
  const count=Math.ceil((top-foot)/.22)
  // A straight oak stair carried on two stringers. Its landing overlaps
  // the walk slightly to prevent a sliver of daylight on sloping walls.
  part(oak,x,top-.075,-1.55,.74,.15,1.1)
  for(const v of [-1.28,-1.98])beam(bark,x,x+run,top-.14,foot-.12,v,.18,.105)
  for(let j=0;j<count;j++){
    const t=j/count
    part(wood[j%4],x+run*t,top-.07-(top-foot)*t,-1.63,Math.abs(run/count)+.075,.14,.83)
  }
  for(const t of [0,.5,1])part(oak,x+run*t,top+.22-(top-foot)*t,-2,.085,.73,.085)
  beam(edge,x,x+run,top+.58,foot+.58,-2,.092,.1)
}
function curtain(f:Frame,a:number,b:number,preview:boolean,stairs:boolean,towerLeft:boolean,towerRight:boolean){
  const {ground,part,beam}=f
  const length=b-a
  if(length<.03)return
  const bays=Math.ceil(length/1.18),step=length/bays
  const landing=towerLeft&&length>4.3?1:0
  const access=stairs&&length>3.1
  for(let i=0;i<bays;i++){
    const l=a+i*step,r=l+step,x=(l+r)/2
    const base=ground(x,-.7),deck=base+3.2
    const low=Math.min(ground(l,.36),ground(r,.36),ground(l,-1.18),ground(r,-1.18),base)-.38
    const width=step
    part(footing,x,(low+base+.44)/2,-.38,width,base+.44-low,1.76)
    part(course,x,base+1.72,-.38,width,2.88,1.55)
    part(limestone[(i+1)%6],x,deck-.095,-.39,width,.19,1.66)
    // Project the stone breastwork over the corbel table.
    part(limestone[i%6],x,deck+.21,.24,width,.42,.45)
    part(coping,x,deck+.435,.24,width,.07,.49)
    // Leave the first notch clear of the tower's projecting corbels.
    if(!(towerLeft&&i===0||towerRight&&i===bays-1)){
      part(limestone[(i*5+1)%6],x,deck+.735,.24,step*.56,.56,.45)
      part(coping,x,deck+1.047,.24,step*.61,.098,.49)
    }
    if(preview)continue
    part(course,x,deck-.32,.42,.27,.34,.23)
    part(footing,x,deck-.195,.405,width,.12,.29)
    part(coping,x,base+.48,-.38,width,.105,1.74)
    // Stagger the joints and change individual stone hues without
    // introducing a visible repeating texture on a long curtain.
    for(let j=0;j<7;j++){
      const pieces=(j+i)%2?2:1
      for(let k=0;k<pieces;k++){
        const tone=limestone[(i*13+j*17+k*7+i*j)%6]
        part(tone,l+(k+.5)*step/pieces,base+.71+j*.35,-.38,step/pieces-.015,.337,1.594)
      }
    }
    if(i%4===1){
      part(footing,x,base+1.39,.51,.42,2.12,.42)
      part(limestone[0],x,base+.52,.57,.52,.57,.52)
      part(coping,x,base+.836,.56,.53,.098,.53)
      part(limestone[1],x,base+2.5,.51,.45,.18,.43)
      part(coping,x,base+2.63,.5,.48,.1,.49)
    }else if(i%4===3&&i<bays-1&&step>.65){
      // A deep, narrow cross loop between buttresses.
      part(course,x,base+1.89,.425,.242,.78,.043)
      part(0x352b26,x,base+1.89,.45,.102,.694,.026)
      part(0x352b26,x,base+1.98,.45,.258,.078,.029)
      part(coping,x,base+1.49,.443,.381,.094,.119)
      part(limestone[1],x,base+2.312,.442,.403,.115,.14)
    }
    // Waist-high rail inside the walk, open at the stair head.
    if(!access||i!==landing){
      part(bark,x,deck+.26,-1.12,.078,.54,.078)
      beam(oak,l,r,ground(l,-.7)+3.72,ground(r,-.7)+3.72,-1.12,.085,.09)
    }
  }
  if(!preview&&access){
    const head=a+(landing+.5)*step
    stair(f,head,Math.min(3.35,b-head-(towerRight ? .83 : .52)))
  }
}

function bastion({part,ground,yaw}:Frame,x:number){
  const y=ground(x),deck=y+4.6
  let low=y-.36
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    low=Math.min(low,ground(x+1.45*Math.sin(a),1.45*Math.cos(a))-.3)
  }
  function drum(colour:number,base:number,top:number,width:number){
    part(colour,x,(base+top)/2,0,width,top-base,width,0,0,'drum')
  }
  drum(footing,low,y+.58,3.08)
  drum(coping,y+.58,y+.73,3.12)
  drum(course,y+.73,deck-.35,2.81)
  drum(footing,deck-.35,deck-.18,3.1)
  drum(coping,deck-.18,deck-.045,3.38)
  drum(limestone[2],deck-.045,deck,3.21)
  // Tangential stone faces surround a solid core. The battlements project
  // further than the drum, supported by individual brackets.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8
    function face(c:number,r:number,h:number,w:number,d:number,t:number,angle=a){
      part(c,x+r*Math.sin(angle),h,r*Math.cos(angle),w,d,t,0,0,'beam',yaw+angle)
    }
    for(let j=0;j<10;j++){
      face(limestone[(i*7+j*3+i*j)%6],1.375,y+.9+j*.35,.55,.342,.094,a+j%2*Math.PI/16)
    }
    face(limestone[2],1.45,deck-.44,.24,.38,.25)
    face(limestone[1],1.5,deck+.2,.61,.42,.31)
    if(i%2===0){
      face(limestone[i%6],1.5,deck+.68,.63,.56,.34)
      face(coping,1.5,deck+.99,.7,.1,.4)
    }
    if(i===0||i===2||i===14||i===8){
      face(footing,1.44,y+2.55,.23,.88,.075)
      face(0x36281e,1.49,y+2.55,.091,.68,.035)
      face(0x36281e,1.49,y+2.67,.2,.08,.039)
      face(coping,1.45,y+3.03,.35,.11,.15)
    }
  }
  // Recessed oak access door on the courtyard side and mantle outside.
  part(footing,x,y+1.12,-1.5,.98,2.24,.2)
  part(coping,x,y+2.3,-1.51,1.09,.16,.31)
  part(bark,x,y+1,-1.61,.75,2,.055)
  for(const h of [.45,1.45])part(iron,x,y+h,-1.65,.71,.095,.045)
  part(brass,x-.22,y+.94,-1.66,.088,.12,.05)
  part(navy,x,y+3.85,1.55,.7,1.42,.06)
  crown(part,x,y+3.61,1.59)
  part(brass,x,y+3.22,1.59,.71,.075,.04)
  for(const i of [-1,1])part(brass,x+i*.307,y+3.748,1.592,.035,1.04,.032)
  // Keep the cloth downwind of the archer standing on the crown.
  const pole=x+(Math.cos(yaw+.36)>=0?.99:-.99)
  part(oak,pole,deck+1.1,-.55,.093,2.32,.093)
  part(brass,pole,deck+2.26,-.55,.16,.16,.16,Math.PI/4)
  part(0xffffff,pole,deck+2.16,-.55,1.57,1.57,1.57,0,0,'cloth',-.36)
}

export function towerPreview():T.Group{
  const group=new T.Group()
  group.name='Tower survey'
  const batch=timbers(group)
  bastion(batch.frame({x:0,z:0},0,()=>0),0)
  batch.finish()
  for(const mesh of group.children)mesh.castShadow=mesh.receiveShadow=false
  return group
}

function rubble({ground,part,yaw}:Frame,x:number){
  for(const side of [-1,1])for(let j=0;j<10;j++){
    const u=x+side*(1.06-j%4*.18),v=Math.sin(j*2.6)*.96
    const scale=j%4===0?1:.54+.44*Math.abs(Math.sin(j+side))
    part(limestone[j%6],u,ground(u,v)+.12+(j%4===0?.2:0),v,.49*scale,.29*scale,.43*scale,j*.28,j*.37,'beam',yaw+j)
    const chip=u-side*.194,d=v*1.48
    part(limestone[(j+3)%6],chip,ground(chip,d)+.028,d,.151,.082,.179,j*.76,j*.468,'beam',yaw+j)
  }
}

// A breach should read as missing stone, even from the far side of a
// courtyard. Keep the original gap at ground level. The higher courses
// step back into the wall as the unsupported battlements collapse.
function fracture({ground,part}:Frame,x:number,side:number,width:number){
  if(width<.04)return
  const base=ground(x,-.7)
  const back=x+side*width
  part(footing,x+side*width/2,base+.02,-.38,width,.841,1.76)
  for(let j=0;j<8;j++)for(let k=0;k<3;k++){
    const decay=.106*j+.152*Math.sin(k*23+j*2+side)
    const length=width*Math.min(1,1-decay)
    if(length<.11)continue
    const tilt=side*(.06+.115*Math.sin(k*73+j*7))*j/7
    part(limestone[(j*3+k+1)%6],back-side*length/2,base+.603+j*.34,.149-.53*k,
      length,.338,.527,tilt,0,'beam')
  }
  part(course,back,base+2.844,.391,.235,.411,.26)
  part(coping,back-side*.094,base+3.166,.195,.385,.157,.553,.287*side)
  part(bark,back,base+3.37,-1.12,.086,.56,.086)
}

export function palisade(plan:Enclosure,height:Height,preview=false,closed=true,invalid:boolean|Blocked=false,reverse=palisadeReverse(plan),breaches:{part:string;at:Stake}[]=[]):T.Group{
  const group=new T.Group()
  group.name=preview?'Palisade survey':plan.stoneEdges?.length?'Castle walls':'Timber palisade'
  const blocked=typeof invalid==='function'?invalid:undefined
  const tint=preview?(invalid===true?0xff5140:0xcde774):undefined
  const walls=timbers(group,tint,blocked)
  const {points,gates}=plan,n=points.length
  // A tower has one owner for picking and damage, but a corner tower
  // replaces the post and clips both adjoining walks, including timber.
  const towers=new Map<number,Stake>(),corners=new Set<number>()
  for(const edge of plan.towerEdges??[]){
    if(breaches.some(b=>b.part==='edge-'+edge))continue
    const at=towerPoint(plan,edge)
    if(!at)continue
    towers.set(edge,at)
    for(const v of [edge,(edge+1)%n]){
      if(Math.hypot(points[v].x-at.x,points[v].z-at.z)<.01)corners.add(v)
    }
  }
  const miters=points.map((p,i)=>{
    if(plan.natural?.includes(i)||plan.natural?.includes((i+n-1)%n))return 0
    if(preview || n<3 || (!closed && (i===0 || i===n-1)))return 0
    const prev=points[(i+n-1)%n],next=points[(i+1)%n]
    const ax=p.x-prev.x,az=p.z-prev.z,bx=next.x-p.x,bz=next.z-p.z
    const turn=Math.atan2(ax*bz-az*bx,ax*bx+az*bz)
    return T.MathUtils.clamp(Math.tan(turn/2)*(reverse?1:-1),-1.65,1.65)
  })
  function gate(g:Gate){
    const door=new T.Group()
    const index=gates.indexOf(g)
    if(breaches.some(p=>p.part==='gate-'+index)){
      splinters(walls.frame(g,g.angle,height),0,1.65)
      return
    }
    door.userData.part='gate-'+index
    door.name=index?'timber-gate-'+index:'timber-gate'
    const timber=timbers(door,tint,blocked)
    entrance(timber.frame(g,g.angle,height),preview)
    timber.finish()
    if(!preview)hangDoors(door,g,height)
    group.add(door)
  }
  function post(point:Stake,i:number,natural:boolean|undefined,prior:number,stone:boolean|undefined){
    if(corners.has(i))return
    const stonePost=!preview&&(stone||(closed||i>0)&&plan.stoneEdges?.includes(prior))
    walls.edge(stonePost&&!stone?prior:natural?prior:i)
    const y=height(point.x,point.z)
    const {part}=walls.frame(point,0,height)
    const terminus=natural||plan.natural?.includes(prior)
    const major=terminus||Math.abs(miters[i])>.4
    const top=y+(preview?2.87:major?3.14:2.7)
    if(stonePost){
      part(footing,0,y-.06,0,1.24,1.04,1.24,0,0,'marker')
      part(limestone[1],0,y+2,0,1.08,3.2,1.08,0,0,'marker')
      part(coping,0,y+3.62,0,1.24,.16,1.24,0,0,'marker')
      part(limestone[0],0,y+3.97,0,.91,.56,.91,0,0,'marker')
      part(coping,0,y+4.26,0,1,.1,1,0,0,'marker')
    }else part(bark,0,(y+top-.28)/2,0,.55,top-y+.28,.55)
    if(preview){
      const bad=blocked?blocked(point.x,point.z):invalid
      part(bad?0xa42d26:0x6f552b,0,top-.23,0,.72,.18,.72,0,0,'marker')
      part(bad?0xffb89d:0xffefad,0,top-.04,0,.72,.2,.72,0,0,'marker')
    }else if(!stonePost){
      if(major){
        for(const dx of [-.23,.23])for(const dz of [-.23,.23]){
          part(dx===dz?oak:wood[0],dx,y+1.39,dz,.4,3.32,.4,0,0,'trunk')
          part(split[0],dx,y+3.18,dz,.4,.26,.4,0,0,'tip')
        }
        for(const level of [.48,2.35,2.91]){
          part(0x404749,0,y+level,0,.89,.16,.89)
          part(0x987352,0,y+level+.09,0,.91,.04,.91)
        }
        if(terminus||Math.abs(miters[i])>.8){
          part(bark,0,top+.61,0,.088,1.54,.088)
          part(brass,0,top+1.38,0,.15,.15,.15,Math.PI/4)
          part(0xffffff,0,top+1.29,0,.83,.83,.83,0,0,'cloth',-.36)
        }
      }
      part(0x9e8061,0,y-.08,0,major?.97:.68,.78,major?.97:.68)
      part(iron,0,top-.19,0,.585,.13,.585)
      part(oak,0,top-.04,0,.64,.105,.64)
      part(edge,0,top+.125,0,.62,.25,.62,0,0,'tip')
    }
  }
  points.forEach((point,i)=>{
    const natural=plan.natural?.includes(i)
    const prior=(i+n-1)%n
    if(natural&&plan.natural?.includes(prior))return
    const stone=plan.stoneEdges?.includes(i)
    post(point,i,natural,prior,stone)
    if(natural||!closed && i===n-1)return
    walls.edge(i)
    const next=points[(i+1)%n]
    const [a,b]=reverse?[next,point]:[point,next]
    const yaw=Math.atan2(a.z-b.z,b.x-a.x)
    const frame=walls.frame(a,yaw,height)
    const along=(p:Stake)=>Math.hypot(p.x-a.x,p.z-a.z)
    const first=reverse?(i+1)%n:i,last=reverse?i:(i+1)%n
    const clipStart=corners.has(first),clipEnd=corners.has(last)
    const inset=.93,endOfWall=along(b)-(clipEnd?inset:0)
    let start=clipStart?inset:0,left=clipStart?0:miters[first]
    const gap=breaches.find(p=>p.part==='edge-'+i)
    const tower=towers.get(i)
    if(tower){
      let facing=yaw
      // Aim the banner out and the door into the yard along the bisector.
      const v=along(tower)<.01?first:Math.hypot(tower.x-b.x,tower.z-b.z)<.01?last:-1
      if(v!==-1&&(closed||v>0&&v<n-1)){
        const prev=points[(v+n-1)%n],next=points[(v+1)%n],p=points[v]
        const incoming=Math.atan2(prev.z-p.z,p.x-prev.x),outgoing=Math.atan2(p.z-next.z,next.x-p.x)
        facing=Math.atan2(Math.sin(incoming)+Math.sin(outgoing),Math.cos(incoming)+Math.cos(outgoing))+(reverse?Math.PI:0)
      }
      bastion(walls.frame(tower,facing,height),0)
    }
    let needsStairs=true
    function run(end:number,right:number){
      if(stone){
        const centre=tower?along(tower):Infinity
        function build(l:number,r:number,towerLeft=clipStart&&l===inset,towerRight=clipEnd&&r===endOfWall){
          if(centre>l&&centre<r){
            build(l,centre-inset,towerLeft,true)
            build(centre+inset,r,true,towerRight)
            return
          }
          curtain(frame,l,r,preview,needsStairs,towerLeft,towerRight)
          if(r-l>3.1)needsStairs=false
        }
        const x=gap&&along(gap.at)
        if(x!==undefined&&x>start&&x<end){
          const leftCut=Math.min(.94,Math.max(0,x-1.2-start))
          const rightCut=Math.min(.93,Math.max(0,end-x-1.2))
          build(start,x-1.2-leftCut)
          fracture(frame,x-1.2,-1,leftCut)
          rubble(frame,x)
          fracture(frame,x+1.2,1,rightCut)
          build(x+1.2+rightCut,end)
        }else build(start,end)
        return
      }
      const x=gap&&along(gap.at)
      if(x!==undefined&&x>start&&x<end){
        span(frame,start,x-1.2,preview,left,0,x)
        splinters(frame,x,1.2)
        span(frame,x+1.2,end,preview,0,right,x)
      }else span(frame,start,end,preview,left,right)
    }
    for(const g of gates.filter(g=>g.edge===i).sort((u,v)=>along(u)-along(v))){
      run(along(g)-1.65,0)
      gate(g)
      start=along(g)+1.65
      left=0
    }
    run(endOfWall,clipEnd?0:miters[last])
  })
  walls.finish()
  if(tint && closed && n>=3)group.add(yardWash(points,height,tint))
  return group
}

// Grow all spans from their own ground elevation. A world-space clipping
// plane would finish a valley floor before showing the first uphill post.
export function raisePalisade(group:T.Group,height:Height){
  const updates:((fraction:number)=>void)[]=[]
  group.traverse(part=>{
    if(!(part instanceof T.InstancedMesh))return
    const matrix=part.instanceMatrix
    const full=matrix.array.slice()
    const bases=new Float32Array(part.count)
    for(let i=0;i<part.count;i++)bases[i]=height(full[i*16+12],full[i*16+14])
    updates.push(fraction=>{
      for(let i=0;i<part.count;i++){
        const j=i*16
        for(let k=j+1;k<j+13;k+=4)matrix.array[k]=full[k]*fraction
        matrix.array[j+13]=bases[i]+(full[j+13]-bases[i])*fraction
      }
      matrix.needsUpdate=true
    })
  })
  let last=-1
  return (progress:number)=>{
    const step=Math.floor(progress*100)
    if(step===last)return
    last=step
    group.visible=progress>0
    for(const update of updates)update(Math.max(.035,step/100))
  }
}
