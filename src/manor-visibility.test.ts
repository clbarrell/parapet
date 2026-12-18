import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {inSight,sightLines} from './manor-visibility.ts'

test('fog leaves the village visible and hides a distant march until it approaches',()=>{
  const m=createManor(makeScenario(40293,{estate:'woodland'}))
  m.update(m.nextRaid-29)
  ok(m.enemies.length)
  const view=sightLines(m)
  ok(m.buildings.every(b=>inSight(view,b)))
  ok(m.enemies.every(e=>!inSight(view,e)))
  m.update(25)
  ok(m.enemies.some(e=>inSight(sightLines(m),e)))
})

test('tower sight requires a finished, standing tower and follows the scout when it falls',()=>{
  const m=createManor(makeScenario(40293,{estate:'border',threat:'quiet'}))
  const tower=m.buildings.find(b=>b.kind==='watch')!
  const far={x:-48,z:10}
  const visible=()=>inSight(sightLines(m),far)
  ok(visible())
  tower.progress=.99
  equal(visible(),false)
  tower.progress=1
  tower.hp=0
  equal(visible(),false)
  const rider=m.people.find(p=>p.job==='guard')!
  Object.assign(rider,{x:-33,z:10,order:'scout',scoutStage:'approach'})
  equal(visible(),false)
  rider.scoutStage='outbound'
  ok(visible())
  rider.hp=0
  equal(visible(),false)
})
