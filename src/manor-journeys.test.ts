import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,type Manor} from './manor-sim.ts'
import {neighbourhoodDrill} from './manor-neighbourhood-drill.ts'
import {neighbourhood} from './manor-neighbourhood.ts'

function restore(m:Manor){
  const copy=createManor(m.scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  return copy
}
const trader=(m:Manor)=>m.people.find(p=>p.job==='trade')!

test('the ledger times only the loaded walk and compares like trips after a street edit',()=>{
  const {sim}=neighbourhoodDrill(false)
  const p=trader(sim)
  const before=p.lastDelivery!,current=p.trip!
  equal(before.from,sim.buildings.find(b=>b.kind==='store')!.id)
  equal(before.to,sim.workplace(p)!.id)
  equal(before.previous,undefined)
  const firstTiming=current.seconds
  const start=sim.time
  equal(sim.streets.lay([{x:0,z:-3},{x:0,z:-1},{x:-12,z:-1},{x:-12,z:3}],false,0),undefined)
  sim.update(1)
  equal(p.trip,current)
  for(let i=0;i<250&&p.activity==='carrying';i++)sim.update(.1)
  equal(p.activity,'unloading')
  equal(p.trip,undefined)
  const after=p.lastDelivery!
  ok(Math.abs(after.seconds-(firstTiming+sim.time-start))<.0001)
  equal(after.previous,before.seconds)
  ok(after.seconds<before.seconds)
  sim.update(4)
  equal(p.lastDelivery,after)
  equal(p.trip,undefined)
  ok(after.trace.length>3&&after.trace.length<=192)
  ok(after.trace.every(at=>Object.keys(at).length===2))
})

test('save and resume preserve the walk, its traffic and the household through recall',()=>{
  const {sim}=neighbourhoodDrill(true)
  const restored=restore(sim)
  for(const m of [sim,restored])m.update(11)
  const p=trader(sim)
  deepEqual(p.lastDelivery,trader(restored).lastDelivery)
  ok(p.lastDelivery!.traffic>0)
  const home=p.homeId,work=sim.workplace(p)
  const before=neighbourhood(sim,p,b=>b.kind)
  equal(before.pins.home?.site?.id,home)
  equal(before.pins.work?.site,work)
  sim.recall()
  sim.update(.3)
  equal(sim.workplace(p),work)
  equal(p.trip?.to,p.refuge)
  const saved=restore(sim)
  for(const m of [sim,saved])m.update(15)
  ok(p.sheltered)
  deepEqual(trader(saved).lastEscape,p.lastEscape)
  equal(p.lastEscape?.refugeName,sim.refugeFor(p).place?.name)
  equal(neighbourhood(sim,p,b=>b.kind).pins.home?.site?.id,home)
  const escape=p.lastEscape
  sim.recall()
  sim.update(5)
  equal(p.lastEscape,escape)
  equal(p.job,'trade')
})

test('interrupted loads do not displace the last real arrival or manufacture a comparison for a new job',()=>{
  const {sim}=neighbourhoodDrill(true)
  const p=trader(sim),first=p.lastDelivery
  ok(p.trip)
  equal(sim.setJob(p.id,'idle'),undefined)
  equal(p.trip,undefined)
  equal(sim.workplace(p),undefined)
  equal(p.lastDelivery,first)
  const worker=sim.people.find(q=>q.job==='farm')!
  equal(sim.setJob(worker.id,'idle'),undefined)
  equal(sim.setJob(p.id,'farm'),undefined)
  const farm=sim.workplace(p)
  ok(farm&&farm.kind==='farm')
  for(let i=0;i<90&&p.lastDelivery===first;i++)sim.update(1)
  equal(p.lastDelivery?.from,farm.id)
  equal(p.lastDelivery?.previous,undefined)
})

test('legacy saves mid-walk never time the remaining fragment as a full trip',()=>{
  const {sim}=neighbourhoodDrill(false)
  const p=trader(sim)
  delete p.trip
  delete p.lastDelivery
  const saved=restore(sim)
  saved.update(16)
  equal(trader(saved).lastDelivery,undefined)
  sim.recall()
  sim.update(.5)
  ok(p.trip&&p.journey)
  delete p.trip
  const called=restore(sim)
  called.update(20)
  ok(trader(called).sheltered)
  equal(trader(called).lastEscape,undefined)
})
