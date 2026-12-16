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
  return geometry
}
const shapes={
  beam:()=>new T.BoxGeometry(),
  trunk:()=>new T.CylinderGeometry(.49,.5,1,8,1,true),
  tip:()=>new T.ConeGeometry(.5,1,8,1,true),
  marker:()=>new T.CylinderGeometry(.5,.5,1,8),
  cloth:pennant,
}
type Shape = keyof typeof shapes

// Batch by profile across every span. Gates have independent visibility
// when the wall is ruined or the mason replaces the main gatehouse.
function timbers(group:T.Group,tint?:number){
  const batches=new Map<Shape,{matrix:T.Matrix4,color:number}[]>()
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
      batch.push({matrix:pose.matrix.clone(),color})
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
        : new T.MeshStandardMaterial({side,roughness:.94,flatShading:true,vertexColors:shape==='cloth'})
      const mesh=new T.InstancedMesh(shapes[shape](),material,parts.length)
      parts.forEach((part,i)=>{
        color.setHex(part.color)
        if(tint && shape!=='marker')color.lerp(wash,.83)
        mesh.setMatrixAt(i,part.matrix)
        mesh.setColorAt(i,color)
      })
      mesh.castShadow=mesh.receiveShadow=!tint
      mesh.computeBoundingSphere()
      group.add(mesh)
    }
  }
  return {frame,finish}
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

function span(frame:Frame,a:number,b:number,preview:boolean,left:number,right:number){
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
    const top=base+2.045+variation*.17
    const bottom=base-.32
    const depth=.30+.026*variation,tip=.225+.08*((variation*11)%1)
    part(wood[Math.floor(variation*wood.length)],x,(bottom+top)/2,.15,step*1.04,top-bottom,depth,0,0,'trunk')
    part(split[Math.floor(variation*29)%split.length],x,top+tip/2,.15,step*1.03,tip,depth*.98,0,0,'tip')
    if(!preview && variation>.54){
      // Short marks follow the grain, stopping below the light cut edge.
      part(oak,x,base+1.05,.15+depth/2,.025,.36+variation*.56,.012)
      part(edge,x-.048,top-.21,.14+depth/2,.022,.31,.012)
    }
  }
  // Follow the grade one bay at a time.
  const bays=Math.ceil(length/1.95)
  for(let i=0;i<=bays;i++){
    const l=a+length*i/bays,r=l+length/bays
    const y=ground(l,.31)
    if(i<bays){
      for(const h of [.43,1.62])beam(oak,l,r,y+h,ground(r,.31)+h,.32,.15,.105)
      if(!preview && r-l>1){
        const h=i%2?1.55:.5
        beam(0x895a3e,l,r,y+h,ground(r,.31)+2.05-h,.33,.105,.095)
      }
    }
    if(preview)continue
    part(bark,l,y+.88,.41,.17,2.08,.14)
    part(edge,l,y+1.938,.41,.174,.04,.145)
    for(const h of [.43,1.62]){
      part(iron,l,y+h,.49,.195,.1,.04)
      part(0xc7a776,l,y+h,.515,.05,.05,.02,Math.PI/4)
    }
  }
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
    part(oak,0,eave-.15,side*.43,3.95,.32,.36)
    part(bark,0,eave,side*.74,4.23,.14,.15)
    part(navy,0,eave+.225,side*.39,4.22,.09,.98,0,side*.555)
    if(!preview){
      // Stepped fascia and a blue escutcheon on both approaches.
      part(edge,0,eave-.293,side*.617,3.89,.061,.064)
      part(bark,0,eave-.14,side*.62,3.73,.18,.035)
      part(brass,0,eave-.177,side*.68,.395,.395,.075,Math.PI/4)
      part(navy,0,eave-.177,side*.724,.321,.321,.042,Math.PI/4)
      part(brass,0,eave-.177,side*.752,.115,.115,.027,Math.PI/4)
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

export function palisade(plan:Enclosure,height:Height,preview=false,closed=true,invalid=false,reverse=palisadeReverse(plan)):T.Group{
  const group=new T.Group()
  group.name=preview?'Palisade survey':'Timber palisade'
  const tint=preview?(invalid?0xff5140:0xcde774):undefined
  const walls=timbers(group,tint)
  const {points,gates}=plan,n=points.length
  const miters=points.map((p,i)=>{
    if(preview || n<3 || (!closed && (i===0 || i===n-1)))return 0
    const prev=points[(i+n-1)%n],next=points[(i+1)%n]
    const ax=p.x-prev.x,az=p.z-prev.z,bx=next.x-p.x,bz=next.z-p.z
    const turn=Math.atan2(ax*bz-az*bx,ax*bx+az*bz)
    return T.MathUtils.clamp(Math.tan(turn/2)*(reverse?1:-1),-1.65,1.65)
  })
  function gate(g:Gate){
    const door=new T.Group()
    const index=gates.indexOf(g)
    door.name=index?'timber-gate-'+index:'timber-gate'
    const timber=timbers(door,tint)
    entrance(timber.frame(g,g.angle,height),preview)
    timber.finish()
    group.add(door)
  }
  points.forEach((point,i)=>{
    const y=height(point.x,point.z)
    const {part}=walls.frame(point,0,height)
    const top=y+(preview?2.87:2.37)
    part(bark,0,(y+top-.28)/2,0,.55,top-y+.28,.55)
    if(preview){
      part(invalid?0xa42d26:0x6f552b,0,top-.23,0,.72,.18,.72,0,0,'marker')
      part(invalid?0xffb89d:0xffefad,0,top-.04,0,.72,.2,.72,0,0,'marker')
    }else{
      part(0x9e8061,0,y-.08,0,.68,.6,.68)
      part(iron,0,top-.19,0,.585,.13,.585)
      part(oak,0,top-.04,0,.64,.105,.64)
      part(edge,0,top+.125,0,.62,.25,.62,0,0,'tip')
    }
    if(!closed && i===n-1)return
    const next=points[(i+1)%n]
    const [a,b]=reverse?[next,point]:[point,next]
    const yaw=Math.atan2(a.z-b.z,b.x-a.x)
    const frame=walls.frame(a,yaw,height)
    const along=(p:Stake)=>Math.hypot(p.x-a.x,p.z-a.z)
    let start=0,left=miters[reverse?(i+1)%n:i]
    for(const g of gates.filter(g=>g.edge===i).sort((u,v)=>along(u)-along(v))){
      span(frame,start,along(g)-1.65,preview,left,0)
      gate(g)
      start=along(g)+1.65
      left=0
    }
    span(frame,start,along(b),preview,left,miters[reverse?i:(i+1)%n])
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
