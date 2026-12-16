import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {createRoutes} from './manor-routes.ts'
import {surveyExtension} from './manor-extension.ts'

const north=[{x:1,z:-16},{x:1,z:-22},{x:7,z:-22},{x:7,z:-16}]
const south=[{x:-6,z:-3},{x:-6,z:0},{x:6,z:0},{x:6,z:-3}]
const start=(stage='fort')=>createManor(makeScenario(stage==='stronghold'?7:1,{estate:'woodland',landscape:'hill',stage}))

test('only the surveyed spans are paid for, reserved and refunded',()=>{
  const m=start()
  const at={x:4,z:-22}
  equal(m.canPlace('watch',at),undefined)
  equal(m.build('watch',{x:-7,z:-7}),undefined)
  const paid={...m.resources}
  const {plan}=surveyExtension(m.scenario,m.buildings,north)
  equal(m.extendWall(north),undefined)
  ok(m.queue[1].extension)
  ok(m.extendWall(north))
  equal(m.resources.timber,paid.timber-plan.timber)
  equal(m.resources.gold,paid.gold-plan.gold)
  equal(m.cancel(m.queue[1].id),undefined)
  deepEqual(m.resources,paid)
  equal(m.buildings.filter(b=>b.kind==='wall').length,1)
  m.resources.timber=0
  equal(m.extensionLock(),undefined)
  ok(m.extensionLock(plan))
  ok(m.extendWall(north))
  equal(m.resources.gold,paid.gold)
})

test('an inherited yard remains active until the new spans finish, even through a save',()=>{
  const m=start()
  const watch={x:4,z:-22}
  equal(m.extendWall(north),undefined)
  ok(m.canPlace('watch',watch))
  m.update(23)
  const r=start()
  r.restore(JSON.parse(JSON.stringify(m.snapshot())))
  const old=r.buildings.find(b=>b.kind==='wall')!
  equal(old.enclosure,undefined)
  equal(old.progress,1)
  const project=r.queue[0]
  ok(project.progress>0&&project.progress<1)
  const extension=project.extension!
  r.update(36)
  equal(r.queue.length,0)
  deepEqual(old.enclosure,extension.outer)
  equal(r.buildings.find(b=>b.kind==='wall'),old)
  equal(r.buildings.includes(project),false)
  equal(old.dividers?.length,1)
  ok(r.canPlace('watch',watch))
  const route=createRoutes(r.scenario,r.buildings)
  const from={x:2,z:-15},to={x:2,z:-18}
  ok(route(from,to).some(p=>p.x>=3))
  const timber=r.resources.timber
  equal(r.removeDivider(0),undefined)
  equal(r.resources.timber,timber+extension.salvage)
  ok(r.removeDivider(0))
  deepEqual(route(from,to),[to])
})

test('a second ward leaves the inner stone gate in place and blocks its salvage',()=>{
  const m=start('stronghold')
  const stone=m.buildings.find(b=>b.kind==='gatehouse')!
  const before={...stone}
  equal(m.extendWall(south),undefined)
  m.update(35)
  deepEqual(stone,before)
  ok(m.dividerLock(0)?.includes('stone'))
  ok(m.removeDivider(0))
  equal(m.extendWall(north),undefined)
  m.update(50)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  equal(wall.dividers?.length,2)
  deepEqual(stone,before)
})

test('reserve the future courtyard entrance while builders work',()=>{
  const m=start(),site={x:5,z:-18.5}
  equal(m.canPlace('watch',site),undefined)
  equal(m.extendWall([{x:0,z:-16},{x:0,z:-25},{x:10,z:-25},{x:10,z:-16}]),undefined)
  equal(m.canPlace('watch',site),'Leave the extension clear.')
})
