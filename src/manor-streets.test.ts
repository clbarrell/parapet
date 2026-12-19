import {test} from 'node:test'
import {deepEqual,equal,match,notEqual,ok} from 'node:assert/strict'
import {createManor,footprint,type Point} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {survey} from './manor-enclosure.ts'
import {baseYard} from './manor-extension.ts'
import {streetEditor} from './manor-street-editor.ts'
import {createStreets,streetSpurs} from './manor-streets.ts'
import {pavingPoints,connections,cottageIndex,entrance} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {squareStalls} from './manor-square.ts'

const town=makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
const centre={x:0,z:8}
const gate={x:0,z:-3}
const lane=[gate,centre,{x:-14,z:8}]
const sideStreet=[{x:-28,z:30},{x:-28,z:46}]
test('street ends follow the actual rotated door and leave space for paving, unless Shift is held',()=>{
  const {buildings,streets}=createManor(town)
  const radius=streetSpurs([{points:lane,paved:true}])[0].radius
  for(const [i,b] of buildings.entries()){
    if(b.kind!=='cottage'&&b.kind!=='farm')continue
    const [step,end]=entrance(b,cottageIndex(buildings,i)+town.layout)!
    const at=streets.snap(end)
    equal(streets.doorway(at),b)
    const d=footprint(b.kind,b.turns)
    ok(Math.max(Math.abs(at.x-b.x)-d.x,Math.abs(at.z-b.z)-d.z)>=radius-1e-8)
    ok(Math.abs((at.x-end.x)*(end.z-step.z)-(at.z-end.z)*(end.x-step.x))<1e-8)
    equal(streets.quote([at],true).at,undefined)
    const free=streets.snap(end,true)
    deepEqual(free,end)
    equal(streets.doorway(free),undefined)
  }
})

test('entrances give way to an existing street, the well, nearby plots and the manor boundary',()=>{
  const {buildings,resources}=createManor(town)
  const hall={...buildings.find(b=>b.kind==='market')!,x:-34,z:30}
  const lots=[hall],s=createStreets(town,lots,resources)
  const snap=()=>s.snap(entrance(hall,0)![1])
  const front=snap()
  equal(s.doorway(front),hall)
  const stake={x:front.x+.24,z:front.z}
  equal(s.lay([stake,{x:stake.x,z:40}],false),undefined)
  deepEqual(snap(),stake)
  equal(s.doorway(snap()),undefined)
  equal(s.remove(0),undefined)
  // A narrow alley is legal for hand placement, but auto-snapping a wide
  // paved street here would run its edge into the neighbour's plot.
  lots.push({...hall,progress:0,z:front.z+2.6})
  equal(s.quote([front],true).at,undefined)
  equal(s.doorway(snap()),undefined)
  lots.pop()
  hall.z=47.2
  equal(s.doorway(snap()),undefined)
  hall.x=2.45;hall.z=2
  equal(s.doorway(snap()),undefined)
})

test('the square fits the green, leaves two open axes and adds trade and actual visits',()=>{
  const m=createManor(town)
  deepEqual(m.snapSite('square',{x:.5,z:7.5}),centre)
  match(m.canPlace('square',{x:2,z:8})!,/wagon/)
  for(const z of [6,10]){
    match(m.canPlace('square',{x:0,z})!,/crossing/)
    deepEqual(m.snapSite('square',{x:0,z}),centre)
  }
  equal(m.streets.quote(lane,true).stone,0) // Already on the castle's high street.
  const before=m.jobCaps.trade
  equal(m.build('square',centre),undefined)
  equal(m.jobCaps.trade,before)
  const square=m.queue[0]
  ok(m.lock('square'))
  m.update(95)
  equal(square.progress,1)
  equal(m.jobCaps.trade,before+2)
  equal(m.streets.quote(lane,true).stone,0)
  equal(m.streets.lay(lane,true),undefined)
  const route=createRoutes(town,m.buildings,'village',m.streets)
  route.prepare()
  ok(route.clear(0,8)&&route.clear(2,8)&&route.clear(0,10))
  equal(squareStalls(centre).length,3)
  for(const s of squareStalls(centre))ok(!route.clear(s.x,s.z))
  match(m.streets.quote([centre,{x:-2,z:6}],false).reason!,/stall/)
  let visited=false,delivered=false
  for(let t=0;t<95;t++){
    m.update(1)
    if(m.people.some(p=>p.task==='Visiting the square'&&Math.hypot(p.x,p.z-8)<3))visited=true
    if(m.people.some(p=>p.job==='trade'&&p.task==='Unloading goods'&&Math.hypot(p.x,p.z-8)<3.1))delivered=true
  }
  ok(visited&&delivered)
  square.hp=0
  equal(m.jobCaps.trade,before)
})

test('an outlying square still discounts the exact crossing on a commissioned lane',()=>{
  const m=createManor(town)
  const square={...m.buildings[0],kind:'square' as const,x:-28,z:38}
  const lanes=createStreets(town,[square],m.resources)
  equal(lanes.quote(sideStreet,true).stone,4)
  square.progress=.5
  equal(lanes.quote(sideStreet,true).stone,6)
})

test('one continuous surface reaches beyond town paving and traffic reroutes when it changes',()=>{
  const m=createManor(town),s=m.streets
  const route=createRoutes(town,m.buildings,'village',s)
  const crossing=()=>route({x:-31,z:30},{x:-31,z:46}).some(p=>p.x===-28)
  equal(crossing(),false)
  const stone=m.resources.stone
  equal(s.lay(sideStreet,false),undefined)
  equal(m.resources.stone,stone)
  equal(crossing(),true)
  const previous=s.version
  equal(s.lay(sideStreet,true,0),undefined)
  notEqual(s.version,previous)
  equal(m.resources.stone,stone-6)
  const [path]=streetSpurs(s.lines)
  deepEqual(pavingPoints(path).at(-1),sideStreet[1])
  const house={kind:'cottage' as const,x:-24,z:37,progress:1}
  const paths=connections([house],path.points,[],()=>100)
  equal(paths.get(house)?.points.at(-1)?.x,-28)
  match(m.canPlace('cottage',{x:-28,z:38})!,/street/)
  equal(s.remove(0),undefined)
  equal(m.canPlace('cottage',{x:-28,z:38}),undefined)
  equal(crossing(),false)
})

test('street work survives save and load without resetting current journeys or charging for existing stone',()=>{
  const m=createManor(town)
  equal(m.streets.lay(lane,false),undefined)
  equal(m.streets.lay(lane,true,0),undefined)
  equal(m.streets.quote(lane,true,0).stone,0)
  const paid=m.resources.stone
  match(m.streets.lay(lane,true)!,/already/)
  match(m.streets.lay(lane.slice().reverse(),false)!,/already/)
  equal(m.resources.stone,paid)
  equal(m.streets.lines.length,1)
  const before={...m.resources}
  ok(m.streets.lay([{x:4,z:-3},{x:4,z:0}],true,0))
  deepEqual(m.resources,before)
  m.update(16)
  const saved=JSON.parse(JSON.stringify(m.snapshot()))
  const loaded=createManor(town)
  loaded.restore(saved)
  equal(loaded.streets.version,m.streets.version)
  m.update(10)
  loaded.update(10)
  deepEqual(JSON.parse(JSON.stringify(m.snapshot())),JSON.parse(JSON.stringify(loaded.snapshot())))
  delete saved.streets
  loaded.restore(saved)
  equal(loaded.streets.lines.length,0)
})

test('a snapped edit clears the previous surface and cached walking route',()=>{
  const {buildings,streets}=createManor(town)
  const from={x:-31,z:30},to={x:-31,z:46}
  const route=createRoutes(town,buildings,'village',streets)
  equal(streets.lay(sideStreet,false),undefined)
  ok(route(from,to).some(p=>p.x===-28))
  const before=streets.version
  equal(streets.lay([sideStreet[0],{x:-27.5,z:30.5}],false,0),undefined)
  notEqual(streets.version,before)
  equal(route(from,to).some(p=>p.x===-28),false)
})

test('paving an outlying route once leaves the next street on Auto',()=>{
  const m=createManor(town),editor=streetEditor(m.streets)
  editor.surface(true)
  for(const p of sideStreet)editor.click(p,true)
  equal(editor.confirm(),undefined)
  equal(m.streets.lines[0].paved,true)
  equal(editor.paved,false)
})

test('street placement respects buildings, land, well, walls and gates, and carves a gate for a later enclosure',()=>{
  const m=createManor(town),s=m.streets
  deepEqual(s.snap({x:.45,z:-2.89}),gate)
  match(s.lay([{x:4,z:-3},{x:4,z:1}],false)!,/gate/)
  match(s.lay([gate,{x:2,z:5}],false)!,/well/)
  match(s.lay([{x:-16,z:8},{x:-16,z:24}],false)!,/cottage/)
  match(s.lay([gate,{x:44,z:51}],false)!,/manor/)
  equal(s.lines.length,0)
  const f=createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
  const wall=f.buildings.find(b=>b.kind==='wall')!
  const lots=f.buildings.filter(b=>b!==wall)
  const spur={points:[{x:-5,z:-5},{x:-5,z:0}],paved:false}
  const result=survey(f.scenario,lots,baseYard(wall).points,[],[spur])
  equal(result.error,undefined)
  deepEqual(result.plan.gates.map(g=>g.x),[0,-5])
})

test('editing a street is reversible by gesture and deletion only affects the selected route',()=>{
  const m=createManor(town),editor=streetEditor(m.streets)
  const project=(p:Point)=>({x:p.x*10,y:p.z*10})
  for(const p of sideStreet)editor.click(p,true)
  const mid=editor.handle(-280,380,project)!
  ok(mid.insert)
  editor.move(mid,{x:-27,z:38},true,true)
  editor.move(mid,{x:-25,z:38},true,false)
  equal(editor.count,3)
  editor.undo()
  equal(editor.count,2)
  equal(m.streets.lines.length,0)
  equal(editor.confirm(),undefined)
  equal(m.streets.lay(lane,false),undefined)
  editor.reset(true)
  editor.click({x:-28,z:35})
  editor.surface(true)
  m.resources.stone=0
  ok(editor.confirm())
  equal(m.streets.lines[0].paved,false)
  editor.remove()
  editor.undo()
  equal(editor.removing,false)
  editor.remove()
  equal(editor.confirm(),undefined)
  deepEqual(m.streets.lines,[{points:lane,paved:false}])
})
