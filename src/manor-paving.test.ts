import {test} from 'node:test'
import {deepEqual,equal,notEqual,ok} from 'node:assert/strict'
import {groundWear} from './manor-ground.ts'
import {connections,entrance,pavedStreets,pavingPoints} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {makeScenario,originalScenario} from './manor-scenario.ts'
import {createManor,localPoint,type Building} from './manor-sim.ts'
import {manorRoads} from './manor-roads.ts'
import {geography} from './manor-terrain.ts'
import {createStreets} from './manor-streets.ts'

const bank=()=>27
const road=Array.from({length:150},(_,i)=>({x:0,z:i/4}))
const cottage:Building={kind:'cottage',id:'home',x:8,z:17,progress:1,hp:100,repairing:false}

test('cobbles start at a turned doorway and stop after eight units or the next lane',()=>{
  for(const turns of [0,1,2,3]){
    const house={...cottage,x:15,paved:true,turns}
    const path=connections([house],road,[],bank).get(house)!
    const stones=pavingPoints(path)
    deepEqual(stones[0],entrance(house,3)![0])
    let length=0
    for(const [i,p] of stones.entries())if(i)length+=Math.hypot(p.x-stones[i-1].x,p.z-stones[i-1].z)
    ok(Math.abs(length-8)<.001)
    ok(stones.length<path.points.length)
  }
  const neighbour={...cottage,x:13,paved:true}
  const path=connections([cottage,neighbour],road,[],bank).get(neighbour)!
  deepEqual(pavingPoints(path),path.points)
  ok(path.points.at(-1)!.x>4)
})

test('paving is permanent ground detail, independent of foot traffic and re-routed on site changes',()=>{
  const ground=groundWear(bank)
  const house={...cottage,paved:true}
  const saved=ground.pack()
  function lay(){
    ground.sites([house],[],connections([house],road,[],bank).values())
    const {data}=ground.texture.image
    const stones=[]
    for(let i=2;i<data.length;i+=4)if(data[i]>127)stones.push(i)
    return stones
  }
  const old=lay()
  ok(old.length>100)
  house.turns=2
  const fresh=lay()
  ok(fresh.length>100&&!fresh.some(i=>old.includes(i)))
  equal(ground.pack(),saved)
  house.paved=false
  equal(lay().length,0)
})

test('villagers prefer a newly paved branch over the parallel grass shortcut',()=>{
  const house={...cottage}
  const route=createRoutes(originalScenario,[house])
  const from={x:5,z:18},to={x:0,z:18}
  const before=route.version()
  ok(route(from,to).every(p=>p.z===18))
  house.paved=true
  notEqual(route.version(),before)
  const viaStones=route(from,to)
  ok(viaStones.some(p=>p.z>=19.5))
  deepEqual(createRoutes(originalScenario,[structuredClone(house)])(from,to),viaStones)
  house.paved=false
  equal(route.version(),before)
  ok(route(from,to).every(p=>p.z===18))
})

test('the chapel path meets its rotated door and skirts the nave',()=>{
  for(const turns of [0,1,2,3]){
    const chapel={...cottage,kind:'chapel' as const,turns}
    const path=connections([chapel],road,[],bank).get(chapel)!
    deepEqual(path.points[0],localPoint(chapel,0,2.48))
    const approach=localPoint(chapel,0,3.4)
    const route=createRoutes(originalScenario,[chapel])
    deepEqual(route({x:0,z:17},approach).at(-1),approach)
    ok(!route.clear(chapel.x,chapel.z))
  }
})

test('old paid frontages keep their links around bends without joining distant homes',()=>{
  const road=[{width:3,line:[{x:1,z:0},{x:2,z:2},{x:5,z:3},{x:11,z:4},{x:20,z:6}]}]
  const spur=(i:number,paved=true)=>({radius:.6,started:false,paved,points:[{x:road[0].line[i].x,z:1},road[0].line[i]]})
  const next=spur(0,false)
  const spurs=[next,spur(2),spur(3),spur(4)]
  equal(pavedStreets(spurs,road).length,1)
  next.paved=true
  const built=pavedStreets(spurs,road)
  equal(built.length,2)
  deepEqual(built[0].points,road[0].line.slice(0,3))
  deepEqual(built[1].points,road[0].line.slice(2,4))
})

const crossroads=(stage:string)=>makeScenario(229,{stage,estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
const highStreet=[{x:0,z:-3},{x:0,z:8}]
test('a stone surplus starts one continuous street, then spreads in peace without charging the treasury',()=>{
  const m=createManor(crossroads('village'))
  const {streets,resources}=m
  const route=createRoutes(m.scenario,m.buildings,'village',streets)
  const initial=route.version()
  resources.stone=29
  m.update(.5)
  equal(streets.network().civic,undefined)
  equal(streets.quote(highStreet,true).stone,4)
  resources.stone=30
  m.update(.1)
  equal(resources.stone,30)
  equal(streets.paving.level,1)
  equal(streets.lines.length,0)
  notEqual(route.version(),initial)
  const core=streets.network().civic!
  for(let z=-6;z<=8;z+=.25)ok(core.covers({x:0,z}))
  const side=manorRoads(m.scenario)[2].line[31]
  equal(core.covers(side),false)
  equal(streets.quote(highStreet,true).stone,0)
  const first=route.version()
  resources.stone=0
  m.update(11)
  equal(route.version(),first)
  const loaded=createManor(m.scenario)
  loaded.restore(JSON.parse(JSON.stringify(m.snapshot())))
  equal(loaded.streets.version,streets.version)
  for(const town of [m,loaded]){
    town.update(10)
    ok(town.streets.network().civic!.covers(side))
    equal(town.resources.stone,0)
  }
  notEqual(route.version(),first)
  deepEqual(loaded.streets.paving,streets.paving)
  deepEqual(loaded.streets.network().civic!.spurs,streets.network().civic!.spurs)
})

test('completed masonry or a square starts paving even after spending the last stone',()=>{
  for(const wall of [false,true]){
    const m=createManor(crossroads(wall?'fort':'village'))
    m.resources.stone=wall?m.masonryQuote(undefined,'edge-1','stone').stone:12
    equal(wall?m.upgradeWall(undefined,'edge-1','stone'):m.build('square',{x:0,z:8}),undefined)
    m.update(10)
    equal(m.resources.stone,0)
    equal(m.streets.paving.level,0)
    m.update(115)
    equal(m.queue.length,0)
    ok(m.streets.network().civic!.covers({x:0,z:3}))
    equal(m.resources.stone,0)
    ok(m.buildings.every(b=>!b.paved))
  }
})

test('a quarry hamlet waits for a substantial reserve and rebuilding older saves keeps paid work',()=>{
  const m=createManor(makeScenario(229,{stage:'manor',estate:'quarry',landscape:'crossroads',threat:'quiet'}))
  m.resources.stone=30
  m.update(.1)
  equal(m.streets.paving.level,0)
  m.resources.stone=60
  m.update(.1)
  equal(m.streets.paving.level,1)
  const s=JSON.parse(JSON.stringify(m.snapshot()))
  delete s.paving
  s.buildings.find((b:Building)=>b.kind==='cottage').paved=true
  m.restore(s)
  equal(m.resources.stone,60)
  ok(m.streets.network().civic!.covers({x:0,z:4}))
  ok([...m.streets.network().paths.values()].some(p=>p.paved))
  const version=m.streets.version
  s.paving={}
  m.restore(s)
  equal(m.streets.version,version)
})

test('a free side street paves as far as the houses it serves and follows edits',()=>{
  const scenario=crossroads('castle')
  const house={...cottage,x:15,z:29,turns:3}
  const stock={stone:20,timber:0,gold:0,food:0}
  const streets=createStreets(scenario,[house],stock)
  const points=[{x:0,z:17},{x:12,z:17},{x:12,z:35}]
  streets.restore([],{level:6,goal:6,elapsed:0})
  equal(streets.lay(points,false),undefined)
  const town=streets.network().civic!
  for(let x=0;x<=12;x+=.25)ok(town.covers({x,z:17}))
  for(let z=17;z<=28;z+=.25)ok(town.covers({x:12,z}))
  equal(town.covers({x:12,z:34}),false)
  equal(streets.lines[0].paved,false)
  equal(stock.stone,20)
  const price=streets.quote(points,true,0).stone
  ok(price>0&&price<=3)
  equal(streets.lay(points.slice(1),false,0),undefined)
  equal(streets.network().civic!.covers({x:12,z:24}),false)
  ok(streets.quote(points.slice(1),true,0).stone>price)
})

test('paving follows the seeded street to town, leaving the bridge, farm lanes and wilderness clear',()=>{
  for(const landscape of ['hill','valley','forest','crossroads','bend']){
    const scenario=makeScenario(229,{stage:'castle',estate:'woodland',landscape,water:'west',tutorial:false})
    const {streets}=createManor(scenario)
    const {river,side}=geography(scenario)
    const {civic,spurs,paths}=streets.network()
    const main=manorRoads(scenario)[0].line
    for(const p of main)if(p.z>=-6.5&&p.z<=8)ok(civic!.covers(p))
    equal(civic!.covers(main.find(p=>p.z>43)!),false)
    for(const spur of civic!.spurs)for(const p of spur.points)ok(side*(river(p.z)-p.x)>=4.1)
    for(const [lot,path] of paths)if(lot.kind==='farm'){
      ok(spurs.includes(path))
      ok(!path.paved)
    }
  }
})
