import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { commonSite, cottagePrice, createCamp, dawnIncome } from './camp-site.ts'
import { gatePrice, palisadePrice, repairPrice, timberPlans } from './camp-timber.ts'

// The cottage normally checks the browser preference before adding chimney smoke.
Object.assign(globalThis, { matchMedia: () => ({matches:true}) })

const westOfFire = {x:-3,z:.65}, atBend = {x:6.35,z:8.75}

function finishWatch(camp: ReturnType<typeof createCamp>) {
  for (let i=0; i<840 && camp.raid.phase!=='finished'; i++) camp.update(.05)
  equal(camp.raid.phase,'finished')
}

test('one timber load buys either a second guard or a watch, and starting over restores the choice', () => {
  const camp = createCamp(true,'study')
  const actor = (name: string) => camp.group.children.find(p => p.userData.target?.id === name)
  ok(!actor('Rowan'))
  ok(camp.build('cottage')); equal(camp.build('watch'), false)
  ok(!actor('watch'))
  const rowan = actor('Rowan')!, home = rowan.position.clone()
  ok(camp.order('Rowan', {x:6.35,z:8.75})); camp.update(0)
  ok(rowan.position.distanceTo(home) > 5); equal(rowan.position.y, 0)
  camp.restart(); ok(!actor('Rowan')); ok(!actor('cottage'))
  ok(camp.build('watch')); equal(camp.build('cottage'), false)
  camp.update(0); ok(actor('watch')); ok(!actor('Rowan')); equal(actor('Maud')!.position.y, 1.35)
})

test('Maud can turn back partway up the steps without jumping to either end', () => {
  const camp = createCamp(false,'study'), maud = camp.group.children.find(p => p.userData.target?.id === 'Maud')!
  const fire = maud.position.clone(), previous = fire.clone()
  camp.build('watch')
  for (let i = 0; i < 150 && maud.position.y < .7; i++) { previous.copy(maud.position); camp.update(.025) }
  ok(maud.position.y > .6 && maud.position.y < .85)
  camp.order('Maud', 'home'); camp.update(.025)
  ok(maud.position.distanceTo(previous) < 1e-6)
  camp.update(10); ok(maud.position.distanceTo(fire) < 1e-6)
})

test('the first watch risks one sack, not settlers or shelter, and a timely path order saves it', () => {
  for (const reduced of [false,true]) {
    const camp = createCamp(reduced,'study'), tentsAndPeople = camp.group.children.filter(o => o.userData.target?.kind === 'plot' || o.userData.target?.kind === 'person')
    for (const posted of [false,true]) {
      ok(camp.order('Maud',westOfFire))
      ok(camp.beginWatch()); equal(camp.raid.sacks, 3); equal(camp.beginWatch(), false)
      equal(camp.build('watch'), false)
      for (let i = 0; i < 620; i++) {
        if (posted && i === 40) ok(camp.order('Maud',atBend))
        camp.update(.05)
        if (!posted && camp.raid.phase !== 'finished') {
          equal(camp.group.getObjectByName('Prowler')!.visible,false); equal(camp.raid.sacks,3); equal(camp.raid.witness,undefined)
        }
      }
      equal(camp.raid.phase,'finished'); equal(camp.raid.result,posted ? 'Maud' : 'stolen')
      equal(camp.raid.sacks,posted ? 3 : 2)
      ok(tentsAndPeople.every(o => o.parent === camp.group && o.visible))
    }
  }
})

test('a late lookout sees the stolen sack on its way out, even with reduced motion', () => {
  for (const reduced of [false,true]) {
    const camp = createCamp(reduced); ok(camp.order('Maud',westOfFire)); camp.beginWatch()
    for (let i=0; i<600 && camp.raid.phase==='approach'; i++) camp.update(.05)
    equal(camp.raid.phase,'withdraw'); equal(camp.raid.sacks,3); equal(camp.raid.witness,undefined)
    ok(camp.order('Maud',atBend)); camp.update(.05); ok(camp.state('Maud').moving)
    for (let i=0; i<300 && !camp.raid.witness; i++) camp.update(.05)
    equal(camp.raid.witness,'Maud'); equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,2)
    const hood = camp.group.getObjectByName('Prowler')!
    ok(hood.visible)
    // Once the hood stops advancing on screen it must fade there, not track the retreat.
    let frozen = 0, prev = hood.position.clone()
    for (let i=0; i<300 && hood.visible; i++) {
      prev.copy(hood.position); camp.update(.025)
      if (hood.visible && hood.position.equals(prev)) frozen++
    }
    equal(hood.visible,false); equal(frozen>1,!reduced)
  }
})

test('the meadow bypasses the old post; night two keeps the camp, Maud’s station and the actual remaining grain', () => {
  for (const guardBend of [true,false]) for (const guardCart of [false,true]) {
    const camp = createCamp(), residentsAndTents = camp.group.children.filter(o => o.userData.target?.kind === 'plot' || o.userData.target?.kind === 'person')
    const runWatch = () => { ok(camp.beginWatch()); for (let i=0; i<620; i++) camp.update(.05) }
    equal(camp.nextWatch(),false); equal(camp.raid.sacks,3)
    const post = guardBend ? atBend : westOfFire
    ok(camp.order('Maud',post)); runWatch()
    ok(camp.nextWatch()); equal(camp.nextWatch(),false); equal(camp.build('cottage'),false)
    equal(camp.raid.sacks,guardBend ? 3 : 2); equal(camp.state('Maud').goal.x,post.x); equal(camp.state('Maud').goal.z,post.z)
    if (guardCart) camp.order('Maud','cart')
    runWatch(); equal(camp.raid.result,guardCart ? 'Maud' : 'stolen')
    equal(camp.raid.sacks,1 + Number(guardBend) + Number(guardCart)); equal(camp.beginWatch(),false)
    ok(residentsAndTents.every(o => o.parent === camp.group && o.visible)); equal(camp.built,undefined)
  }
})

test('a missed watch funds a cottage, a later dawn brings one villager, and the third watch keeps the same site', () => {
  const camp = createCamp(true), site = {x:-6,z:-3}
  const actor = (id: string) => camp.group.children.find(p=>p.userData.target?.id === id)
  const original = ['Maud','Nell','Bram','common','red-tent','cart','logs'].map(id=>actor(id))
  const finish = () => {
    for (let i=0; i<620 && camp.raid.phase!=='finished'; i++) camp.update(.05)
    equal(camp.raid.phase,'finished')
  }

  const startGold = camp.account.gold
  ok(camp.buyProject('cottage',site)); camp.update(90)
  equal(camp.account.gold,startGold)
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  ok(camp.beginWatch()); finish()
  equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,2)
  equal(camp.account.gold,startGold+dawnIncome)
  camp.update(30); equal(camp.account.gold,startGold+dawnIncome)

  ok(camp.previewProject('cottage',{x:-.5,z:.65})); ok(camp.buyProject('cottage',{x:40,z:10}))
  ok(camp.previewProject('cottage',{x:6.35,z:8.75}))
  ok(camp.order('Maud',{x:-10,z:-3})); camp.update(0)
  ok(camp.order('Maud',{x:-3.65,z:-3}))
  equal(camp.previewProject('cottage',site),'Leave room for residents and their orders.')
  ok(camp.order('Maud',site)); camp.update(0)
  ok(camp.previewProject('cottage',site))
  ok(camp.order('Maud','cart')); camp.update(0)
  equal(camp.previewProject('cottage',site),undefined); camp.clearBuildPreview()
  equal(camp.account.gold,startGold+dawnIncome); equal(camp.account.capacity,3); equal(actor('cottage'),undefined)
  equal(camp.buyProject('cottage',site),undefined)
  deepEqual(camp.account,{gold:startGold+dawnIncome-cottagePrice,capacity:4,cottage:true,arrived:undefined})
  equal(camp.residents.length,3); equal(actor('Rowan'),undefined)
  const cottage = actor('cottage')!
  equal(cottage.position.x,site.x); equal(cottage.position.z,site.z)
  ok(camp.buyProject('cottage',{x:-11,z:-5})); equal(camp.account.gold,0)

  ok(camp.nextWatch()); ok(camp.beginWatch()); ok(camp.buyProject('cottage',{x:-11,z:-5})); equal(camp.account.gold,0)
  finish(); equal(camp.raid.result,'Maud'); equal(camp.raid.sacks,2)
  equal(camp.account.arrived,'Rowan'); equal(camp.account.gold,dawnIncome)
  equal(camp.role('Rowan'),'Villager'); equal(camp.residents.length,4)
  const rowan = actor('Rowan'), watchPost = camp.state('Maud').goal.clone()

  ok(camp.nextWatch()); equal(camp.raid.night,3); ok(camp.state('Maud').goal.equals(watchPost))
  ok(camp.beginWatch()); finish(); camp.update(30)
  equal(camp.raid.sacks,2); equal(camp.account.gold,2*dawnIncome)
  equal(camp.account.arrived,undefined); equal(camp.residents.length,4)
  equal(actor('Rowan'),rowan); equal(actor('cottage'),cottage)
  ok(original.every(o=>o?.parent===camp.group))
})

test('a prowler reaching an empty cart takes nothing and the camp earns its normal dawn income', () => {
  const camp = createCamp(true), startGold = camp.account.gold
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  for (let night=1; night<=4; night++) {
    if (night > 1) ok(camp.nextWatch())
    ok(camp.beginWatch())
    for (let i=0; i<620 && camp.raid.phase!=='finished'; i++) camp.update(.05)
    equal(camp.raid.phase,'finished')
    equal(camp.raid.result,night === 4 ? 'empty' : 'stolen')
    equal(camp.raid.sacks,Math.max(0,3-night)); equal(camp.account.gold,startGold+night*dawnIncome)
    equal(camp.account.capacity,3); equal(camp.residents.length,3)
  }
})

test('the missed opening still funds a hall and yard, the same settlement repairs a split span and uses the converted gate', () => {
  const camp = createCamp(true)
  const actor = (id: string) => camp.group.children.find(p=>p.userData.target?.id === id)
  const original = ['common','red-tent','cart','Maud','Nell','Bram'].map(actor)
  const watch = (post:'cart'|typeof westOfFire='cart') => {
    if (camp.raid.phase==='finished') ok(camp.nextWatch())
    ok(camp.order('Maud',post)); camp.update(0); ok(camp.beginWatch()); finishWatch(camp)
  }
  ok(camp.buyPalisade()); equal(camp.account.gold,2)
  equal(camp.markSight('Nell',{x:-10,z:-5}),false)
  equal(camp.markSight('Nell',atBend),true)
  watch(westOfFire)
  equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,2); equal(camp.account.gold,4)
  const cottage = camp.markSites('cottage')[0]
  deepEqual(cottage,{x:-6,z:-3}); equal(camp.previewProject('cottage',cottage),undefined)
  deepEqual(camp.snapSite({x:cottage.x+.46,z:cottage.z}),cottage)
  camp.clearBuildPreview(); equal(camp.account.gold,4)
  equal(camp.buyProject('cottage',cottage),undefined)
  const home = actor('cottage')!
  watch(); equal(camp.account.arrived,'Rowan')
  const common = actor('common')!, tent = common.children[0], doorPose = common.position.clone()
  ok(camp.buyProject('hall',commonSite)); ok(camp.buyProject('rough',{x:-6,z:-8})); equal(camp.account.gold,2)
  equal(camp.previewProject('rough',commonSite),undefined); equal(tent.visible,false)
  camp.clearBuildPreview(); equal(tent.visible,true); equal(camp.account.gold,2)
  let door = camp.state('Nell').goal.clone()
  for (const stage of ['rough','hall'] as const) {
    equal(camp.buyProject(stage,commonSite),undefined); ok(common.position.equals(doorPose)); equal(actor('common'),common)
    equal(camp.shelterStage,stage); ok(common.children[0]!==tent)
    ok(camp.nextWatch()); ok(camp.beginWatch())
    for (let i=0; i<80; i++) camp.update(.05)
    for (const id of ['Nell','Bram','Rowan'] as const) {
      equal(camp.state(id).shelter,stage); equal(camp.state(id).visible,false)
    }
    if (stage==='rough') door = camp.state('Nell').goal.clone(); else ok(camp.state('Nell').goal.equals(door))
    finishWatch(camp)
  }
  equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
  watch(); watch()
  equal(camp.planIssue('meadow'),undefined); equal(camp.planIssue('track'),undefined)
  const balance = camp.account.gold
  equal(camp.buyPlan('track'),undefined); equal(camp.account.gold,balance-timberPlans.track.cost)
  const wall = actor('meadow')!
  ok(wall)
  equal(camp.buyPalisade(),undefined); equal(camp.account.gold,balance-timberPlans.track.cost-palisadePrice)
  equal(actor('meadow'),wall)
  watch(westOfFire)
  equal(camp.raid.result,'damaged'); equal(camp.raid.contact?.id,'meadow'); equal(camp.raid.sacks,2)
  deepEqual(camp.yard.damage,['meadow']); ok(camp.nextWatch())
  const damaged = camp.account.gold
  ok(camp.buyGate('meadow')); equal(camp.account.gold,damaged)
  equal(camp.buyRepair('meadow'),undefined); equal(camp.account.gold,damaged-repairPrice)
  deepEqual(camp.yard.damage,[]); equal(actor('meadow'),wall)
  equal(camp.buyGate('meadow'),undefined); equal(camp.account.gold,damaged-repairPrice-gatePrice)
  equal(actor('meadow'),wall)

  const outside = {x:10.8,z:-1.325}
  equal(camp.order('Maud',outside),false)
  equal(camp.toggleGate(),undefined); ok(camp.order('Maud',outside))
  ok(camp.toggleGate()); equal(camp.yard.open,true)
  camp.update(0)
  ok(camp.order('Maud','gate')); camp.update(0)
  equal(camp.state('Maud').goal.y,1.85); equal(camp.markSight('Maud','gate'),true)
  equal(camp.toggleGate(),undefined); equal(camp.yard.open,false)
  ok(camp.beginWatch()); ok(camp.buyRepair('meadow')); finishWatch(camp)
  equal(camp.raid.result,'Maud'); equal(camp.raid.sacks,2)
  equal(camp.state('Maud').station,'gate'); equal(camp.account.capacity,4)
  equal(camp.residents.length,4); equal(actor('cottage'),home)
  ok(original.every(o=>o?.parent===camp.group))
})

test('a barred meadow gate intercepts a missed watch and the same open passage exposes the grain', () => {
  for (const open of [false,true]) {
    const camp = createCamp(true)
    equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
    for (let i=0; i<2; i++) {
      if (i) ok(camp.nextWatch())
      ok(camp.order('Maud',i ? 'cart' : atBend)); camp.update(0)
      ok(camp.beginWatch()); finishWatch(camp)
    }
    equal(camp.buyPlan('track'),undefined); equal(camp.buyPalisade(),undefined); equal(camp.buyGate('meadow'),undefined)
    if (open) equal(camp.toggleGate(),undefined)
    ok(camp.nextWatch()); ok(camp.order('Maud',westOfFire)); camp.update(0)
    ok(camp.beginWatch()); finishWatch(camp)
    equal(camp.raid.result,open ? 'stolen' : 'damaged')
    equal(camp.raid.sacks,open ? 2 : 3)
    if (!open) {
      ok(camp.toggleGate()); equal(camp.yard.open,false)
      equal(camp.buyRepair('meadow'),undefined); equal(camp.toggleGate(),undefined)
    }
  }
})

test('a live order to the ungated meadow deck saves a span that splits in the matched control', () => {
  for (const respond of [false,true]) {
    const camp = createCamp(true)
    equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
    ok(camp.beginWatch()); finishWatch(camp)
    ok(camp.nextWatch()); ok(camp.order('Maud','cart')); camp.update(0)
    ok(camp.beginWatch()); finishWatch(camp)
    equal(camp.buyPlan('track'),undefined); equal(camp.buyPalisade(),undefined); equal(camp.yard.gate,undefined)
    ok(camp.nextWatch()); ok(camp.order('Maud','home')); camp.update(0)
    const clicked = {kind:'wall',id:'meadow',at:{x:9,z:-1.65}} as const
    equal(camp.markSight('Maud',clicked),true)
    ok(camp.beginWatch())
    const maud = camp.group.children.find(part=>part.userData.target?.id==='Maud')!
    let cued = false, climbed = false
    for (let i=0; i<1500 && camp.raid.phase!=='finished'; i++) {
      camp.update(.025)
      if (!cued && camp.raid.warning) {
        cued = true
        equal(camp.raid.warning,'meadow'); equal(camp.raid.contact,undefined); equal(camp.raid.witness,undefined)
        if (respond) {
          const origin = maud.position.clone()
          ok(camp.order('Maud',clicked)); ok(maud.position.equals(origin))
          ok(camp.state('Maud').seconds>5); equal(camp.state('Maud').goal.z,clicked.at.z)
        }
      }
      if (maud.position.y>0 && maud.position.y<1.85) climbed=true
    }
    ok(cued); equal(climbed,respond); equal(camp.raid.sacks,3); equal(camp.raid.phase,'finished')
    equal(camp.raid.result,respond ? 'Maud' : 'damaged')
    deepEqual(camp.yard.damage,respond ? [] : ['meadow'])
    if (respond) {
      equal(maud.position.y,1.85); equal(camp.state('Maud').moving,false)
      ok(camp.nextWatch()); equal(camp.state('Maud').span,'meadow'); equal(maud.position.z,clicked.at.z)
      ok(camp.order('Maud',{...clicked,at:{x:9,z:-4.65}})); ok(camp.state('Maud').seconds<1); camp.update(0)
      equal(maud.position.z,-4.65)
      for (const [id,at] of [['back',{x:-3,z:-11.25}],['west',{x:-14,z:2}],['track',{x:3,z:8.6}]] as const) {
        ok(camp.order('Maud',{kind:'wall',id,at})); camp.update(0)
        equal(camp.state('Maud').span,id); equal(maud.position.y,1.85)
      }
    } else {
      ok(camp.nextWatch()); ok(camp.order('Maud',clicked)); camp.update(0)
      equal(maud.position.y,1.85); deepEqual(camp.yard.damage,['meadow'])
    }
  }
})

test('the low fence keeps the track opening, slows a missed meadow watch, and raises on the same line', () => {
  const camp = createCamp(true), meadow = {kind:'wall',id:'meadow'} as const
  equal(camp.buyPlan('track'),undefined); equal(camp.account.gold,1); equal(camp.yard.raised,false)
  const span = camp.group.children.find(part=>part.userData.target?.kind==='wall' && part.userData.target?.id==='meadow')!
  const position = span.position.clone()
  ok(camp.order('Maud',{x:6.65,z:10.5})); camp.update(0)
  equal(camp.order('Maud',meadow),false); ok(camp.gateIssue('meadow')); ok(camp.raiseIssue())
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  ok(camp.beginWatch()); finishWatch(camp)
  equal(camp.raid.result,'stolen'); equal(camp.raid.fenceCrossed,undefined); equal(camp.raid.sacks,2)
  equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
  ok(camp.nextWatch()); ok(camp.beginWatch())
  let stepsAtRails = 0
  for (let i=0; i<1500 && camp.raid.phase!=='finished'; i++) {
    camp.update(.05)
    if (camp.raid.contact?.low) stepsAtRails++
  }
  ok(stepsAtRails>=49); equal(camp.raid.fenceCrossed,'meadow'); equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,1)
  deepEqual(camp.yard.damage,[])
  ok(camp.order('Maud',{x:6.65,z:10.5})); camp.update(0)
  ok(camp.buyPalisade()); equal(camp.account.gold,3)
  ok(camp.order('Maud','home')); camp.update(0)
  equal(camp.buyPalisade(),undefined); equal(camp.account.gold,1)
  ok(span.position.equals(position)); equal(span.parent,camp.group); equal(camp.yard.raised,true)
  ok(camp.order('Maud',meadow)); camp.update(0); equal(camp.state('Maud').goal.y,1.85)
})

test('a moving settler can spot the prowler before reaching an off-path destination', () => {
  const camp=createCamp(), bram=camp.group.children.find(o=>o.userData.target?.id==='Bram')!
  camp.beginWatch(); for(let i=0;i<100 && bram.visible;i++) camp.update(.025)
  equal(bram.visible,false)
  ok(camp.order('Bram',{x:7.88,z:15.02})); equal(camp.raid.witness,undefined)
  for(let i=0;i<200 && !camp.raid.witness;i++) camp.update(.025)
  equal(camp.raid.witness,'Bram'); ok(camp.state('Bram').moving)
  const visitor=camp.group.getObjectByName('Prowler')!
  const sighting = bram.position.distanceTo(visitor.position)
  ok(visitor.visible); ok(sighting>6 && sighting<=7)
  for(let i=0;i<400;i++) camp.update(.05)
  equal(bram.position.x,7.88); equal(bram.position.z,15.02); equal(camp.raid.sacks,3)
  equal(camp.order('Maud',{x:7.88,z:15.02}),false) // occupied lookout
  equal(camp.order('Bram',{x:-.5,z:-4.5}),false) // inside canvas
  equal(camp.order('Bram',{x:-40,z:0}),false) // across the river
})

test('villagers leaving shelter do not displace a lookout posted at their home', () => {
  const camp = createCamp(true), home = camp.state('Nell').goal.clone()
  ok(camp.beginWatch()); camp.update(1)
  ok(camp.order('Maud', home))
  for (let i=0; i<620; i++) camp.update(.05)
  ok(camp.state('Maud').goal.equals(home))
  const nell = camp.state('Nell')
  ok(nell.visible && !nell.moving); equal(nell.station, 'home')
  ok(nell.goal.distanceTo(home) > .69 && nell.goal.distanceTo(home) < 1.5)
})
