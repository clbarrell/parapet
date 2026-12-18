import {baseYard} from './manor-extension.ts'
import {wardGraph} from './manor-layers.ts'
import {refuges} from './manor-refuge.ts'
import {createRoutes} from './manor-routes.ts'
import type {Building,Manor,Point} from './manor-sim.ts'

export type KeepPlan={site:Point;replace:boolean}

export function keepProtection(sim:Manor,site:Point){
  const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1)
  if(!wall)return {secure:false,text:'Open ground · Enclose for charter'}
  const graph=wardGraph(wall)
  const ward=graph.wards[graph.at(site)]
  if(!ward)return {secure:false,text:'Outside walls · Extend for charter'}
  if(!ward.secure)return {secure:false,text:'Exposed yard · Repair the perimeter'}
  const stone=sim.buildings.some(b=>b.kind==='gatehouse'&&b.progress===1&&b.hp>0)||
    [baseYard(wall),...wall.dividers??[]].some(line=>line.stoneEdges?.length||line.towerEdges?.length)
  const goal=wall.hp<=0?'Repair outer wall for charter':stone?'Charter on completion':'Charter needs stone defences'
  return {secure:true,text:'Protected yard · '+goal}
}

// Only evaluate a pinned site. Reuse the same clearances and approach grid
// as a real recall without modifying reservations, roads or the build queue.
export function keepForecast(sim:Manor){
  let last='',result={now:0,during:0,after:0}
  const total=(sites:{capacity:number}[])=>sites.reduce((sum,r)=>sum+r.capacity,0)
  return ({site,replace}:KeepPlan)=>{
    const key=[site.x,site.z,replace,sim.streets.version,...sim.buildings.map(b=>[b.id,b.progress===1,b.hp>0,b.dividers?.length,b.dividers?.map(d=>(d.hp??100)>0)].join(':'))].join('/')
    if(last===key)return result
    const capacity=(progress:number)=>{
      const plots=sim.buildings.filter(b=>!(progress&&replace&&b.kind==='hall'))
      const keep:Building={kind:'keep',id:'forecast',hp:100,progress,repairing:false,x:site.x,z:site.z}
      plots.push(keep)
      const route=createRoutes(sim.scenario,plots,'village',sim.streets)
      route.prepare()
      return total(refuges(plots,route.clear))
    }
    result={now:total(sim.refuges),during:capacity(0),after:capacity(1)}
    last=key
    return result
  }
}
