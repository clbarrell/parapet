import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {createManor,type Enemy} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {wardGraph,type WallSegment} from './manor-layers.ts'
import {setPartHP} from './manor-wall-parts.ts'

const scenario=makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'})

// Two opposite extensions with the hall between them. Build the real routes,
// gates and guard posts once, then replay the first raid in each test.
function prepare(){
  const m=createManor(scenario)
  m.resources.timber=400
  for(const chain of [
    [{x:1,z:-16},{x:1,z:-24},{x:7,z:-24},{x:7,z:-16}],
    [{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}],
  ]){
    equal(m.extendWall(chain),undefined)
    m.update(104)
  }
  const guards=m.people.filter(p=>p.job==='guard')
  const [north,south,spare]=guards.filter(p=>p.specialty==='guard')
  equal(m.order(guards.map(p=>p.id),'move',{x:-30,z:-28}),undefined)
  for(const [name,ward,captain,team] of [
    ['North',m.wards[1],north,[north.id]],['South',m.wards[2],south,[south.id,spare.id]],
  ] as const){
    equal(m.createCompany(name,[...team]),undefined)
    const c=m.companies.at(-1)!
    equal(m.defendWard(c.id,ward.id),undefined)
    equal(m.appointCaptain(c.id,captain.id),undefined)
    equal(m.delegate(c.id,true),undefined)
  }
  m.update(m.nextRaid-m.time+.1)
  equal(m.phase,'raid')
  return m.snapshot()
}
const initial=prepare()
function assault(){
  const m=createManor(scenario)
  m.restore(structuredClone(initial))
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const graph=wardGraph(wall)
  const gate=(i:number)=>graph.exposed.find(s=>s.to===i&&s.gate!==undefined)!
  const [north,south]=m.companies
  const spare=m.people.find(p=>p.id===south.members[1])!
  const stores=m.buildings.find(b=>b.kind==='store')!
  function pressure(party:Enemy[],at:WallSegment){
    // Hold damage constant to isolate movement from the timing of a breach.
    for(const e of party)Object.assign(e,{
      x:at.x+1.5*Math.sin(at.angle),z:at.z+1.5*Math.cos(at.angle),
      objective:stores,obstruction:at,retreating:false,cooldown:30,march:undefined,
    })
  }
  const reserves=m.enemies.slice(3)
  for(const e of reserves)e.retreating=true
  pressure(m.enemies.slice(0,3),gate(1))
  return {m,wall,north,south,spare,gate,secondFront:()=>pressure(reserves,gate(2))}
}

test('a captain sends a spare through the hall and the loan survives saving en route',()=>{
  const {m,north,south,spare,gate}=assault()
  m.update(.4)
  equal(m.reinforcements.length,0)
  m.update(1.2)
  const [request]=m.reinforcements
  equal(request.companyId,north.id)
  equal(request.wardId,north.wardId)
  equal(request.donorId,south.id)
  equal(request.guardId,spare.id)
  equal(request.arrived,false)
  equal(m.commandStatus(south.id).onDuty,1)
  const copy=createManor(scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  for(const game of [m,copy]){
    equal(game.reinforcements[0]?.guardId,spare.id)
    game.update(13)
    const helper=game.people.find(p=>p.id===spare.id)!
    ok(game.reinforcements[0]?.arrived)
    ok(game.wards[1].guards.includes(spare.id))
    ok(Math.hypot(helper.x-gate(1).x,helper.z-gate(1).z)<4.5)
    ok(game.wards[2].guards.includes(south.captainId!))
    ok(game.companies[1].members.includes(spare.id))
  }
})

test('simultaneous attacks keep guards home and a second attack recalls a travelling guard',()=>{
  for(const delay of [0,2]){
    const {m,secondFront,spare,south}=assault()
    if(delay){
      m.update(delay)
      equal(m.reinforcements[0]?.guardId,spare.id)
    }
    secondFront()
    m.update(2)
    ok(m.reinforcements.length)
    ok(!m.reinforcements.some(r=>r.guardId))
    equal(m.commandStatus(south.id).onDuty,2)
  }
})

test('recall and a direct ward order both hold the request until explicitly reopened',()=>{
  for(const manual of [false,true]){
    const {m,north,spare}=assault()
    m.update(2)
    equal(m.reinforcements[0]?.guardId,spare.id)
    if(manual)equal(m.order([spare.id],'ward'),undefined)
    else m.holdReinforcements(north.id,true)
    m.update(2)
    const [request]=m.reinforcements
    ok(request.held)
    equal(request.guardId,undefined)
    m.holdReinforcements(north.id,false)
    m.update(2)
    equal(m.reinforcements[0]?.guardId,spare.id)
  }
})

test('a breach, revoked command or the end of a raid releases the reinforcement',()=>{
  for(const event of ['breach','manual','peace']){
    const {m,north,south,spare,wall,gate}=assault()
    m.update(2)
    equal(m.reinforcements[0]?.guardId,spare.id)
    if(event==='breach')setPartHP(wall,undefined,'gate-'+gate(1).gate,0)
    if(event==='manual')equal(m.delegate(north.id,false),undefined)
    if(event==='peace')m.enemies.length=0
    m.update(.5)
    equal(m.reinforcements.length,0,event)
    equal(m.commandStatus(south.id).onDuty,2)
    equal(spare.order,'ward')
  }
})

test('a feint ends before the call, while sustained pressure gets a short withdrawal grace period',()=>{
  for(const delay of [.4,2]){
    const {m,spare}=assault()
    m.update(delay)
    for(const e of m.enemies)e.retreating=true
    m.update(1)
    if(delay<1)equal(m.reinforcements.length,0)
    else equal(m.reinforcements[0]?.guardId,spare.id)
    m.update(4)
    equal(m.reinforcements.length,0)
  }
})

test('an outnumbered captain can ask for help without overriding another company’s direct orders',()=>{
  const {m,spare,north,south}=assault()
  equal(m.order([spare.id],'fields'),undefined)
  m.update(2)
  equal(m.reinforcements[0]?.companyId,north.id)
  equal(m.reinforcements[0]?.guardId,undefined)
  equal(m.commandStatus(south.id).onDuty,1)
  equal(spare.order,'fields')
  equal(m.order([spare.id],'ward'),undefined)
  m.update(2)
  equal(m.reinforcements[0]?.guardId,spare.id)
  equal(m.delegate(south.id,false),undefined)
  m.update(.5)
  equal(m.reinforcements[0]?.companyId,north.id)
  equal(m.reinforcements[0]?.guardId,undefined)
})
