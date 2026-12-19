import {baseYard} from './manor-extension.ts'
import type {WalkRecord} from './manor-journeys.ts'
import type {Building,Manor,Person,Point} from './manor-sim.ts'

export type Landmark={at:Point;label:string;site?:Building;trace?:Point[];traffic?:boolean;caption?:string;refugeId?:string}
export const duration=(n:number)=>(n<.05?'<0.1':n.toFixed(1))+'s'

// Look up live addresses. A ward may have been renamed or lost since
// yesterday's escape. Its old track still ends at the actual arrival point.
export function neighbourhood(sim:Manor,p:Person,name:(b:Building)=>string){
  const pins:Record<string,Landmark|undefined>={}
  const find=(id:string)=>sim.buildings.find(b=>b.id===id)
  const home=find(p.homeId)
  if(home)pins.home={site:home,at:home,label:name(home)}
  if(p.job==='guard')return {pins}
  const work=sim.workLocation(p)
  if(work)pins.work={site:work.site?.kind==='wall'?undefined:work.site,at:work.at,label:work.site?name(work.site):'Crossroads'}
  const {place:refuge,reason}=sim.refugeFor(p)
  if(refuge)pins.refuge={at:refuge.at,label:refuge.name,site:find(refuge.id),refugeId:refuge.id}

  function endpoint(id:string){
    if(id==='crossroads')return 'Crossroads'
    const site=find(id)
    if(!site)return 'Work site'
    return site.kind==='store'?'Stores':site.kind==='square'?'Square':name(site)
  }
  function landmark(point:Point){
    const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1&&!b.extension&&!b.masonry)
    const gap=(q:Point)=>Math.hypot(q.x-point.x,q.z-point.z)
    if(wall&&[baseYard(wall),...wall.dividers??[]].some(line=>line.gates.some(g=>gap(g)<2.4)))return 'Gate'
    let nearest:Building|undefined
    for(const b of sim.buildings){
      if(b.kind==='wall'||gap(b)>4.5)continue
      if(!nearest||gap(b)<gap(nearest))nearest=b
    }
    return nearest?name(nearest):'Busiest spot'
  }
  function record(key:string,walk:WalkRecord,route:string){
    const {trace,hotspot}=walk
    pins[key]={at:trace.at(-1)!,trace,label:route,caption:(key==='delivery'?'Last delivery':'Last refuge')+' · '+route}
    if(hotspot&&walk.traffic>=.5){
      const label=landmark(hotspot)
      pins[key+'Traffic']={at:hotspot,label,trace,traffic:true,caption:label+' · '+duration(hotspot.seconds)+' here'}
    }
  }
  const delivery=p.lastDelivery
  if(delivery)record('delivery',delivery,endpoint(delivery.from)+' → '+endpoint(delivery.to))
  if(p.lastEscape)record('escape',p.lastEscape,p.lastEscape.refugeName??'Shelter')
  return {pins,reason}
}
