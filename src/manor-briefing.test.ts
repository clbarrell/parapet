import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {defencePlan,postPatrol} from './manor-briefing.ts'
import {scoutDrill} from './manor-drill.ts'
import {wardGraph} from './manor-layers.ts'
import {createManor,footprint,type Manor,type Point} from './manor-sim.ts'

type Drill=Parameters<typeof scoutDrill>[0]
const arrivals=new Map<Drill,ReturnType<Manor['snapshot']>>()
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

// Reuse the real town and rider's return, then give every test its own watch.
function briefing(drill:Drill){
  if(!arrivals.has(drill)){
    const {sim}=scoutDrill(drill)
    for(let i=0;i<45&&!sim.scoutReport;i++)sim.update(1)
    ok(sim.scoutReport)
    arrivals.set(drill,sim.snapshot())
  }
  const state=structuredClone(arrivals.get(drill)!)
  const m=createManor(state.scenario)
  m.restore(state)
  const target=m.scoutReport!.targets[0]
  const patrol=m.people.filter(p=>p.job==='guard'&&p.order==='village')
  return {m,target,patrol}
}

for(const drill of ['fields','stores'] as const){
  test(drill+' patrols reach separate clear posts on the defended side and return at the all clear',()=>{
    const {m,target}=briefing(drill)
    const plan=defencePlan(m,target,[])
    const {posts}=plan
    equal(plan.manual,false)
    equal(posts.length,2)
    equal(posts.filter(p=>p.guard.archer).length,1)
    ok(posts.every(p=>p.guard.order==='village'))
    ok(distance(posts[0].at,posts[1].at)>.9)
    const wall=m.buildings.find(b=>b.kind==='wall')!
    const graph=wardGraph(wall),clear=m.canPostGuard
    for(const {at} of posts){
      ok(clear(at.x,at.z))
      if(drill==='stores'){
        const g=target.crossing
        ok(g&&plan.entry)
        equal(graph.at(at),g.to)
        ok(distance(g,at)<4.5)
      }else{
        const b=target.site,size=footprint(b.kind,b.turns)
        equal(graph.at(at),graph.at(b))
        ok(Math.abs(at.x-b.x)>size.x||Math.abs(at.z-b.z)>size.z)
      }
    }
    equal(postPatrol(m,plan,[]),undefined)
    const arrived=()=>posts.every(({at,guard})=>distance(at,guard)<.8)
    ok(!arrived())
    for(let i=0;i<90&&!arrived();i++)m.update(.5)
    ok(arrived())
    const posted=defencePlan(m,target,[]).stationed
    ok(posts.every(({guard})=>posted.includes(guard)))
    for(let i=0;i<360&&!m.completed;i++)m.update(1)
    equal(m.completed,1)
    ok(posts.every(({guard})=>!guard.station&&guard.order==='village'))
    ok(postPatrol(m,plan,[]))
  })
}

test('a shared crossing counts nearby defenders for both targets but credits one patrol assignment',()=>{
  const {m,target}=briefing('stores')
  ok(target.crossing)
  const other={...target,site:m.buildings.find(b=>b.kind==='cottage')!}
  const plan=defencePlan(m,target,[])
  equal(postPatrol(m,plan,[]),undefined)
  m.update(20)
  const actual=defencePlan(m,target,[]),neighbour=defencePlan(m,other,[])
  equal(actual.stationed.length,2)
  ok(actual.present>=2)
  equal(neighbour.present,actual.present)
  equal(neighbour.stationed.length,0)
})

test('a free archer is paired with an escort even when two melee patrols are nearer',()=>{
  const {m,target,patrol}=briefing('fields')
  const archer=patrol.find(p=>p.archer)!
  const melee=patrol.filter(p=>!p.archer)
  ok(melee.length>=2)
  Object.assign(archer,{x:15,z:8})
  Object.assign(melee[0],{x:-15,z:8})
  Object.assign(melee[1],{x:-14,z:8})
  const plan=defencePlan(m,target,[])
  equal(plan.posts.length,2)
  ok(plan.posts.some(p=>p.guard===archer))
  ok(plan.posts.some(p=>!p.guard.archer))
})

test('explicit selection never substitutes free guards for wounded or already posted guards',()=>{
  const {m,target,patrol:[chosen,wounded]}=briefing('fields')
  wounded.hp=0
  wounded.woundedUntil=m.time+60
  const ids=[chosen.id,wounded.id]
  const plan=defencePlan(m,target,ids)
  ok(plan.manual)
  deepEqual(plan.posts.map(p=>p.guard.id),[chosen.id])
  equal(postPatrol(m,plan,ids),undefined)
  equal(defencePlan(m,target,ids).posts.length,0)
  equal(defencePlan(m,target,[wounded.id]).posts.length,0)
  ok(m.people.every(p=>!p.station||p===chosen))
})

test('automatic posts preserve a delegated captain, company patrol and temporary relief',()=>{
  const {m,target,patrol}=briefing('stores')
  const captain=m.people.find(p=>p.job==='guard'&&p.order==='gate')!
  const missing=m.people.find(p=>p.job==='guard'&&p.order==='fields')!
  const member=patrol.find(p=>p.archer)!
  equal(m.createCompany('Gate watch',[captain.id,missing.id,member.id]),undefined)
  const company=m.companies[0]
  equal(m.appointCaptain(company.id,captain.id),undefined)
  equal(m.defendWard(company.id,m.wards[0].id),undefined)
  equal(m.delegate(company.id,true),undefined)
  missing.hp=0
  missing.woundedUntil=m.time+60
  m.update(.5)
  const helper=m.commandStatus(company.id).reliefId
  ok(helper)
  // This archer still belongs to the company during a personal village order.
  equal(m.order([member.id],'village'),undefined)
  const plan=defencePlan(m,target,[])
  ok(plan.posts.length)
  ok(plan.posts.every(({guard})=>guard.id!==helper&&!company.members.includes(guard.id)))
  equal(postPatrol(m,plan,[]),undefined)
  ok(m.commandStatus(company.id).active)
  equal(m.commandStatus(company.id).reliefId,helper)
  equal(member.order,'village')
  ok(defencePlan(m,target,[captain.id]).diverts)
})

test('a reassignment or occupied position invalidates the entire preview before orders go out',()=>{
  const {m,target,patrol}=briefing('fields')
  const plan=defencePlan(m,target,[])
  const [first,second]=plan.posts
  equal(m.order([second.guard.id],'gate'),undefined)
  ok(postPatrol(m,plan,[]))
  equal(first.guard.order,'village')
  equal(second.guard.order,'gate')

  const ids=[first.guard.id,second.guard.id]
  const manual=defencePlan(m,target,ids)
  const third=patrol.find(p=>!ids.includes(p.id))!
  equal(m.order([third.id],'move',manual.posts[1].at),undefined)
  ok(postPatrol(m,manual,ids))
  equal(first.guard.order,'village')
  equal(second.guard.order,'gate')
  deepEqual(third.station,manual.posts[1].at)
})
