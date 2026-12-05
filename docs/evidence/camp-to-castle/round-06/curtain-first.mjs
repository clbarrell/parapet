import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

// Use the ordinary game model and earn every purchase in this alternate order.
globalThis.matchMedia = () => ({matches:true})
const {createCamp} = await import(pathToFileURL(resolve(process.argv[2],'src/camp-site.ts')).href)
const camp = createCamp(false)
const trace = []
function record(action) {
  const {plan,gate,open,stoneGate,stone,damage} = camp.yard
  trace.push({action,watch:camp.raid.night,gold:camp.account.gold,sacks:camp.raid.sacks,
    people:[...camp.residents],plan,gate,open,stoneGate,stone:[...stone],damage:[...damage]})
}
function finish() {
  if (camp.raid.phase==='finished') assert.ok(camp.nextWatch())
  assert.ok(camp.beginWatch())
  for (let frame=0;frame<3000 && camp.raid.phase!=='finished';frame++) camp.update(.05)
  assert.equal(camp.raid.phase,'finished')
  record('settled '+camp.raid.result)
}
function afford(cost) {
  while (camp.account.gold<cost) finish()
}
function buy(id) {
  const site=camp.markSites(id)[0]
  assert.ok(site, camp.buildingLock(id))
  assert.equal(camp.buyProject(id,site),undefined)
  record('built '+id)
}
function repairIfSplit(id) {
  if (!camp.yard.damage.includes(id)) return
  afford(1)
  assert.equal(camp.buyRepair(id),undefined)
  record('repaired '+id)
}

const startingGold=camp.account.gold
assert.ok(camp.stoneIssue('stonewall','track'))
assert.ok(camp.buyStone('stonegate','track'))
assert.equal(camp.account.gold,startingGold)
buy('yard')
finish()
assert.equal(camp.buyPlan('meadow'),undefined)
finish()
assert.equal(camp.buyPalisade(),undefined)
afford(3)
buy('mason')
// Protect the usual pre-gate route whenever a watch is needed to earn gold.
assert.ok(camp.order('Maud',{kind:'wall',id:'meadow',at:{x:11,z:0}}))
camp.update(24)
for (const id of ['back','west','track','meadow']) {
  afford(4)
  repairIfSplit(id)
  const old=camp.account.gold
  assert.equal(camp.buyStone('stonewall',id),undefined)
  assert.equal(camp.account.gold,old-3)
  assert.ok(camp.yard.stone.includes(id))
  assert.equal(camp.yard.gate,undefined)
  record('converted '+id)
}
assert.equal(camp.yard.stone.length,4)
afford(6)
assert.ok(camp.buyStone('stonegate','track'))
repairIfSplit('track')
assert.equal(camp.buyGate('track'),undefined)
assert.equal(camp.yard.stoneGate,false)
const before=camp.account.gold
assert.ok(camp.buyStone('stonegate','back'))
assert.equal(camp.account.gold,before)
assert.equal(camp.buyStone('stonegate','track'),undefined)
assert.equal(camp.account.gold,before-4)
assert.ok(camp.yard.stoneGate)
assert.equal(camp.yard.stone.length,4)
record('stone gatehouse in the existing circuit')
console.log(JSON.stringify(trace,null,2))
