import {streetSpurs,type StreetMap} from './manor-streets.ts'
import {squareStalls} from './manor-square.ts'
import {routeRadius} from './manor-bounds.ts'
import {firingZ} from './manor-range.ts'
import {stanceZ,dummyX} from './manor-yard.ts'
import {barriers,cliffSamples} from './manor-barriers.ts'
import {edgeGap,partHP} from './manor-wall-parts.ts'
import {baseYard,chainDistance} from './manor-extension.ts'
import {wallDistance,type Enclosure} from './manor-enclosure.ts'
import {connections,pavedStreets,pavingPoints,treeOnPlot} from './manor-paths.ts'
import {manorRoads} from './manor-roads.ts'
import {woodlandLayout,felledTrees} from './manor-woodland.ts'
import {geography} from './manor-terrain.ts'
import {footprint,localPoint,type Building,type Point} from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

// Half-unit cells cover the entire settlement, including an apron beyond
// the build boundary. Zero blocks travel. Lower weights attract walkers.
const mid=routeRadius*2,side=mid*2+1,total=side*side
const trunkCost=94
const cell=(x:number)=>Math.max(0,Math.min(side-1,Math.round(2*x)+mid))
const index=(p:Point)=>cell(p.z)*side+cell(p.x)
const point=(n:number)=>({x:(n%side-mid)/2,z:(Math.floor(n/side)-mid)/2})
const steps=[1,-1,side,-side,side+1,side-1,1-side,-1-side]
const estimate=(n:number,to:number,weight=10)=>{
  const x=Math.abs(n%side-to%side),z=Math.abs(Math.floor(n/side)-Math.floor(to/side))
  return Math.max(x,z)*weight+Math.min(x,z)*Math.round(weight*.4)
}

export function createRoutes(scenario:Scenario,buildings:Building[],mode:'village'|'open'|'sealed'='village',streets?:StreetMap){
  const variant=scenario.original?undefined:scenario
  const cliffs=barriers(variant)
  // Rasterise the complete drop, including the part beyond any wall ties.
  const drops=cliffs.flatMap(cliffSamples).map(index)
  function closeCliffs(){
    for(const cell of drops)ground[cell]=0
  }
  const {river:bank,height,side:riverSide,hasRiver}=geography(variant)
  let relief:Float32Array|undefined
  const ground=new Uint16Array(total),cost=new Int32Array(total),parent=new Int32Array(total)
  const cache=new Map<number,Point[]>()
  let minWeight=10
  let tracks:ReturnType<typeof manorRoads>|undefined
  let trunks:[number,number][]|undefined
  let built:number|undefined

  // The version must survive a save. Fractional progress never changes
  // access until a site starts or the completed structure replaces it.
  function version(forGround=false){
    let hash=(cliffs.length?29:17)+(streets?.version??0)
    for(const b of buildings){
      if(b.kind==='wall'){
        for(const line of [b,...b.dividers??[]]){
          hash=Math.imul(hash,31)+Number((line.hp??100)>0)
          for(const list of [line.edgeHP,line.gateHP]){
            hash=Math.imul(hash,31)+(list?.length??0)
            if(list)for(const hp of list)hash=Math.imul(hash,31)+Number(hp<=0)
          }
        }
      }
      if(b.enclosure){
        for(const plan of [b.enclosure,...(b.dividers??[])]){
          hash=Math.imul(hash^plan.points.length,31)+plan.gates.length
          for(const p of [...plan.points,...plan.gates]){
            hash=Math.imul(hash^Math.round(p.x*100),31)+Math.round(p.z*100)
          }
        }
      }
      if(b.loads)hash+=Math.floor(b.loads/2)
      if(mode==='village'&&b.paved)hash=Math.imul(hash,31)+1
      const phase=(!forGround||b.kind==='wall'||b.kind==='square') && b.progress===1?2:b.progress>0?1:0
      hash=Math.imul(hash^b.kind.charCodeAt(0),31)+b.kind.charCodeAt(1)
      hash=Math.imul(hash^Math.round(b.x*100),31)+Math.round(b.z*100)
      hash=Math.imul(hash,31)+phase*4+(b.turns??0)
    }
    return hash
  }
  function box(x:number,z:number,w:number,h:number,value=0){
    const left=cell(x-w),right=cell(x+w)
    for(let row=cell(z-h);row<=cell(z+h);row++)ground.fill(value,row*side+left,row*side+right+1)
  }
  // Rasterise each actual span, skipping openings for residents. Raiders
  // approach from outside until the palisade is breached.
  function palisade(wall:Building,plan:Enclosure,index?:number){
    const {points,gates}=plan,divider=index!==undefined
    const spans=points.length-(divider?1:0)
    for(let edge=0;edge<spans;edge++){
      const a=points[edge],b=points[(edge+1)%points.length]
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
      const openings:Point[]=gates.filter((g,i)=>g.edge===edge&&(mode!=='sealed'||partHP(wall,index,'gate-'+i)<=0))
      const gap=partHP(wall,index,'edge-'+edge)<=0?edgeGap(plan,edge):undefined
      if(gap)openings.push(gap)
      for(let row=cell(Math.min(a.z,b.z)-.6);row<=cell(Math.max(a.z,b.z)+.6);row++){
        for(let col=cell(Math.min(a.x,b.x)-.6);col<=cell(Math.max(a.x,b.x)+.6);col++){
          const x=(col-mid)/2,z=(row-mid)/2
          const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length)))
          if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)>(mode==='sealed'?.66:.45))continue
          if(openings.some(g=>Math.hypot(g.x-x,g.z-z)<1.35))continue
          ground[row*side+col]=0
        }
      }
    }
  }
  function circuit(wall:Building){
    palisade(wall,baseYard(wall))
    wall.dividers?.forEach((d,i)=>palisade(wall,d,i))
  }
  function closeRiver(){
    if(hasRiver)for(let row=0;row<side;row++){
      const shore=cell(bank((row-mid)/2)-riverSide*2.9)
      if(riverSide===1)ground.fill(0,row*side+shore,(row+1)*side)
      else ground.fill(0,row*side,row*side+shore+1)
    }
  }
  // Keep the door accessible between the projecting turrets. Only the
  // main block spans the full depth to the rear of the building.
  function keepPad({x,z}:Point){
    const size=footprint('keep')
    box(x,z,size.x-.75,size.z-.52)
    for(const side of [-1,1])box(x+side*(size.x-1.15),z+size.z-1.2,1.15,1.16)
  }
  function rebuild(){
    cache.clear()
    if(mode!=='village'){
      // Tactical movement ignores ordinary building pads as it does on
      // inherited estates. Camps beyond the grid are reached in a final leg.
      ground.fill(10)
      // The tactical grid covers the inhabited bank. Stop at the water
      // even if the shortest detour around a timber tie would be offshore.
      if(hasRiver&&variant&&!variant.legacyBanks&&!variant.legacyLand&&!variant.legacyRelief){
        closeRiver()
      }
      for(const b of buildings)if(b.kind==='keep'&&b.progress)keepPad(b)
      const wall=buildings.find(b=>b.kind==='wall'&&!b.extension&&b.progress===1)
      if(wall)circuit(wall)
      closeCliffs()
      return
    }
    if(!relief && variant && !variant.legacyLand && ['hill','valley','forest'].includes(variant.landscape)){
      relief=new Float32Array(total)
      for(let n=0;n<total;n++)relief[n]=height((n%side-mid)/2,(Math.floor(n/side)-mid)/2)
    }
    tracks??=manorRoads(variant)
    ground.fill(24)
    for(const {line} of tracks)for(const p of line){
      if(Math.abs(p.x)>routeRadius||Math.abs(p.z)>routeRadius)continue
      const n=index(p)
      for(const d of steps)if(ground[n+d]>14&&Math.abs((n+d)%side-n%side)<=1)ground[n+d]=14
      ground[n]=10
    }
    trunks??=woodlandLayout(variant).grove.map(({x,z})=>[x,z])
    const removed=felledTrees(trunks,...buildings.filter(b=>b.kind==='wood'))
    const streetsHere=streets?.lines??[]
    const trees=trunks.filter(([x,z])=>!streetsHere.some(s=>chainDistance(s.points,{x,z})<1.48)&&!removed.has(x+","+z)&&!buildings.some(b=>{
      if(b.kind==='wall')return (b.enclosure&&wallDistance(b.enclosure.points,{x,z})<1.4)
        || b.dividers?.some(d=>chainDistance(d.points,{x,z})<1.4)
        || (b.extension&&chainDistance(b.extension.addition.points,{x,z})<1.4)
      return treeOnPlot(b,x,z)
    }))
    const lanes=streetSpurs(streetsHere)
    const paths=connections(buildings,[...tracks.flatMap(t=>t.line),...lanes.flatMap(l=>l.points)],trees,bank,scenario.layout,riverSide,cliffs)
    minWeight=10
    for(const path of [...paths.values(),...pavedStreets(paths.values(),tracks),...lanes]){
      for(const p of path.points)ground[index(p)]=Math.min(ground[index(p)],10)
      if(path.paved){
        minWeight=8
        for(const p of pavingPoints(path))ground[index(p)]=minWeight
      }
    }
    closeRiver()
    // Keep narrow woodland approaches passable even in dense forest.
    for(const [x,z] of trees)if(Math.abs(x)<routeRadius&&Math.abs(z)<routeRadius){
      const n=index({x,z})
      if(ground[n])ground[n]=trunkCost
    }
    box(2.45,5,.9,.9)
    for(const b of buildings){
      if(!b.progress)continue
      const {x,z,kind}=b
      const d=footprint(kind,b.turns)
      // While crews erect the new spans the original yard still carries
      // all the traffic. The enclosing grid switches on completion.
      if(kind==='wall')continue
      if(kind==='square'){
        box(x,z,2.75,2.75,9)
        minWeight=Math.min(minWeight,9)
        for(const s of squareStalls(b))box(s.x,s.z,.8,.58)
        box(2.45,5,.9,.9)
      }else if(kind==='keep'){
        keepPad(b)
      }else if(kind==='gatehouse'){
        const c=Math.cos(b.gateAngle??0),s=Math.sin(b.gateAngle??0)
        for(const sign of [-1,1])for(let u=1.75;u<=3.5;u+=.5){
          box(x+c*u*sign,z-s*u*sign,.6,.6)
        }
      }else if(kind==='dock'){
        // Accessible from land along the boardwalk, never through water.
        box(x,z,2.65,1.55)
        box(x,z,2.75,.55,12)
      }else if(kind==='stable'){
        box(x,z,d.x-.25,d.z-.25)
        // Approach each stall from the open front. Keep ordinary walkers
        // on the road rather than cutting across the line of horses.
        const stalls=localPoint(b,0,1.9)
        const width=footprint(kind).x-.2
        const turned=(b.turns??0)%2
        box(stalls.x,stalls.z,turned ? .55 : width,turned ? width : .55,48)
      }else if(kind==='yard'||kind==='range'){
        box(x,z,d.x-.25,d.z-.25)
        // Allow a final sidestep from the central entrance to either dummy.
        if(kind==='yard')for(const side of [-dummyX,dummyX]){
          const p=localPoint(b,side,stanceZ)
          box(p.x,p.z,.45,.45,12)
        }
        for(let v=kind==='range'?firingZ:stanceZ;v<footprint(kind).z+.5;v+=.5){
          const p=localPoint(b,0,v)
          box(p.x,p.z,.55,.55,12)
        }
      }else {
        // Keep the half-cell gap between neighbouring fields traversable.
        const inset=kind==='farm' ? .249 : .35
        box(x,z,d.x-inset,d.z-inset)
      }
    }
    // Apply walls last so a dock or training path cannot punch a gap.
    // Inherited estates use the same openings as their rendered base yard.
    for(const b of buildings)if(b.kind==='wall' && !b.extension && b.progress===1)circuit(b)
    closeCliffs()
  }

  function nearest(n:number){
    if(ground[n])return n
    const x=n%side,z=Math.floor(n/side)
    for(let r=1;r<=24;r++){
      let best=-1,score=Infinity
      for(let i=-r;i<=r;i++)for(const s of [-1,1]){
        for(const k of [n+i+s*r*side,n+s*r+i*side]){
          if(!ground[k] || Math.abs(k%side-x)>r || Math.abs(Math.floor(k/side)-z)>r)continue
          const distance=estimate(n,k)+ground[k]*.3
          if(distance<score){best=k;score=distance}
        }
      }
      if(best>=0)return best
    }
    return -1
  }
  function find(start:number,end:number){
    // A* with integer cost buckets. Keep ties deterministic, prefer
    // continuing along the current heading and disallow corner cutting.
    const queue:number[][]=[]
    // The heuristic must remain a lower bound even on the cheapest paving.
    const first=estimate(start,end,minWeight)
    queue[first]=[start]
    cost.fill(0x7fffffff)
    cost[start]=0
    parent[start]=-1
    for(let priority=first;priority<queue.length;priority++){
      const nodes=queue[priority]
      if(!nodes)continue
      for(const n of nodes){
        if(cost[n]+estimate(n,end,minWeight)!==priority)continue
        if(n===end){
          const result:Point[]=[]
          let next=-1
          for(let k=n;k!==start;k=parent[k]){
            if(next<0||next-k!==k-parent[k])result.push(point(k))
            next=k
          }
          return result.reverse()
        }
        for(const delta of steps){
          const k=n+delta
          if(!ground[k]||Math.abs(k%side-n%side)>1)continue
          const diagonal=Math.abs(delta)!==1&&Math.abs(delta)!==side
          if(diagonal){
            const row=Math.sign(delta)*side
            if(!ground[n+row]||!ground[k-row])continue
          }
          const turn=parent[n]!==-1&&n-parent[n]!==delta
          // A cut lane is easier than scrambling across a steep bank.
          const weight=ground[k]+(relief && ground[k]>14?Math.round(Math.abs(relief[k]-relief[n])*32):0)
          const score=cost[n]+(diagonal?Math.round(weight*1.4):weight)+(turn?3:0)
          if(score>=cost[k])continue
          parent[k]=n
          cost[k]=score
          const slot=score+estimate(k,end,minWeight)
          ;(queue[slot]??=[]).push(k)
        }
      }
    }
    return []
  }
  function prepare(){
    // Completing a foundation changes work destinations, but its footprint
    // and access paths already exist. Retain the grid and path cache.
    const stamp=version(true)
    if(built!==stamp){rebuild();built=stamp}
  }
  function route(from:Point,to:Point,detour?:Point[],beyond=mode!=='village'):Point[]{
    prepare()
    const a=index(from),b=index(to)
    const start=nearest(a),end=nearest(b)
    if(start<0||end<0)return []
    // The outermost pair exceeds signed 32 bits. Keep the full numeric key.
    const key=start*total+end
    let path=cache.get(key)
    if(detour?.length){
      // A stationary guard or an occupied assembly point can obstruct a
      // narrow lane. Find a detour only when a walker actually stalls.
      // Keep the normal route cache independent of moving people.
      const restore=new Map<number,number>()
      for(const p of detour){
        const n=index(p)
        for(const k of [n,n-1,n+1,n-side,n+side]){
          if(k===start||k===end||!ground[k]||Math.abs(k%side-n%side)>1||restore.has(k))continue
          restore.set(k,ground[k])
          ground[k]=900
        }
      }
      path=find(start,end)
      for(const [n,value] of restore)ground[n]=value
    }
    if(!path){
      path=find(start,end)
      if(cache.size>=512)cache.clear()
      cache.set(key,path)
    }
    if(start!==end&&!path.length)return []
    const result=path.slice()
    if(start!==a || beyond && (Math.abs(from.x)>routeRadius||Math.abs(from.z)>routeRadius))result.unshift(point(start))
    const target=b===end&&Math.abs(to.x)<=routeRadius&&Math.abs(to.z)<=routeRadius?{x:to.x,z:to.z}:point(end)
    if(start===end)result.push(target)
    else result[result.length-1]=target
    if(beyond && (Math.abs(to.x)>routeRadius||Math.abs(to.z)>routeRadius))result.push(to)
    return result
  }
  // Local foot traffic can step sideways on the same grid as the route.
  route.prepare=prepare
  route.clear=(x:number,z:number)=>ground[cell(z)*side+cell(x)]>0
  route.rideable=(x:number,z:number)=>Math.max(Math.abs(x),Math.abs(z))<=routeRadius &&
    route.clear(x,z) && ground[cell(z)*side+cell(x)]<trunkCost
  route.version=version
  return route
}
