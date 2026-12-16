import {test} from 'node:test'
import {deepEqual,equal,notDeepEqual,ok} from 'node:assert/strict'
import {createManor,footprint} from './manor-sim.ts'
import {makeScenario,landscapes,scenarioQuery,scenarioFromQuery} from './manor-scenario.ts'
import {geography,river} from './manor-terrain.ts'
import {createSurface} from './manor-surface.ts'
import {villageLayout} from './manor-layout.ts'
import {manorRoads,mainRoadX} from './manor-roads.ts'
import {woodlandLayout,felledTrees} from './manor-woodland.ts'

const start=(landscape:string,seed=9182)=>makeScenario(seed,{landscape,estate:'crossing',stage:'fort',threat:'quiet'})
test('each landscape has its own repeatable roads, river and village, including within a seed',()=>{
  const patterns=new Set()
  for(const {id} of landscapes){
    function survey(seed:number){
      const s=start(id,seed),m=createManor(s)
      const {river,bridgeZ,side}=geography(s)
      const centre=river(bridgeZ)
      ok(manorRoads(s)[side===1?1:2].line.some(p=>Math.hypot(p.x-centre,p.z-bridgeZ)<.18))
      const layout=villageLayout(s)
      for(const b of m.buildings){
        if(['wall','hall','store','keep','gatehouse'].includes(b.kind))continue
        const d=footprint(b.kind,b.turns)
        ok(!layout.onRoad(b,d))
        if(b.kind==='dock')equal(b.x,river(b.z)-3*side)
        else ok((river(b.z)-b.x)*side>d.x+3)
      }
      return {river:[bridgeZ,centre,river(20)],street:mainRoadX(s,21),
        homes:m.buildings.filter(b=>b.kind==='cottage').map(b=>[Math.round(b.x),Math.round(b.z)])}
    }
    const a=survey(9182),b=survey(40293)
    deepEqual(a,survey(9182))
    notDeepEqual(a.river,b.river)
    notDeepEqual(a.homes,b.homes)
    notDeepEqual(a.street,b.street)
    patterns.add(JSON.stringify(a.homes))
  }
  equal(patterns.size,landscapes.length)
})

test('village relief extends beyond the hall, with level pads and a pass through the valley',()=>{
  const hill=geography(start('hill')),valley=geography(start('valley'))
  ok(hill.height(0,-10)>hill.height(0,25)+5)
  ok(hill.height(-9,4)>hill.height(-9,23)+2)
  ok(valley.height(-29,-10)>valley.height(0,-10)+5)
  ok(valley.height(-29,6)<valley.height(-29,-10))
  for(const {id} of landscapes){
    const s=start(id),m=createManor(s)
    const ground=createSurface(s,m.buildings)
    ok(ground.height(ground.river(ground.bridgeZ),ground.bridgeZ)<-.5)
    for(const b of m.buildings){
      const d=footprint(b.kind,b.turns)
      if(b.kind==='dock')continue
      for(const sign of [-1,1])ok(Math.abs(ground.height(b.x,b.z)-ground.height(b.x+sign*d.x*.8,b.z+sign*d.z*.8))<.03,b.id)
    }
    ground.geometry.dispose()
  }
})

test('timber deliveries extend the forest clearing and a save preserves the cut trees',()=>{
  const s=start('forest'),m=createManor(s)
  const trees=woodlandLayout(s).grove.map(({x,z}):[number,number]=>[x,z])
  const cleared=(manor:typeof m)=>felledTrees(trees,manor.buildings.find(b=>b.kind==='wood'))
  equal(cleared(m).size,0)
  m.update(130)
  ok(cleared(m).size>0)
  const restored=createManor(s)
  restored.restore(JSON.parse(JSON.stringify(m.snapshot())))
  deepEqual(cleared(m),cleared(restored))
  for(const game of [m,restored])game.update(20)
  deepEqual(cleared(m),cleared(restored))
})

test('pre-landscape saves keep the previous river and bridge',()=>{
  for(const {id} of landscapes){
    const legacy=geography({...start(id),legacyLand:true})
    equal(legacy.bridgeZ,6)
    equal(legacy.river(13),river(13,id))
  }
})

test('an inland estate can draw either bank or dry ground and replay every override',()=>{
  const estate='woodland',landscape='hill'
  const draws=new Set<number>()
  for(let seed=0;seed<100;seed++){
    const land=geography(makeScenario(seed,{estate,landscape}))
    draws.add(land.hasRiver?land.side:0)
  }
  deepEqual(draws,new Set([-1,0,1]))
  for(const water of ['dry','west','east']){
    const s=makeScenario(9182,{estate,landscape,water})
    deepEqual(scenarioFromQuery(new URLSearchParams(scenarioQuery(s))),s)
    const land=geography(s),m=createManor(s)
    if(water==='dry'){
      equal(land.hasRiver,false)
      ok(m.lock('dock'))
      ok(m.build('dock'))
      equal(m.queue.length,0)
      ok(m.jobLock(m.people[0].id,'fish'))
    }else{
      const side=water==='west'?-1:1
      const pier=m.snapSite('dock',{x:0,z:15})
      equal(pier.x,land.river(15)-side*3)
      equal(pier.turns??0,side===1?0:2)
      equal(Math.sign(land.river(15)),side)
    }
  }
})

test('river-dependent starts and older eastern saves retain water',()=>{
  for(const options of [{estate:'crossing',landscape:'hill'},{estate:'woodland',landscape:'bend'}]){
    const s=makeScenario(9182,{...options,water:'dry'})
    equal(s.water,undefined)
    equal(geography(s).hasRiver,true)
  }
  const old=geography({...makeScenario(9182,{estate:'woodland',landscape:'hill'}),legacyRiver:true})
  ok(old.hasRiver && old.river(old.bridgeZ)>0)
})

test('overlapping timber crews clear distinct trees',()=>{
  const a={x:-5,z:0,loads:2},b={x:5,z:0,loads:2}
  const felled=felledTrees([[0,0],[0,2],[0,4]],a,b)
  deepEqual(felled,new Set(['0,0','0,2']))
})
