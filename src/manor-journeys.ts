import type {Job,Person,Point} from './manor-sim.ts'

// Only loaded walks and the run for shelter have well-defined endpoints.
// Keep the last of each, not an ever-growing log or a copy of the nav mesh.
export type WalkRecord={
  job:Job; from:string; to:string; seconds:number; previous?:number; refugeName?:string
  trace:Point[]; traffic:number; queued:number; hotspot?:Delay
}
type Delay=Point & {seconds:number}
export type WalkInProgress=WalkRecord & {delays:Delay[]}
const position=(p:Point)=>({x:Math.round(p.x*100)/100,z:Math.round(p.z*100)/100})
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

export function startWalk(p:Person,from:string,to:string){
  p.trip={job:p.job,from,to,seconds:0,trace:[position(p)],traffic:0,queued:0,delays:[]}
}

function trace(walk:WalkInProgress,p:Person,arrived:boolean){
  const points=walk.trace
  if(!arrived&&distance(points.at(-1)!,p)<.5)return
  // Simplify straight stretches without cutting corners at junctions.
  const a=points.at(-2),b=points.at(-1)!
  if(a&&distance(a,b)+distance(b,p)-distance(a,p)<.003)points.pop()
  if(points.length===192)walk.trace=points.filter((_,i)=>i%2===0)
  walk.trace.push(position(p))
}

// Compare a step with where it ended after contacts were resolved. Only
// count time yielding to another walker. Slow terrain, loading and work
// aren't queues, and time in traffic isn't an estimate of time lost.
export function watchWalks(){
  const steps:{p:Person,x:number,z:number,dx:number,dz:number,dt:number,passing:boolean}[]=[]
  function step(p:Person,x:number,z:number,dt:number,passing:boolean,arrived:boolean){
    const walk=p.trip
    if(!walk)return // e.g. a save made mid-delivery before walk records
    walk.seconds+=dt
    if(!arrived){
      steps.push({p,x,z,dx:p.x-x,dz:p.z-z,dt,passing})
      return
    }
    trace(walk,p,true)
    const {delays,...record}=walk
    if(p.activity==='sheltering')p.lastEscape=record
    else{
      const prev=p.lastDelivery
      if(prev&&prev.job===walk.job&&prev.from===walk.from&&prev.to===walk.to)record.previous=prev.seconds
      p.lastDelivery=record
    }
    p.trip=undefined
  }
  function afterContacts(){
    for(const {p,x,z,dx,dz,dt,passing} of steps){
      const walk=p.trip
      if(!walk)continue
      trace(walk,p,false)
      const length2=dx*dx+dz*dz
      const progress=length2>1e-10?((p.x-x)*dx+(p.z-z)*dz)/length2:1
      if(!passing&&progress>=.8)continue
      walk.traffic+=dt
      if(progress<.25)walk.queued+=dt
      let slow=walk.delays.find(at=>distance(at,p)<2)
      if(!slow){
        if(walk.delays.length>=32)walk.delays.sort((a,b)=>b.seconds-a.seconds).pop()
        slow={...position(p),seconds:0}
        walk.delays.push(slow)
      }
      slow.seconds+=dt
      if(!walk.hotspot||slow.seconds>walk.hotspot.seconds)walk.hotspot=slow
    }
    steps.length=0
  }
  return {step,afterContacts}
}
