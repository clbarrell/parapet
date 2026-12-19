import {manorRadius,routeRadius} from './manor-bounds.ts'
import {landUse} from './manor-landuse.ts'
import * as T from 'three'
import {randomStream,type Scenario} from './manor-scenario.ts'
import {manorRoads} from './manor-roads.ts'
import {baseYard} from './manor-extension.ts'
import {footprint,type Building} from './manor-sim.ts'
import type {Spur} from './manor-paths.ts'

type Land={height:(x:number,z:number)=>number;river:(z:number)=>number}
type Vertex=[number,number,number]
const stone=[0x998e82,0xa49c91,0x8a8883,0x918f8b,0xb6a995]
const turf=[0x84914e,0x678048,0x98a75d]
const strata=[0xa79a82,0x847e75,0xa39989,0x908b83]
const shade=new T.Color()

// Bake the pieces into one static mesh. Nothing here changes the walkable
// surface. A half-unit clearance mask protects lanes, gate approaches and plots.
export function cragGeometry(s:Scenario,land:Land,lots:Building[],paths:Iterable<Spur>){
  const {height,river}=land
  const vertices:number[]=[],colors:number[]=[]
  function triangle(a:Vertex,b:Vertex,c:Vertex,hex:number,value:number,end=1){
    shade.setHex(hex).multiplyScalar(value)
    vertices.push(...a,...b,...c)
    const {r,g,b:blue}=shade
    colors.push(r,g,blue,r,g,blue,r*end,g*end,blue*end)
  }
  const mid=(routeRadius+16)*2,side=mid*2+1
  const mask=new Uint8Array(side*side)
  const cell=(v:number)=>Math.round(v*2)+mid
  function clear(x:number,z:number,w:number,d=w){
    const a=Math.max(0,cell(x-w)),b=Math.min(side,cell(x+w)+1)
    if(b<=a)return
    for(let i=Math.max(0,cell(z-d));i<=Math.min(side-1,cell(z+d));i++)mask.fill(1,i*side+a,i*side+b)
  }
  for(const road of manorRoads(s))for(const p of road.line)clear(p.x,p.z,road.width*.5+.45)
  for(const path of paths)for(const p of path.points)clear(p.x,p.z,path.radius+.32)
  for(const b of lots){
    if(b.kind!=='wall'){
      const d=footprint(b.kind,b.turns)
      clear(b.x,b.z,d.x+.45,d.z+.45)
      continue
    }
    if(b.masonry)continue
    for(const line of [b.extension?.addition??baseYard(b),...b.dividers??[]]){
      const closed=!b.extension&&!b.dividers?.includes(line)
      for(let i=0;i<line.points.length-Number(!closed);i++){
        if(line.natural?.includes(i))continue
        const a=line.points[i],q=line.points[(i+1)%line.points.length]
        const n=Math.ceil(Math.hypot(q.x-a.x,q.z-a.z)*2)
        for(let j=0;j<=n;j++)clear(a.x+(q.x-a.x)*j/n,a.z+(q.z-a.z)*j/n,1.15)
      }
      for(const g of line.gates)clear(g.x,g.z,2)
    }
  }
  const blocked=(x:number,z:number)=>mask[cell(z)*side+cell(x)]||Math.abs(x-river(z))<3.25
  // A small shale flake costs just six faces, with its skirt buried.
  function flake(r:()=>number,x:number,y:number,z:number,size:number){
    const color=stone[Math.floor(r()*stone.length)]
    const angle=r()*6.28,tip:Vertex=[x,y+size*.62,z]
    const points:Vertex[]=[]
    for(let i=0;i<6;i++){
      const a=angle+i*Math.PI/3
      points.push([x+Math.sin(a)*size*1.55,y-size*(.45+r()*.41),z+Math.cos(a)*size])
    }
    for(let i=0;i<6;i++)triangle(tip,points[i],points[(i+1)%6],color,1.2,.57)
  }
  // Small wind-stunted firs growing in pockets on the high shelves.
  function sapling(x:number,y:number,z:number,h:number){
    for(let layer=0;layer<3;layer++){
      const w=h*(.23-layer*.047),base=y+h*(layer*.21-.06)
      const tip:Vertex=[x-.08*h,base+h*.61,z]
      const edge=(i:number):Vertex=>[x+w*Math.sin(i*Math.PI/3),base,z+w*Math.cos(i*Math.PI/3)]
      for(let i=0;i<6;i++)triangle(tip,edge(i),edge(i+1),[0x294633,0x366244,0x54804b][layer],1,.74)
    }
  }
  // Local +v faces downhill. Tilt the beds together, chip their corners
  // separately and taper the base into the ground on the uphill side.
  function slab(rand:()=>number,x:number,y:number,z:number,angle:number,w:number,d:number,h:number,cap:boolean,dip:number){
    const sin=Math.sin(angle),cos=Math.cos(angle)
    const rim=[[-.98,-.56],[-.59,-1],[.72,-.92],[1,-.32],[.89,.63],[.46,1],[-.65,.92],[-1,.46]]
    const color=stone[Math.floor(rand()*stone.length)],grass=turf[Math.floor(rand()*turf.length)]
    const tint=.86+rand()*.24,bevel=Math.min(h*.23,w*.19)
    const lean=(rand()-.5)*.55
    const chunks=rim.map(([u,v])=>[u*(.68+rand()*.53),v*(.77+rand()*.43),bevel*(.21-rand()*.94)])
    function ring(scale:number,drop:number,shift:number):Vertex[]{
      return chunks.map(([u,v,j])=>{
        const across=(u*scale+lean*shift)*w,down=(v*scale+shift*.16)*d
        return [x+across*cos+down*sin,y-drop+across*dip-down*.09+j,z-across*sin+down*cos]
      })
    }
    const crown=ring(.7+rand()*.2,0,0),lip=ring(1,bevel,.08),foot=ring(1.12,h,1)
    // Expose a recessed bedding plane on some of the taller buttresses.
    const bed=h>3 && rand()<.79 ? h*(.19+rand()*.22) : 0
    const seam=bed?ring(.96,bed,.25):foot
    const ledge=bed?ring(1.08,bed+.10,.32):foot
    // Thin bands crop out below the shoulder, with deeper pockets of
    // turf where a seam gathers water. Sample in world space so adjacent
    // blocks share a run of sediment without rerolling any scenery.
    const stratum=strata[Math.floor(Math.abs(y+x*.16+z*.08))%strata.length]
    const shoulder=h>1.85&&w>.8?lip.map(([u,v,q],i):Vertex=>{
      const [a,b,c]=seam[i]
      const t=.18+.105*Math.sin(u*2.24+q*1.73)+.038*Math.cos(q*5)
      return [u+(a-u)*t+(u-x)*.036,v+(b-v)*t,q+(c-q)*t+(q-z)*.036]
    }):lip
    const centre:Vertex=[x,y+.17*bevel,z]
    for(let i=0;i<crown.length;i++){
      const n=(i+1)%crown.length
      const light=tint*(.85+rand()*.24)
      triangle(centre,crown[n],crown[i],cap?grass:color,light*1.14)
      triangle(crown[i],crown[n],lip[i],cap&&rand()<.53?grass:color,light*1.15)
      triangle(lip[i],crown[n],lip[n],color,light)
      if(shoulder!==lip){
        const moss=cap&&lip[i][1]-shoulder[i][1]>(lip[i][1]-seam[i][1])*.19
        const hue=moss?grass:stratum
        triangle(lip[i],lip[n],shoulder[i],hue,light*.98,.65)
        triangle(shoulder[i],lip[n],shoulder[n],hue,light*.85,.77)
      }
      triangle(shoulder[i],shoulder[n],seam[i],color,light*.87,.52)
      triangle(seam[i],shoulder[n],seam[n],color,light*.74,.66)
      if(bed){
        triangle(seam[i],seam[n],ledge[i],color,light*.44)
        triangle(ledge[i],seam[n],ledge[n],color,light*.65)
        triangle(ledge[i],ledge[n],foot[i],stratum,light*.88,.42)
        triangle(foot[i],ledge[n],foot[n],stratum,light*.59,.67)
      }
    }
    if(cap&&w>1){
      const shrub=randomStream(Math.floor(1471*x+2759*z))
      for(let k=0;k<4;k++){
        const px=x+(shrub()-.5)*w*.67,pz=z+(shrub()-.5)*d*.72
        const py=y+(px-x)*(cos*dip-sin*.09)-(pz-z)*(sin*dip+cos*.09)
        if(k===0&&z< -30&&h>3&&shrub()<.65)sapling(px,py-.06,pz,1.3+shrub()*2)
        else flake(shrub,px,py,pz,.15+shrub()*.26)
      }
    }
  }
  const hill=s.landscape==='hill',valley=s.landscape==='valley'
  const seed=s.seed^0x72e940
  const rand=randomStream(seed)
  // Freestanding tors beyond the survey boundary. Break the skyline into
  // irregular clusters with saddles, buttresses and patches of turf.
  if(hill||valley||s.estate==='quarry'){
    for(let i=0;i<7;i++){
      const x0=-36+i*12+rand()*5,z0=-routeRadius-6-rand()*4,angle=(rand()-.5)*.9
      const rise=3+rand()*6,dip=(rand()-.5)*.58
      for(let j=-3;j<=3;j++){
        const x=x0+j*1.84,z=z0-j*Math.sin(angle)*1.8+rand()*2
        if(blocked(x,z)||blocked(x,z+2))continue
        const r=randomStream(seed+137*i+j),y=height(x,z)
        const h=rise*(1-Math.abs(j)*.19)*(.53+r()*.75)
        const w=1.25+r()*.85
        slab(r,x,y+h,z,angle,w,2.2,h+3,r()<.44,dip)
        slab(r,x+.4,y+h*.58,z+1.9,angle+.12,w*1.13,1.6,h*.65+2,r()<.28,dip)
        slab(r,x-.1,y+h*.23,z+3.3,angle-.14,w,1.25,h*.3+2,r()<.3,dip)
      }
    }
  }
  // Breaks of slope in the playable landscape. Use a separate stream per
  // sample so a new cottage never rerolls the rest of the mountainside.
  for(let i=-30;i<=30;i++)for(let j=-30;j<=30;j++){
    const x=(i+rand()*.77)*1.8,z=(j+rand()*.77)*1.8
    if(blocked(x,z))continue
    const dx=height(x-.5,z)-height(x+.5,z),dz=height(x,z-.5)-height(x,z+.5)
    const grade=Math.hypot(dx,dz)
    const r=randomStream(seed^Math.imul(i+29,78167)^Math.imul(j+31,38693))
    const vein=Math.sin(x*.59+z*.27)+Math.sin(z*.72-x*.18)
    if(grade<(hill ? .38 : valley ? .72 : .53)+.09*vein+.13*r())continue
    const a=Math.atan2(dx,dz)+(r()-.5)*.4
    let w=.66+r()*1.26,d=.42+r()*.54
    // Where roads hug a bank the exposed rock narrows to a small shelf.
    const room=()=>{
      const u=Math.cos(a)*w,v=Math.sin(a)*w
      const dx=Math.sin(a)*d,dz=Math.cos(a)*d
      return !blocked(x-u,z+v)&&!blocked(x+u,z-v)&&!blocked(x+dx,z+dz)&&!blocked(x-dx,z-dz)
    }
    if(!room()){
      w*=.56;d*=.58
      if(!room())continue
    }
    const dip=(r()-.5)*.31
    const h=Math.min(1.55,grade*d*1.26)
    const top=height(x,z)+h*(.23+r()*.43)
    slab(r,x,top,z,a,w,d,h*2.5+.5,r()<.29,dip)
    for(let k=0;k<4;k++){
      const along=(r()-.5)*w*2.8,down=d*(.78+r()*1.2)
      const sx=x+along*Math.cos(a)+down*Math.sin(a),sz=z-along*Math.sin(a)+down*Math.cos(a)
      const size=k===0?w*.47:.06+r()*.19
      if(!blocked(sx,sz))flake(r,sx,height(sx,sz),sz,size)
    }
  }
  // Small weathered lips on the steep cut banks left between terraces.
  // Each wedge follows the contour, leaving the grassy shoulder showing.
  for(let i=-manorRadius;i<=manorRadius;i++)for(let j=-manorRadius;j<=manorRadius;j++){
    const x=i+rand(),z=j+rand()
    if(blocked(x,z))continue
    const dx=height(x-.5,z)-height(x+.5,z),dz=height(x,z-.5)-height(x,z+.5)
    const grade=Math.hypot(dx,dz)
    if(grade<.52||grade>1.12)continue
    const r=randomStream(seed^Math.imul(i+41,12761)^Math.imul(j+41,67271))
    const u=dx/grade,v=dz/grade
    const w=.48+r()*.67,d=.22+r()*.32
    if(blocked(x+v*w,z-u*w)||blocked(x-v*w,z+u*w)||blocked(x+u*d,z+v*d))continue
    const y=height(x,z)+.09
    const p=(a:number,b:number,h:number):Vertex=>[x+v*a+u*b,y+h,z-u*a+v*b]
    const left=p(-w,0,-.18),right=p(w,0,-.15),back=p(0,-d,0)
    const l=p(-w*.5,d*.78,r()*.14),q=p(w*.68,d*.89,r()*.18),base=p(0,d*1.44,-.98)
    const color=stone[Math.floor(r()*stone.length)]
    triangle(back,left,l,color,1.05)
    triangle(back,l,q,color,.95)
    triangle(back,q,right,color,1.13)
    triangle(left,base,l,color,.65)
    triangle(l,base,q,color,.78)
    triangle(q,base,right,color,.55)
  }
  // Low chips mark the places where a seam reaches workable ground.
  const sample=landUse(s)
  if(sample){
    const chips=randomStream(s.seed^0x571ac)
    for(let i=0;i<1250;i++){
      const x=manorRadius*(2*chips()-1),z=manorRadius*(2*chips()-1)
      if(blocked(x,z)||sample(x,z).stone<.76)continue
      const r=randomStream(s.seed^Math.imul(i+1,240913))
      for(let n=0;n<4;n++){
        const u=x+r()*1.55-.775,v=z+r()-.5
        if(!blocked(u,v))flake(r,u,height(u,v),v,n===0?.41:.1+r()*.19)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}
