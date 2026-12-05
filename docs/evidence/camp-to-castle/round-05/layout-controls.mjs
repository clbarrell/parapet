import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

globalThis.matchMedia = () => ({matches: true})
const {createCamp, commonSite} = await import(pathToFileURL(resolve(process.argv[2], 'src/camp-site.ts')).href)

function finish(camp) {
  if (camp.raid.phase === 'finished') assert.ok(camp.nextWatch())
  assert.ok(camp.beginWatch())
  for (let tick=0; tick<2500 && camp.raid.phase !== 'finished'; tick++) camp.update(.05)
  assert.equal(camp.raid.phase, 'finished')
}

function compare(gate, paintHall=false, lookout) {
  const camp = createCamp(false)
  assert.equal(camp.buyProject('rough', commonSite),undefined)
  finish(camp)
  assert.equal(camp.buyProject('hall', commonSite), undefined)
  assert.ok(camp.order('Maud', 'cart'))
  camp.update(5)
  finish(camp)
  assert.equal(camp.buyPlan('track'), undefined)
  finish(camp)
  assert.equal(camp.buyProject('yard',camp.markSites('yard')[0]), undefined)
  finish(camp)
  camp.update(4)
  assert.equal(camp.buyPalisade(), undefined)
  for (let n=5; n<=7; n++) {
    assert.ok(camp.order('Maud', {kind:'wall',id:'meadow',at:{x:9,z:-1.65}}))
    camp.update(12)
    finish(camp)
    if (n===5 && !lookout) assert.equal(camp.buyProject('cottage',camp.markSites('cottage')[0]), undefined)
  }
  assert.equal(camp.buyGate(gate),undefined)
  if (lookout) {
    assert.equal(camp.buyProject('lookout',camp.markSites('lookout')[0]),undefined)
    if (lookout === 'staffed') {
      assert.ok(camp.order('Bram','lookout'))
      camp.update(20)
      assert.equal(camp.staffed,'Bram')
    }
  }
  if (paintHall) {
    const hall = camp.group.children.find(model=>model.userData.target?.id === 'common')
    let painted = 0
    hall.traverse(piece=>{
      if (!piece.isMesh || Array.isArray(piece.material) || !piece.material.color) return
      piece.material = piece.material.clone()
      piece.material.color.setHex(0x5e788a)
      painted++
    })
    assert.ok(painted>0)
  }
  assert.ok(camp.nextWatch())
  const result = {watch:camp.raid.night, gold:camp.account.gold, people:camp.residents.slice(), startSacks:camp.raid.sacks}
  assert.ok(camp.beginWatch())
  result.waveSize = camp.group.getObjectByName('Three dawn raiders').children.length
  result.target = camp.raid.target.id
  result.light = camp.raid.firstLight
  for (let tick=0; tick<2500 && camp.raid.phase!=='finished'; tick++) {
    camp.update(.05)
    if (result.cue===undefined && camp.warningOrder) {
      result.cue = camp.warningOrder.id
      result.seconds = camp.raid.seconds
    }
  }
  assert.equal(camp.raid.phase, 'finished')
  return {...result, result:camp.raid.result, damage:camp.yard.damage, endSacks:camp.raid.sacks}
}

const track = compare('track')
const back = compare('back')
const unchanged = compare('track')
const cosmetic = compare('track',true)
assert.deepEqual(unchanged,track)
assert.deepEqual(cosmetic,track)
assert.equal(track.target,'track')
assert.equal(back.target,'back')
for (const field of ['watch','gold','people','startSacks','waveSize','light','result','endSacks']) {
  assert.deepEqual(track[field],back[field])
}
const vacant = compare('track',false,'vacant')
const staffed = compare('track',false,'staffed')
assert.deepEqual(staffed.people,vacant.people)
assert.equal(staffed.gold,vacant.gold)
assert.equal(staffed.cue,vacant.cue)
assert.ok(staffed.seconds >= vacant.seconds + 2)
console.log(JSON.stringify({track, back, unchanged, cosmetic, lookout:{vacant,staffed}},null,2))
