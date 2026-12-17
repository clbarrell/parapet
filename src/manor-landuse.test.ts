import {test} from 'node:test'
import {equal,deepEqual,ok} from 'node:assert/strict'
import {makeScenario,originalScenario} from './manor-scenario.ts'
import {landUse,siteYield} from './manor-landuse.ts'
import {createManor,footprint} from './manor-sim.ts'

test('soil and rock surveys reproduce from a seed and leave older estates at base yield',()=>{
  const s=makeScenario(9182,{estate:'woodland',landscape:'valley',stage:'manor'})
  const at={x:14,z:12}
  deepEqual(landUse(s)!(at.x,at.z),landUse({...s})!(at.x,at.z))
  for(const kind of ['farm','quarry'] as const){
    equal(siteYield(originalScenario,kind,at,footprint(kind)),1)
    equal(siteYield({...s,legacyRelief:true},kind,at,footprint(kind)),1)
    const m=createManor(s),rates:number[]=[]
    for(let x=-24;x<=24;x+=2)for(let z=-24;z<=24;z+=2){
      if(!m.canPlace(kind,{x,z}))rates.push(siteYield(s,kind,{x,z},footprint(kind)))
    }
    ok(Math.max(...rates)-Math.min(...rates)>.05)
  }
})

test('workers accrue the same site-adjusted output shown in the forecast',()=>{
  const s=makeScenario(9182,{estate:'woodland',landscape:'valley',stage:'stronghold',threat:'quiet'})
  const m=createManor(s)
  const {stone,food}=m.rates
  const production=food+m.people.length*1.3+m.fodder
  m.update(.1)
  const batches=(job:string)=>m.people.filter(p=>p.job===job).reduce((n,p)=>n+(p.batch??0),0)*600
  ok(stone>0&&Math.abs(batches('stone')-stone)<1e-6)
  ok(Math.abs(batches('farm')-production)<1e-6)
})
