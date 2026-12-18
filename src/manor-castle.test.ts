import {test} from 'node:test'
import {deepEqual,equal,ok,match} from 'node:assert/strict'
import {makeScenario} from './manor-scenario.ts'
import {createManor} from './manor-sim.ts'

function estate(stage:'stronghold'|'fort'|'castle'){
  const m=createManor(makeScenario(16,{stage,estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  Object.assign(m.resources,{food:1500,timber:1500,gold:1500,stone:1500})
  m.snapshot().upcoming.at=2700
  return m
}

test('a remote keep can become a castle when the perimeter reaches it',()=>{
  const m=estate('stronghold'),beds=m.beds
  const hall=m.buildings.find(b=>b.kind==='hall')!
  ok(m.build('keep',hall))
  ok(m.build('keep',{x:600,z:0}))
  equal(m.build('keep',{x:0,z:-31}),undefined)
  m.update(320)
  const keep=m.buildings.find(b=>b.kind==='keep')!
  equal(keep.progress,1)
  equal(m.beds,beds+3)
  equal(m.household(keep).residents.length,3)
  ok(m.buildings.includes(hall))
  equal(m.castle,undefined)
  match(m.castleGoal,/outer wall/)
  equal(m.extendWall([{x:-10,z:-16},{x:-10,z:-40},{x:10,z:-40},{x:10,z:-16}]),undefined)
  m.update(230)
  const charter=m.snapshot().castle!
  ok(charter.pending&&charter.at>320)
  for(const name of ['<invalid>','A & B','Castle "Hill"'])ok(m.nameCastle(name))
  ok(m.nameCastle('B'.repeat(33)))
  equal(m.nameCastle('  New   Ashford  '),undefined)
  const copy=estate('stronghold')
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  deepEqual(copy.castle,{at:charter.at,name:'New Ashford',pending:false})
  deepEqual(copy.household(keep).residents.map(p=>p.home),m.household(keep).residents.map(p=>p.home))
  equal(copy.refuges.filter(s=>s.kind!=='courtyard').reduce((n,s)=>n+s.capacity,0),48)
  equal(copy.nameCastle(''),undefined)
  equal(copy.castle?.name,'New Ashford')
})

test('rebuilding on the hall site needs one masonry investment before recognition',()=>{
  for(const kind of ['stone','tower'] as const){
    const m=estate('fort')
    equal(m.build('keep'),undefined)
    m.update(240)
    ok(!m.buildings.some(b=>b.kind==='hall'))
    equal(m.castle,undefined)
    match(m.castleGoal,/gatehouse/)
    equal(m.upgradeWall(undefined,'edge-2',kind),undefined)
    m.update(180)
    ok(m.snapshot().castle?.pending)
    equal(m.nameCastle(''),undefined)
    equal(m.snapshot().castle?.pending,false)
    equal(m.refuges.filter(s=>s.kind!=='courtyard').length,1)
  }
})

test('a developed castle inherits its charter quietly and old saves acquire it on load',()=>{
  const m=estate('castle')
  equal(m.castle?.pending,false)
  const old=JSON.parse(JSON.stringify(m.snapshot()))
  delete old.castle
  m.restore(old)
  equal(m.castle?.name,m.scenario.name+' Castle')
  equal(m.castle?.pending,false)
})

test('when raiders reach the stores a finished keep protects the last 25 of each stock',()=>{
  const m=createManor()
  m.buildings.push({...m.buildings[0],kind:'keep',id:'keep-0',x:-14,z:-19})
  m.update(90)
  const store=m.buildings.find(b=>b.kind==='store')!
  store.hp=0
  const thief=m.enemies[0]
  Object.assign(thief,{objective:store,x:store.x,z:store.z+1.5,cooldown:0})
  Object.assign(m.resources,{food:26,timber:26,stone:24,gold:25})
  m.update(.01)
  ok(thief.retreating)
  equal(m.resources.food,25) // households also eat during this tick
  ok(thief.cargo.food>0&&thief.cargo.food<=1)
  equal(m.resources.timber,25)
  equal(thief.cargo.stone,0)
  equal(thief.cargo.gold,0)
})
