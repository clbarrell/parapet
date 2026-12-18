import {test} from 'node:test'
import {deepEqual,equal,match,notEqual,ok} from 'node:assert/strict'
import {createManor,type Point} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {survey} from './manor-enclosure.ts'
import {baseYard} from './manor-extension.ts'
import {streetEditor} from './manor-street-editor.ts'
import {streetSpurs} from './manor-streets.ts'
import {pavingPoints,connections} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {squareStalls} from './manor-square.ts'

const town=makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false})
const centre={x:0,z:8}
const gate={x:0,z:-3}
const lane=[gate,centre,{x:-14,z:8}]
const sideStreet=[{x:-28,z:30},{x:-28,z:46}]
test('the square fits the green, leaves two open axes and adds trade and actual visits',()=>{
  const m=createManor(town)
  deepEqual(m.snapSite('square',{x:.5,z:7.5}),centre)
  match(m.canPlace('square',{x:2,z:8})!,/wagon/)
  for(const z of [6,10]){
    match(m.canPlace('square',{x:0,z})!,/crossing/)
    deepEqual(m.snapSite('square',{x:0,z}),centre)
  }
  equal(m.streets.quote(lane,true).stone,9)
  const before=m.jobCaps.trade
  equal(m.build('square',centre),undefined)
  equal(m.jobCaps.trade,before)
  const square=m.queue[0]
  ok(m.lock('square'))
  m.update(95)
  equal(square.progress,1)
  equal(m.jobCaps.trade,before+2)
  equal(m.streets.quote(lane,true).stone,7)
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

test('one continuous surface reaches beyond cottage paving and traffic reroutes when it changes',()=>{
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
