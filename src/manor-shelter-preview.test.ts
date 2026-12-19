import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {villageLife} from './manor-life.ts'
import {makeScenario} from './manor-scenario.ts'
import {shelterPlan} from './manor-shelter.ts'
import {createManor,type Manor} from './manor-sim.ts'

const start=(stage:string)=>createManor(makeScenario(9182,{stage,estate:'woodland',landscape:'hill',threat:'quiet'}))

function lifeFor(m:Manor){
  const store=m.buildings.find(b=>b.kind==='store')!
  return villageLife(m.scenario,m.buildings,store,m.resources,m.people,m.streets)
}
const planFor=(m:Manor)=>shelterPlan(m.buildings,m.people,lifeFor(m))

test('preview predicts individual courtyard spots and indoor doors without interrupting workers',()=>{
  const m=start('fort')
  m.update(25)
  ok(m.people.some(p=>p.job!=='guard'&&p.journey))
  const plan=planFor(m)
  const before=structuredClone(m.people)
  const places=m.people.map(p=>plan.preview(p).place)
  deepEqual(m.people,before)
  ok(places.some(place=>place?.site.kind==='courtyard'))
  ok(places.some(place=>place?.site.kind==='hall'))
  m.recall()
  const sites=m.refuges
  for(const [i,p] of m.people.entries()){
    const place=places[i]
    if(p.job==='guard'){equal(place,undefined);continue}
    ok(place)
    equal(place.site.id,p.refuge)
    deepEqual(place.at,p.refugeSpot??sites.find(s=>s.id===p.refuge)?.at)
  }
})

test('preview honours the recall order even when inspecting the last resident first',()=>{
  const m=start('village')
  const plan=planFor(m)
  const civilians=m.people.filter(p=>p.job!=='guard')
  equal(plan.preview(civilians.at(-1)!).reason,'Shelters full')
  equal(plan.preview(civilians[17]).place?.site.kind,'hall')
  equal(plan.preview(civilians[18]).place,undefined)
  ok(m.people.every(p=>!p.refuge&&!p.refugeSpot))
  m.recall()
  equal(m.waitingForShelter,2)
  ok(civilians[17].refuge)
  equal(civilians[18].refuge,undefined)
})

test('an inaccessible hall place passes to the next resident and preview stops at the focused person',()=>{
  const m=start('village')
  const life=lifeFor(m)
  const civilians=m.people.filter(p=>p.job!=='guard')
  let checks=0
  const reachable=life.reachable
  life.reachable=(from,to)=>{checks++;return from!==civilians[0]&&reachable(from,to)}
  const plan=shelterPlan(m.buildings,m.people,life)
  equal(plan.preview(civilians[0]).reason,'Route blocked')
  equal(checks,1)
  equal(plan.preview(civilians[18]).place?.site.kind,'hall')
  plan.assign()
  equal(civilians[0].refuge,undefined)
  ok(civilians[18].refuge)
})

test('a breach changes the preview but leaves occupied spots and rerouting to the real recall',()=>{
  const m=start('fort')
  m.recall()
  m.update(30)
  const plan=planFor(m)
  const outside=m.people.filter(p=>p.refugeSpot)
  ok(outside.length)
  for(const p of outside)deepEqual(plan.preview(p).place?.at,p.refugeSpot)
  m.buildings.find(b=>b.kind==='wall')!.hp=0
  const before=structuredClone(m.people)
  const fallback=outside.map(p=>plan.preview(p).place)
  deepEqual(m.people,before)
  ok(fallback.some(place=>place?.site.kind==='hall'))
  equal(fallback.filter(place=>!place).length,3)
  m.update(.1)
  deepEqual(outside.map(p=>p.refuge),fallback.map(place=>place?.site.id))
})
