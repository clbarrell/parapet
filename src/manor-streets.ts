import {barriers,hitsCliff} from './manor-barriers.ts'
import {manorRadius} from './manor-bounds.ts'
import {baseYard,chainDistance} from './manor-extension.ts'
import {wallDistance} from './manor-enclosure.ts'
import {connections,cottageIndex,entrance,treeOnPlot} from './manor-paths.ts'
import {civicPaving,pavingGoal,pavingInterval,surfacedPaths,validPaving,type Paving} from './manor-paving.ts'
import {manorRoads} from './manor-roads.ts'
import {felledTrees,woodlandLayout} from './manor-woodland.ts'
import {squareStalls} from './manor-square.ts'
import {geography} from './manor-terrain.ts'
import {footprint,projects,type Building,type Point,type ProjectKind,type Stock} from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

export type Street={points:Point[],paved:boolean}
export type StreetMap=Pick<ReturnType<typeof createStreets>,'lines'|'version'|'paving'|'network'>
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const plain=({x,z}:Point)=>({x,z})
const pavedRadius=1.17
const isLot=(b:Building)=>!['wall','gatehouse','square'].includes(b.kind)
const inside=(p:Point,b:Point,d:Point,clearance:number)=>
  Math.abs(p.x-b.x)<d.x+clearance&&Math.abs(p.z-b.z)<d.z+clearance

// Only the stakes are saved. Ground paint, door connections and pedestrians
// share the same dense centreline, including the last bend of a long street.
function samples(points:Point[]){
  const line=[points[0]]
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],n=Math.ceil(dist(a,b)*5)
    for(let j=1;j<=n;j++)line.push({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n})
  }
  return line
}
const tracks=new WeakMap<Street,Point[]>()
export function streetPoints(street:Street){
  if(!tracks.has(street))tracks.set(street,samples(street.points))
  return tracks.get(street)!
}
export function streetSpurs(lines:Street[]){
  return lines.map(s=>({points:streetPoints(s),started:false,paved:s.paved,radius:s.paved?pavedRadius:1.03,street:true}))
}
export function onStreet(lines:Street[],at:Point,d:Point){
  return lines.some(s=>streetPoints(s).some(p=>inside(p,at,d,.78)))
}

// A street quote, the ground paint and the walking grid must agree on
// which door a lane serves, even when a tree diverts the last few steps.
export function streetNetwork(scenario:Scenario){
  const roads=manorRoads(scenario)
  const {river,side}=geography(scenario)
  let trunks:[number,number][]|undefined
  function plan(lots:Building[],lines:Street[],level:number){
    trunks??=woodlandLayout(scenario).grove.map(({x,z})=>[x,z])
    const removed=felledTrees(trunks,...lots.filter(b=>b.kind==='wood'))
    const trees=trunks.filter(([x,z])=>!lines.some(s=>chainDistance(s.points,{x,z})<1.48)&&!removed.has(x+","+z)&&!lots.some(b=>{
      if(b.kind==='wall')return (b.enclosure&&wallDistance(b.enclosure.points,{x,z})<1.4)
        || b.dividers?.some(d=>chainDistance(d.points,{x,z})<1.4)
        || (b.extension&&chainDistance(b.extension.addition.points,{x,z})<1.4)
      return treeOnPlot(b,x,z)
    }))
    const lanes=streetSpurs(lines)
    const targets=[...roads.flatMap(r=>r.line),...lanes.flatMap(l=>l.points)]
    const paths=connections(lots,targets,trees,river,scenario.layout,side,barriers(scenario))
    const civic=level?civicPaving(scenario,paths,roads,lanes,level):undefined
    return {trees,paths,lanes,civic,spurs:surfacedPaths(paths,roads,lanes,civic)}
  }
  return plan
}

export function createStreets(scenario:Scenario,buildings:Building[],resources:Stock){
  const {hasRiver,river,side,height}=geography(scenario)
  const roads=manorRoads(scenario)
  const map={lines:[] as Street[],version:0}
  const plan=streetNetwork(scenario)
  let cached:ReturnType<typeof plan>|undefined
  let layout=''
  let paving:Paving={level:0,goal:0,elapsed:0}
  function network(lots=buildings){
    // The keep placement preview uses a temporary set of plots.
    if(lots!==buildings)return plan(lots,map.lines,paving.level)
    const key=lots.map(b=>[b.id,b.x,b.z,b.turns,b.progress===1?2:Number(b.progress>0),
      b.dividers?.length,Math.floor((b.loads??0)/2),b.paved].join(',')).join('/')
    if(key!==layout){layout=key;cached=undefined}
    return cached??=plan(lots,map.lines,paving.level)
  }
  // Report the first street once. Later courses need no further prompts.
  function develop(dt:number){
    const goal=pavingGoal(buildings,resources.stone,paving.level>0)
    if(!goal)return false
    paving.goal=Math.max(paving.goal,goal)
    if(paving.level===paving.goal)return false
    paving.elapsed+=dt
    if(paving.level&&paving.elapsed<pavingInterval-1e-8)return false
    paving.level++
    paving.elapsed=0
    cached=undefined
    return paving.level===1
  }
  // A journey in a save refers to the terrain it crossed, independent of
  // how often an earlier draft was edited or the game was reloaded.
  function setLines(lines:Street[]){
    for(const street of lines)if(street.points.length<2||street.points.some(p=>
      !Number.isFinite(p.x+p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>manorRadius))throw Error('Invalid street')
    map.lines=lines
    let hash=0
    // A linear sum of coordinates made different snapped edits collide
    // (a half-step east and 15.5 north cancelled at a multiplier of 31).
    const mix=(value:number)=>{hash=Math.imul(hash^value,16777619)}
    for(const street of lines){
      mix(street.points.length*2+Number(street.paved))
      for(const p of street.points){
        mix(Math.round(p.x*100000))
        mix(Math.round(p.z*100000))
      }
    }
    map.version=hash
    cached=undefined
  }
  function restore(lines:Street[]=[],saved?:Paving){
    setLines(lines)
    const goal=pavingGoal(buildings,resources.stone)
    paving=saved&&validPaving(saved)?{...saved}:{level:goal,goal,elapsed:0}
  }
  function walls(){
    const lines=[]
    for(const b of buildings)if(b.kind==='wall'&&!b.masonry){
      if(b.extension)lines.push({plan:b.extension.addition,loop:false})
      else {
        lines.push({plan:baseYard(b),loop:true})
        for(const plan of b.dividers??[])lines.push({plan,loop:false})
      }
    }
    return lines
  }
  // A cue belongs to the current snap only. Neither saved stakes nor a
  // freehand point at exactly the same position carry a building reference.
  const doorSnaps=new WeakMap<Point,Building>()
  function frontage(p:Point){
    let best:Point|undefined,gap=1
    for(const [i,b] of buildings.entries()){
      if(!b.progress||!isLot(b))continue
      const d=footprint(b.kind,b.turns)
      if(!inside(p,b,d,pavedRadius+gap))continue
      const index=b.kind==='cottage'?cottageIndex(buildings,i)+scenario.layout:0
      const entry=entrance(b,index)
      if(!entry)continue
      // Extend the actual doorstep along its bearing just far enough for
      // a paved street. Some cottage paths already reach that far.
      const [a,end]=entry,dx=end.x-a.x,dz=end.z-a.z
      const side=Math.abs(dx)>Math.abs(dz)?'x':'z'
      const extra=Math.max(0,d[side]+pavedRadius-Math.abs(end[side]-b[side]))
      const t=extra/Math.abs(end[side]-a[side])
      const at={x:end.x+t*dx,z:end.z+t*dz}
      const distance=dist(p,at)
      if(distance>=gap||quote([at],false).at)continue
      if(buildings.some(lot=>lot!==b&&isLot(lot)&&inside(at,lot,footprint(lot.kind,lot.turns),pavedRadius)))continue
      gap=distance
      best=at
      doorSnaps.set(at,b)
    }
    return best
  }
  function snap(p:Point,free=false){
    if(free)return plain(p)
    const round={x:Math.round(p.x*2)/2,z:Math.round(p.z*2)/2}
    for(const {plan} of walls())for(const g of plan.gates)if(dist(p,g)<1.55)return plain(g)
    const plaza=square()
    if(plaza){
      if(dist(p,plaza)<1.2)return plain(plaza)
      if(Math.abs(p.x-plaza.x)<.8&&Math.abs(p.z-plaza.z)<3.5)return {x:plaza.x,z:round.z}
      if(Math.abs(p.z-plaza.z)<.8&&Math.abs(p.x-plaza.x)<3.5)return {x:round.x,z:plaza.z}
    }
    for(const line of map.lines)for(const at of line.points)if(dist(p,at)<.9)return plain(at)
    let at=round,gap=.78
    function check(q:Point){
      if(Math.abs(p.x-q.x)>gap||Math.abs(p.z-q.z)>gap)return
      const d=dist(p,q)
      if(d<gap){gap=d;at=q}
    }
    for(const s of map.lines)streetPoints(s).forEach(check)
    for(const r of roads)r.line.forEach(check)
    return at===round?frontage(p)??round:plain(at)
  }
  const square=()=>buildings.find(b=>b.kind==='square')
  function quote(points:Point[],paved:boolean,index?:number){
    const old=index===undefined?undefined:map.lines[index]
    const dimensions=(ps:Point[])=>ps.reduce((total,p,i)=>i?total+dist(ps[i-1],p):0,0)
    const length=dimensions(points)
    const plaza=square()
    // Price the uncovered length only. Sample the same bends as the walking
    // grid and clip the edges of the square exactly, including on edits.
    function price(ps:Point[]){
      const civic=paving.level?network().civic:undefined
      let extra=0
      for(let i=1;i<ps.length;i++){
        const a=ps[i-1],b=ps[i]
        if(civic?.covers({x:(a.x+b.x)/2,z:(a.z+b.z)/2}))continue
        extra+=dist(a,b)
        if(plaza?.progress!==1)continue
        let enter=0,exit=1
        for(const axis of ['x','z'] as const){
          const gap=plaza[axis]-a[axis],delta=b[axis]-a[axis]
          if(!delta){if(Math.abs(gap)>3)exit=0;continue}
          const t=(gap-3)/delta,u=(gap+3)/delta
          enter=Math.max(enter,Math.min(t,u));exit=Math.min(exit,Math.max(t,u))
        }
        if(exit>enter)extra-=(exit-enter)*dist(a,b)
      }
      return Math.ceil(extra/3-1e-8)
    }
    let stone=0
    const issue=(reason:string,at?:Point)=>({length,stone,reason,at})
    if(index!==undefined&&!old)return issue('Select a street you laid.')
    if(!points.length)return issue('Click to start a street.')
    for(const p of points)if(!Number.isFinite(p.x+p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>manorRadius)
      return issue('Stay inside the manor.',p)
    for(let i=1;i<points.length;i++)if(dist(points[i-1],points[i])<.7)return issue('Move the bend a little further.',points[i])
    const line=samples(points)
    if(paved)stone=Math.max(0,price(line)-(old?.paved?price(streetPoints(old)):0))
    if(points.length>1&&map.lines.some((other,i)=>i!==index&&line.every(p=>chainDistance(other.points,p)<.36)))
      return issue('Street already here. Choose Edit street.')
    const wallsHere=walls()
    const lots=buildings.filter(isLot).map(b=>({b,d:footprint(b.kind,b.turns)}))
    const stalls=plaza?squareStalls(plaza):[]
    let prev=height(points[0].x,points[0].z)
    for(const p of line){
      if(hasRiver&&side*(river(p.z)-p.x)<3.65)return issue('Keep to dry ground.',p)
      if(hitsCliff(scenario,p,{x:.34,z:.34}))return issue('Go around the cliff.',p)
      const h=height(p.x,p.z)
      if(Math.abs(h-prev)>.29)return issue('Choose a gentler slope.',p)
      prev=h
      if(dist(p,{x:2.45,z:5})<1.42)return issue('Go around the well.',p)
      if(stalls.some(s=>dist(p,s)<1.29))return issue('Use the open crossing between stalls.',p)
      for(const {b,d} of lots)if(inside(p,b,d,.4))
        return issue('Leave room for the '+(projects[b.kind as ProjectKind]?.name??b.kind).toLowerCase()+'.',p)
      for(const {plan,loop} of wallsHere){
        if(plan.gates.some(g=>dist(p,g)<1.28))continue
        if((loop?wallDistance:chainDistance)(plan.points,p)<.76)return issue('Take the street through a gate.',p)
      }
    }
    if(points.length===1)return issue('Click to add a bend or end point.')
    if(stone>resources.stone)return issue('Needs '+Math.ceil(stone-resources.stone)+' more stone.')
    return {length,stone,reason:undefined,at:undefined}
  }
  function lay(points:Point[],paved:boolean,index?:number){
    const {stone,reason}=quote(points,paved,index)
    if(reason)return reason
    const next=map.lines.slice()
    next[index??next.length]={points:points.map(plain),paved}
    resources.stone-=stone
    setLines(next)
  }
  function remove(index:number){
    if(!map.lines[index])return 'Select a street you laid.'
    setLines(map.lines.filter((_,i)=>i!==index))
  }
  return {get square(){return square()},get lines(){return map.lines},get version(){return Math.imul(map.version,16777619)^paving.level},
    get paving(){return paving},network,develop,quote,lay,remove,restore,snap,
    doorway:(p:Point)=>doorSnaps.get(p)}
}
