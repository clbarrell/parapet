import { test } from 'node:test'
import { Box3, BoxGeometry, Group, Mesh, Raycaster, Vector3 } from 'three'
import { deepEqual, equal, ok } from 'node:assert/strict'
import { innerRefuge } from './architecture.ts'
import { campProjects, commonSite, cottagePrice, createCamp, dawnIncome, earnings, startingGold } from './camp-site.ts'
import { musterHalls } from './camp-army.ts'
import { raisedRefuge, refugeWorks, type RefugeWork } from './camp-refuge.ts'
import { gatePrice, palisadePrice, repairPrice, spanIds, stoneGatePrice, stoneSpanPrice, timberPlans, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import { readCampArt } from './camp-art.ts'

// The cottage normally checks the browser preference before adding chimney smoke.
Object.assign(globalThis, { matchMedia: () => ({matches:true}) })

const westOfFire = {x:-3,z:.65}, atBend = {x:6.35,z:8.75}

function finishWatch(camp: ReturnType<typeof createCamp>) {
  for (let i=0; i<1400 && camp.raid.phase!=='finished'; i++) camp.update(.05)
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

test('the first playable track cue gives an ordinary cart order time and recognizes one already posted', () => {
  for (const route of ['miss','dispatch','posted'] as const) {
    const camp=createCamp(true)
    ok(camp.order('Maud',route==='posted'?'cart':westOfFire))
    camp.update(0)
    ok(camp.startNightWatch())
    for (let i=0;i<60 && !camp.warningOrder;i++) camp.update(.05)
    equal(camp.warningOrder?.id,'track')
    ok(camp.interceptWindow('cart').latest>6)
    equal(camp.coversApproach(),route==='posted')
    if (route==='dispatch') {
      ok(camp.order('Maud','cart'))
      ok(camp.state('Maud').moving)
      equal(camp.coversApproach(),true)
    }
    finishWatch(camp)
    equal(camp.raid.result,route==='miss'?'stolen':'Maud')
    equal(camp.raid.sacks,route==='miss'?2:3)
  }
})

test('night starts leave dawn buildable, settle once and stop for first-light preparation', () => {
  const camp=createCamp(true)
  equal(camp.raid.progress,0)
  ok(camp.startNightWatch())
  let previous=0
  for (let i=0;i<1600 && camp.raid.phase!=='finished';i++) {
    camp.update(.05)
    ok(camp.raid.progress>=previous)
    previous=camp.raid.progress
  }
  equal(camp.raid.progress,1)
  equal(camp.raid.night,1)
  const paid=camp.account.gold
  camp.update(20)
  equal(camp.account.gold,paid)
  payFor(camp,'cottage')
  for (let night=2;night<=6;night++) {
    const funds=camp.account.gold
    ok(camp.startNightWatch())
    equal(camp.raid.night,night)
    equal(camp.raid.progress,0)
    equal(camp.startNightWatch(),false)
    equal(camp.account.gold,funds)
    finishWatch(camp)
    ok(camp.account.gold>funds)
  }
  const funds=camp.account.gold
  equal(camp.startNightWatch(),false)
  equal(camp.raid.night,6)
  equal(camp.raid.nextDay,7)
  equal(camp.account.gold,funds)
  ok(camp.nextWatch())
  equal(camp.raid.day,7)
  equal(camp.raid.phase,'ready')
  equal(camp.army.battle,undefined)
  camp.update(30)
  equal(camp.raid.phase,'ready')
  equal(camp.account.gold,funds)
  equal(camp.expectedIncome().supplies,2)
  equal(camp.startNightWatch(),false)
  ok(camp.beginWatch())
  finishWatch(camp)
  equal(camp.account.gold,funds+earnings(camp.account.income!))
  equal(camp.account.income?.supplies,2)
  equal(camp.account.income?.defence,undefined)
  camp.update(100)
  equal(camp.account.gold,funds+earnings(camp.account.income!))
  equal(camp.startNightWatch(),false)
  ok(camp.nextWatch())
  equal(camp.raid.day,8)
  equal(camp.army.forecast.count,8)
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

  equal(camp.buyProject('rough',commonSite),undefined)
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
  const {gold,capacity,cottage:owned,arrived} = camp.account
  deepEqual({gold,capacity,owned,arrived},{gold:startGold+dawnIncome-cottagePrice,capacity:4,owned:true,arrived:undefined})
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
  equal(camp.raid.sacks,2); equal(camp.account.gold,2*dawnIncome+1)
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
  ok(camp.buyPalisade()); equal(camp.account.gold,4)
  equal(camp.markSight('Nell',{x:-10,z:-5}),false)
  equal(camp.markSight('Nell',atBend),true)
  watch(westOfFire)
  equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,2); equal(camp.account.gold,6)
  const cottage = camp.markSites('cottage')[0]
  deepEqual(cottage,{x:-6,z:-3}); equal(camp.previewProject('cottage',cottage),undefined)
  deepEqual(camp.snapSite({x:cottage.x+.46,z:cottage.z}),cottage)
  camp.clearBuildPreview(); equal(camp.account.gold,6)
  equal(camp.buyProject('cottage',cottage),undefined)
  const home = actor('cottage')!
  watch(); equal(camp.account.arrived,'Rowan')
  const common = actor('common')!, tent = common.children[0], doorPose = common.position.clone()
  ok(camp.buyProject('hall',commonSite)); ok(camp.buyProject('rough',{x:-6,z:-8})); equal(camp.account.gold,4)
  equal(camp.previewProject('rough',commonSite),undefined); equal(tent.visible,false)
  camp.clearBuildPreview(); equal(tent.visible,true); equal(camp.account.gold,4)
  let door = camp.state('Nell').goal.clone()
  for (const stage of ['rough','hall'] as const) {
    equal(camp.buyProject(stage,commonSite),undefined); ok(common.position.equals(doorPose)); equal(actor('common'),common)
    equal(camp.shelterStage,stage); ok(common.children[0]!==tent)
    ok(camp.nextWatch()); ok(camp.beginWatch())
    for (let i=0; i<80; i++) camp.update(.05)
    for (const id of ['Nell','Bram','Rowan'] as const) {
      equal(camp.state(id).shelter,id==='Rowan'?'cottage':stage); equal(camp.state(id).visible,false)
    }
    if (stage==='rough') door = camp.state('Nell').goal.clone(); else ok(camp.state('Nell').goal.equals(door))
    finishWatch(camp)
  }
  equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
  ok(camp.order('Nell','yard')); ok(camp.order('Bram','yard')); camp.update(0)
  watch()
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
  const gateFunds=camp.account.gold
  equal(camp.buyGate('meadow'),undefined); equal(camp.account.gold,gateFunds-gatePrice)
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
  equal(camp.army.battle?.result,'held'); equal(camp.raid.sacks,2)
  equal(camp.state('Maud').station,'gate'); equal(camp.account.capacity,4)
  equal(camp.residents.length,4); equal(actor('cottage'),home)
  ok(original.every(o=>o?.parent===camp.group))
})

test('a barred meadow gate intercepts a missed watch and the same open passage exposes the grain', () => {
  for (const open of [false,true]) {
    const camp=readyYard('track',true,false,false)
    equal(camp.buyGate('meadow'),undefined)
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

test('the low fence directs traffic toward its opening and raises on the same line', () => {
  const camp = createCamp(true), meadow = {kind:'wall',id:'meadow'} as const
  equal(camp.buyPlan('track'),undefined); equal(camp.account.gold,3); equal(camp.yard.raised,false)
  const span = camp.group.children.find(part=>part.userData.target?.kind==='wall' && part.userData.target?.id==='meadow')!
  const position = span.position.clone()
  equal(camp.lowFenceAt({x:9,z:1}),'meadow')
  equal(camp.lowFenceAt({x:6.65,z:8.6}),undefined)
  ok(camp.order('Maud',{x:6.65,z:10.5})); camp.update(0)
  equal(camp.order('Maud',meadow),false); ok(camp.gateIssue('meadow')); ok(camp.raiseIssue())
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  ok(camp.beginWatch()); finishWatch(camp)
  equal(camp.raid.result,'stolen'); equal(camp.raid.fenceCrossed,undefined); equal(camp.raid.sacks,2)
  equal(camp.buyProject('yard',{x:-11,z:-6}),undefined)
  ok(camp.nextWatch()); ok(camp.beginWatch())
  finishWatch(camp)
  equal(camp.raid.fenceCrossed,undefined); equal(camp.raid.contact,undefined)
  equal(camp.raid.target?.id,'track'); equal(camp.yard.lastFenceApproach,'track')
  equal(camp.raid.result,'stolen'); equal(camp.raid.sacks,1)
  deepEqual(camp.yard.damage,[])
  saveFor(camp,palisadePrice)
  const balance=camp.account.gold
  ok(camp.order('Maud',{x:6.65,z:10.5})); camp.update(0)
  ok(camp.buyPalisade()); equal(camp.account.gold,balance)
  ok(camp.order('Maud','home')); camp.update(0)
  equal(camp.buyPalisade(),undefined); equal(camp.account.gold,balance-palisadePrice)
  ok(span.position.equals(position)); equal(span.parent,camp.group); equal(camp.yard.raised,true)
  equal(camp.lowFenceAt(position),undefined)
  ok(camp.order('Maud',meadow)); camp.update(0); equal(camp.state('Maud').goal.y,1.85)
})

test('fence hover tints the hovered timber and its invisible pick area leaves the Track opening free', () => {
  const camp=createCamp(false,'campaign',true)
  equal(camp.buyPlan('track'),undefined)
  const track=camp.group.children.find(o=>o.userData.target?.id==='track')!
  const meadow=camp.group.children.find(o=>o.userData.target?.id==='meadow')!
  const trackMesh=track.children[0].children[0] as Mesh
  const meadowMesh=meadow.children[0].children[0] as Mesh
  const original=trackMesh.material
  equal(meadowMesh.material,original)
  camp.highlightSpan('track')
  ok(trackMesh.material!==original)
  equal(meadowMesh.material,original)
  camp.highlightSpan()
  equal(trackMesh.material,original)

  const picker=camp.group.children.find(o=>o.userData.pickAssist==='fence' &&
    o.children[0]?.userData.target.id==='track')!
  camp.group.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(0,1.1,12),new Vector3(0,0,-1))
  equal(ray.intersectObject(track,true).length,0)
  const hits=ray.intersectObject(picker,true)
  ok(hits.length>0)
  const material=(hits[0].object as Mesh).material
  ok(!Array.isArray(material))
  equal(material.visible,false)
  ray.ray.origin.x=6.65
  equal(ray.intersectObject(picker,true).length,0)
})

test('raising a highlighted fence does not save the hover tint in the finished palisade', () => {
  const camp=createCamp(false,'campaign',true)
  payFor(camp,'yard')
  equal(camp.buyPlan('track'),undefined)
  saveFor(camp,palisadePrice)
  camp.update(4)
  camp.highlightSpan('track')
  equal(camp.buyPalisade(),undefined)
  camp.playConstruction()
  camp.highlightSpan('track')
  camp.update(2)

  const wall=(id:TimberSpan)=>camp.group.children.find(o=>o.userData.target?.id===id)!
  const track=wall('track').children[0].children[0] as Mesh
  const meadow=wall('meadow').children[0].children[0] as Mesh
  const original=meadow.material
  equal(track.material,original)
  camp.highlightSpan('track')
  ok(track.material!==original)
  equal(meadow.material,original)
  camp.highlightSpan()
  equal(track.material,original)
})

test('the authored campaign shows sight at the selected resident’s current position', () => {
  const camp=createCamp(false,'campaign',true)
  const maud=camp.group.children.find(o=>o.userData.target?.id==='Maud')!
  const range=camp.group.getObjectByName('Resident sight range') as Mesh
  const center=range.geometry.getAttribute('position')
  const plottedOrigin=()=>[center.getX(0),center.getZ(0)]
  const residentOrigin=()=>[Math.fround(maud.position.x),Math.fround(maud.position.z)]

  equal(range.visible,false)
  camp.select('Maud'); camp.update(0)
  equal(range.visible,true)
  deepEqual(plottedOrigin(),residentOrigin())
  camp.markSight('Maud',atBend)
  camp.markSight(undefined,undefined,'meadow')
  deepEqual(plottedOrigin(),residentOrigin())

  ok(camp.order('Maud',atBend))
  const start=plottedOrigin()
  camp.update(.5)
  ok(camp.state('Maud').moving)
  ok(plottedOrigin().some((value,i)=>value!==start[i]))
  deepEqual(plottedOrigin(),residentOrigin())
  camp.select(); camp.update(0)
  equal(range.visible,false)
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

function payFor(camp:ReturnType<typeof createCamp>,project:'yard'|'cottage'|'stores'|'lookout'|'mason'|'hold') {
  const at = camp.markSites(project)[0]
  ok(at,camp.buildingLock(project) ?? `No open site for ${project}`)
  equal(camp.buyProject(project,at),undefined)
}

function buildLateCottage(camp:ReturnType<typeof createCamp>) {
  let at: {x:number;z:number;yaw?:number}|undefined=camp.markSites('cottage')[0]
  if (!at) {
    camp.army.selectAll()
    camp.army.order('back')
    camp.update(0)
    at=camp.markSites('cottage')[0]
  }
  if (!at) at=Array.from({length:21},(_,i)=>i-11).flatMap(x=>
    [-8,-6,-4,-2,0,2,4,6,8,10,12].flatMap(z=>[0,Math.PI/2,Math.PI,Math.PI*1.5].map(yaw=>({x,z,yaw}))))
    .find(at=>!camp.previewProject('cottage',at))
  ok(at)
  equal(camp.buyProject('cottage',at),undefined)
}

function settledWatch(camp:ReturnType<typeof createCamp>) {
  if (camp.raid.phase==='finished') ok(camp.nextWatch())
  ok(camp.beginWatch()); finishWatch(camp)
}

function saveFor(camp:ReturnType<typeof createCamp>,price:number) {
  for (let attempt=0;camp.account.gold<price+camp.yard.damage.length && attempt<6;attempt++) defendedNext(camp)
  for (const id of camp.yard.damage) equal(camp.buyRepair(id),undefined)
  ok(camp.account.gold>=price,`Watch ${camp.raid.night}: expected ${price} gold, have ${camp.account.gold}`)
}

function readyYard(plan:TimberPlan='track',reduced=false,authored=false,withHall=true) {
  const camp=createCamp(reduced,'campaign',authored)
  payFor(camp,'yard')
  if (withHall) equal(camp.buyProject('rough',commonSite),undefined)
  ok(camp.order('Maud','cart')); camp.update(5); settledWatch(camp)
  if (withHall) {
    equal(camp.buyProject('hall',commonSite),undefined)
    ok(camp.order('Nell','yard')); ok(camp.order('Bram','yard')); camp.update(5)
  }
  settledWatch(camp)
  equal(camp.buyPlan(plan),undefined)
  ok(camp.order('Maud','cart')); camp.update(5)
  settledWatch(camp)
  settledWatch(camp)
  if (withHall) ok(camp.order('Bram','home'))
  camp.update(4)
  equal(camp.buyPalisade(),undefined)
  return camp
}

test('the exterior road follows a paid gate and tracks wait for the actual watch warning', () => {
  for (const [plan,gate] of [['track','west'],['meadow','track']] as const) {
    const camp=readyYard(plan,true,true,false)
    camp.playConstruction(); camp.update(1)
    const road=()=>camp.group.getObjectByName('Road into built gate') as Mesh|undefined
    const marks=camp.group.getObjectByName('Boot marks from watch warning')!
    equal(marks.visible,false)
    equal(road(),undefined)
    equal(camp.buyGate(gate),undefined)
    camp.playConstruction(); camp.update(1)
    const positions=road()!.geometry.getAttribute('position')
    const span=camp.group.children.find(o=>o.userData.target?.id===gate)!
    equal(positions.getX(5),span.position.x)
    ok(Math.abs(positions.getZ(5)-span.position.z)<1e-6)
    const inner=camp.group.getObjectByName('Road from hearth to gate') as Mesh
    const inside=inner.geometry.getAttribute('position'), finish=inside.count-6
    ok(Math.abs(inside.getX(finish)-span.position.x)<.1 && Math.abs(inside.getZ(finish)-span.position.z)<.1)
    ok(camp.nextWatch()); ok(camp.beginWatch())
    camp.update(.05)
    equal(marks.visible,false)
    for (let i=0;i<600 && !camp.warningOrder;i++) camp.update(.05)
    equal(camp.warningOrder?.id,gate)
    ok(marks.visible)
    finishWatch(camp)
    equal(marks.visible,false)
    ok(road())
  }
})

test('a new gate changes the next watch at fixed time, population and funds on either yard line', () => {
  for (const plan of ['track','meadow'] as const) for (const id of spanIds) {
    const matches = [false,true].map(reduced=>{
      const camp=readyYard(plan,reduced,false,false)
      const before=camp.account.gold
      equal(camp.buyGate(id),undefined)
      ok(camp.order('Maud','home')); camp.update(8)
      ok(camp.nextWatch()); ok(camp.beginWatch())
      equal(camp.raid.night,5); equal(camp.raid.firstLight,false); equal(camp.raid.target?.id,id)
      equal(camp.account.gold,before-gatePrice); deepEqual(camp.residents,['Maud','Nell','Bram'])
      equal(camp.raid.warning,undefined)
      finishWatch(camp)
      equal(camp.raid.result,'damaged'); equal(camp.raid.contact?.id,id)
      deepEqual(camp.yard.damage,[id]); equal(camp.raid.sacks,3)
      equal(camp.account.gold,before-gatePrice+dawnIncome+1)
      return {at:camp.raid.target?.at.toArray(),gold:camp.account.gold}
    })
    deepEqual(matches[0],matches[1])
  }
})

test('selected guards answer a night warning from the threatened raised span', () => {
  const camp=readyYard('meadow',true,false,false)
  const tent=camp.projectSites('guard-tent',1)[0]
  equal(camp.buyProject('guard-tent',tent),undefined)
  equal(camp.recruit('garrison'),undefined)
  ok(camp.order('Maud',westOfFire)); camp.update(0)
  ok(camp.startNightWatch())
  for (let i=0;i<700 && !camp.warningOrder;i++) camp.update(.05)
  const warning=camp.warningOrder!
  ok(warning)
  deepEqual(camp.orderNightGuards(),{soldiers:1,span:warning.id,resident:undefined,joined:false})
  ok(camp.army.squads[0].moving)
  finishWatch(camp)
  equal(camp.army.squads[0].post,warning.id)
  ok(camp.state('Maud').goal.distanceTo(new Vector3(westOfFire.x,0,westOfFire.z))<.001)
})

function fixedFirstLight(gate:TimberSpan='track',open=false,extraProbes=0,minGold=0) {
  const camp=readyYard()
  ok(camp.order('Bram','yard')); camp.update(5)
  for (let i=0;i<extraProbes;i++) defendedNext(camp)
  for (const span of camp.yard.damage) equal(camp.buyRepair(span),undefined)
  equal(camp.buyGate(gate),undefined)
  equal(camp.raid.day,0)
  equal(camp.raid.nextDay,5+extraProbes)
  // Let an unopposed first wave repeat while the settlement pays for masonry.
  while (camp.account.gold<minGold) {
    ok(camp.order('Maud',westOfFire)); camp.update(20)
    settledWatch(camp)
    equal(camp.army.battle?.result,'breached')
    for (const id of camp.yard.damage) equal(camp.buyRepair(id),undefined)
  }
  if (open) equal(camp.toggleGate(),undefined)
  ok(camp.nextWatch())
  equal(camp.raid.firstLight,true)
  return camp
}

test('the real track gap and the current gate state decide the approach', () => {
  for (const plan of ['track','meadow'] as const) {
    const camp=createCamp(true)
    equal(camp.buyPlan(plan),undefined)
    for (let i=0;i<2;i++) settledWatch(camp)
    ok(camp.startNightWatch())
    equal(camp.raid.target?.id,'track')
    ok(Math.abs(camp.raid.target!.at.x-timberPlans[plan].entryX)<1e-7)
    ok(Math.abs(camp.raid.target!.at.z-timberPlans[plan].front)<1e-7)
    finishWatch(camp)
    equal(camp.raid.fenceCrossed,undefined)
    equal(camp.raid.contact,undefined)
  }
  for (const gate of ['track','meadow'] as const) for (const open of [false,true]) {
    const camp=fixedFirstLight(gate,open)
    ok(camp.order('Maud',westOfFire)); camp.update(20)
    ok(camp.beginWatch())
    equal(camp.raid.target?.id,gate)
    const front=camp.army.battle!.fronts[0]
    const bounds=timberPlans.track
    if (gate==='track') ok(Math.abs(front.at.z-bounds.front)<.01 && front.entry.z<bounds.front)
    else ok(Math.abs(front.at.x-bounds.right)<.01 && front.entry.x<bounds.right)
    equal(front.breached,open)
    for (let i=0;i<1400 && !camp.raid.yardExposed;i++) {
      camp.update(.05)
    }
    ok(camp.raid.yardExposed)
    deepEqual(camp.yard.damage,open?[]:[gate])
    finishWatch(camp)
  }
})

test('strengthening the usual approach changes a closed yard’s first-light forecast', () => {
  const cue=(stone:boolean)=>{
    const camp=fixedFirstLight('track',false,2,campProjects.mason.price+stoneGatePrice)
    payFor(camp,'mason')
    if (stone) equal(camp.buyStone('stonegate','track'),undefined)
    equal(camp.yard.open,false)
    ok(camp.raid.day>=7)
    return camp.army.forecast.fronts[0].id
  }
  equal(cue(false),'track')
  equal(cue(true),'meadow')
})

test('the first army threatens the paid gate, and an early order to Maud holds it', () => {
  for (const gate of ['track','back'] as const) {
    const results = [false,true].map(respond=>{
      const camp=fixedFirstLight(gate)
      const gold=camp.account.gold, stock=camp.raid.sacks, previousPost=camp.state('Maud').goal.clone()
      const original = camp.group.children.filter(o=>['plot','person'].includes(o.userData.target?.kind))
      const [front]=camp.army.forecast.fronts
      equal(front.id,gate)
      equal(camp.army.soldiers,0)
      if (respond) ok(camp.order('Maud',{kind:'wall',id:gate,at:front.at}))
      else ok(camp.state('Maud').goal.equals(previousPost))
      ok(camp.beginWatch())
      const battle=camp.army.battle!
      equal(battle.count,8)
      for (let i=0;i<1800 && camp.raid.phase!=='finished';i++) {
        equal(camp.account.gold,gold)
        camp.update(.05)
      }
      equal(camp.raid.phase,'finished')
      equal(battle.result,respond ? 'held' : 'breached')
      equal(camp.state('Maud').span,respond ? gate : undefined)
      deepEqual(camp.yard.damage,respond ? [] : [gate])
      equal(camp.raid.sacks,respond ? stock : Math.max(0,stock-2))
      const paid=earnings(camp.account.income!)
      equal(camp.account.gold,gold+paid)
      ok(original.every(o=>o.parent===camp.group))
      camp.update(60); equal(camp.account.gold,gold+paid)
      ok(camp.nextWatch()); equal(camp.raid.day,6)
      equal(camp.army.forecast.count,respond ? 14 : 8)
      return {gold,stock}
    })
    deepEqual(results[0],results[1])
  }
})

test('a working settlement banks reserve grain, settles once and can afford a staffed lookout', () => {
  const camp=readyYard()
  settledWatch(camp)
  const balance=camp.account.gold
  payFor(camp,'stores')
  camp.update(30); equal(camp.account.reserve,0); equal(camp.account.gold,balance-campProjects.stores.price)
  defendedNext(camp); equal(camp.account.reserve,1); equal(camp.account.banked,1)
  const store=camp.group.children.find(o=>o.userData.target?.id==='stores')!
  equal(store.name,'Covered timber stores')
  defendedNext(camp); equal(camp.account.reserve,2)
  payFor(camp,'cottage')
  equal(camp.buyGate('track'),undefined); equal(camp.toggleGate(),undefined)
  ok(camp.order('Maud',{kind:'wall',id:'west',at:{x:-14,z:-8}})); camp.update(20)
  const previous=camp.account.gold
  settledWatch(camp)
  equal(camp.raid.day,8); equal(camp.raid.taken,2)
  equal(camp.account.restored,0); equal(camp.account.reserve,1); equal(camp.raid.sacks,1)
  equal(camp.account.gold,previous+earnings(camp.account.income!)); equal(camp.account.arrived,'Rowan')
  deepEqual(camp.account.income?.cottages,[])
  const paid=camp.account.gold
  camp.update(20); equal(camp.raid.sacks,1); equal(camp.account.gold,paid)
  equal(camp.toggleGate(),undefined)
  const beforeLookout=camp.account.gold
  payFor(camp,'lookout')
  equal(camp.account.gold,beforeLookout-campProjects.lookout.price)
  ok(camp.order('Bram','lookout')); camp.update(20)
  equal(camp.staffed,'Bram'); equal(camp.state('Bram').station,'lookout')
  ok(camp.state('Bram').goal.y>2.7)
  ok(camp.order('Bram','home')); equal(camp.staffed,undefined)
})

test('a resident who reaches the lookout gets more warning time on the same approach', () => {
  const cue = (staff:boolean) => {
    const camp=readyYard('track',false,false,false)
    defendedNext(camp)
    saveFor(camp,campProjects.lookout.price)
    payFor(camp,'lookout')
    ok(camp.order('Maud',westOfFire)); camp.update(20)
    if (staff) {
      ok(camp.order('Bram','lookout'))
      equal(camp.staffed,undefined)
      camp.update(20); equal(camp.staffed,'Bram')
    }
    ok(camp.nextWatch()); ok(camp.beginWatch())
    const gold=camp.account.gold
    for (let i=0;i<500 && !camp.warningOrder;i++) camp.update(.05)
    ok(camp.warningOrder); equal(camp.raid.firstLight,false)
    equal(camp.raid.contact,undefined); equal(camp.account.gold,gold)
    return {gold,seconds:camp.raid.seconds,lane:camp.warningOrder.id}
  }
  const idle=cue(false), staffed=cue(true)
  equal(idle.gold,staffed.gold)
  equal(idle.lane,staffed.lane)
  ok(staffed.seconds>=idle.seconds+2)
})

test('the first unstaffed cue gives a wide-yard meadow post time to protect a new track or river gate', () => {
  for (const gate of ['track','west'] as const) for (const respond of [false,true]) {
    const camp=readyYard('meadow',false,false,false)
    const meadow={kind:'wall',id:'meadow',at:{x:11,z:6}} as const
    ok(camp.order('Maud',meadow)); camp.update(20)
    ok(camp.nextWatch()); equal(camp.raid.night,5)
    const funds=camp.account.gold
    equal(camp.buyGate(gate),undefined)
    equal(camp.account.gold,funds-gatePrice); equal(camp.raid.sacks,3)
    ok(camp.beginWatch())
    for (let i=0;i<600 && !camp.warningOrder;i++) camp.update(.05)
    equal(camp.warningOrder?.id,gate); equal(camp.staffed,undefined)
    ok(camp.raid.seconds>=14); equal(camp.raid.contact,undefined)
    if (respond) {
      // Leave a beat to read the cue before using the same destination as the HUD button.
      for (let i=0;i<20;i++) camp.update(.05)
      ok(camp.order('Maud',camp.warningOrder!))
      ok(camp.state('Maud').seconds>14)
    }
    finishWatch(camp)
    equal(camp.raid.result,respond ? 'Maud' : 'damaged')
    deepEqual(camp.yard.damage,respond ? [] : [gate])
    equal(camp.raid.sacks,3); equal(camp.account.gold,funds-gatePrice+dawnIncome+1)
  }
})

test('the work yard pays when its worker takes a reachable spot beside an occupied door', () => {
  const camp=createCamp()
  payFor(camp,'yard')
  const door={x:-10.73,z:-3.5}
  ok(camp.order('Maud',door)); camp.update(20)
  settledWatch(camp)
  equal(camp.account.gold,5); deepEqual(camp.account.income?.yard,['Nell'])
  equal(camp.state('Nell').station,'yard')
  const work=camp.state('Nell').goal
  ok(Math.hypot(work.x-door.x,work.z-door.z)>.7)
  camp.update(20); equal(camp.state('Nell').moving,false); equal(camp.account.gold,5)
})

test('the paid construction presentation settles its real building on the chosen site', () => {
  const camp=createCamp(false)
  const assemblies=()=>camp.group.children.filter(o=>o.name==='Construction assembly')
  const draft=camp.markSites('cottage')[0]
  equal(camp.previewProject('cottage',draft),undefined)
  camp.clearBuildPreview()
  camp.playConstruction()
  equal(assemblies().length,0)
  ok(camp.buyProject('cottage',{x:-100,z:0}))
  camp.playConstruction()
  equal(assemblies().length,0)
  equal(camp.account.gold,startingGold)

  equal(camp.buyProject('cottage',draft),undefined)
  const plot=camp.group.children.find(o=>o.userData.target?.id==='cottage')!
  const materials=new Map<Mesh,Mesh['material']>()
  plot.traverse(o=>{ if (o instanceof Mesh) materials.set(o,o.material) })
  const before=plot.position.clone()
  camp.playConstruction()
  const [assembly]=assemblies()
  ok(assembly)
  const footing=assembly.getObjectByName('Footing')!, frame=assembly.getObjectByName('Frame')!, upper=assembly.getObjectByName('Upper work')!
  ok(footing.visible && footing.children.length)
  equal(frame.visible,false)
  equal(upper.visible,false)
  camp.group.updateMatrixWorld(true)
  const camera=before.clone().add(new Vector3(0,10,0))
  ok(new Raycaster(camera,new Vector3(0,-1,0)).intersectObject(plot).length,'paid plot remains pickable')
  camp.update(.21)
  ok(frame.visible && frame.position.y>0)
  equal(upper.visible,false)
  camp.update(.23)
  ok(upper.visible && upper.position.y>0)
  camp.playConstruction()
  equal(assemblies().length,1)
  camp.update(1)
  equal(assemblies().length,0)
  for (const [mesh,material] of materials) equal(mesh.material,material)
  ok(plot.position.equals(before))
  equal(camp.account.gold,startingGold-cottagePrice)
})

test('late authored art preserves construction, placed plots, cart sacks and walking joints', () => {
  const camp=createCamp()
  const marked=(id:string)=>camp.group.children.find(o=>o.userData.target?.id===id)!
  const lot=marked('common'), cart=marked('cart'), maud=marked('Maud')
  const model = new Group(), geometry = new BoxGeometry(.3,.7,.3)
  for (const name of ['Rough__Roof','Cottage__Body','Cart__Frame','Maud__Body','Maud__LegL','Maud__LegR']) {
    const part = new Mesh(geometry)
    part.name = name
    model.add(part)
  }
  const art=readCampArt(model)
  equal(camp.buyProject('rough',commonSite),undefined)
  camp.playConstruction()
  camp.useArt(art)
  camp.update(.1)
  ok(!lot.getObjectByName('Rough__Roof'))
  ok(camp.group.getObjectByName('Construction assembly'))
  camp.update(1)
  equal(marked('common'),lot)
  equal(marked('cart'),cart)
  equal(marked('Maud'),maud)
  ok(lot.getObjectByName('Rough__Roof'))
  ok(cart.getObjectByName('Cart__Frame'))
  equal(camp.raid.sacks,3)
  ok(camp.order('Maud','cart')); camp.update(.1)
  const [left,right] = maud.userData.legs
  ok(left.rotation.x!==0 && right.rotation.x===-left.rotation.x)
  equal(left.position.y,.64)
  equal(left.children[0].position.y,-.64)

  const cottage=createCamp(true)
  const facing = {x:-6,z:-3,yaw:Math.PI/2}
  equal(cottage.previewProject('cottage',facing),undefined)
  cottage.useArt(art); cottage.update(.1)
  const preview = cottage.group.children.find(o=>o.getObjectByName('Cottage__Body'))!
  equal(preview.rotation.y,facing.yaw)
  equal(cottage.buyProject('cottage',facing),undefined)
  const built = cottage.group.children.find(o=>o.userData.target?.id==='cottage')!
  ok(built.getObjectByName('Cottage__Body'))
  equal(built.rotation.y,facing.yaw)
})

test('rapid upgrades replace earlier render copies without disturbing other sites or reduced motion', () => {
  for (const reduced of [false,true]) {
    const camp=createCamp(reduced)
    const copies=()=>camp.group.children.filter(o=>o.name==='Construction assembly')
    const at=camp.group.children.find(o=>o.userData.target?.id==='common')!
    const footprint=at.position.clone()
    equal(camp.buyProject('rough',commonSite),undefined)
    camp.playConstruction()
    equal(copies().length,reduced?0:1)
    equal(camp.buyProject('hall',commonSite),undefined)
    camp.playConstruction()
    camp.update(.06)
    equal(copies().length,reduced?0:1)
    equal(camp.shelterStage,'hall')
    ok(at.position.equals(footprint))
    equal(camp.account.gold,0)
    ok(camp.startNightWatch())
    camp.restart()
    equal(copies().length,0)
    ok(at.children[0].parent===at)
  }
  const camp=readyYard('track')
  camp.playConstruction()
  const copies=()=>camp.group.children.filter(o=>o.name==='Construction assembly')
  equal(copies().length,4)
  equal(camp.buyGate('track'),undefined)
  camp.playConstruction()
  camp.update(.08)
  equal(copies().length,4)
  equal(camp.yard.gate,'track')
  camp.update(2)
  equal(copies().length,0)
})

test('a locked site keeps its center and checks, previews, and builds at the nearest 45° facing', () => {
  const camp=createCamp()
  const site=camp.lockProjectSite('yard',{x:-9.5,z:3.5,yaw:Math.PI/12})
  equal(site.yaw,0)
  ok(camp.previewProject('yard',site))
  ok(camp.buyProject('yard',site))
  equal(camp.account.gold,startingGold)
  const legal={...site,yaw:-2*Math.PI/9}
  equal(camp.previewProject('yard',legal),undefined)
  const preview=camp.group.children.find(object=>object.visible && object.rotation.y===-Math.PI/4)!
  deepEqual([preview.position.x,preview.position.z],[site.x,site.z])
  equal(camp.account.gold,startingGold)
  camp.clearBuildPreview()
  equal(camp.account.gold,startingGold)
  equal(camp.buyProject('yard',legal),undefined)
  const yard=camp.group.children.find(object=>object.userData.target?.id==='yard')!
  deepEqual(yard.position.toArray(),preview.position.toArray())
  equal(yard.rotation.y,preview.rotation.y)
  const door=yard.localToWorld(new Vector3(campProjects.yard.doorX,0,campProjects.yard.doorZ))
  ok(camp.order('Nell','yard'))
  ok(camp.state('Nell').goal.distanceTo(door)<1e-6)
  camp.update(12)
  ok(!camp.state('Nell').moving)
  ok(camp.buyProject('yard',legal))
  equal(camp.account.gold,2)
})

test('a rotated cottage dawn arrival uses its new entrance and the main tent keeps its original facing', () => {
  const camp=createCamp(true)
  settledWatch(camp)
  const pos={x:-6,z:-3,yaw:Math.PI/2}
  equal(camp.buyProject('cottage',pos),undefined)
  const cottage=camp.group.children.find(object=>object.userData.target?.id==='cottage')!
  const {doorX,doorZ}=campProjects.cottage
  const entrance=cottage.localToWorld(new Vector3(doorX,0,doorZ))
  settledWatch(camp)
  equal(camp.account.arrived,'Rowan')
  ok(camp.group.children.find(object=>object.userData.target?.id==='Rowan')!.position.distanceTo(entrance)<1e-6)
  equal(camp.state('Rowan').station,'cottage-work')
  const common=camp.group.children.find(object=>object.userData.target?.id==='common')!
  const original=common.rotation.y
  equal(camp.previewProject('rough',{...commonSite,yaw:-1}),undefined)
  equal(camp.buyProject('rough',{...commonSite,yaw:-1}),undefined)
  equal(common.rotation.y,original)
})

test('a resident following a work yard order earns their credited gold at the workplace', () => {
  const camp=createCamp()
  payFor(camp,'yard')
  ok(camp.order('Nell','yard'))
  camp.update(10)
  equal(camp.state('Nell').moving,false)
  equal(camp.account.gold,2)
  settledWatch(camp)
  deepEqual(camp.account.income?.yard,['Nell'])
  equal(camp.account.gold,5)
  equal(camp.state('Nell').station,'yard')
})

test('four gold funds a cottage first, with a separate rotated household working after dawn three', () => {
  const camp=createCamp(true)
  equal(camp.account.gold,startingGold)
  payFor(camp,'cottage')
  equal(camp.account.gold,0)
  equal(camp.account.capacity,4)
  deepEqual(camp.residents,['Maud','Nell','Bram'])
  ok(camp.order('Maud','cart'))
  settledWatch(camp)
  deepEqual(camp.account.arrivals,['Rowan'])
  deepEqual(camp.account.income?.cottages,[])
  deepEqual(camp.expectedIncome().cottages,['Rowan'])
  ok(camp.order('Rowan',atBend))
  deepEqual(camp.expectedIncome().cottages,[])
  ok(camp.order('Rowan','home'))
  deepEqual(camp.expectedIncome().cottages,['Rowan'])
  settledWatch(camp)
  deepEqual(camp.account.income?.cottages,['Rowan'])
  equal(camp.account.gold,5)

  const second={x:-6,z:-8,yaw:Math.PI/2}
  equal(camp.previewProject('cottage',second),undefined)
  camp.clearBuildPreview()
  equal(camp.account.gold,5)
  equal(camp.buyProject('cottage',second),undefined)
  equal(camp.account.gold,1)
  equal(camp.account.capacity,5)
  equal(camp.residents.length,4)
  settledWatch(camp)
  deepEqual(camp.account.arrivals,['Tess'])
  deepEqual(camp.account.income?.cottages,['Rowan'])
  deepEqual(camp.expectedIncome().cottages,['Rowan','Tess'])
  equal(camp.account.gold,4)
  equal(camp.state('Tess').station,'cottage-work')
  const model=camp.group.children.find(o=>o.userData.target?.id==='cottage-2')!
  equal(model.rotation.y,second.yaw)
  equal(camp.state('Tess').house,'cottage-2')
  equal(camp.state('Rowan').house,'cottage')
  equal(camp.buildingLock('cottage'),'Both cottages are built.')
  ok(camp.nextWatch()); ok(camp.beginWatch())
  equal(camp.state('Tess').shelter,'cottage')
  const {doorX,doorZ}=campProjects.cottage
  ok(camp.state('Tess').goal.distanceTo(model.localToWorld(new Vector3(doorX,0,doorZ)))<1e-6)
  finishWatch(camp)
  deepEqual(camp.account.income?.cottages,['Rowan','Tess'])
  deepEqual(camp.account.arrivals,[])
  ok(camp.order('Tess',atBend))
  deepEqual(camp.expectedIncome().cottages,['Rowan'])
  settledWatch(camp)
  deepEqual(camp.account.income?.cottages,['Rowan'])
  equal(camp.residents.length,5)
  ok(camp.order('Tess','home'))
  deepEqual(camp.expectedIncome().cottages,['Rowan','Tess'])
})

test('the work yard and low fence opening funds a first cottage and named jobs through dawn three', () => {
  const camp=createCamp(true)
  payFor(camp,'yard')
  equal(camp.buyPlan('track'),undefined)
  equal(camp.account.gold,1)
  ok(camp.order('Nell','yard')); camp.update(0)
  equal(camp.state('Nell').station,'yard')
  deepEqual(camp.expectedIncome().yard,['Nell'])
  ok(camp.order('Maud','cart'))
  settledWatch(camp)
  equal(camp.account.gold,4)
  deepEqual(camp.account.income?.yard,['Nell'])
  payFor(camp,'cottage')
  settledWatch(camp)
  deepEqual(camp.account.arrivals,['Rowan'])
  equal(camp.account.gold,3)
  settledWatch(camp)
  deepEqual(camp.account.income,{camp:2,yard:['Nell'],cottages:['Rowan']})
  equal(camp.account.gold,7)
  ok(camp.order('Nell','home'))
  ok(camp.order('Rowan','yard'))
  deepEqual(camp.expectedIncome().yard,['Rowan'])
  deepEqual(camp.expectedIncome().cottages,[])
})

test('the timber hall opens a second reachable yard job and pays workers who stay at work', () => {
  const camp=createCamp(true)
  const yard={...camp.markSites('yard')[0],yaw:Math.PI/4}
  equal(camp.buyProject('yard',yard),undefined)
  equal(camp.buyProject('rough',commonSite),undefined)
  ok(camp.order('Nell','yard'))
  equal(camp.yardJobs,1)
  equal(camp.order('Bram','yard'),false)
  camp.update(0)
  settledWatch(camp)
  deepEqual(camp.account.income?.yard,['Nell'])

  equal(camp.buyProject('hall',commonSite),undefined)
  equal(camp.yardJobs,2)
  deepEqual(camp.expectedIncome().yard,['Nell'])
  equal(camp.order('Maud','yard'),false)
  equal(camp.order('Tess','yard'),false)
  ok(camp.order('Bram','yard'))
  ok(camp.state('Bram').moving)
  camp.update(0)
  ok(!camp.state('Bram').moving)
  ok(camp.state('Nell').goal.distanceTo(camp.state('Bram').goal)>1)
  deepEqual(camp.expectedIncome(),{camp:2,yard:['Nell','Bram'],cottages:[]})
  settledWatch(camp)
  deepEqual(camp.account.income,{camp:2,yard:['Nell','Bram'],cottages:[]})

  ok(camp.order('Bram',atBend))
  deepEqual(camp.expectedIncome().yard,['Nell'])
  ok(camp.nextWatch()); ok(camp.beginWatch())
  ok(camp.order('Nell','home'))
  equal(camp.state('Nell').station,'shelter')
  deepEqual(camp.expectedIncome().yard,[])
  finishWatch(camp)
  deepEqual(camp.account.income,{camp:2,yard:[],cottages:[]})
  deepEqual(camp.expectedIncome().yard,['Nell'])
})

test('the hall vacancy hires a real resident without requiring prior selection or counting home work twice', () => {
  const camp=readyYard('track',true)
  const job=camp.secondYardJob()
  deepEqual(job,{id:'Bram',cottage:undefined,post:undefined})
  deepEqual(camp.expectedIncome().yard,['Nell'])
  ok(camp.fillSecondYardJob(job!.id))
  camp.update(0)
  deepEqual(camp.expectedIncome().yard,['Nell','Bram'])
  equal(camp.secondYardJob(),undefined)
  payFor(camp,'cottage')
  settledWatch(camp)
  ok(camp.order('Bram',westOfFire))
  deepEqual(camp.secondYardJob('Bram'),{id:'Bram',cottage:undefined,post:'ground'})
  const transfer=camp.secondYardJob('Rowan')
  deepEqual(transfer,{id:'Rowan',cottage:'Rowan',post:undefined})
  ok(camp.fillSecondYardJob('Rowan'))
  camp.update(0)
  deepEqual(camp.expectedIncome(),{camp:2,yard:['Nell','Rowan'],cottages:[]})
  equal(camp.state('Bram').station,'ground')
  settledWatch(camp)
  deepEqual(camp.account.income,{camp:2,yard:['Nell','Rowan'],cottages:[]})
})

test('a household member takes one paid job and a live order must arrive to earn the yard payment', () => {
  const camp=readyYard('track')
  payFor(camp,'cottage')
  settledWatch(camp)
  ok(camp.order('Nell','yard'))
  ok(camp.order('Rowan','yard'))
  camp.update(20)
  deepEqual(camp.expectedIncome(),{camp:2,yard:['Nell','Rowan'],cottages:[]})
  equal(camp.order('Bram','yard'),false)

  ok(camp.order('Rowan','home')); camp.update(20)
  ok(camp.nextWatch()); ok(camp.beginWatch())
  for (let i=0;i<1600 && camp.raid.phase==='approach';i++) camp.update(.05)
  equal(camp.raid.phase,'withdraw')
  // On this nocturnal wall approach, at most about a second of retreat remains.
  const target=camp.raid.target
  ok(target)
  const lateRetreat=Math.ceil((target.distance-2)/1.65)
  for (let i=0;i<1600 && camp.raid.seconds<lateRetreat && camp.raid.phase==='withdraw';i++) camp.update(.05)
  equal(camp.raid.phase,'withdraw')
  ok(camp.order('Rowan','yard'))
  deepEqual(camp.expectedIncome(),{camp:2,yard:['Nell','Rowan'],cottages:[]})
  ok(camp.state('Rowan').moving)
  finishWatch(camp)
  deepEqual(camp.account.income,{camp:2,yard:['Nell'],cottages:[]})
})

test('both paid stone refuges have broad upper masonry and roofs above the timber strongpoint', () => {
  const timber=new Box3().setFromObject(innerRefuge('hold')).max.y
  for (const form of ['shell','tower'] as const) {
    const keep=innerRefuge(form)
    const upper=new Box3().setFromObject(keep)
    ok(upper.max.y>timber+2,form)
    ok(upper.max.x-upper.min.x>2.6,form)
  }
})

test('masonry quotes and previews preserve the occupied gate, open leaves and gold until paid', () => {
  const camp=readyYard('track')
  const piece=camp.group.children.find(o=>o.userData.target?.id==='track')!
  const pose=piece.position.clone()
  const existing=camp.group.children.filter(o=>o.userData.target?.kind==='plot' || o.userData.target?.kind==='person')
  equal(camp.stoneLock('stonegate'),'Needs the mason’s yard.')
  settledWatch(camp)
  payFor(camp,'mason')
  equal(camp.stoneLock('stonegate'),'Needs a timber gate.')
  settledWatch(camp)
  equal(camp.buyGate('track'),undefined); equal(camp.toggleGate(),undefined)
  saveFor(camp,stoneGatePrice)
  const before=camp.account.gold
  const grain=camp.raid.sacks
  equal(camp.buyStone('stonegate','meadow'),'Choose the existing gate.')
  equal(camp.account.gold,before)
  ok(camp.order('Maud','gate'))
  equal(camp.buyStone('stonegate','track'),'Wait for residents to finish using these stairs.')
  equal(camp.account.gold,before)
  camp.update(16)
  const post=camp.state('Maud').goal.clone()
  equal(post.y,1.85)
  const objects = new Set(camp.group.children)
  ok(camp.markStone('stonegate','track'))
  equal(piece.visible,true)
  const preview=camp.group.children.find(object=>!objects.has(object))!
  const extent=new Box3().setFromObject(preview)
  ok(extent.max.x-extent.min.x<6)
  camp.clearBuildPreview()
  equal(piece.visible,true); equal(camp.account.gold,before)
  equal(camp.buyStone('stonegate','track'),undefined); equal(camp.account.gold,before-stoneGatePrice)
  equal(camp.yard.gate,'track'); equal(camp.yard.open,true); equal(camp.yard.stoneGate,true)
  deepEqual(camp.yard.stone,[])
  equal(camp.state('Maud').station,'gate'); equal(camp.state('Maud').moving,false)
  deepEqual(camp.state('Maud').goal.toArray(),[post.x,2.55,post.z])
  ok(camp.group.children.find(o=>o.userData.target?.id==='Maud')!.position.equals(camp.state('Maud').goal))
  ok(piece.position.equals(pose)); equal(piece.children[0].name,'Sandstone gatehouse')
  ok(existing.every(o=>o.parent===camp.group))
  ok(camp.order('Maud',{x:-2.5,z:10.25})); camp.update(16)
  equal(camp.state('Maud').goal.z,10.25); equal(camp.state('Maud').goal.y,0)
  equal(camp.raid.sacks,grain)
})

test('four independently funded curtain spans close the circuit and still take a separate gatehouse', () => {
  const camp=readyYard()
  const post={kind:'wall',id:'meadow',at:{x:9,z:-1.65}} as const
  ok(camp.order('Maud',post)); camp.update(12)
  settledWatch(camp)
  payFor(camp,'mason')
  const original=camp.group.children.filter(o=>o.userData.target?.kind==='wall')
  for (const [index,id] of spanIds.entries()) {
    ok(camp.order('Maud',post)); camp.update(12)
    if (index===3) {
      ok(camp.nextWatch()); ok(camp.beginWatch())
      equal(camp.stoneLock('stonewall'),'Build between watches.')
      finishWatch(camp)
    } else settledWatch(camp)
    saveFor(camp,stoneSpanPrice)
    const balance=camp.account.gold
    equal(camp.buyStone('stonewall',id),undefined)
    equal(camp.account.gold,balance-stoneSpanPrice)
    deepEqual(camp.yard.stone,spanIds.slice(0,index+1))
  }
  equal(camp.yard.gate,undefined); equal(camp.yard.stoneGate,false)
  ok(original.every(o=>o.parent===camp.group && o.children[0].name==='Sandstone rampart'))
  saveFor(camp,gatePrice)
  equal(camp.buyGate('track'),undefined)
  deepEqual(camp.yard.stone,spanIds); equal(camp.yard.stoneGate,false)
  ok(camp.order('Maud','gate')); camp.update(12); equal(camp.state('Maud').goal.y,2.55)
  saveFor(camp,stoneGatePrice)
  equal(camp.buyStone('stonegate','track'),undefined); equal(camp.yard.stoneGate,true)
  deepEqual(camp.yard.stone,spanIds); equal(camp.yard.open,false)
})

test('a stone gatehouse buys time under siege, takes damage, and still needs paid repair', () => {
  const run = (stone:boolean) => {
    const camp=fixedFirstLight('meadow',false,2,campProjects.mason.price+stoneGatePrice+stoneSpanPrice)
    payFor(camp,'mason')
    if (stone) equal(camp.buyStone('stonegate','meadow'),undefined)
    ok(camp.order('Maud',westOfFire)); camp.update(20)
    ok(camp.beginWatch())
    const front=camp.army.battle!.fronts[0]
    equal(front.id,'meadow')
    let contactTime=0
    for (let i=0;i<1400 && !front.breached;i++) {
      camp.update(.05)
      if (front.units.some(unit=>unit.contact)) contactTime+=.05
    }
    ok(front.breached)
    finishWatch(camp)
    equal(camp.army.battle?.result,'breached'); deepEqual(camp.yard.damage,['meadow'])
    const gold=camp.account.gold
    equal(camp.buyStone('stonewall','meadow'),'Repair this span before rebuilding it.')
    equal(camp.toggleGate(),'Repair the gate before moving its leaves.')
    equal(camp.account.gold,gold)
    equal(camp.buyRepair('meadow'),undefined); equal(camp.account.gold,gold-repairPrice)
    deepEqual(camp.yard.damage,[])
    return contactTime
  }
  const wood=run(false), stone=run(true)
  ok(stone>wood+3)
})

test('the live first-sight forecast distinguishes a moving interception from a late alarm', () => {
  for (const action of ['immediately','before','after'] as const) {
    const camp=readyYard('meadow',false,false,false)
    ok(camp.order('Maud',{kind:'wall',id:'meadow',at:{x:11,z:6}})); camp.update(20)
    ok(camp.nextWatch()); equal(camp.buyGate('track'),undefined)
    const toTrack={kind:'wall',id:'track'} as const, previous=camp.state('Maud').goal.clone()
    equal(camp.predictIntercept('Maud',toTrack),undefined)
    ok(camp.beginWatch())
    equal(camp.predictIntercept('Maud',toTrack),undefined)
    for (let i=0;i<600 && !camp.warningOrder;i++) camp.update(.05)
    const order = camp.warningOrder!
    const {latest,now}=camp.interceptWindow(order)
    ok(latest>=3 && latest<5)
    ok(now?.canTurn && now.moving)
    const wait=action==='immediately'?0:latest+(action==='before'?-.22:.28)
    for (let i=0;i<wait/.05;i++) camp.update(.05)
    const forecast=camp.predictIntercept('Maud',order)
    ok(forecast); ok(forecast.moving)
    equal(forecast.canTurn,action!=='after'); equal(forecast.afterContact,wait>0)
    ok(camp.state('Maud').goal.equals(previous))
    ok(camp.order('Maud',order))
    finishWatch(camp)
    equal(camp.firstSight?.id,'Maud'); ok(camp.firstSight.moving)
    ok(camp.firstSight.at.distanceTo(forecast.at)<.23)
    equal(camp.raid.result,action!=='after' ? 'Maud' : 'damaged')
  }
})

test('a civilian can stay at a first-light post while Maud supplies the actual defense', () => {
  const camp=fixedFirstLight('track')
  ok(camp.order('Nell',{kind:'wall',id:'track',at:{x:1,z:8.6}})); camp.update(15)
  const [front]=camp.army.forecast.fronts
  ok(camp.order('Maud',{kind:'wall',id:front.id,at:front.at})); camp.update(15)
  ok(camp.beginWatch())
  finishWatch(camp)
  equal(camp.state('Nell').span,'track'); equal(camp.state('Maud').span,'track')
  equal(camp.army.battle?.result,'held')
})

test('a redirected siege finds Maud a free post on the wall Bram already occupies', () => {
  const camp=fixedFirstLight('track',false,2,campProjects.mason.price+stoneGatePrice+2*stoneSpanPrice)
  payFor(camp,'mason')
  equal(camp.buyStone('stonewall','meadow'),undefined)
  const first=camp.army.forecast.fronts[0]
  equal(first.id,'track')
  ok(camp.order('Maud',{kind:'wall',id:first.id,at:first.at}))
  camp.update(20)
  settledWatch(camp)
  equal(camp.army.battle?.result,'held')
  equal(camp.buyStone('stonegate','track'),undefined)
  equal(camp.buyStone('stonewall','west'),undefined)
  const [back]=camp.army.forecast.fronts
  equal(back.id,'back')
  equal(camp.army.soldiers,0)
  ok(camp.nextWatch())
  const post={kind:'wall',id:back.id,at:back.at} as const
  ok(camp.order('Bram',post))
  const booked=camp.state('Bram').goal.clone()
  ok(camp.state('Bram').moving)
  ok(camp.order('Maud',post))
  ok(camp.state('Maud').moving)
  camp.update(30)
  equal(camp.state('Maud').span,'back')
  equal(camp.state('Maud').moving,false)
  ok(camp.state('Bram').goal.equals(booked))
  const separation=camp.state('Maud').goal.distanceTo(booked)
  ok(separation>=.7 && separation<=1.1)
})

test('a paid project cannot occupy the only masonry stair on a chosen run', () => {
  const camp=readyYard()
  settledWatch(camp); settledWatch(camp)
  payFor(camp,'mason')
  saveFor(camp,stoneSpanPrice)
  const corner={x:-11,z:5}, gold=camp.account.gold
  equal(camp.previewProject('stores',corner),'Leave this wall’s stair and landing clear.')
  equal(camp.buyProject('stores',corner),'Leave this wall’s stair and landing clear.')
  equal(camp.account.gold,gold)
  ok(!camp.markSites('stores').some(p=>p.x===corner.x && p.z===corner.z))
  equal(camp.stoneIssue('stonewall','west'),undefined)
})

function campWithGate(plan:TimberPlan) {
  const camp=readyYard(plan)
  defendedNext(camp)
  equal(camp.raid.night,5); equal(camp.buyGate('track'),undefined)
  saveFor(camp,cottagePrice)
  payFor(camp,'cottage')
  return camp
}

function defendedNext(camp:ReturnType<typeof createCamp>) {
  if (camp.raid.phase==='finished') ok(camp.nextWatch())
  if (camp.raid.siege && camp.yard.raised) {
    const fronts=camp.army.forecast.fronts
    const squads=camp.army.squads
    const companies=fronts.map(()=>[] as typeof squads)
    for (const squad of squads.sort((a,b)=>b.count-a.count)) {
      const load=(lane:number)=>companies[lane].reduce((sum,group)=>sum+group.count,0)/(fronts[lane].initial+6*fronts[lane].engines)
      const lane=fronts.reduce((best,_,index)=>load(index)<load(best)?index:best,0)
      companies[lane].push(squad)
    }
    for (const [lane,front] of fronts.entries()) {
      camp.army.choose()
      for (const squad of companies[lane]) camp.army.choose(squad.id,true)
      if (camp.army.selected) ok(camp.army.order(front.id,front.at)>0)
    }
    ok(camp.order('Maud',{kind:'wall',id:fronts[0].id,at:fronts[0].at}))
    camp.update(20)
  }
  ok(camp.beginWatch())
  let ordered=false
  for (let i=0;i<1600 && camp.raid.phase!=='finished';i++) {
    camp.update(.05)
    if (!ordered && camp.warningOrder && camp.yard.raised) {
      ok(camp.order('Maud',camp.warningOrder)); ordered=true
    }
  }
  equal(camp.raid.phase,'finished')
  camp.update(20)
}

function earnCastle(plan:TimberPlan,form:'tower'|'shell') {
  const camp=readyYard(plan,true)
  const landmarks=camp.group.children.filter(o=>o.userData.target?.kind==='plot' || o.userData.target?.kind==='person')
  ok(camp.order('Nell','yard')); ok(camp.order('Bram','yard')); camp.update(0)
  while (camp.raid.night<6) defendedNext(camp)
  payFor(camp,'stores')
  equal(camp.buyGate('track'),undefined)
  const at=form==='shell' ? raisedRefuge : {x:-10,z:4.5}
  const homes=camp.projectSites('cottage',2,[at])
  if (form==='tower') {
    const funds=camp.account.gold
    equal(camp.buyProject('hold',at),undefined)
    equal(camp.account.gold,funds-campProjects.hold.price)
  }
  for (let day=7;day<=11;day++) {
    if (day===9 && plan==='track') equal(camp.buyProject('cottage',homes[0]),undefined)
    const reserved=form==='shell'?[at]:camp.account.cottage?[]:homes.slice(0,1)
    for (const hall of musterHalls) {
      if (!camp.completed.includes(hall) && !camp.buildingLock(hall)) {
        const site=camp.projectSites(hall,1,reserved)[0]
        ok(site,`No legal ${hall} site on the ${plan} line at day ${day}`)
        equal(camp.buyProject(hall,site),undefined)
      }
      while (!camp.recruitIssue(hall)) equal(camp.recruit(hall),undefined)
    }
    defendedNext(camp)
    equal(camp.army.battle?.result,'held',`${plan} day ${day}: ${camp.army.soldiers} soldiers`)
  }
  payFor(camp,'mason')
  const curtainOrder = ['meadow','track','back','west'] as const
  const jobs:(()=>void)[]=[
    ()=>equal(camp.buyStone('stonegate','track'),undefined),
    ...curtainOrder.map(id=>()=>equal(camp.buyStone('stonewall',id),undefined)),
    ...(form==='shell'?[()=>equal(camp.buyProject('hold',at),undefined)]:[]),
    ()=>{
      const funds=camp.account.gold
      if (form==='tower') {
        equal(camp.previewRefuge('shell'),'The Shell keep needs enough room on the raised shelf.')
        equal(camp.buyRefuge('shell'),'The Shell keep needs enough room on the raised shelf.')
        equal(camp.account.gold,funds)
      }
      equal(camp.previewRefuge(form),undefined); camp.clearBuildPreview(); equal(camp.account.gold,funds)
      equal(camp.buyRefuge(form),undefined)
      ok(camp.refugeIssue(form==='tower' ? 'shell' : 'tower'))
      equal(camp.refuge.at.x,at.x); equal(camp.refuge.at.z,at.z)
    },
    ()=>equal(camp.buyRefuge('ready'),undefined),
  ]
  const prices=[stoneGatePrice,...curtainOrder.map(()=>stoneSpanPrice),
    ...(form==='shell'?[campProjects.hold.price]:[]),refugeWorks[form].price,refugeWorks.ready.price]
  for (let i=0;i<jobs.length;i++) {
    ok(!camp.castle)
    saveFor(camp,prices[i])
    const funds=camp.account.gold
    jobs[i]()
    equal(camp.account.gold,funds-prices[i])
  }
  ok(camp.castle)
  ok(camp.raid.night<=17)
  ok(landmarks.every(o=>o.parent===camp.group))
  while (camp.account.gold<cottagePrice && !camp.account.cottage) defendedNext(camp)
  if (!camp.account.cottage) buildLateCottage(camp)
  defendedNext(camp)
  deepEqual(camp.residents,['Maud','Nell','Bram','Rowan'])
  return camp
}

test('the visible raised shelf leaves both fence lines viable and the earned refuge routes are exclusive', () => {
  const outset=createCamp()
  ok(outset.group.getObjectByName('Raised refuge shelf'))
  ok(outset.refuge.shelf)
  ok(outset.buildingLock('hold')?.includes('Timber hall'))
  ok(!outset.castle)
  for (const [plan,form] of [['track','tower'],['meadow','shell']] as const) {
    const camp=earnCastle(plan,form)
    equal(camp.refuge.stage,form); equal(camp.refuge.raised,form==='shell')
    equal(camp.refuge.fitted,true); deepEqual(camp.yard.stone,spanIds)
    ok(camp.group.getObjectByName('Covered cistern and protected reserve'))
    equal(camp.raid.sacks,3)
  }
})

test('the raised stair follows the snapped facing and survives the stone conversion on the fixed shelf', () => {
  const camp=campWithGate('meadow')
  saveFor(camp,campProjects.hold.price+campProjects.mason.price+refugeWorks.shell.price)
  const rock=camp.group.children.find(object=>object.userData.target?.id==='refuge-shelf')!
  const original=rock.children[0].matrix.clone()
  const site={...raisedRefuge,yaw:5*Math.PI/12}
  const blocked={...site,yaw:0}
  const before=camp.account.gold
  ok(camp.previewProject('hold',blocked))
  ok(camp.buyProject('hold',blocked))
  equal(camp.account.gold,before)
  equal(camp.previewProject('hold',site),undefined)
  equal(camp.buyProject('hold',site),undefined)
  const hold=camp.group.children.find(object=>object.userData.target?.id==='hold')!
  const steps=hold.children.find(child=>child.position.y===-raisedRefuge.height)!
  ok(steps)
  equal(hold.rotation.y,raisedRefuge.yaw)
  ok(rock.children[0].matrix.equals(original))
  const tread=steps.localToWorld(new Vector3(0,0,2.2))
  ok(Math.abs(tread.z-site.z)<1e-8 && tread.x>site.x)
  ok(camp.order('Maud','refuge'))
  camp.update(20)
  deepEqual(camp.refuge.indoors,['Maud'])
  equal(camp.buyProject('mason',camp.markSites('mason')[0]),undefined)
  equal(camp.buyRefuge('shell'),undefined)
  equal(hold.rotation.y,raisedRefuge.yaw)
  equal(steps.parent,hold)
  ok(steps.localToWorld(new Vector3(0,0,2.2)).distanceTo(tread)<1e-8)
  ok(camp.order('Maud','home'));camp.update(20)
  equal(camp.state('Maud').station,'home')
  ok(camp.order('Maud','refuge'));camp.update(20)
  deepEqual(camp.refuge.indoors,['Maud'])
})

test('a late open gate exposes the yard and actual refuge arrivals protect named workers and a sack', () => {
  for (const [plan,form,evacuate] of [['track','tower',true],['meadow','shell',true],['meadow','shell',false]] as const) {
    const camp=earnCastle(plan,form)
    while(camp.raid.night<17) defendedNext(camp)
    equal(camp.refuge.reserve,1)
    if (camp.yard.damage.includes('track')) equal(camp.buyRepair('track'),undefined)
    equal(camp.toggleGate(),undefined)
    ok(camp.order('Maud',{kind:'wall',id:'west',at:{x:timberPlans[plan].left,z:-8}})); camp.update(20)
    ok(camp.nextWatch()); ok(camp.beginWatch())
    equal(camp.raid.night,18); equal(camp.raid.firstLight,true)
    for(let i=0;i<1400&&!camp.raid.yardExposed&&camp.raid.phase==='approach';i++) camp.update(.05)
    ok(camp.raid.yardExposed)
    equal(camp.refuge.indoors.length,0)
    if (evacuate) deepEqual(camp.shelterVillagers(),['Nell','Bram','Rowan'])
    finishWatch(camp)
    equal(camp.raid.taken,2); equal(camp.raid.sacks,evacuate ? 2 : 1)
    deepEqual(camp.refuge.shelteredLast,evacuate ? ['Nell','Bram','Rowan'] : [])
    deepEqual(camp.refuge.rattled,evacuate ? [] : ['Nell','Bram','Rowan'])
    equal(camp.refuge.reserve,evacuate ? 0 : 1); equal(camp.refuge.outerLost,1)
    ok(camp.castle); equal(camp.residents.length,4)
    const funds=camp.account.gold
    deepEqual(camp.expectedIncome().yard,evacuate?['Nell']:[])
    deepEqual(camp.expectedIncome().cottages,evacuate?['Rowan']:[])
    equal(camp.state('Rowan').resting,!evacuate)
    equal(camp.toggleGate(),undefined)
    defendedNext(camp)
    equal(camp.account.gold,funds+earnings(camp.account.income!))
    equal(camp.account.income?.supplies,2)
    equal(camp.state('Rowan').resting,false)
  }
})

test('one shelter order includes Maud and counts only people who reached the refuge', () => {
  const camp=earnCastle('meadow','shell')
  while (camp.raid.night<17) defendedNext(camp)
  if (camp.yard.damage.includes('track')) equal(camp.buyRepair('track'),undefined)
  equal(camp.toggleGate(),undefined)
  ok(camp.order('Maud',{kind:'wall',id:'west',at:{x:-15.5,z:-8}}))
  camp.update(20)
  ok(camp.nextWatch())
  ok(camp.beginWatch())
  for (let i=0;i<1400 && !camp.raid.yardExposed;i++) camp.update(.05)
  ok(camp.raid.yardExposed)
  deepEqual(camp.shelterAll(),['Maud','Nell','Bram','Rowan'])
  deepEqual(camp.shelterAll(),[])
  deepEqual(camp.refuge.indoors,[])
  for (let i=0;i<280 && camp.refuge.indoors.length<4;i++) camp.update(.05)
  deepEqual(camp.refuge.indoors,['Maud','Nell','Bram','Rowan'])
  finishWatch(camp)
  deepEqual(camp.refuge.shelteredLast,['Maud','Nell','Bram','Rowan'])
  equal(camp.refuge.used,1)
})

test('a five-person refuge order takes crew and cottage earnings out of that watch', () => {
  const camp=earnCastle('meadow','shell')
  while (camp.account.gold<campProjects.cottage.price) defendedNext(camp)
  buildLateCottage(camp)
  while (camp.raid.night<17) defendedNext(camp)
  deepEqual(camp.residents,['Maud','Nell','Bram','Rowan','Tess'])
  ok(camp.order('Nell','yard')); ok(camp.order('Bram','yard'))
  if (camp.yard.damage.includes('track')) equal(camp.buyRepair('track'),undefined)
  equal(camp.toggleGate(),undefined)
  ok(camp.order('Maud',{kind:'wall',id:'west',at:{x:-15.5,z:-8}}))
  camp.update(20)
  ok(camp.nextWatch()); ok(camp.beginWatch())
  for (let i=0;i<1400 && !camp.raid.yardExposed;i++) camp.update(.05)
  ok(camp.raid.yardExposed)
  deepEqual(camp.expectedIncome(),{camp:2,yard:['Nell','Bram'],cottages:['Rowan','Tess'],supplies:2})
  deepEqual(camp.shelterAll(),['Maud','Nell','Bram','Rowan','Tess'])
  const expected=camp.expectedIncome(), funds=camp.account.gold
  deepEqual(expected,{camp:2,yard:[],cottages:[],supplies:2})
  finishWatch(camp)
  deepEqual(camp.account.income,expected)
  equal(camp.account.gold,funds+earnings(expected))
  deepEqual(camp.refuge.shelteredLast,['Maud','Nell','Bram','Rowan','Tess'])
})

test('a later repeat hit forces the same damaged gate open until paid repair', () => {
  const camp=readyYard('track',false,false,false)
  equal(camp.buyGate('track'),undefined)
  ok(camp.order('Maud',westOfFire)); camp.update(10)
  settledWatch(camp)
  equal(camp.raid.night,5); deepEqual(camp.yard.damage,['track']); equal(camp.yard.open,false)
  ok(camp.order('Maud',{kind:'wall',id:'west',at:{x:-14,z:-8}})); camp.update(20)
  settledWatch(camp)
  equal(camp.raid.night,6); equal(camp.raid.forced,true); equal(camp.raid.yardExposed,true)
  equal(camp.yard.forcedOpen,true); deepEqual(camp.yard.damage,['track'])
  const funds=camp.account.gold
  equal(camp.buyRepair('track'),undefined)
  equal(camp.account.gold,funds-repairPrice); equal(camp.yard.open,false); deepEqual(camp.yard.damage,[])
})
