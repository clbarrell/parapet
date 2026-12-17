import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {barriers,cliffFrame,cliffSide,cliffSamples,hitsCliff,rimZ} from './manor-barriers.ts'
import {makeScenario,originalScenario} from './manor-scenario.ts'
import {cliffYard,survey} from './manor-enclosure.ts'
import {createRoutes} from './manor-routes.ts'
import {createSurface} from './manor-surface.ts'
import {createManor,footprint} from './manor-sim.ts'
import {manorRoads} from './manor-roads.ts'
import {woodlandLayout} from './manor-woodland.ts'

test('crowded inherited castles have room for a training yard clear of the scarp',()=>{
  for(const seed of [546,293,315,318,642,913]){
    const s=makeScenario(seed,{landscape:seed===546?'hill':'valley',stage:'castle'})
    const m=createManor(s)
    ok(m.buildings.some(b=>b.kind==='yard'))
    for(const b of m.buildings)if(b.kind!=='wall')equal(hitsCliff(s,b,footprint(b.kind,b.turns)),false)
  }
})

test('only modern highland scenarios supply a repeatable, continuous cliff rim',()=>{
  deepEqual(barriers(originalScenario),[])
  deepEqual(barriers(makeScenario(22,{landscape:'forest'})),[])
  for(const landscape of ['hill','valley']){
    for(const seed of [2,7,9182,42033]){
      const s=makeScenario(seed,{landscape,stage:'fort',estate:'woodland'})
      deepEqual(barriers({...s,legacyRelief:true}),[])
      const [edge]=barriers(s),{points:rim,local}=cliffFrame(edge)
      deepEqual(barriers({...s})[0],edge)
      for(const tree of woodlandLayout(s).grove){
        const {x,z}=local(tree.x,tree.z)
        if(x>=rim[0].x&&x<=rim.at(-1).x)ok(Math.abs(z-rimZ(rim,x))>=3.5)
      }
      const m=createManor(s),surface=createSurface(s,m.buildings)
      for(const b of m.buildings)if(b.kind!=='wall')equal(hitsCliff(s,b,footprint(b.kind,b.turns)),false)
      for(const {line} of manorRoads(s)){
        ok(!line.some(p=>hitsCliff(s,p,{x:.5,z:.5})))
      }
      for(let x=rim[0].x;x<=rim[rim.length-1].x;x+=.25){
        const z=rimZ(rim,x),lip=local(x,z),base=local(x,z-1.65)
        ok(surface.height(lip.x,lip.z)-surface.height(base.x,base.z)>2)
        ok(hitsCliff(s,lip,{x:.01,z:.01}))
      }
      surface.geometry.dispose()
    }
  }
})

test('scarps change sides with the seed, leaving riverbanks and previous saves clear',()=>{
  const sides=new Set()
  for(let seed=1;seed<=40;seed++){
    const s=makeScenario(seed,{estate:'woodland',landscape:'hill',water:'dry'})
    const [edge]=barriers(s)
    sides.add(cliffSide(edge))
    ok(cliffSamples(edge).every(p=>hitsCliff(s,p,{x:.1,z:.1})))
    equal(cliffSide(barriers({...s,legacyBanks:true})[0]),'north')
    for(const water of ['west','east'])ok(cliffSide(barriers({...s,water})[0])!==water)
  }
  deepEqual(sides,new Set(['west','north','east']))
})

test('a lateral cliff yard wraps the hall and blocks approach from the low side',()=>{
  for(const seed of [4,5]){
    const s=makeScenario(seed,{estate:'woodland',landscape:'hill',stage:'manor',water:'dry'})
    const [rim]=barriers(s),m=createManor(s)
    equal(cliffSide(rim),seed===4?'west':'east')
    const {plan,error}=survey(s,m.buildings,cliffYard(s,m.buildings)!)
    equal(error,undefined)
    ok(plan.natural?.length)
    const route=createRoutes(s,[],'sealed')
    const from={x:seed===4?-31:31,z:-15}
    const path=route(from,{x:0,z:-10})
    const zs=rim.map(p=>p.z)
    ok(path.some(p=>p.z<Math.min(...zs)||p.z>Math.max(...zs)))
  }
})
