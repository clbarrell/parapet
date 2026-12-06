/* Compare the same paid Track gate and the same Maud post at different order times. */
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

globalThis.matchMedia = () => ({ matches:true })
const { createCamp } = await import(pathToFileURL(resolve(process.argv[2], 'src/camp-site.ts')).href)
const tick = .05

function settle(camp) {
  if (camp.raid.phase === 'finished') assert.ok(camp.nextWatch())
  assert.ok(camp.beginWatch())
  for (let n=0; n<2400 && camp.raid.phase !== 'finished'; n++) camp.update(tick)
  assert.equal(camp.raid.phase, 'finished')
}

function actual(wait) {
  const camp = createCamp()
  assert.equal(camp.buyProject('yard', camp.markSites('yard')[0]), undefined)
  assert.ok(camp.order('Maud', 'cart'))
  settle(camp)
  assert.equal(camp.buyPlan('meadow'), undefined)
  settle(camp)
  assert.equal(camp.buyPalisade(), undefined)
  assert.ok(camp.order('Maud', {kind:'wall',id:'meadow',at:{x:11,z:6}}))
  camp.update(20)
  settle(camp)
  assert.ok(camp.nextWatch())
  assert.equal(camp.buyGate('track'), undefined)
  assert.ok(camp.beginWatch())
  for (let n=0; n<600 && !camp.warningOrder; n++) camp.update(tick)
  assert.equal(camp.warningOrder?.id, 'track')
  const startingGold = camp.account.gold
  const initialWindow = camp.interceptWindow?.(camp.warningOrder).latest
  for (let n=0; n<Math.round(wait/tick); n++) camp.update(tick)
  const forecast = camp.predictIntercept('Maud', camp.warningOrder)
  const remaining = camp.interceptWindow?.(camp.warningOrder).latest
  const order = camp.warningOrder
  assert.ok(order)
  if (wait !== null) assert.ok(camp.order('Maud', order))
  for (let n=0; n<2400 && camp.raid.phase !== 'finished'; n++) camp.update(tick)
  assert.equal(camp.raid.phase, 'finished')
  return { delay:wait, startingGold, initialWindow, remaining, observed:camp.raid.result, damage:camp.yard.damage,
    firstSightInMotion:camp.firstSight?.moving, immediateOrderCouldTurn:forecast?.canTurn??false }
}

const observations = [0,1,2,3,4,5,6,null].map(actual)
assert.ok(observations.every(o=>o.startingGold===observations[0].startingGold))
assert.equal(observations[0].observed, 'Maud')
assert.equal(observations[0].firstSightInMotion, true)
assert.equal(observations.at(-1).observed, 'damaged')
for (const o of observations.filter(o=>o.delay !== null)) {
  assert.equal(o.immediateOrderCouldTurn, o.observed === 'Maud')
  if (o.remaining !== undefined) {
    assert.equal(o.remaining>0, o.observed === 'Maud')
    assert.ok(Math.abs(o.remaining-Math.max(0,o.initialWindow-o.delay))<0.3)
  }
}
console.log(JSON.stringify(observations, null, 2))
