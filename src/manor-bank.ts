import {manorRadius} from './manor-bounds.ts'
import {survey,type Stake} from './manor-enclosure.ts'
import type {Scenario} from './manor-scenario.ts'
import type {Building} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'

const cache=new WeakMap<Scenario,Stake[][]>()

// Two continuous reaches, with a six-unit opening for the bridge road.
// Follow the bank at roughly two-unit intervals to hold ties on dry land.
export function banks(s?:Scenario):Stake[][]{
  if(!s||s.original||s.legacyLand||s.legacyRelief||s.legacyBanks)return []
  const known=cache.get(s)
  if(known)return known
  const {river,side,hasRiver,bridgeZ}=geography(s)
  function reach(start:number,end:number){
    const steps=Math.round((end-start)/2)
    return Array.from({length:steps+1},(_,i)=>{
      const z=start+(end-start)*i/steps
      return {x:river(z)-side*3.35,z}
    })
  }
  // Keep the original sample points for ties in existing saves.
  const result=hasRiver?[
    [...reach(-manorRadius,-30).slice(0,-1),...reach(-30,bridgeZ-3)],
    [...reach(bridgeZ+3,30),...reach(30,manorRadius).slice(1)]
  ]:[]
  cache.set(s,result)
  return result
}

// Extend the hall's familiar northern and southern walls to the water.
// Try compact spans before widening around a riverside cottage or worksite.
export function bankYard(s:Scenario,buildings:Building[]=[]):Stake[]|undefined{
  const [rim]=banks(s)
  if(!rim)return
  const side=Math.sign(rim[0].x)
  const closest=(z:number)=>rim.reduce((best,p)=>Math.abs(p.z-z)<Math.abs(best.z-z)?p:best)
  const x=-side*10
  for(const north of [-16,-18,-20,-14,-22]){
    for(const south of [-3,-1,-5,-7]){
      const a=closest(north),b=closest(south)
      const points=[{...a},{x,z:north},{x,z:-3},{...b}]
      if(!survey(s,buildings,points).error)return points
    }
  }
  // If a riverside plot blocks the line, follow the existing hall
  // clearing first, then angle both shoulders out around the obstruction.
  for(const north of [-16,-14,-12,-18,-20,-22]){
    for(const south of [-3,-5,-7,-1,-9,-11]){
      const a=closest(north),b=closest(south)
      if(b.z-a.z<5||Math.min(Math.abs(a.x),Math.abs(b.x))<12.5)continue
      const points=[{...a},{x:-x,z:-16},{x,z:-16},{x,z:-3},{x:-x,z:-3},...(south< -7?[{x:-x,z:south}]:[]),{...b}]
      if(!survey(s,buildings,points).error)return points
    }
  }
}
