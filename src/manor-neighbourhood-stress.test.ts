import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {neighbourhood} from './manor-neighbourhood.ts'
import {makeScenario} from './manor-scenario.ts'
import {createManor,type Person} from './manor-sim.ts'
import {setPartHP} from './manor-wall-parts.ts'

function twoCourts(){
  const sim=createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet',tutorial:false}))
  equal(sim.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  sim.update(110)
  return sim
}

test('80 residents distinguish a queue at the outer gate from a lack of shelter',()=>{
  const sim=twoCourts()
  // Let siting choose real lots, then skip the construction and immigration
  // wait. Restore generates the occupants and their distinct front steps.
  Object.assign(sim.resources,{food:2000,timber:900,gold:275})
  for(let i=0;i<17;i++)equal(sim.build('cottage'),undefined)
  const save=structuredClone(sim.snapshot())
  const homes=save.buildings.filter(b=>b.kind==='cottage'&&b.progress<1)
  save.queue.length=0
  homes[0].upper=true
  for(const home of homes){
    home.progress=1
    home.hp=100
    for(let i=0;i<(home.upper?5:3);i++)save.people.push({job:'idle',homeId:home.id} as Person)
  }
  sim.restore(save)
  for(const job of ['farm','wood','trade'] as const){
    const vacancies=sim.jobCaps[job]-sim.jobs[job]
    for(let i=0;i<vacancies;i++)equal(sim.assign(job,1),undefined)
  }
  sim.update(35)
  equal(sim.people.length,80)
  const trader=sim.people.find(p=>p.job==='trade'&&p.lastDelivery&&p.trip)!
  const delivery=trader.lastDelivery
  const predicted=sim.refugeFor(trader).place
  ok(predicted)
  const overflow=sim.people.at(-1)!
  equal(sim.refugeFor(overflow).reason,'Shelters full')
  sim.recall()
  equal(trader.refuge,predicted.id)
  equal(sim.waitingForShelter,28)
  sim.update(7)
  ok(sim.people.some(p=>p.trip&&p.trip.to===p.refuge&&p.trip.queued>0))
  sim.update(25)
  equal(sim.sheltered,46)
  equal(trader.lastDelivery,delivery)
  ok(!overflow.sheltered&&!overflow.trip&&!overflow.lastEscape)
  const arrivals=sim.people.filter(p=>p.lastEscape)
  equal(arrivals.length,sim.sheltered)
  for(const p of arrivals){
    const {queued,traffic,seconds,to}=p.lastEscape!
    ok(queued<=traffic&&traffic<=seconds&&seconds>0)
    equal(to,p.refuge)
  }
  const busiest=arrivals.sort((a,b)=>b.lastEscape!.queued-a.lastEscape!.queued)[0]
  ok(busiest.lastEscape!.queued>0)
  const pin=neighbourhood(sim,busiest,b=>b.kind).pins.escapeTraffic!
  equal(pin.label,'Gate')
  deepEqual(pin.at,busiest.lastEscape!.hotspot)

  // A full inner yard cannot offer a fallback. Keep the historical run
  // available without inventing a current route to the lost court.
  const displaced=arrivals.filter(p=>p.refuge==='yard-1')
  setPartHP(sim.buildings.find(b=>b.kind==='wall')!,undefined,'gate-2',0)
  sim.update(.5)
  equal(sim.waitingForShelter,28+displaced.length)
  ok(displaced.length&&displaced.every(p=>sim.refugeFor(p).reason==='Shelters full'&&!p.trip&&p.lastEscape?.to==='yard-1'))
})

test('a live gate breach records a new retreat only for residents of the lost court',()=>{
  const sim=twoCourts()
  const wall=sim.buildings.find(b=>b.kind==='wall')!
  setPartHP(wall,undefined,'gate-2',1)
  Object.assign(sim.snapshot().upcoming,{intent:'Stores',fields:false})
  sim.order(sim.people.filter(p=>p.job==='guard').map(p=>p.id),'move',{x:-30,z:-28})
  sim.update(sim.nextRaid-sim.time-15)
  sim.recall()
  sim.update(15)
  const outer=sim.people.filter(p=>p.refuge==='yard-1')
  const inner=sim.people.filter(p=>p.refuge==='yard-0')
  const stayed=inner.map(p=>p.lastEscape)
  ok(outer.length&&inner.length&&outer.every(p=>p.sheltered&&p.lastEscape?.to==='yard-1'))
  for(let i=0;i<300&&wall.hp>0;i++)sim.update(.1)
  equal(wall.gateHP?.[2],0)
  sim.update(.2)
  ok(outer.some(p=>p.refuge==='yard-0')&&outer.some(p=>p.refuge==='hall-0'))
  for(const p of outer){
    ok(!p.sheltered&&p.trip&&p.trip.seconds>0)
    equal(p.trip.to,sim.refugeFor(p).place?.id)
    equal(p.lastEscape?.to,'yard-1')
  }
  sim.update(10)
  ok(outer.every(p=>p.sheltered&&!p.trip&&p.lastEscape?.to===p.refuge))
  ok(inner.every((p,i)=>p.sheltered&&p.lastEscape===stayed[i]))
})
