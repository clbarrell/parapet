import type {Street} from './manor-streets.ts'
import {manorRadius} from './manor-bounds.ts'
import {barriers,cliffSide} from './manor-barriers.ts'
import {banks} from './manor-bank.ts'
import {manorRoads} from './manor-roads.ts'
import type {Scenario} from './manor-scenario.ts'
import {footprint,type Building} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'

export type Stake={x:number;z:number}
// The first gate belongs to the hall lane. Local +Z points out of the yard.
export type Gate=Stake & {angle:number;edge:number}
export type Enclosure={stoneEdges?:number[];towerEdges?:number[];towerSites?:(Stake & {edge:number})[];natural?:number[];edgeHP?:number[];gateHP?:number[];hp?:number;points:Stake[];gates:Gate[];timber:number;gold:number;work:number}

const distance=(a:Stake,b:Stake)=>Math.hypot(b.x-a.x,b.z-a.z)
const cross=(a:Stake,b:Stake,c:Stake)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
export function crossing(a:Stake,b:Stake,u:Stake,v:Stake){
  const start=cross(u,v,a),end=cross(u,v,b)
  if(cross(a,b,u)*cross(a,b,v)<0 && start*end<0){
    const t=start/(start-end)
    return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)}
  }
}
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
    if(plan.natural?.includes(i))return false
    const b=points[(i+1)%points.length]
    return Math.min(a.x,b.x)<=center.x+x && Math.max(a.x,b.x)>=center.x-x &&
      Math.min(a.z,b.z)<=center.z+z && Math.max(a.z,b.z)>=center.z-z &&
      Math.abs(cross(a,b,center))<=x*Math.abs(b.z-a.z)+z*Math.abs(b.x-a.x)
  }) || plan.gates.some(g=>Math.hypot(Math.max(0,Math.abs(g.x-center.x)-halfSize.x),Math.max(0,Math.abs(g.z-center.z)-halfSize.z))<1.7)
}

// Recover the actual rim between two stakes. A straight chord across a bend
// would leave a hole. Only edges traced on one continuous rim count as free.
function rimIndex(rim:Stake[],p:Stake){
  for(let i=0;i<rim.length-1;i++){
    const a=rim[i],b=rim[i+1],q=nearest(a,b,p)
    if(distance(q,p)<.02)return i+distance(a,q)/distance(a,b)
  }
  return -1
}
export function traceTerrain(scenario:Scenario,stakes:Stake[],closed:boolean){
  const rims=[...barriers(scenario),...banks(scenario)]
  const points:Stake[]=[],natural:number[]=[]
  for(const [i,a] of stakes.entries()){
    points.push({x:a.x,z:a.z})
    if(!closed&&i===stakes.length-1)break
    const b=stakes[(i+1)%stakes.length]
    for(const rim of rims){
      const from=rimIndex(rim,a),to=rimIndex(rim,b)
      if(from<0||to<0||Math.abs(from-to)<1e-6)continue
      const step=Math.sign(to-from)
      const first=step>0?Math.floor(from)+1:Math.ceil(from)-1
      natural.push(points.length-1)
      for(let k=first;(to-k)*step>1e-6;k+=step){
        if(distance(rim[k],a)<.02||distance(rim[k],b)<.02)continue
        points.push({...rim[k]})
        natural.push(points.length-1)
      }
      break
    }
  }
  return {points,natural}
}
export function terrainClosure(scenario:Scenario,points:Stake[]){
  if(points.length<3)return
  const loop=traceTerrain(scenario,points,true)
  if(loop.natural.includes(loop.points.length-1))return loop.points
}
export function cliffYard(scenario:Scenario,buildings:Building[]=[]){
  const rim=barriers(scenario)[0]
  if(!rim)return
  const side=cliffSide(rim)
  if(side!=='north'){
    const flank=side==='west'?1:-1
    const line=flank===1?rim:[...rim].reverse()
    const make=(tip:number,end:number,w:number,back:number,front:number)=>
      [line[tip],{x:flank*w,z:back},{x:flank*w,z:front},line[end]].map(p=>({...p}))
    for(const end of [5,4,3])for(const tip of [1,0,2])for(const w of [10,9,12]){
      for(const [back,front] of [[-16,-3],[-19,-3],[-16,-2],[-22,-3],[-16,-4]]){
        const plan=make(tip,end,w,back,front)
        if(!survey(scenario,buildings,plan).error)return plan
        plan.splice(3,0,{x:-flank*9,z:front})
        if(!survey(scenario,buildings,plan).error)return plan
      }
    }
    // A workshop or farm can occupy the near shoulder. Follow the
    // short hall yard up its side before turning out onto the ridge.
    for(const end of [3,2,4])for(const tip of [0,1]){
      for(const back of [-26,-18,-22,-28])for(const z of [-15,-14,-17,-12]){
        const plan=make(tip,end,10,back,-3)
        plan.splice(3,0,{x:-flank*9,z:-3},{x:-flank*9,z})
        if(!survey(scenario,buildings,plan).error)return plan
      }
    }
    return make(1,5,10,-16,-3)
  }
  const left=rim[0],right=rim[rim.length-1]
  // Follow the usual hall lane. Vary the shoulders if a seed has a
  // workshop beside the hill or an occupied plot near the gate.
  const layout=(west:number,east:number)=>[left,{x:west,z:-3},{x:east,z:-3},right].map(p=>({...p}))
  for(const west of [-10,-9,-12,-8,-14])for(const east of [10,9,12,14]){
    const stakes=layout(west,east)
    if(!survey(scenario,buildings,stakes).error)return stakes
  }
  return layout(-10,10)
}

function surveyEdges(points:Stake[],closed:boolean){
  return (closed?points:points.slice(0,-1)).map((a,i)=>{
    const b=points[(i+1)%points.length]
    return {a,b,i,length:distance(a,b)}
  })
}
type Edges=ReturnType<typeof surveyEdges>
const signedArea=(edges:Edges)=>edges.reduce((sum,{a,b})=>sum+a.x*b.z-a.z*b.x,0)

// An unfinished survey has no closing span. Show every crossing that needs
// adjustment, while confirmed plans still stop at the first invalid gate.
export function roadPreview(scenario:Scenario,points:Stake[],natural:number[],closed:boolean,streets:Street[]=[]){
  const gates:Gate[]=[]
  const edges=surveyEdges(points,closed)
  const winding=closed?Math.sign(signedArea(edges))||1:1
  const {issues}=roadGates(scenario,points,edges,natural,winding,gates,true,streets)
  return {gates,issues}
}

function roadGates(scenario:Scenario,points:Stake[],edges:Edges,natural:number[],winding:number,gates:Gate[],collectAll:boolean,streets:Street[]){
  const issues:{at:Stake,reason:string}[]=[]
  function addGate(edge:number,p:Stake){
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return 'Choose a point on the wall.'
    if(natural.includes(edge))return 'Gates need a timber span.'
    const {a,b}=edges[edge]
    if(Math.min(distance(a,p),distance(b,p))<1.65)return 'Move the corner away from the gate.'
    if(gates.some(g=>distance(g,p)<3.4))return 'Leave more room between gates.'
    if(edges.some(e=>e.i!==edge && distance(p,nearest(e.a,e.b,p))<1.6))return 'Give the gate more room.'
    const angle=Math.atan2(winding*(b.z-a.z),winding*(a.x-b.x))
    gates.push({x:p.x,z:p.z,edge,angle})
  }
  // Process a sample on the wall when the road leaves it. A road that
  // starts, ends or merely turns at the wall doesn't cross it.
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  roads:for(const line of [...manorRoads(scenario).map(r=>r.line),...streets.map(s=>s.points)]){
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
        if(gates.some(g=>g.edge===i && distance(g,at)<1.3))continue
        const error=addGate(i,at)
        if(error){
          if(!issues.some(issue=>distance(issue.at,at)<1e-6))issues.push({at,reason:error})
          if(!collectAll)break roads
        }
      }
    }
  }
  return {issues,addGate}
}

export function survey(scenario:Scenario,buildings:Building[],stakes:Stake[],extras:Stake[]=[],streets:Street[]=[]):{plan:Enclosure;error?:string;errorAt?:Stake;enclosed:number}{
  const {points,natural}=traceTerrain(scenario,stakes,true)
  const plan:Enclosure={points,gates:[],timber:0,gold:0,work:0}
  if(natural.length)plan.natural=natural
  let enclosed=0
  const fail=(error:string,at?:Stake)=>({plan,error,enclosed,
    errorAt:at && Number.isFinite(at.x)&&Number.isFinite(at.z)?{x:at.x,z:at.z}:undefined})
  const n=points.length
  if(stakes.length<3)return fail('Set at least three corners.')
  if(n-natural.length>32)return fail('Use at most 32 corners.',points[32])
  const outside=points.find(p=>!(Math.abs(p.x)<=manorRadius && Math.abs(p.z)<=manorRadius))
  if(outside)return fail('Stay on manor land.',outside)
  const edges=surveyEdges(points,true)
  const area=signedArea(edges)
  const winding=Math.sign(area)
  const scale=edges.reduce((sum,e)=>sum+(natural.includes(e.i)?0:e.length),0)/66
  function quote(){
    const extra=Math.max(0,plan.gates.length-1)
    plan.timber=Math.round(scale*58)+4*extra
    plan.gold=Math.round(scale*12)+2*extra
    plan.work=Math.round(scale*205)+14*extra
  }
  quote()
  const land=geography(scenario)
  for(const {a,b,i,length} of edges){
    const terrain=natural.includes(i)
    if(length<(terrain ? .05 : 2.4))return fail('Leave more space between stakes.',b)
    const c=points[(i+2)%n]
    if((a.x-b.x)*(c.x-b.x)+(a.z-b.z)*(c.z-b.z)>.88*length*distance(b,c))return fail('Open up the sharp corner.',b)
    for(let j=i+2;j<n;j++){
      if(i===0 && j===n-1)continue
      const {a:u,b:v}=edges[j]
      const at=crossing(a,b,u,v)
      if(at)return fail('Walls cannot cross.',at)
      if(terrain&&natural.includes(j))continue
      // A bend beside a timber tie can be closer than the normal spacing
      // between separate walls. It is still part of the same bank.
      if((terrain||natural.includes(j))&&
        ((j===i+2&&natural.includes(i+1))||(j===n+i-2&&natural.includes((j+1)%n))))continue
      for(const p of [a,b])if(distance(p,nearest(u,v,p))<1.6)return fail('Leave more room between walls.',p)
      for(const p of [u,v])if(distance(p,nearest(a,b,p))<1.6)return fail('Leave more room between walls.',p)
    }
    if(terrain)continue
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
  const {issues,addGate}=roadGates(scenario,points,edges,natural,winding,plan.gates,false,streets)
  if(issues.length)return fail(issues[0].reason,issues[0].at)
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
    else if(b.kind==='hall'||b.kind==='store'||b.kind==='keep'&&!buildings.some(lot=>lot.kind==='hall'))return fail('Enclose the hall and stores.',b)
  }
  return {plan,enclosed}
}
