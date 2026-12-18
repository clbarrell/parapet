import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,type Manor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {setPartHP} from './manor-wall-parts.ts'

const fort=()=>createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
const snapshot=(m:Manor)=>JSON.parse(JSON.stringify(m.snapshot()))
function expand(m:Manor){
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(110)
  equal(m.wards.length,2)
}
test('ward names and household counts survive expansion, shelter and merging',()=>{
  const m=fort()
  const hall=m.wards[0].id
  equal(m.renameWard(hall,'High court'),undefined)
  expand(m)
  const [inner,outer]=m.wards
  equal(inner.id,hall)
  equal(inner.name,'High court')
  ok(m.renameWard(outer.id,'HIGH court'))
  equal(m.renameWard(outer.id,'Market'),undefined)
  deepEqual(m.refuges.filter(r=>r.kind==='courtyard').map(r=>r.name),['High court','Market'])
  ok(outer.residents.length)
  equal(outer.sheltered.length,0)
  m.recall()
  m.update(25)
  deepEqual(m.wards[1].residents,outer.residents)
  for(const w of m.wards)ok(w.sheltered.length<=w.capacity)
  equal(m.wards.reduce((n,w)=>n+w.sheltered.length,0),m.sheltered)
  m.createCompany('Red',[m.people[3].id])
  m.defendWard(m.companies[0].id,outer.id)
  equal(m.removeDivider(0),undefined)
  equal(m.wards.length,1)
  equal(m.wards[0].name,'High court')
  equal(m.companies[0].wardId,hall)
  ok(m.defendWard(m.companies[0].id,outer.id))
})

test('companies move together to gates, fall back, return after repair and persist',()=>{
  const m=fort()
  expand(m)
  const [inner,outer]=m.wards
  m.renameWard(outer.id,'Market')
  const ids=m.people.filter(p=>p.job==='guard'&&p.specialty==='guard').map(p=>p.id)
  equal(m.createCompany('Red',ids),undefined)
  const c=m.companies[0]
  equal(m.defendWard(c.id,outer.id),undefined)
  m.update(12)
  ok(ids.every(id=>m.wards[1].guards.includes(id)))
  equal(new Set(m.people.filter(p=>ids.includes(p.id)).map(p=>p.x+','+p.z)).size,ids.length)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  setPartHP(wall,undefined,'gate-0',0)
  equal(m.wards[1].fallbackId,inner.id)
  m.update(12)
  ok(ids.every(id=>m.wards[0].guards.includes(id)))
  equal(c.wardId,outer.id)
  const restored=fort()
  restored.restore(snapshot(m))
  deepEqual(restored.companies,m.companies)
  deepEqual(restored.wards,m.wards)
  setPartHP(restored.buildings.find(b=>b.kind==='wall')!,undefined,'gate-0',100)
  restored.update(12)
  ok(ids.every(id=>restored.wards[1].guards.includes(id)))
  equal(restored.wards[1].name,'Market')
})

test('roster edits transfer guards exclusively and preserve personal orders',()=>{
  const m=fort(),[a,b,c]=m.people.slice(3),home=m.wards[0].id
  ok(m.createCompany('',[a.id]))
  ok(m.createCompany('<Red>',[a.id]))
  ok(m.createCompany('Red',[]))
  equal(m.createCompany(' Red ',[a.id,b.id,b.id]),undefined)
  const red=m.companies[0]
  equal(red.name,'Red')
  ok(m.createCompany('red',[c.id]))
  equal(m.defendWard(red.id,home),undefined)
  ok(m.setCompanyMembers(red.id,['missing']))
  deepEqual(red.members,[a.id,b.id])
  equal(m.order([a.id],'move',{x:14,z:10}),undefined)
  equal(a.order,'move')
  equal(b.order,'ward')
  equal(m.createCompany('Blue',[b.id]),undefined)
  const blue=m.companies[1]
  deepEqual(red.members,[a.id])
  equal(b.order,'village')
  equal(m.renameCompany(blue.id,'Silver'),undefined)
  m.defendWard(blue.id,home)
  equal(m.setCompanyMembers(blue.id,[b.id,c.id]),undefined)
  equal(c.order,'ward')
  equal(m.disbandCompany(blue.id),undefined)
  equal(c.order,'village')
  equal(a.order,'move')
  equal(m.companies.length,1)
  equal(m.setJob(a.id,'idle'),undefined)
  deepEqual(red.members,[])
})

test('ward archers train, reach the wall and retain duty after a personal order',()=>{
  const m=fort(),archer=m.people.find(p=>p.specialty==='archer')!
  m.createCompany('Bows',[archer.id])
  m.defendWard(m.companies[0].id,m.wards[0].id)
  const before=archer.practice.archer
  m.update(20)
  ok(archer.practice.archer>before)
  m.update(36)
  ok(archer.onWall)
  equal(m.order([archer.id],'assist',m.people[4]),undefined)
  equal(m.order([archer.id],'ward'),undefined)
  equal(archer.order,'ward')
  equal(archer.targetId,undefined)
  equal(m.order([archer.id],'assist',m.people[4]),undefined)
  m.people[4].hp=0
  m.update(.1)
  equal(archer.order,'ward')
  equal(m.order([archer.id],'scout'),undefined)
  for(let i=0;i<80&&archer.order==='scout';i++)m.update(1)
  equal(archer.order,'ward')
})
test('legacy saves acquire identities and orphaned roster entries are ignored',()=>{
  const m=fort(),data=snapshot(m)
  delete data.command
  m.restore(data)
  equal(m.wards.length,1)
  deepEqual(m.companies,[])
  m.createCompany('Watch',[m.people[0].id])
  const saved=snapshot(m)
  saved.command.companies[0].members.push('unknown',m.people[0].id)
  m.restore(saved)
  deepEqual(m.companies[0].members,[m.people[0].id])
})

test('companies share the last hall entrance when both wards fall',()=>{
  const m=fort()
  expand(m)
  const guards=m.people.filter(p=>p.job==='guard'&&p.specialty==='guard')
  const [inner,outer]=m.wards
  m.createCompany('North',[guards[0].id])
  m.createCompany('South',guards.slice(1).map(p=>p.id))
  m.defendWard(m.companies[0].id,inner.id)
  m.defendWard(m.companies[1].id,outer.id)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  setPartHP(wall,undefined,'gate-0',0)
  setPartHP(wall,0,'gate-0',0)
  ok(m.wards.every(w=>!w.secure))
  m.update(15)
  ok(guards.every(p=>m.wards[0].guards.includes(p.id)))
  equal(new Set(guards.map(p=>p.x+','+p.z)).size,guards.length)
})
