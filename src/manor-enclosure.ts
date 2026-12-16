import {manorRoads} from './manor-roads.ts'
import type {Scenario} from './manor-scenario.ts'
import {footprint,type Building} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'

export type Stake={x:number;z:number}
// The first gate belongs to the hall lane. Local +Z points out of the yard.
export type Gate=Stake & {angle:number;edge:number}
export type Enclosure={points:Stake[];gates:Gate[];timber:number;gold:number;work:number}

const distance=(a:Stake,b:Stake)=>Math.hypot(b.x-a.x,b.z-a.z)
const cross=(a:Stake,b:Stake,c:Stake)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
function nearest(a:Stake,b:Stake,p:Stake){
  const dx=b.x-a.x,dz=b.z-a.z
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
  return {x:a.x+t*dx,z:a.z+t*dz}
}
export function contains(points:Stake[],p:Stake):boolean{
  let inside=false
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    if((a.z>p.z)!==(b.z>p.z) && p.x<a.x+(p.z-a.z)*(b.x-a.x)/(b.z-a.z))inside=!inside
  }
  return inside
}
export function wallDistance(points:Stake[],p:Stake):number{
  let d=Infinity
  for(let i=0;i<points.length;i++)d=Math.min(d,distance(p,nearest(points[i],points[(i+1)%points.length],p)))
  return d
}

// Separating axes for a span and a building pad. Reserve the doorway as
// well as the timber so later placements cannot seal a gate.
export function hitsWall(plan:Enclosure,center:Stake,halfSize:Stake):boolean{
  const x=halfSize.x+.45,z=halfSize.z+.45
  const {points}=plan
  return points.some((a,i)=>{
    const b=points[(i+1)%points.length]
    return Math.min(a.x,b.x)<=center.x+x && Math.max(a.x,b.x)>=center.x-x &&
      Math.min(a.z,b.z)<=center.z+z && Math.max(a.z,b.z)>=center.z-z &&
      Math.abs(cross(a,b,center))<=x*Math.abs(b.z-a.z)+z*Math.abs(b.x-a.x)
  }) || plan.gates.some(g=>Math.hypot(Math.max(0,Math.abs(g.x-center.x)-halfSize.x),Math.max(0,Math.abs(g.z-center.z)-halfSize.z))<1.7)
}

export function survey(scenario:Scenario,buildings:Building[],points:Stake[],extras:Stake[]=[]):{plan:Enclosure;error?:string;errorAt?:Stake;enclosed:number}{
  const plan:Enclosure={points:points.map(({x,z})=>({x,z})),gates:[],timber:0,gold:0,work:0}
  let enclosed=0
  const fail=(error:string,at?:Stake)=>({plan,error,enclosed,
    errorAt:at && Number.isFinite(at.x)&&Number.isFinite(at.z)?{x:at.x,z:at.z}:undefined})
  const n=points.length
  if(n<3)return fail('Set at least three corners.')
  if(n>32)return fail('Use at most 32 corners.',points[32])
  const outside=points.find(p=>!(Math.abs(p.x)<=30 && Math.abs(p.z)<=30))
  if(outside)return fail('Stay on manor land.',outside)
  const edges=points.map((a,i)=>{
    const b=points[(i+1)%n]
    return {a,b,i,length:distance(a,b)}
  })
  const area=edges.reduce((sum,{a,b})=>sum+a.x*b.z-a.z*b.x,0)
  const winding=Math.sign(area)
  const scale=edges.reduce((sum,e)=>sum+e.length,0)/66
  function quote(){
    const extra=Math.max(0,plan.gates.length-1)
    plan.timber=Math.round(scale*58)+4*extra
    plan.gold=Math.round(scale*12)+2*extra
    plan.work=Math.round(scale*205)+14*extra
  }
  quote()
  const land=geography(scenario)
  for(const {a,b,i,length} of edges){
    if(length<2.4)return fail('Leave more space between stakes.',b)
    const c=points[(i+2)%n]
    if((a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z)>.88*length*distance(b,c))return fail('Open up the sharp corner.',b)
    for(let j=i+2;j<n;j++){
      if(i===0 && j===n-1)continue
      const {a:u,b:v}=edges[j]
      const start=cross(u,v,a),end=cross(u,v,b)
      if(cross(a,b,u)*cross(a,b,v)<0 && start*end<0){
        const t=start/(start-end)
        return fail('Walls cannot cross.',{x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)})
      }
      for(const p of [a,b])if(distance(p,nearest(u,v,p))<1.6)return fail('Leave more room between walls.',p)
      for(const p of [u,v])if(distance(p,nearest(a,b,p))<1.6)return fail('Leave more room between walls.',p)
    }
    const steps=Math.ceil(length*2)
    let previous=land.height(a.x,a.z)
    for(let k=0;k<=steps;k++){
      const x=a.x+(b.x-a.x)*k/steps,z=a.z+(b.z-a.z)*k/steps
      if(land.hasRiver && land.side*(land.river(z)-x)<3.2)return fail('Keep the wall clear of the riverbank.',{x,z})
      const h=land.height(x,z)
      if(Math.abs(h-previous)>1.55*length/steps)return fail('Choose a gentler slope.',{x,z})
      previous=h
    }
  }
  if(!area)return fail('Surround the hall and stores.',points[0])
  function addGate(edge:number,p:Stake){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'Choose a point on the wall.'
    const {a,b}=edges[edge]
    if(Math.min(distance(a,p),distance(b,p))<1.65)return 'Move the corner away from the gate.'
    if(plan.gates.some(g=>distance(g,p)<3.4))return 'Leave more room between gates.'
    if(edges.some(e=>e.i!==edge && distance(p,nearest(e.a,e.b,p))<1.6))return 'Give the gate more room.'
    const angle=Math.atan2(winding*(b.z-a.z),winding*(a.x-b.x))
    plan.gates.push({x:p.x,z:p.z,edge,angle})
  }
  // Process a sample on the wall when the road leaves it. A road that
  // starts, ends or merely turns at the wall doesn't cross it.
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  for(const {line} of manorRoads(scenario)){
    for(let j=1;j<line.length;j++){
      const p=line[j-1],q=line[j]
      if(Math.max(p.x,q.x)<left || Math.min(p.x,q.x)>right ||
         Math.max(p.z,q.z)<top || Math.min(p.z,q.z)>bottom)continue
      for(const {a,b,i} of edges){
        const u=cross(a,b,p),v=cross(a,b,q)
        if(Math.abs(v)<1e-8)continue
        let before=u
        for(let k=j-2;k>=0 && Math.abs(before)<1e-8;k--)before=cross(a,b,line[k])
        if(Math.abs(before)<1e-8 || (before>0)===(v>0))continue
        const t=Math.abs(u)<1e-8?0:u/(u-v)
        const at={x:p.x+t*(q.x-p.x),z:p.z+t*(q.z-p.z)}
        if((at.x-a.x)*(at.x-b.x)+(at.z-a.z)*(at.z-b.z)>1e-8)continue
        if(plan.gates.some(g=>g.edge===i && distance(g,at)<1.3))continue
        const error=addGate(i,at)
        if(error)return fail(error,at)
      }
    }
  }
  if(!plan.gates.length)return fail('Enclose the hall and cross its lane for a gate.',buildings.find(b=>b.kind==='hall'))
  for(const p of extras){
    let edge=0,at=nearest(edges[0].a,edges[0].b,p)
    for(const {a,b,i} of edges){
      const q=nearest(a,b,p)
      if(distance(q,p)<distance(at,p)){edge=i;at=q}
    }
    const error=addGate(edge,at)
    if(error)return fail(error,at)
  }
  quote()
  const well={x:2.45,z:5}
  if(hitsWall(plan,well,{x:.75,z:.75}))return fail('Leave the village well clear.',well)
  for(const b of buildings){
    if(b.kind==='wall'||b.kind==='gatehouse')continue
    if(hitsWall(plan,b,footprint(b.kind,b.turns)))return fail('Leave room around the '+b.kind+'.',b)
    if(contains(points,b))enclosed++
    else if(b.kind==='hall'||b.kind==='store'||b.kind==='keep')return fail('Enclose the hall and stores.',b)
  }
  return {plan,enclosed}
}
