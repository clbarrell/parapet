import {squareStalls} from './manor-square.ts'
import {routeRadius} from './manor-bounds.ts'
import {buildingScale,cottageScale,serviceScale} from './manor-scale.ts'
import {cliffSamples} from './manor-barriers.ts'
import {footprint,localPoint,type Building,type Point} from './manor-sim.ts'

type Site=Pick<Building,'x'|'z'|'kind'|'progress'|'turns'|'enclosure'|'dividers'|'extension'|'masonry'|'paved'>
type Pair=[number,number]
export type Spur={points:Point[],radius:number,started:boolean,paved?:boolean,street?:boolean}
// A commission covers one frontage. Stop at the first shared lane even
// if there is money left, or at eight units for an outlying cottage.
export function pavingPoints({points,street}:Spur):Point[]{
  if(street)return points
  let remaining=8
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    if(length>remaining){
      const t=remaining/length
      return [...points.slice(0,i),{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}]
    }
    remaining-=length
  }
  return points
}
// Keep each cottage's small decorative cant independent of unrelated lots.
export function cottageIndex(lots:Pick<Building,'kind'>[],end=lots.length){
  let index=3
  for(let i=0;i<end;i++)if(lots[i].kind==='cottage')index++
  return index
}
export const cottageYaw=(index:number)=>[.14,-.2,.06,-.09,.23,-.19][index%6]

type Plot=Pick<Site,'x'|'z'|'turns'|'kind'>
// The keep's twin turrets project beyond its main block. Clear enough
// canopy for the approach as well, in both the preview and the route grid.
export function treeOnPlot(b:Plot,x:number,z:number,d=footprint(b.kind,b.turns)){
  if(b.kind==='stable'){
    // Leave the ground in front of the stalls clear for the riding circuit.
    const ring=localPoint(b,0,5.95)
    if(Math.hypot(x-ring.x,z-ring.z)<5)return true
  }
  const margin=b.kind==='keep'?1.65:1.2
  return Math.abs(x-b.x)<d.x+margin&&Math.abs(z-b.z)<d.z+margin
}

export const keepDepthScale=1.2
function local(b:Plot,index:number,u:number,v:number):Point{
  const a=b.kind==='cottage'?cottageYaw(index):0
  return localPoint(b,u*Math.cos(a)+v*Math.sin(a),v*Math.cos(a)-u*Math.sin(a))
}

// The model's step and the first clear point outside the plot. The field
// opens east, the pier meets land on its west and cottage gardens sit right.
export function entrance(b:Plot,index:number){
  const d=footprint(b.kind)
  const step=(u:number,v:number)=>local(b,index,u,v)
  switch(b.kind){
    case 'wall':case 'gatehouse':return
    // The sandstone model has a central door 1.5 units ahead of its origin.
    case 'keep':return [{x:b.x,z:b.z+1.5*keepDepthScale*buildingScale('keep')},{x:b.x,z:b.z+d.z+.4}]
    case 'square':return [step(0,0),step(0,0)]
    case 'watch':return [step(0,-1.52),step(0,-1.95)]
    case 'farm':return [step(4.36,0),step(4.85,0)]
    case 'dock':return [step(-2.63,0),step(-3,0)]
    case 'cottage':return [step(-.59*cottageScale,1.41*cottageScale),step(-.59*cottageScale,2.15*cottageScale)]
    case 'chapel':return [step(0,2.48),step(0,d.z+.4)]
    case 'mill':return [step(.69*serviceScale,1.88*serviceScale),step(.82*serviceScale,d.z+.42)]
    case 'wood':return [step(.29*serviceScale,1.48*serviceScale),step(.38*serviceScale,2.2*serviceScale)]
    default:return [step(0,d.z*.84),step(0,d.z+.4)]
  }
}

// These paths feed both the ground material and the village walking grid.
// Each connected spur becomes a destination for later lots.
const mid=routeRadius*4,side=mid*2+1,count=side*side
const col=(x:number)=>Math.round(x*4)+mid
const inside=(p:Point)=>Math.abs(p.x)<=routeRadius&&Math.abs(p.z)<=routeRadius
const cell=(p:Point)=>col(p.z)*side+col(p.x)
const pos=(n:number)=>({x:(n%side-mid)/4,z:(Math.floor(n/side)-mid)/4})
const moves=[1,-1,side,-side,side+1,side-1,1-side,-1-side]

export function connections(lots:Site[],roads:Point[],trees:Pair[],river:(z:number)=>number,layout=0,riverSide=1,cliffs:Point[][]=[]){
  const target=new Uint8Array(count),blocked=new Uint8Array(count)
  const cost=new Uint16Array(count),parent=new Int32Array(count)
  const result=new Map<Site,Spur>()
  function box(x:number,z:number,w:number,h:number,value=1){
    const left=Math.max(0,col(x-w)),right=Math.min(side,col(x+w)+1)
    if(left>=right)return
    for(let v=Math.max(0,col(z-h));v<=Math.min(side-1,col(z+h));v++){
      blocked.fill(value,v*side+left,v*side+right)
    }
  }
  for(const [x,z] of trees)box(x,z,.64,.64,2)
  // Mask the water after trees. Even the fallback route which allows
  // a lane through brush must stop at the near bank.
  for(let v=0;v<side;v++){
    const shore=col(river((v-mid)/4)-riverSide*3.12)
    const row=v*side
    if(riverSide===1)blocked.fill(1,row+Math.max(0,shore),row+side)
    else blocked.fill(1,row,row+Math.min(side,shore+1))
  }
  box(2.45,5,1.04,1.04)
  for(const [i,b] of lots.entries()){
    if(!b.progress)continue
    const d=footprint(b.kind,b.turns)
    if(b.kind==='wall'){
      if(b.extension||b.masonry)continue
      if(b.enclosure){
        for(const wall of [b.enclosure,...b.dividers??[]]){
          const {points,gates}=wall
          for(const [edge,a] of points.entries()){
            if(wall!==b.enclosure&&edge===points.length-1)break
            const next=points[(edge+1)%points.length]
            const steps=Math.ceil(Math.hypot(next.x-a.x,next.z-a.z)*4)
            for(let k=0;k<=steps;k++){
              const x=a.x+(next.x-a.x)*k/steps,z=a.z+(next.z-a.z)*k/steps
              if(!gates.some(g=>g.edge===edge&&Math.hypot(g.x-x,g.z-z)<1.4))box(x,z,.4,.4)
            }
          }
        }
        continue
      }
      for(const s of [-1,1]){
        box(b.x+s*10,b.z,.4,6.75)
        box(b.x+s*6.5,b.z+6.5,3.6,.4)
      }
      box(b.x,b.z-6.5,10,.4)
    }else if(b.kind==='square'){
      for(const s of squareStalls(b))box(s.x,s.z,.8,.58)
    }else if(b.kind!=='gatehouse'){
      const inset=b.kind==='cottage'?.18:0
      box(b.x,b.z,d.x-inset,d.z-inset)
      if(b.kind==='cottage'){
        const garden=local(b,cottageIndex(lots,i)+layout,.72*cottageScale,1.9*cottageScale)
        const side=(b.turns??0)%2
        box(garden.x,garden.z,(side?.59:.77)*cottageScale,(side?.77:.59)*cottageScale)
      }
    }
  }
  for(const rim of cliffs)for(const p of cliffSamples(rim))box(p.x,p.z,.3,.3)
  for(const p of roads)if(inside(p))target[cell(p)]=1
  if(!target.includes(1))return result

  // Integer distances allow a small bucket queue. Prefer a shared branch
  // over a parallel run to the high street when the distances are similar.
  function route(start:Point,allowTrees=false):Point[]{
    if(!inside(start))return []
    const origin=cell(start)
    const buckets:number[][]=[[origin]]
    cost.fill(65535)
    cost[origin]=0
    parent[origin]=-1
    let best=-1,limit=Infinity
    for(let distance=0;distance<buckets.length && distance<limit;distance++){
      const nodes=buckets[distance]
      if(!nodes)continue
      for(const n of nodes){
        if(cost[n]!==distance)continue
        if(target[n]){
          const score=distance+(target[n]===1?17:0)
          if(score<limit){best=n;limit=score}
          continue
        }
        for(const delta of moves){
          const k=n+delta
          if(k<0||k>=count||Math.abs(k%side-n%side)>1)continue
          if(blocked[k] && !(allowTrees && blocked[k]===2))continue
          const diagonal=Math.abs(delta)!==1 && Math.abs(delta)!==side
          const step=distance+(diagonal?7:5)+(blocked[k]?20:0)+(parent[n]>=0&&n-parent[n]!==delta?2:0)
          if(step>=cost[k]||step>=limit)continue
          cost[k]=step
          parent[k]=n
          ;(buckets[step]??=[]).push(k)
        }
      }
    }
    if(best<0)return allowTrees?[]:route(start,true)
    const path:Point[]=[]
    for(let n=best;n!==-1;n=parent[n])path.push(pos(n))
    path.reverse()
    // Round grid turns, keeping endpoints pinned to the threshold and lane.
    for(let pass=0;pass<6;pass++){
      for(let i=1;i<path.length-1;i++){
        const a=path[i-1],b=path[i],c=path[i+1]
        const p={x:(a.x+b.x+c.x)/3,z:(a.z+b.z+c.z)/3}
        if(!blocked[cell(p)])path[i]=p
      }
    }
    // A slight bow keeps long clear stretches from looking ruled.
    if(path.length>9){
      const a=path[0],b=path[path.length-1]
      const length=Math.hypot(b.x-a.x,b.z-a.z)||1
      const amount=Math.sin(2*a.x+a.z)*Math.min(.48,length*.095)
      const bent=path.map((p,i)=>{
        if(!i||i===path.length-1)return p
        const f=Math.sin(Math.PI*i/(path.length-1))*amount/length
        return {x:p.x+(b.z-a.z)*f,z:p.z-(b.x-a.x)*f}
      })
      if(bent.every(p=>inside(p)&&!blocked[cell(p)]))return bent
    }
    return path
  }
  for(const [i,b] of lots.entries()){
    if(!b.progress)continue
    const entry=entrance(b,cottageIndex(lots,i)+layout)
    if(!entry)continue
    let path=route(entry[1])
    // A closely neighbouring plot may leave less than a step of clearance.
    if(!path.length)path=route(entry[0])
    // A later wall can cut off the lane. The commissioned stone threshold
    // remains, but it must not extend through an obstruction.
    if(!path.length&&!b.paved)continue
    const radius=b.kind==='cottage'||b.kind==='watch' ? .61 : b.kind==='market'||b.kind==='farm'||b.kind==='keep' ? .91 : .77
    result.set(b,{points:[entry[0],...path],radius,started:b.progress<1,paved:b.paved||b.kind==='square'&&b.progress===1})
    for(const p of path)if(!blocked[cell(p)])target[cell(p)]=2
    if(b.kind==='square')for(let i=-12;i<=12;i++)for(const p of [localPoint(b,i/4,0),localPoint(b,0,i/4)]){
      if(!blocked[cell(p)])target[cell(p)]=2
    }
  }
  return result
}

// Let adjacent paved frontages grow into a street. Trace the existing lane
// between the two junctions, never a straight line across neighbouring plots.
export function pavedStreets(spurs:Iterable<Spur>,roads:{line:Point[],width:number}[],preview?:Spur){
  const ends=new Set<number>(),links:Spur[]=[]
  for(const path of spurs)if(path.paved||path===preview){
    const point=path.points.at(-1)!
    if(path.points.length>1&&pavingPoints(path)===path.points)ends.add(cell(point))
  }
  if(ends.size<2)return links
  const focus=preview&&cell(preview.points.at(-1)!)
  for(const {line,width} of roads){
    let start=-1,length=0
    for(const [i,p] of line.entries()){
      if(start!==-1)length+=Math.hypot(p.x-line[i-1].x,p.z-line[i-1].z)
      if(!inside(p)||!ends.has(cell(p)))continue
      if(start!==-1&&cell(line[start])===cell(p))continue
      if(start!==-1&&length<=7.5&&(focus===undefined||focus===cell(line[start])||focus===cell(p))){
        links.push({points:line.slice(start,i+1),radius:Math.min(1.35,width*.48),paved:true,started:false})
      }
      start=i
      length=0
    }
  }
  return links
}
