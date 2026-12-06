import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const source = resolve(process.argv[2], 'src/camp-site.ts')
globalThis.matchMedia = () => ({ matches: true })
const { createCamp, campProjects } = await import(pathToFileURL(source).href)
const spec = campProjects.yard
const report = []
for (const degrees of [0, 45, 90, 180, 270]) {
  const camp = createCamp()
  const yaw = degrees * Math.PI / 180
  const plot = { ...spec.preferred, yaw }
  const before = camp.account.gold
  const issue = camp.previewProject('yard', plot)
  assert.equal(camp.account.gold, before)
  assert.equal(camp.buyProject('yard', plot), issue)
  if (issue) {
    assert.equal(camp.account.gold, before)
    report.push({ degrees, issue, gold: before })
    continue
  }
  assert.equal(camp.account.gold, 0)
  const model = camp.group.children.find(object => object.userData.target?.id === 'yard')
  assert.equal(model.rotation.y, yaw)
  assert.equal(model.position.x, plot.x)
  assert.equal(model.position.z, plot.z)
  const door = {
    x: plot.x + Math.cos(yaw)*spec.doorX + Math.sin(yaw)*spec.doorZ,
    z: plot.z - Math.sin(yaw)*spec.doorX + Math.cos(yaw)*spec.doorZ,
  }
  assert.ok(camp.order('Nell', 'yard'))
  camp.update(20)
  const { goal, moving } = camp.state('Nell')
  assert.equal(moving, false)
  assert.ok(Math.hypot(goal.x-door.x, goal.z-door.z) < .001)
  assert.ok(camp.beginWatch())
  for (let i = 0; i < 1400 && camp.raid.phase !== 'finished'; i++) camp.update(.05)
  assert.equal(camp.raid.phase, 'finished')
  assert.equal(camp.account.income.yard, 'Nell')
  assert.equal(model.rotation.y, yaw)
  report.push({ degrees, site: spec.preferred, door, goldAtDawn: camp.account.gold, worker: camp.account.income.yard })
}
assert.ok(report.filter(item => item.worker === 'Nell').length >= 3)
const tight = createCamp()
const edge = { x: -13, z: -6, yaw: 0 }
const reason = tight.previewProject('yard', edge)
assert.ok(reason)
assert.equal(tight.buyProject('yard', edge), reason)
assert.equal(tight.account.gold, 2)
edge.yaw = Math.PI/2
assert.equal(tight.previewProject('yard', edge), undefined)
assert.equal(tight.buyProject('yard', edge), undefined)
assert.equal(tight.account.gold, 0)
report.push({ site: { x: edge.x, z: edge.z }, blockedAtZero: reason, paidAtDegrees: 90 })
console.log(JSON.stringify(report, null, 2))
