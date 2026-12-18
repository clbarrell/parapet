import {hitsCliff} from './manor-barriers.ts'
import {manorRadius} from './manor-bounds.ts'
import {baseYard,chainDistance} from './manor-extension.ts'
import {wallDistance} from './manor-enclosure.ts'
import {manorRoads} from './manor-roads.ts'
import {squareStalls} from './manor-square.ts'
import {geography} from './manor-terrain.ts'
import {footprint,projects,type Building,type Point,type ProjectKind,type Stock} from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

export type Street={points:Point[],paved:boolean}
export type StreetMap={lines:Street[],version:number}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const plain=({x,z}:Point)=>({x,z})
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
  return lines.map(s=>({points:streetPoints(s),started:false,paved:s.paved,radius:s.paved?1.17:1.03,street:true}))
}
export function onStreet(lines:Street[],at:Point,d:Point){
  return lines.some(s=>streetPoints(s).some(p=>inside(p,at,d,.78)))
}

export function createStreets(scenario:Scenario,buildings:Building[],resources:Stock){
  const {hasRiver,river,side,height}=geography(scenario)
  const roads=manorRoads(scenario)
  const map:StreetMap={lines:[],version:0}
  // A journey in a save refers to the terrain it crossed, independent of
  // how often an earlier draft was edited or the game was reloaded.
  function restore(lines:Street[]=[]){
    for(const street of lines)if(street.points.length<2||street.points.some(p=>
      !Number.isFinite(p.x+p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>manorRadius))throw Error('Invalid street')
    map.lines=lines
    let hash=0
    for(const street of lines){
      hash=Math.imul(hash,31)+street.points.length*2+Number(street.paved)
      for(const p of street.points){
        hash=Math.imul(hash,31)+Math.round(p.x*1000)
        hash=Math.imul(hash,31)+Math.round(p.z*1000)
      }
    }
    map.version=hash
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
    return plain(at)
  }
  const square=()=>buildings.find(b=>b.kind==='square')
  function quote(points:Point[],paved:boolean,index?:number){
    const old=index===undefined?undefined:map.lines[index]
    const dimensions=(ps:Point[])=>ps.reduce((total,p,i)=>i?total+dist(ps[i-1],p):0,0)
    const length=dimensions(points)
    const plaza=square()
    // Clip every leg against the paid plaza so paving through the crossing
    // costs only the extra road. Do the same for the replaced alignment.
    function price(ps:Point[]){
      let extra=dimensions(ps)
      if(plaza?.progress===1)for(let i=1;i<ps.length;i++){
        const a=ps[i-1],b=ps[i]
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
    const stone=paved?Math.max(0,price(points)-(old?.paved?price(old.points):0)):0
    const issue=(reason:string,at?:Point)=>({length,stone,reason,at})
    if(index!==undefined&&!old)return issue('Select a street you laid.')
    if(!points.length)return issue('Click to start a street.')
    for(const p of points)if(!Number.isFinite(p.x+p.z)||Math.max(Math.abs(p.x),Math.abs(p.z))>manorRadius)
      return issue('Stay inside the manor.',p)
    for(let i=1;i<points.length;i++)if(dist(points[i-1],points[i])<.7)return issue('Move the bend a little further.',points[i])
    const line=samples(points)
    if(points.length>1&&map.lines.some((other,i)=>i!==index&&line.every(p=>chainDistance(other.points,p)<.36)))
      return issue('Street already here. Choose Edit street.')
    const wallsHere=walls()
    const lots=buildings.filter(b=>!['wall','gatehouse','square'].includes(b.kind)).map(b=>({b,d:footprint(b.kind,b.turns)}))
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
    restore(next)
  }
  function remove(index:number){
    if(!map.lines[index])return 'Select a street you laid.'
    restore(map.lines.filter((_,i)=>i!==index))
  }
  return {get square(){return square()},get lines(){return map.lines},get version(){return map.version},quote,lay,remove,restore,snap}
}
