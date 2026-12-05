import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

globalThis.matchMedia = () => ({matches:true})
const source = pathToFileURL(resolve(process.argv[2],'src/camp-site.ts')).href
const {createCamp, campProjects, commonSite} = await import(source)

function replay(branch, evacuate, control) {
  const camp = createCamp()
  const events = []
  function record(action) {
    const r = camp.refuge
    events.push({action,watch:camp.raid.night,gold:camp.account.gold,grain:camp.raid.sacks,
      people:[...camp.residents],projects:[...camp.completed],gate:camp.yard.gate,open:camp.yard.open,
      damage:[...camp.yard.damage],stone:[...camp.yard.stone],forced:camp.yard.forcedOpen,castle:camp.castle,
      refuge:r.built ? {x:r.at.x,z:r.at.z,raised:r.raised,stage:r.stage,fitted:r.fitted,
        reserve:r.reserve,used:r.used,rattled:[...r.rattled],sheltered:[...r.shelteredLast]} : undefined})
  }
  function next(expose=false) {
    if (camp.raid.phase==='finished') assert.ok(camp.nextWatch())
    assert.ok(camp.beginWatch())
    let ordered=false, opened=false
    for (let n=0;n<3000 && camp.raid.phase!=='finished';n++) {
      camp.update(.05)
      if (!expose && !ordered && camp.warningOrder) ordered=camp.order('Maud',camp.warningOrder)
      if (expose && !opened && camp.raid.yardExposed) {
        opened=true
        if (evacuate) {
          const moving=camp.shelterVillagers()
          assert.deepEqual([...moving].sort(),['Bram','Nell','Rowan'])
        }
        record(evacuate ? 'yard exposed, ordered fallback' : 'yard exposed, stayed in hall and cottage')
      }
    }
    assert.equal(camp.raid.phase,'finished')
    record('settled '+camp.raid.result)
    return opened
  }
  function afford(cost) {
    for (let n=0;n<12 && camp.account.gold<cost;n++) next()
    assert.ok(camp.account.gold>=cost,'project remains affordable from work')
  }
  function buy(id, plot) {
    afford(campProjects[id].price)
    const options=camp.markSites(id)
    const site=plot ? options.find(plot) : options[0]
    assert.ok(site,'a compatible '+id+' site is available')
    assert.equal(camp.buyProject(id,site),undefined)
    record('built '+id)
  }
  buy('yard')
  assert.ok(camp.order('Maud','cart'))
  camp.update(12)
  next()
  assert.equal(camp.buyProject('rough',commonSite),undefined)
  next()
  assert.equal(camp.buyProject('hall',commonSite),undefined)
  next()
  assert.equal(camp.buyPlan('meadow'),undefined)
  next()
  assert.equal(camp.buyPalisade(),undefined)
  buy('cottage')
  next()
  assert.equal(camp.buyGate('track'),undefined)
  next()
  buy('hold',at=>camp.onShelf(at)===(branch==='shell'))
  if (control==='timber') {
    assert.ok(camp.order('Bram','refuge'))
    const before=camp.state('Bram')
    assert.ok(before.moving)
    for (let n=0;n<1600 && camp.state('Bram').moving;n++) camp.update(.05)
    const after=camp.state('Bram')
    assert.equal(after.shelter,'hold')
    assert.equal(after.visible,false)
    record('Bram reached the unconverted timber strongpoint')
    return {events,order:{walkSeconds:before.seconds,destination:after.goal,shelter:after.shelter}}
  }
  const oldSite=camp.refuge.at.clone()
  buy('mason')
  afford(5)
  if (branch==='tower') {
    const gold=camp.account.gold
    assert.match(camp.buyRefuge('shell'),/raised|shelf/i)
    assert.equal(camp.account.gold,gold)
    record('shell rejected on lower ground')
  }
  assert.equal(camp.buyRefuge(branch),undefined)
  assert.ok(oldSite.equals(camp.refuge.at))
  assert.ok(camp.buyRefuge(branch==='shell' ? 'tower' : 'shell'))
  assert.ok(camp.refugeIssue('ready'),'Stores still needed')
  buy('stores')
  afford(3)
  assert.equal(camp.buyRefuge('ready'),undefined)
  assert.equal(camp.castle,false)
  record('fitted '+branch)
  function repair(id) {
    if (!camp.yard.damage.includes(id)) return
    afford(1)
    assert.equal(camp.buyRepair(id),undefined)
    record('repaired '+id)
  }
  afford(5)
  repair('track')
  camp.update(25)
  assert.equal(camp.buyStone('stonegate','track'),undefined)
  for (const id of ['back','west','track','meadow']) {
    afford(4)
    repair(id)
    camp.update(25)
    assert.equal(camp.castle,false)
    assert.equal(camp.buyStone('stonewall',id),undefined)
    record('converted '+id)
  }
  assert.equal(camp.castle,true)
  // A deliberately unguarded gate lets the next matching watch reach the yard.
  if (control!=='forced' && !camp.yard.open) camp.toggleGate()
  assert.ok(camp.order('Maud',{x:-13,z:-9}))
  camp.update(25)
  let exposed=false
  for (let n=0;n<(control==='forced' ? 12 : 5) && !exposed;n++) exposed=next(true)
  assert.ok(exposed)
  const result=camp.refuge
  assert.equal(result.stage,branch)
  if (evacuate) {
    assert.deepEqual([...result.shelteredLast].filter(id=>id!=='Maud').sort(),['Bram','Nell','Rowan'])
    if (control==='forced') {
      assert.equal(camp.raid.result,'Nell')
      assert.equal(result.used,0)
    } else assert.equal(result.used,1,JSON.stringify(events.slice(-2)))
  } else assert.deepEqual([...result.rattled].sort(),['Bram','Nell','Rowan'])
  if (control==='forced') {
    assert.ok(camp.yard.forcedOpen)
    const before=camp.account.gold
    repair('track')
    assert.equal(camp.account.gold,before-1)
    assert.equal(camp.yard.open,false)
    assert.equal(camp.yard.forcedOpen,false)
    assert.ok(!camp.yard.damage.includes('track'))
  } else if (camp.yard.open) camp.toggleGate()
  const beforeRecovery=camp.account.gold
  next()
  assert.equal(camp.account.gold-beforeRecovery,evacuate ? 4 : 2)
  const beforeReturn=camp.account.gold
  next()
  assert.equal(camp.account.gold-beforeReturn,4)
  return events
}

const tower=replay('tower',true)
const shell=replay('shell',true)
const missed=replay('shell',false)
const timber=replay('tower',false,'timber')
const forced=replay('shell',true,'forced')
console.log(JSON.stringify({tower,shell,missed,timber,forced},null,2))
