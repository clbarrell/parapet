import {test} from 'node:test'
import {equal,ok,deepEqual,match} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {baseYard} from './manor-extension.ts'
import {partHP,setPartHP,wallParts} from './manor-wall-parts.ts'

const scenario=makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'})
function start(){
  const m=createManor(scenario)
  Object.assign(m.resources,{timber:900,stone:900,gold:900,food:900})
  m.snapshot().upcoming.at=2700
  return m
}
test('commissioning masonry reserves only the quoted materials and refunds waiting work',()=>{
  const m=start()
  const q=m.masonryQuote(undefined,'edge-0','stone')
  ok(q.stone>m.masonryQuote(undefined,'edge-1','stone').stone)
  equal(m.upgradeWall(undefined,'edge-0','stone'),undefined)
  for(const k of ['timber','stone','gold'] as const)equal(m.resources[k],900-q[k])
  ok(m.upgradeWall(undefined,'edge-0','stone'))
  ok(m.extensionLock())
  const paid={...m.resources}
  equal(m.upgradeWall(undefined,'edge-2','tower'),undefined)
  equal(wallParts(m.queue[1]).length,0)
  equal(m.cancel(m.queue[1].id),undefined)
  deepEqual(m.resources,paid)
  m.update(.1)
  equal(m.queue[0].progress,0)
  m.update(28)
  ok(m.queue[0].progress>0&&m.queue[0].progress<1)
  equal(m.masonryAt(undefined,'edge-0').stone,false)
  const loaded=createManor(scenario)
  loaded.restore(JSON.parse(JSON.stringify(m.snapshot())))
  loaded.update(180)
  equal(loaded.queue.length,0)
  equal(loaded.masonryAt(undefined,'edge-0').stone,true)
  equal(loaded.masonryAt(undefined,'edge-1').stone,false)
  equal(loaded.buildings.filter(b=>b.kind==='wall').length,1)
})
test('reject gates, missing spans, cliffs, crowded tower sites, damage and insufficient stone',()=>{
  const m=start(),wall=m.buildings.find(b=>b.kind==='wall')!
  wall.enclosure={...baseYard(wall),natural:[0]}
  for(const part of ['gate-0','edge-0','edge-9','edge-01'])ok(m.upgradeWall(undefined,part,'stone'))
  ok(m.upgradeWall(0,'edge-1','tower'))
  ok(m.upgradeWall(undefined,'edge-1','tower'))
  setPartHP(wall,undefined,'edge-2',30)
  match(m.upgradeWall(undefined,'edge-2','stone')!,/Repair/)
  m.resources.stone=0
  match(m.upgradeWall(undefined,'edge-3','stone')!,/stone/)
  equal(m.queue.length,0)
})
test('a tower on timber survives expansion and the inner walk can be upgraded independently',()=>{
  const m=start(),wall=m.buildings.find(b=>b.kind==='wall')!
  equal(m.upgradeWall(undefined,'edge-2','tower'),undefined)
  m.update(140)
  deepEqual(m.masonryAt(undefined,'edge-2'),{stone:false,tower:true})
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(220)
  equal(m.masonryAt(0,'edge-0').tower,true)
  const outer=wall.enclosure
  equal(m.upgradeWall(0,'edge-0','stone'),undefined)
  ok(m.dividerLock(0))
  setPartHP(wall,0,'edge-0',54)
  m.update(200)
  equal(m.queue.length,0)
  ok(outer!==wall.enclosure)
  deepEqual(m.masonryAt(0,'edge-0'),{stone:true,tower:true})
  equal(partHP(wall,0,'edge-0'),54)
  equal(m.masonryAt(undefined,'edge-0').stone,false)
})

test('corner towers reserve both approaches and hold their exact position across saves',()=>{
  const m=start(),corner={x:-10,z:-3}
  equal(m.upgradeWall(undefined,'edge-2','tower',corner),undefined)
  match(m.upgradeWall(undefined,'edge-3','tower',corner)!,/another tower/)
  const loaded=createManor(scenario)
  loaded.restore(JSON.parse(JSON.stringify(m.snapshot())))
  deepEqual(loaded.queue[0].masonry?.at,corner)
  loaded.update(170)
  deepEqual(loaded.buildings.find(b=>b.kind==='wall')!.enclosure?.towerSites,[{edge:2,...corner}])
  const archers=loaded.people.filter(p=>p.archer)
  for(const p of archers)p.practice.archer=1
  loaded.order(archers.map(p=>p.id),'shelter')
  loaded.update(20)
  const guard=archers.find(p=>p.wallHeight===4.6)!
  ok(Math.hypot(guard.x-corner.x,guard.z-corner.z)<1)
})

test('tower siting accepts a custom point and rejects gates and off-wall positions without charging',()=>{
  const m=start(),before={...m.resources}
  for(const at of [{x:0,z:-3},{x:5,z:-4},{x:12,z:-3},{x:NaN,z:-3}]){
    ok(m.upgradeWall(undefined,'edge-2','tower',at))
  }
  deepEqual(m.resources,before)
  equal(m.upgradeWall(undefined,'edge-0','tower',{x:3,z:-16}),undefined)
  m.update(160)
  deepEqual(m.buildings.find(b=>b.kind==='wall')!.enclosure?.towerSites,[{edge:0,x:3,z:-16}])
})

test('stone walls require stone, while the gate on the same span still uses timber',()=>{
  const m=start(),wall=m.buildings.find(b=>b.kind==='wall')!
  wall.enclosure={...baseYard(wall),stoneEdges:[2]}
  setPartHP(wall,undefined,'edge-2',30)
  setPartHP(wall,undefined,'gate-0',50)
  deepEqual(m.repairMaterials(wall.id),{timber:0,stone:11})
  deepEqual(m.repairMaterials(wall.id,undefined,'gate-0'),{timber:8,stone:0})
  m.resources.stone=0
  match(m.repair(wall.id)!,/stone/)
  equal(m.resources.timber,900)
  equal(m.queue.length,0)
  m.resources.stone=11
  m.resources.timber=0
  equal(m.repair(wall.id),undefined)
  equal(m.resources.stone,0)
  m.update(120)
  equal(partHP(wall,undefined,'edge-2'),100)
  equal(partHP(wall,undefined,'gate-0'),50)
  equal(wall.repairStock,undefined)
})

test('mixed tower repairs reserve both materials and refund the original quote after loading',()=>{
  const m=start(),wall=m.buildings.find(b=>b.kind==='wall')!
  wall.enclosure={...baseYard(wall),towerEdges:[0]}
  setPartHP(wall,undefined,'edge-0',0)
  equal(m.build('cottage'),undefined)
  const before={...m.resources}
  m.resources.stone=0
  match(m.repair(wall.id)!,/stone/)
  equal(m.resources.timber,before.timber)
  m.resources.stone=before.stone
  equal(m.repair(wall.id),undefined)
  equal(m.resources.timber,before.timber-7)
  equal(m.resources.stone,before.stone-8)
  const loaded=createManor(scenario)
  loaded.restore(JSON.parse(JSON.stringify(m.snapshot())))
  equal(loaded.cancel(wall.id),undefined)
  deepEqual(loaded.resources,before)
})

test('keeps and stone gatehouses use stone for repairs',()=>{
  const m=createManor(makeScenario(16,{stage:'castle',landscape:'crossroads',estate:'woodland'}))
  for(const kind of ['keep','gatehouse']){
    const lot=m.buildings.find(b=>b.kind===kind)!
    lot.hp=60
    deepEqual(m.repairMaterials(lot.id),{timber:0,stone:6})
    m.resources.stone=0
    match(m.repair(lot.id)!,/stone/)
  }
})

test('whole-wall pricing is stable when short and never buys just the first few spans',()=>{
  const m=start()
  const full=m.stonePlan()
  deepEqual(full.edges,[0,1,2,3])
  m.resources.stone=full.stone-1
  const before={...m.resources}
  const q=m.stonePlan()
  equal(q.stone,full.stone)
  match(m.upgradePerimeter()!,/1 stone/)
  deepEqual(m.resources,before)
  equal(m.queue.length,0)
  m.resources.stone++
  equal(m.upgradePerimeter(),undefined)
  equal(m.resources.stone,0)
  equal(m.resources.timber,before.timber-full.timber)
  equal(m.resources.gold,before.gold-full.gold)
  deepEqual(m.queue.map(b=>b.masonry?.part),full.edges.map(i=>'edge-'+i))
  ok(m.upgradePerimeter())
  equal(m.queue.length,4)
  const loaded=createManor(scenario)
  loaded.restore(JSON.parse(JSON.stringify(m.snapshot())))
  loaded.update(720)
  equal(loaded.queue.length,0)
  equal(loaded.stonePlan().count,0)
  for(const edge of full.edges)ok(loaded.masonryAt(undefined,'edge-'+edge).stone)
})

test('an order on one line excludes neighbouring courtyards, gates, damage and scheduled work',()=>{
  const m=start(),wall=m.buildings.find(b=>b.kind==='wall')!
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(260)
  const inner=m.stonePlan(0)
  equal(inner.count,1)
  const outer=m.stonePlan()
  ok(outer.count>=4)
  setPartHP(wall,undefined,'edge-'+outer.edges[0],40)
  equal(m.upgradeWall(undefined,'edge-'+outer.edges[1],'stone'),undefined)
  const q=m.stonePlan()
  equal(q.skipped,2)
  deepEqual(q.edges,outer.edges.slice(2))
  equal(m.upgradePerimeter(),undefined)
  ok(m.queue.every(b=>b.masonry?.index===undefined&&b.masonry?.part.startsWith('edge-')))
  deepEqual(m.stonePlan(0),inner)
  equal(m.upgradePerimeter(0),undefined)
  equal(m.queue.at(-1)!.masonry?.index,0)
  ok(m.dividerLock(0))
})
