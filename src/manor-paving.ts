import {hitsCliff} from './manor-barriers.ts'
import {routeRadius} from './manor-bounds.ts'
import {type connections,pavedStreets,pavingPoints,type Spur} from './manor-paths.ts'
import type {manorRoads} from './manor-roads.ts'
import type {Scenario} from './manor-scenario.ts'
import type {Building,Point} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'

type Roads=ReturnType<typeof manorRoads>
type Paths=ReturnType<typeof connections>
export type Paving={level:number,goal:number,elapsed:number}
export const pavingInterval=20
const maxLevel=8
const frontages=new Set(['cottage','market','chapel','square','store','keep'])

export function validPaving(p:Paving){
  return Number.isInteger(p.level)&&Number.isInteger(p.goal)&&p.level>=0&&p.goal>=p.level&&p.goal<=maxLevel&&
    Number.isFinite(p.elapsed)&&p.elapsed>=0&&p.elapsed<pavingInterval
}

// A reserve demonstrates that the town has masons. They use offcuts, so
// paving never competes with an order to repair a gate or finish a keep.
export function pavingGoal(lots:Building[],stone:number,established=false){
  let homes=0,storeys=0,spans=0,square=false,keep=false,gate=false
  for(const b of lots){
    if(b.progress!==1)continue
    switch(b.kind){
      case 'cottage':homes++;if(b.upper)storeys++;break
      case 'square':square=true;break
      case 'keep':keep=true;break
      case 'gatehouse':gate=true;break
      case 'wall':
        for(const line of [b.enclosure,...b.dividers??[]]){
          spans+=(line?.stoneEdges?.length??0)+(line?.towerEdges?.length??0)
        }
        break
    }
  }
  const surplus=stone>=60||(stone>=30&&homes>=8)
  if(!established&&!square&&!keep&&!gate&&!spans&&!surplus)return 0
  const neighbourhoods=Math.floor(Math.max(0,homes+storeys-6)/3)
  return Math.min(maxLevel,2+neighbourhoods+Number(keep)+Number(square)+Number(spans>=3))
}

// Flood only existing street centrelines from the hall through the green.
// Trace inhabited frontages back to that spine. This leaves roads to the
// forest and empty stretches beyond the last house as dirt, even late on.
export function civicPaving(scenario:Scenario,paths:Paths,roads:Roads,lanes:Spur[],level:number){
  const {river,side}=geography(scenario)
  const mid=routeRadius*2,stride=mid*2+1
  const cell=(p:Point)=>(Math.round(p.z*2)+mid)*stride+Math.round(p.x*2)+mid
  const adjacent=[1,-1,stride,-stride,stride+1,stride-1,1-stride,-1-stride]
  const parent=new Int32Array(stride*stride).fill(-1)
  const depth=new Uint16Array(parent.length)
  const paved=new Uint8Array(parent.length)
  const queue:number[]=[]
  const lines:{points:Point[],radius:number}[]=[
    ...roads.map(({line,width},i)=>({points:line,radius:Math.max(.88,width*(i===0?.48:.42))})),
    ...lanes,
  ]
  const dry=(p:Point)=>Math.abs(p.x)<routeRadius-1&&Math.abs(p.z)<routeRadius-1&&
    side*(river(p.z)-p.x)>=4.1&&!hitsCliff(scenario,p,{x:.3,z:.3})
  for(const [i,{points}] of lines.entries())for(const p of points){
    if(!dry(p))continue
    const n=cell(p)
    if(parent[n]===-1)parent[n]=0
    if(i===0&&p.z>=-7.3&&p.z<=8&&!paved[n]){
      parent[n]=n
      paved[n]=1
      queue.push(n)
    }
  }
  for(let i=0;i<queue.length;i++){
    const n=queue[i]
    for(const d of adjacent)if(parent[n+d]===0){
      parent[n+d]=n
      depth[n+d]=depth[n]+1
      queue.push(n+d)
    }
  }
  // One course extends the street about seven units. A far frontage can
  // draw the road towards it, but never starts a second island of cobbles.
  const reach=14*(level-1)
  for(const [b,path] of paths){
    if(b.progress!==1||!frontages.has(b.kind))continue
    const endCell=cell(path.points.at(-1)!)
    let end=[endCell,...adjacent.map(d=>endCell+d)].find(n=>parent[n]>0)
    while(end&&!paved[end]){
      if(depth[end]<=reach)paved[end]=1
      end=parent[end]
    }
  }
  // Render the original curves, not the half-unit search grid. A little
  // overlap hides sampling differences at junctions and diagonal bends.
  function covers(p:Point){
    const n=cell(p)
    return (!!paved[n]||adjacent.some(d=>paved[n+d]))&&dry(p)
  }
  const spurs:Spur[]=[]
  for(const {points,radius} of lines){
    let run:Point[]=[]
    function finish(){
      if(run.length>1)spurs.push({points:run,radius,started:false,street:true,paved:true,civic:true})
      run=[]
    }
    for(const p of points){
      if(covers(p))run.push(p)
      else if(run.length)finish()
    }
    if(run.length)finish()
  }
  return {spurs,covers}
}

// Rendering and pathfinding consume the same surfaces. Only short walks
// touching the finished street get stone steps. Honour old paid frontages.
export function surfacedPaths(paths:Paths,roads:Roads,lanes:Spur[],town?:ReturnType<typeof civicPaving>){
  const result=[...lanes,...pavedStreets(paths.values(),roads),...town?.spurs??[]]
  for(const [lot,path] of paths){
    const link=town&&!path.started&&frontages.has(lot.kind)&&town.covers(path.points.at(-1)!)
      &&pavingPoints(path,lot.kind==='cottage'?6:12)===path.points
    result.push(link?{...path,paved:true,street:true}:path)
  }
  return result
}
