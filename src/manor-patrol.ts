import {chainDistance} from './manor-extension.ts'
import {wallDistance} from './manor-enclosure.ts'
import {manorRoads,mainRoadX} from './manor-roads.ts'
import {geography} from './manor-terrain.ts'
import type {Scenario} from './manor-scenario.ts'
import { footprint, localPoint, type Building, type Person, type Point } from './manor-sim.ts'

type Patrol = Pick<Person,'order'|'mounted'>

// Posts are destinations for the pedestrian router, never direct steering
// targets. Keep them stable while a guard is walking or looking around.
export function patrolPosts(p:Patrol,slot:number,buildings:Building[],scenario?:Scenario):Point[] {
  const land=scenario&&!scenario.original&&!scenario.legacyLand?geography(scenario):undefined
  const fields=p.order==='fields'
  const margin=p.mounted?1.05:.65
  const posts:Point[]=[]
  const wall=buildings.find(b=>b.enclosure),yard=wall?.enclosure
  const open=({x,z}:Point)=>{
    if(land?.hasRiver && (land.river(z)-x)*land.side<3.6)return false
    if(x < -30 || x>(land?30:21) || z < -30 || z>29 || Math.hypot(x-2.45,z-5)<1.25)return false
    // The reserved hall enclosure has its own gate and yard assignments.
    if(yard?wallDistance(yard.points,{x,z})<margin:Math.abs(x)<10.6 && z< -2.4 && z> -16.6)return false
    if(wall?.dividers?.some(d=>chainDistance(d.points,{x,z})<margin))return false
    return !buildings.some(b=>{
      if(b.kind==='wall'||b.kind==='gatehouse')return false
      const size=footprint(b.kind,b.turns)
      return Math.abs(x-b.x)<size.x+margin-.05 && Math.abs(z-b.z)<size.z+margin-.05
    })
  }
  function visit(at:Point) {
    if(open(at)&&posts.every(q=>Math.hypot(q.x-at.x,q.z-at.z)>1.9))posts.push(at)
  }
  if(fields){
    const farms=buildings.filter(b=>b.kind==='farm' && b.progress===1)
      .sort((a,b)=>a.z-b.z || a.x-b.x)
    // Inspect each field from beside its opening, then head back via the
    // opposite verge. The gap between planted rows is a natural stop.
    const d=footprint('farm')
    for(const farm of farms){
      visit(localPoint(farm,d.x+margin,0))
      visit(localPoint(farm,d.x+margin,d.z+margin))
    }
    for(const farm of farms.reverse()){
      visit(localPoint(farm,-d.x-margin,d.z+margin))
      visit(localPoint(farm,-d.x-margin,-d.z-margin))
      visit(localPoint(farm,d.x+margin,-d.z-margin))
    }
  }else{
    // Stop at the lane fork, clear of the sentries posted at the gate.
    visit({x:0,z:.3})
    visit({x:1,z:4.9})
    const market=buildings.find(b=>b.kind==='market' && b.progress===1)
    if(market)visit(localPoint(market,0,footprint('market').z+margin))
    if(scenario&&land){
      const [,branch,opposite]=manorRoads(scenario)
      // Walk the branch back toward the green until a dry post is available.
      // Its direction and the presence of a crossing depend on the estate.
      const visitLane=(lane:Point[],sample:number)=>{
        for(let i=Math.min(sample,lane.length-1);i>=18;i--){
          const {x,z}=lane[i]
          if(open(lane[i])){visit({x,z});break}
        }
      }
      visitLane(branch.line,72)
      visit({x:0,z:8})
      for(const z of [15,23])visit({x:mainRoadX(scenario,z),z})
      visitLane(opposite.line,48)
    }else{
      visit({x:12.5,z:7.9})
      visit({x:.45,z:8.2})
      visit({x:-.45,z:14})
      visit({x:-.86,z:6.4})
    }
  }
  if(posts.length<2){
    visit({x:0,z:8})
    visit({x:0,z:2})
    visit({x:0,z:13})
  }
  // Start the next member roughly opposite, then fill in the gaps. Avoid
  // sending the whole roster to the same first post when the order changes.
  const member=slot%posts.length
  const first=Math.floor(member/2)+(member%2)*Math.ceil(posts.length/2)
  const ordered=posts.slice(first).concat(posts.slice(0,first))
  // A larger watch shares the beat. Stand slightly along the clear side
  // of each stop, keeping the same clearance from crops and buildings.
  const group=Math.floor(slot/posts.length)
  if(!group)return ordered
  const step=p.mounted?1.65:1.12
  return ordered.map(({x,z})=>{
    const sides=[{x:x-step,z},{x:x+step,z},{x,z:z+step},{x,z:z-step}].filter(open)
    return sides[group-1]??{x,z}
  })
}
