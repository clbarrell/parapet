import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,rank} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'

const fort=()=>createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
function command(){
  const m=fort(),[a,b,d]=m.people
  a.xp=25
  equal(m.createCompany('Red',[a.id,b.id,d.id]),undefined)
  const c=m.companies[0]
  equal(m.appointCaptain(c.id,a.id),undefined)
  ok(m.delegate(c.id,true))
  equal(m.defendWard(c.id,m.wards[0].id),undefined)
  equal(m.delegate(c.id,true),undefined)
  return {m,c,a,b,d,status:()=>m.commandStatus(c.id)}
}

test('captain is an appointment, not an XP rank or a guard available for automatic dismissal',()=>{
  const m=createManor()
  equal(m.hireGuard(),undefined)
  const p=m.people.find(p=>p.job==='guard'&&!p.permanent)!
  m.createCompany('Red',[p.id])
  const c=m.companies[0]
  p.xp=24
  ok(m.appointCaptain(c.id,p.id))
  p.xp=100
  equal(rank(p),'Master sergeant')
  ok(m.captainLock(c.id,m.people[0].id))
  p.woundedUntil=50
  ok(m.captainLock(c.id,p.id))
  p.woundedUntil=0
  equal(m.appointCaptain(c.id,p.id),undefined)
  ok(m.militia(-1))
  equal(m.setJob(p.id,'idle'),undefined)
  equal(c.captainId,undefined)
})

test('scouting suspends command, explicit orders take priority, transfers and replacements end delegation',()=>{
  const {m,c,a,b,status}=command()
  equal(m.order([a.id],'scout'),undefined)
  ok(m.captainLock(c.id,a.id))
  m.delegate(c.id,true)
  equal(a.order,'scout')
  equal(status().active,false)
  m.order([a.id],'gate')
  m.update(.2)
  equal(a.order,'gate')
  equal(status().active,false)
  m.order([a.id],'ward')
  equal(status().active,true)
  b.xp=25
  m.appointCaptain(c.id,b.id)
  equal(c.delegated,undefined)
  m.delegate(c.id,true)
  m.createCompany('Blue',[b.id])
  equal(c.captainId,undefined)
  equal(c.delegated,undefined)
})

test('delegated practice counts the walk, shares turns across schools and recalls trainees if needed',()=>{
  const {m,c,a,b,d,status}=command()
  m.update(.1)
  equal(status().trainees.length,1)
  equal(status().minimum,2)
  equal(status().onDuty,2)
  ok(!a.trainingNow)
  m.order([d.id],'fields')
  m.update(.1)
  ok(!status().trainees.includes(a.id))
  m.order([d.id],'ward')
  for(let i=0;i<155;i++){
    m.update(1)
    ok(m.commandStatus(c.id).onDuty>=2)
  }
  ok(a.practice.mounted>.4&&b.practice.archer>.4&&d.practice.archer>.4)
})

test('one temporary patrol covers a shortage, persists across saves and releases on recovery or dismissal',()=>{
  const {m,c,a,b,d,status}=command()
  b.woundedUntil=d.woundedUntil=55
  b.hp=d.hp=0
  m.update(.1)
  const helper=m.people.find(p=>p.id===status().reliefId)!
  equal(helper.order,'ward')
  equal(m.people.filter(p=>p.reliefFor).length,1)
  ok(!c.members.includes(helper.id))
  const copy=fort()
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  deepEqual(copy.commandStatus(c.id),status())
  m.order([helper.id],'village')
  m.update(.2)
  equal(helper.order,'village')
  ok(status().reliefId)
  a.woundedUntil=22;a.hp=0
  m.update(.2)
  equal(status().active,false)
  equal(status().reliefId,undefined)
  a.woundedUntil=0;a.hp=100
  m.update(.2)
  ok(status().reliefId)
  b.woundedUntil=d.woundedUntil=0
  b.hp=d.hp=100
  m.update(.2)
  equal(status().reliefId,undefined)
  copy.appointCaptain(c.id)
  equal(copy.commandStatus(c.id).reliefId,undefined)
  equal(copy.people.find(p=>p.id===helper.id)!.order,'village')
})

test('a scout can be covered without stripping the village of its last patrol',()=>{
  const {m,c,b,status}=command()
  equal(m.order([b.id],'scout'),undefined)
  m.order(m.people.slice(4,6).map(p=>p.id),'gate')
  m.update(.2)
  equal(status().reliefId,undefined)
  m.order([m.people[4].id],'village')
  m.update(.2)
  ok(status().reliefId)
  m.disbandCompany(c.id)
  equal(m.people.filter(p=>p.reliefFor).length,0)
})

test('an orphaned captain cannot keep command or a borrowed patrol after load',()=>{
  const {m,c,b,status}=command()
  b.woundedUntil=55;b.hp=0
  m.update(.1)
  const id=status().reliefId
  ok(id)
  const save=JSON.parse(JSON.stringify(m.snapshot()))
  save.command.companies[0].captainId='missing'
  const copy=fort()
  copy.restore(save)
  equal(copy.companies[0].captainId,undefined)
  equal(copy.companies[0].delegated,undefined)
  equal(copy.commandStatus(c.id).reliefId,undefined)
  equal(copy.people.find(p=>p.id===id)!.order,'village')
})

test('Village orders override both captains until their current requests end',()=>{
  const m=fort()
  equal(m.hireGuard(),undefined)
  for(const [i,name] of ['Red','Blue'].entries()){
    const [captain,member]=m.people.slice(i*2)
    captain.xp=25
    m.createCompany(name,[captain.id,member.id])
    const c=m.companies[i]
    m.appointCaptain(c.id,captain.id)
    m.defendWard(c.id,m.wards[0].id)
    m.delegate(c.id,true)
    member.hp=0;member.woundedUntil=55
  }
  m.update(.2)
  const helpers=m.people.filter(p=>p.reliefFor)
  equal(helpers.length,2)
  equal(m.order(helpers.map(p=>p.id),'village'),undefined)
  m.update(.2)
  for(const p of helpers)equal(p.order,'village')
  for(const i of [1,3]){
    m.people[i].hp=100;m.people[i].woundedUntil=0
  }
  m.update(.2)
  m.people[1].hp=0;m.people[1].woundedUntil=55
  m.update(.2)
  ok(helpers.some(p=>p.reliefFor===m.companies[0].id))
})

test('quick stand-down prefers unattached guards and leaves scouts out in the field',()=>{
  const m=fort()
  for(let i=0;i<3;i++)equal(m.hireGuard(),undefined)
  const [scout,posted,free,...others]=m.people.filter(p=>p.job==='guard'&&!p.permanent)
  equal(m.createCompany('Red',[posted.id,...others.map(p=>p.id)]),undefined)
  equal(m.order([scout.id],'scout'),undefined)
  posted.xp=0
  free.xp=90
  equal(m.militia(-1),undefined)
  ok(free.job!=='guard')
  equal(posted.job,'guard')
  equal(scout.job,"guard")
  equal(scout.order,'scout')
})
