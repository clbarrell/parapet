import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {villageLife} from './manor-life.ts'
import {makeScenario} from './manor-scenario.ts'

function estate(){
  const m=createManor(makeScenario(1,{estate:'woodland',landscape:'hill',stage:'fort'}))
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const store=m.buildings.find(b=>b.kind==='store')!
  const civilians=m.people.filter(p=>p.job!=='guard')
  const life=villageLife(m.scenario,m.buildings,store,m.resources,civilians)
  return {m,life,wall,civilians}
}

test('a shared door accepts a crowd through the inherited gate and villagers disperse afterwards',()=>{
  const {life,civilians}=estate()
  const door={x:0,z:-7.5}
  life.refresh()
  for(const p of civilians)ok(life.reachable(p,door))
  for(let i=0;i<300;i++){
    for(const p of civilians){
      if(p.sheltered)continue
      const old=p.z
      p.sheltered=life.shelter(p,door,.1)
      if(old>-3&&p.z<=-3)ok(Math.abs(p.x)<1.6)
    }
    life.separate()
  }
  for(const p of civilians){
    ok(p.sheltered,p.name+' stuck at '+p.x+','+p.z)
    ok(Math.hypot(p.x,p.z+7.5)<=.75)
    p.sheltered=false
  }
  for(let i=0;i<200;i++){
    for(const p of civilians)life.civilian(p,0,i/10,.1,p.home)
    life.separate()
  }
  ok(civilians.some(p=>p.z>0))
})

test('walking to safety uses the new gate and the retained gate and rejects a sealed yard',()=>{
  const {m,life,civilians,wall}=estate()
  equal(m.extendWall([{x:1,z:-16},{x:1,z:-22},{x:7,z:-22},{x:7,z:-16}]),undefined)
  m.update(60)
  const p=civilians[0],goal={x:4,z:-19}
  Object.assign(p,{x:5,z:-1})
  life.refresh()
  ok(life.reachable(p,goal))
  const gate=wall.dividers![0].gates[0]
  let crossed=false
  for(let i=0;i<200;i++){
    const old=p.z
    if(life.shelter(p,goal,.1))break
    if(old>-16&&p.z<=-16){
      ok(Math.abs(p.x-gate.x)<1.6)
      crossed=true
    }
  }
  ok(crossed)
  ok(Math.hypot(p.x-goal.x,p.z-goal.z)<.75)
  wall.dividers![0].gates=[]
  wall.enclosure!.gates=[]
  life.refresh()
  equal(life.reachable(p,{x:0,z:-7.5}),false)
  equal(life.reachable(p,{x:0,z:-10}),false)
})

test('villagers detour around stationary guards during a recall from work',()=>{
  const m=createManor(makeScenario(25,{stage:'fort',threat:'quiet'}))
  m.update(25)
  const life=villageLife(m.scenario,m.buildings,m.buildings.find(b=>b.kind==='store')!,m.resources,m.people)
  const civilians=m.people.filter(p=>p.job!=='guard')
  const door={x:0,z:-7.5}
  life.refresh()
  for(let i=0;i<300;i++){
    for(const p of civilians)if(!p.sheltered)p.sheltered=life.shelter(p,door,.1)
    life.separate()
  }
  ok(civilians.every(p=>p.sheltered))
})
