import { test } from 'node:test'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { cottagePrice, createCamp, dawnIncome } from './camp-site.ts'

// The cottage normally checks the browser preference before adding chimney smoke.
Object.assign(globalThis, { matchMedia: () => ({matches:true}) })

const westOfFire = {x:-3,z:.65}, atBend = {x:6.35,z:8.75}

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
  ok(camp.buyCottage(site)); camp.update(90)
  equal(camp.account.gold,startGold)
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  ok(camp.beginWatch()); finish()
  equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,2)
  equal(camp.account.gold,startGold+dawnIncome)
  camp.update(30); equal(camp.account.gold,startGold+dawnIncome)

  ok(camp.previewCottage({x:-.5,z:.65})); ok(camp.buyCottage({x:40,z:10}))
  ok(camp.previewCottage({x:6.35,z:8.75}))
  ok(camp.order('Maud',{x:-10,z:-3})); camp.update(0)
  ok(camp.order('Maud',{x:-3.65,z:-3}))
  equal(camp.previewCottage(site),'Leave room for residents and their orders.')
  ok(camp.order('Maud',site)); camp.update(0)
  ok(camp.previewCottage(site))
  ok(camp.order('Maud','cart')); camp.update(0)
  equal(camp.previewCottage(site),undefined); camp.previewCottage()
  equal(camp.account.gold,startGold+dawnIncome); equal(camp.account.capacity,3); equal(actor('cottage'),undefined)
  equal(camp.buyCottage(site),undefined)
  deepEqual(camp.account,{gold:startGold+dawnIncome-cottagePrice,capacity:4,cottage:true,arrived:undefined})
  equal(camp.residents.length,3); equal(actor('Rowan'),undefined)
  const cottage = actor('cottage')!
  equal(cottage.position.x,site.x); equal(cottage.position.z,site.z)
  ok(camp.buyCottage({x:-11,z:-5})); equal(camp.account.gold,0)

  ok(camp.nextWatch()); ok(camp.beginWatch()); ok(camp.buyCottage({x:-11,z:-5})); equal(camp.account.gold,0)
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
