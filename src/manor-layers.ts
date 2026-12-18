import {edgeGap,partHP} from './manor-wall-parts.ts'
import {contains,wallDistance,type Enclosure,type Stake} from './manor-enclosure.ts'
import {baseYard} from './manor-extension.ts'
import type {Building} from './manor-sim.ts'

type Layer={yard:Enclosure; divider?:number; ward?:Stake[]}
type Plan={outer?:Enclosure; dividers:Enclosure[]; layers:Layer[]}
const plans=new WeakMap<Building,Plan>()

// Undo one extension geometrically. The old wall and the arc containing
// the hall become the fallback perimeter. The other arc encloses the ward
// that will be lost. A demolished join can leave an unusable free end.
function split(outer:Enclosure,divider:Enclosure){
  const perimeter=outer.points,line=divider.points
  const index=(tie:Stake)=>perimeter.findIndex(p=>Math.hypot(p.x-tie.x,p.z-tie.z)<1e-5)
  const a=index(line[0]),b=index(line[line.length-1])
  if(a<0||b<0||a===b)return
  const arc=(from:number,to:number)=>from<to?perimeter.slice(from+1,to):
    perimeter.slice(from+1).concat(perimeter.slice(0,to))
  const left=line.concat(arc(b,a)),right=line.slice().reverse().concat(arc(a,b))
  const hallLeft=contains(left,{x:0,z:-10})
  const points=hallLeft?left:right,ward=hallLeft?right:left
  const winding=Math.sign(points.reduce((sum,p,i)=>{
    const q=points[(i+1)%points.length]
    return sum+p.x*q.z-p.z*q.x
  },0))
  // Reconnecting the chains can reverse winding and renumber every edge.
  const gates=[...divider.gates,...outer.gates].flatMap(g=>{
    const edge=points.findIndex((p,i)=>wallDistance([p,points[(i+1)%points.length]],g)<1e-5)
    if(edge<0)return []
    const p=points[edge],q=points[(edge+1)%points.length]
    return [{...g,edge,angle:Math.atan2(winding*(q.z-p.z),winding*(p.x-q.x))}]
  })
  const {timber,gold,work}=divider
  return {ward,yard:{points,gates,timber,gold,work}}
}

// The geometry is shared by movement, posts and shelter. Read condition
// live so damage and repairs never invalidate a surviving wall's posts.
function layers(wall:Building){
  const cached=plans.get(wall),dividers=wall.dividers??[]
  if(cached&&cached.outer===wall.enclosure&&cached.dividers.length===dividers.length&&
    dividers.every((d,i)=>d===cached.dividers[i]))return cached.layers
  const layers:Layer[]=[{yard:baseYard(wall)}]
  for(let i=dividers.length-1;i>=0;i--){
    const current=layers[layers.length-1]
    const prior=split(current.yard,dividers[i])
    if(!prior)continue
    current.ward=prior.ward
    layers.push({yard:prior.yard,divider:i})
  }
  plans.set(wall,{outer:wall.enclosure,dividers:dividers.slice(),layers})
  return layers
}

function standing(wall:Building){
  if(wall.progress!==1||wall.extension)return
  const all=layers(wall)
  if(wall.gateHP||wall.edgeHP||wall.dividers?.some(d=>d.gateHP||d.edgeHP)){
    const graph=wardGraph(wall)
    const lost=graph.wards.filter(w=>!w.secure)
    if(!lost.length)return all[0]
    if(!graph.wards[0].secure)return
    return all[all.length-Math.min(...lost.map(w=>w.id))]
  }
  return all.find(({divider})=>{
    if(divider===undefined)return wall.hp>0
    const line=wall.dividers![divider]
    return (line.hp??100)>0&&line.gates.length>0
  })
}

export const activeYard=(wall:Building)=>standing(wall)?.yard
export const activeDivider=(wall:Building)=>standing(wall)?.divider

// Gates shared with the next yard will still be sealed after this breach.
// Pick an opening on the exposed arc so the damage and the gap coincide.
export function approachGates(wall:Building){
  const current=standing(wall)
  if(!current)return []
  const all=layers(wall)
  const next=all.slice(all.indexOf(current)+1).find(layer=>
    (wall.dividers![layer.divider!].hp??100)>0)
  const gates=current.yard.gates
  if(!next)return gates
  const exposed=gates.filter(g=>!next.yard.gates.some(q=>Math.hypot(g.x-q.x,g.z-q.z)<1e-5))
  return exposed.length?exposed:gates
}

// Old saves opened all the gates except those on the last standing
// perimeter. A shared gate can belong to an apparently fallen line.
export function legacyGate(wall:Building,index:number|undefined,gateIndex:number){
  const [outer,...inner]=layers(wall)
  if(index!==undefined&&wall.hp>0)return true
  const prior=wall.hp>0?inner[0]:inner.find(l=>(wall.dividers![l.divider!].hp??100)>0)
  const g=(index===undefined?outer.yard:wall.dividers![index]).gates[gateIndex]
  return !prior||!prior.yard.gates.some(q=>Math.hypot(q.x-g.x,q.z-g.z)<1e-5)
}

export type Ward={id:number;points:Stake[];secure:boolean}
export type WallSegment=Stake & {
  divider?:number;edge:number;gate?:number;angle:number
  from:number;to:number;broken:boolean
}
const reverse=(s:WallSegment):WallSegment=>({...s,from:s.to,to:s.from,angle:s.angle+Math.PI})
const distance=(a:Stake,b:Stake)=>Math.hypot(a.x-b.x,a.z-b.z)

function geometry(wall:Building,all:Layer[]){
  const wards=all.slice().reverse().map((layer,id)=>({
    id,points:layer.ward??layer.yard.points,secure:true,
  }))
  const at=(p:Stake)=>wards.find(w=>contains(w.points,p))?.id??-1
  const segments:WallSegment[]=[]
  function line(plan:Enclosure,divider?:number){
    function connect(edge:number,p:Stake,gate?:number){
      const a=plan.points[edge],b=plan.points[(edge+1)%plan.points.length]
      const angle=Math.atan2(b.z-a.z,a.x-b.x)
      const dx=.05*Math.sin(angle),dz=.05*Math.cos(angle)
      const from=at({x:p.x+dx,z:p.z+dz}),to=at({x:p.x-dx,z:p.z-dz})
      if(from===to)return // freestanding wall left behind by demolition
      const s={divider,edge,gate,x:p.x,z:p.z,angle,from,to,broken:false}
      segments.push(to===-1 || (from!==-1 && from<to)?reverse(s):s)
    }
    plan.gates.forEach((g,i)=>connect(g.edge,g,i))
    const count=plan.points.length-(divider===undefined?0:1)
    for(let edge=0;edge<count;edge++){
      const p=edgeGap(plan,edge)
      if(p)connect(edge,p)
    }
  }
  line(all[0].yard)
  wall.dividers?.forEach(line)
  return {wards,segments,at}
}

// Shortest route through openings. Arrival at a gate matters, not only which
// yard it belongs to. Keep both directions so crossing a divider from either
// side supplies the correct approach normal.
function crossings(wall:Building,links:Map<number,WallSegment[]>,at:(p:Stake)=>number,from:Stake,to:Stake,assess?:(s:WallSegment,hp:number)=>number){
  const start=at(from),goal=at(to)
  if(start===goal)return []
  const frontier=new Map<WallSegment,number>(),visited=new Set<WallSegment>()
  const previous=new Map<WallSegment,WallSegment>()
  function visit(ward:number,cost:number,via?:WallSegment){
    for(const s of links.get(ward)??[]){
      if(visited.has(s)||s.to===start)continue
      // A sound gate merits a modest detour. A weakened span may be
      // closer to opening, but a nearby existing breach is still cheaper.
      const penalty=s.broken?0:assess?assess(s,condition(wall,s)):6+condition(wall,s)*(s.gate===undefined ? .32 : .16)
      const candidate=cost+distance(via??from,s)+penalty
      if(candidate>=(frontier.get(s)??Infinity))continue
      frontier.set(s,candidate)
      if(via)previous.set(s,via)
    }
  }
  visit(start,0)
  let end:WallSegment|undefined,best=Infinity
  while(frontier.size){
    let next:WallSegment|undefined,cost=Infinity
    for(const [s,value] of frontier)if(value<cost){next=s;cost=value}
    if(!next||cost>=best)break
    frontier.delete(next)
    visited.add(next)
    if(next.to===goal){
      const total=cost+.15*distance(next,to)
      if(total<best){best=total;end=next}
    }else visit(next.to,cost,next)
  }
  const path:WallSegment[]=[]
  while(end){path.push(end);end=previous.get(end)}
  return path.reverse()
}

function flood(wall:Building,shape:ReturnType<typeof geometry>){
  const {at,segments}=shape
  const links=new Map<number,WallSegment[]>()
  function add(s:WallSegment){
    const list=links.get(s.from)??[]
    list.push(s)
    links.set(s.from,list)
  }
  for(const s of segments){add(s);add(reverse(s))}
  const lost=new Set([-1])
  for(const id of lost){
    for(const s of links.get(id)??[])if(s.broken)lost.add(s.to)
  }
  const wards=shape.wards.map(w=>({...w,secure:!lost.has(w.id)}))
  const exposed:WallSegment[]=[]
  for(const id of lost){
    for(const s of links.get(id)??[])if(!lost.has(s.to))exposed.push(s)
  }
  return {wards,segments,at,exposed,route:(from:Stake,to:Stake,assess?:(s:WallSegment,hp:number)=>number)=>crossings(wall,links,at,from,to,assess)}
}

// This check runs per actor. Use numeric slots for current saves, and
// only consult the legacy gate mapping for pre-section damage.
function condition(wall:Building,s:WallSegment){
  const owner=s.divider===undefined?wall:wall.dividers![s.divider]
  if(s.gate===undefined)return owner.edgeHP?.[s.edge]??100
  if(owner.gateHP||owner.edgeHP)return owner.gateHP?.[s.gate]??100
  if((owner.hp??100)===100)return 100
  return partHP(wall,s.divider,'gate-'+s.gate)
}

type Graph=ReturnType<typeof flood>
const graphs=new WeakMap<Layer[],Graph>()
export function wardGraph(wall:Building){
  const all=layers(wall)
  const cached=graphs.get(all)
  const shape=cached??geometry(wall,all)
  if(cached){
    let changed=false
    for(const s of cached.segments){
      if(s.broken!==(condition(wall,s)<=0)){changed=true;break}
    }
    if(!changed)return cached
  }
  const segments=shape.segments.map(s=>({...s,broken:condition(wall,s)<=0}))
  const graph=flood(wall,{...shape,segments})
  graphs.set(all,graph)
  return graph
}

export function protectedWards(wall:Building){
  if(wall.progress!==1||wall.extension)return []
  return wardGraph(wall).wards.filter(w=>w.secure).map(w=>w.points)
}
