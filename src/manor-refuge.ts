import {wardGraph} from './manor-layers.ts'
import {contains,wallDistance} from './manor-enclosure.ts'
import {baseYard,chainDistance} from './manor-extension.ts'
import {entrance} from './manor-paths.ts'
import {footprint,type Building,type Point} from './manor-sim.ts'

export type Refuge={
  id:string; name:string; at:Point; capacity:number
  kind:'hall'|'keep'|'courtyard'; points?:Point[]; spots?:Point[]
}

export function refugeAt(sites:Refuge[],p:Point){
  return sites.find(site=>site.points && contains(site.points,p))
}

type Clearance=(x:number,z:number)=>boolean
export function refuges(buildings:Building[],clear?:Clearance):Refuge[]{
  const sites:Refuge[]=[]
  const keep=buildings.find(b=>b.kind==='keep'&&b.progress===1)
  const hall=buildings.find(b=>b.kind==='hall'&&b.progress===1)
  // An on-site rebuild shares one doorway. Keep the hall available until
  // the keep opens, but never count the same building twice in old saves.
  const replaced=hall&&keep&&Math.hypot(hall.x-keep.x,hall.z-keep.z)<.01
  if(hall&&!replaced&&hall.hp>0){
    sites.push({kind:'hall',id:hall.id,name:'Great Hall',at:entrance(hall,0)![1],capacity:18})
  }
  if(keep&&keep.hp>0){
    sites.push({kind:'keep',id:keep.id,name:'Stone keep',at:entrance(keep,0)![1],capacity:30})
  }
  const doors=sites.map(s=>s.at)
  const wall=buildings.find(b=>b.kind==='wall'&&!b.extension&&b.progress===1)
  if(!wall)return sites
  const dividers=wall.dividers??[]
  const gates=[...baseYard(wall).gates,...dividers.flatMap(d=>d.gates)]
  const pads=buildings.filter(b=>b.kind!=='wall').map(b=>{
    const size=footprint(b.kind,b.turns)
    return {x:b.x,z:b.z,w:size.x+.7,d:size.z+.7}
  })
  pads.push({x:2.45,z:5,w:1.2,d:1.2}) // village well
  for(const {id:i,points,secure} of wardGraph(wall).wards){
    if(!secure)continue
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
    const minX=Math.ceil(2*Math.min(...xs))/2,maxX=Math.max(...xs)
    const minZ=Math.ceil(2*Math.min(...zs))/2,maxZ=Math.max(...zs)
    // Sample a half-unit grid matching pedestrian navigation. Reserve room
    // at gates, beside walls and on building pads, even during construction.
    const open:Point[]=[]
    let sx=0,sz=0
    for(let z=minZ;z<maxZ;z+=.5)for(let x=minX;x<maxX;x+=.5){
      const p={x,z}
      if(!contains(points,p)||wallDistance(points,p)<.9)continue
      if(pads.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d))continue
      if(doors.some(door=>Math.hypot(x-door.x,z-door.z)<1.5))continue
      if(gates.some(g=>Math.hypot(x-g.x,z-g.z)<1.5))continue
      if(dividers.some(d=>chainDistance(d.points,p)<.9))continue
      if(clear&&!clear(x,z))continue
      open.push(p)
      sx+=x;sz+=z
    }
    if(!open.length)continue
    // A concave yard's centre may fall outside, or inside a house. Pick
    // the nearest usable spot. Reserve eight square units per resident.
    const distance=(p:Point)=>(p.x-sx/open.length)**2+(p.z-sz/open.length)**2
    const capacity=Math.max(1,Math.floor(open.length/32))
    open.sort((a,b)=>distance(a)-distance(b))
    const spots:Point[]=[]
    for(const p of open){
      if(spots.every(q=>(p.x-q.x)**2+(p.z-q.z)**2>=2.25))spots.push(p)
      if(spots.length===capacity)break
    }
    sites.push({id:'yard-'+i,kind:'courtyard',name:i?'Outer yard '+i:'Hall yard',
      at:spots[0],points,spots,capacity:spots.length})
  }
  return sites
}
