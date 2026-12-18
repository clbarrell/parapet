import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {reliefDrill} from './manor-drill.ts'

test('relief rehearsal opens before dispatch and the guard reaches the south gate',()=>{
  const {sim}=reliefDrill()
  const [donor,receiver]=sim.companies
  equal(sim.phase,'raid')
  equal(sim.reinforcements.length,0)
  sim.update(1.5)
  const [request]=sim.reinforcements
  equal(request.companyId,receiver.id)
  equal(request.donorId,donor.id)
  ok(request.guardId&&donor.members.includes(request.guardId))
  equal(request.arrived,false)
  sim.update(4)
  const [arrival]=sim.reinforcements
  equal(arrival.guardId,request.guardId)
  equal(arrival.arrived,true)
  ok(sim.wards.find(w=>w.id===receiver.wardId)?.guards.includes(request.guardId))
})

test('mutual support reduces gate damage and saves the court when the raiders switch fronts',()=>{
  const {sim:auto}=reliefDrill(),{sim:manual}=reliefDrill()
  for(const c of manual.companies)manual.delegate(c.id,false)
  const wall=(s:typeof auto)=>s.buildings.find(b=>b.kind==='wall')!
  for(const s of [auto,manual])s.update(11)
  ok(wall(auto).gateHP![0]>wall(manual).gateHP![0])
  auto.update(22)
  const [reverse]=auto.reinforcements
  equal(reverse.donorId,auto.companies[1].id)
  equal(reverse.companyId,auto.companies[0].id)
  ok(reverse.arrived&&reverse.local)
  auto.update(67)
  manual.update(89)
  equal(auto.wards[0].secure,true)
  equal(manual.wards[0].secure,false)
})
