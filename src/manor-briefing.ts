import {footprint,localPoint,type Manor,type Person,type Point,type Building,type ScoutTarget} from './manor-sim.ts'
import {wardGraph} from './manor-layers.ts'
import {wallParts} from './manor-wall-parts.ts'
import {manorRadius} from './manor-bounds.ts'

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const able=(p:Person)=>p.job==='guard'&&p.hp>0&&!p.woundedUntil&&p.order!=='scout'

export function postedAt(sim:Manor,target:ScoutTarget){
  const {site,crossing:g}=target
  // One pair can cover two neighbours, but only one requested that patrol.
  // If the predicted crossing moves, allow a new order to the new approach.
  return sim.people.filter(p=>able(p)&&p.order==='move'&&p.station?.defendId===site.id&&distance(p.station,g??site)<(g?4.5:6.1))
}

export function siteName(sim:Manor,b:Building){
  if(b.kind==='store')return 'Storehouse'
  if(b.kind==='keep')return 'Keep'
  const n=sim.buildings.filter(site=>site.kind===b.kind).indexOf(b)+1
  return (b.kind==='farm'?'Farm ':b.upper?'Townhouse ':'Cottage ')+n
}

// A watch post goes just inside the predicted crossing or on the near
// verge of the target. Never station a patrol in crops or across a wall.
function stations(sim:Manor,target:ScoutTarget,guards:Person[]){
  if(!guards.length)return []
  const {crossing:g,site,approach}=target
  const clear=sim.canPostGuard
  const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1&&!b.masonry&&!b.extension)
  const graph=wall&&wardGraph(wall)
  const inside=g?.to??graph?.at(site)
  const size=footprint(site.kind,site.turns)
  const near=localPoint(site,0,1.5)
  const places:Point[]=[]
  const open=(p:Point)=>Math.max(Math.abs(p.x),Math.abs(p.z))<=manorRadius&&
    clear(p.x,p.z)&&(!graph||graph.at(p)===inside)
  if(g){
    const c=Math.cos(g.angle),s=Math.sin(g.angle)
    for(const back of [1.6,2.5,3.4,1.1])for(const along of [-.85,.85,-2,2,0,-2.8,2.8]){
      const p={x:g.x+c*along-s*back,z:g.z-s*along-c*back}
      if(open(p)&&distance(p,g)<4.45)places.push(p)
    }
  }else{
    for(let sign=-1;sign<=1;sign+=2)for(let i=-5;i<=5;i++){
      for(const p of [
        {x:site.x+sign*(size.x+.55),z:site.z+size.z*i/5},
        {x:site.x+size.x*i/5,z:site.z+sign*(size.z+.55)},
      ])if(open(p)&&distance(p,near)<4.98)places.push(p)
    }
    places.sort((a,b)=>distance(a,approach)-distance(b,approach))
  }
  const posts:{guard:Person,at:Point}[]=[]
  const reserved=sim.people.filter(p=>able(p)&&p.station&&!guards.includes(p))
  for(const guard of guards){
    const free=places.find(p=>!posts.some(({at,guard:q})=>distance(p,at)<(q.mounted||guard.mounted?2.3:.95))&&
      !reserved.some(q=>distance(p,q.station!)<(q.mounted||guard.mounted?2.3:.95)))
    if(free)posts.push({guard,at:free})
  }
  return posts
}

// Automatic suggestions borrow only unattached patrols. Making a selection
// is an explicit choice to divert those particular guards from their posts.
export function defencePlan(sim:Manor,target:ScoutTarget,selected:string[]){
  const {site,crossing:g}=target
  const point=g??site
  const wall=g&&sim.buildings.find(b=>b.kind==='wall'&&b.progress===1&&!b.masonry&&!b.extension)
  const part=g&&(g.gate===undefined?'edge-'+g.edge:'gate-'+g.gate)
  const entry=wall&&g&&wallParts(wall).find(p=>p.index===g.divider&&p.part===part)
  const house=entry&&sim.gatehouseFor(entry.index,entry.part)
  const atPost=(p:Person)=>distance(p,point)<(g?4.5:6.1)
  const eligible=sim.people.filter(able)
  const present=eligible.filter(p=>!p.trainingNow&&atPost(p)).length
  const stationed=postedAt(sim,target)
  const chosen=eligible.filter(p=>selected.includes(p.id))
  const companies=sim.companies
  const unavailable=new Set([...companies.flatMap(c=>c.members),...sim.reinforcements.map(r=>r.guardId)])
  const manual=sim.people.some(p=>selected.includes(p.id)&&p.job==='guard')
  const free=eligible.filter(p=>p.order==='village'&&!p.trainingNow&&!p.fighting&&!p.reliefFor&&!unavailable.has(p.id))
    .sort((a,b)=>distance(a,point)-distance(b,point))
  // Pair ranged support with a guard who can intercept on foot. Changing
  // a specialty or issuing an explicit order always belongs to the player.
  const archer=free.find(p=>p.archer),escort=free.find(p=>!p.archer)
  const squad=manual?chosen.filter(p=>!stationed.includes(p)):archer&&escort?[archer,escort]:free.slice(0,2)
  const posts=stations(sim,target,squad)
  const diverts=companies.some(c=>c.delegated&&posts.some(p=>c.members.includes(p.guard.id)))
  return {target,entry,house,posts,manual,present,diverts,stationed,
    title:siteName(sim,site),point,selectedCount:chosen.length}
}
export type DefencePlan=ReturnType<typeof defencePlan>

export function postPatrol(sim:Manor,plan:DefencePlan,selected:string[]){
  const live=sim.scoutReport?.targets.find(t=>t.site.id===plan.target.site.id)
  if(!live)return 'This report has expired.'
  const next=defencePlan(sim,live,selected)
  if(!next.posts.length||next.posts.length!==plan.posts.length||
    next.posts.some(({guard,at},i)=>guard.id!==plan.posts[i].guard.id||distance(at,plan.posts[i].at)>.01))
    return 'The watch has changed. Review the posts.'
  for(const {guard,at} of next.posts){
    const reason=sim.order([guard.id],'move',{...at,defendId:live.site.id})
    if(reason)return reason
  }
}
