import { deepEqual, equal, ok } from 'node:assert/strict'
import { test } from 'node:test'
import { InstancedMesh, Matrix4, Vector3 } from 'three'
import { musterHalls } from './camp-army.ts'
import { campProjects, commonSite, createCamp, earnings, projectYawStep, type CampProject } from './camp-site.ts'
import type { TimberSpan } from './camp-timber.ts'
import { bluffClearance, meadowY } from './landscape.ts'

Object.defineProperty(globalThis,'matchMedia',{value:()=>({matches:true}),configurable:true})

function watch(camp:ReturnType<typeof createCamp>) {
  if (!camp.raid.siege && camp.yard.raised) {
    ok(camp.order('Maud',{kind:'wall',id:'meadow',at:{x:11,z:-1.65}}))
    camp.update(0)
  }
  equal(camp.beginWatch(),true)
  for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.1)
  equal(camp.raid.phase,'finished')
}
function ready(camp:ReturnType<typeof createCamp>,night:number) {
  while (camp.raid.night<night) {
    if (camp.raid.phase==='ready') watch(camp)
    equal(camp.nextWatch(),true)
    for (const id of camp.yard.damage) equal(camp.buyRepair(id),undefined)
  }
}
function build(camp:ReturnType<typeof createCamp>,id:CampProject) {
  const at=id==='rough'||id==='hall'?commonSite:camp.projectSites(id,1)[0]
  ok(at,`${id} needs a legal site at watch ${camp.raid.night}: ${camp.buildingLock(id)}`)
  equal(camp.buyProject(id,at),undefined)
  return at
}
function village(gate:TimberSpan='track') {
  const camp=createCamp(true)
  equal(camp.buildingLock('garrison'),'Needs Timber gate and Stores.')
  build(camp,'yard')
  build(camp,'rough')
  ok(camp.order('Maud','cart'))
  camp.update(0)
  ready(camp,2)
  build(camp,'hall')
  ok(camp.order('Nell','yard'))
  ok(camp.order('Bram','yard'))
  camp.update(0)
  ready(camp,3)
  equal(camp.buyPlan('meadow'),undefined)
  ready(camp,4)
  equal(camp.buyPalisade(),undefined)
  ready(camp,6)
  build(camp,'stores')
  watch(camp)
  equal(camp.raid.nextDay,7)
  equal(camp.buyGate(gate),undefined)
  ok(camp.order('Maud',{x:-3,z:.65})); camp.update(0)
  ready(camp,8)
  return camp
}

test('a two-berth guard tent hires paid soldiers without changing beds or income',()=>{
  for (const post of [undefined,{x:-9,z:2},{x:6.65,z:6.5}]) {
    const camp=createCamp(true)
    equal(camp.buildingLock('guard-tent'),'Needs Low fence.')
    equal(camp.buyPlan('track'),undefined)
    const before=camp.account.gold, beds=camp.account.capacity, income=camp.expectedIncome()
    ok(camp.previewProject('guard-tent',{x:0,z:21}))
    ok(camp.buyProject('guard-tent',{x:0,z:21}))
    camp.clearBuildPreview()
    equal(camp.account.gold,before)
    build(camp,'guard-tent')
    equal(camp.account.gold,before-campProjects['guard-tent'].price)
    equal(camp.army.soldiers,0)
    equal(camp.army.quote('garrison').capacity,2)
    equal(camp.recruit('garrison',true),undefined)
    equal(camp.account.gold,0)
    camp.update(0)
    const soldiers=camp.group.children.find(o=>o.userData.instanceTargets)!
    equal(soldiers.userData.instanceTargets.length,1)
    if (post) equal(camp.army.moveGround(post),1)
    ok(camp.order('Maud',{x:-3,z:.65})); camp.update(0)
    watch(camp)
    equal(camp.raid.result,post?.x===6.65?'Guard':'stolen')
    equal(camp.raid.sacks,post?.x===6.65?3:2)
    equal(camp.raid.day,0)
    equal(camp.account.capacity,beds)
    deepEqual(camp.account.income,income)
    equal(camp.recruit('garrison'),undefined)
    equal(camp.army.soldiers,2)
    equal(camp.recruit('garrison'),'This roster is full.')
    equal(camp.account.gold,1)
  }
})

test('the night warning posts selected guards beside the grain with or without Maud',()=>{
  for (const maud of ['away','already guarding','selected'] as const) {
    const camp=createCamp(true)
    equal(camp.buyPlan('track'),undefined)
    build(camp,'guard-tent')
    equal(camp.recruit('garrison'),undefined)
    ok(camp.order('Maud',maud==='already guarding'?'cart':{x:-3,z:.65}))
    if (maud==='selected') camp.select('Maud')
    camp.update(0)
    equal(camp.orderNightGuards(),undefined)
    equal(camp.army.squads[0].moving,false)
    const origin=camp.state('Maud').goal.clone()
    ok(camp.beginWatch())
    for (let i=0;i<60 && !camp.warningOrder;i++) camp.update(.05)
    equal(camp.raid.warning,'track')
    equal(camp.coversApproach(),maud==='already guarding')
    equal(camp.nightGuardPost()?.status,'ready')
    ok(camp.nightGuardPost()!.seconds>1)
    const selected=maud==='selected'?'Maud':undefined
    deepEqual(camp.orderNightGuards(),{soldiers:1,span:undefined,resident:selected,joined:!!selected})
    equal(camp.army.selected,1); equal(camp.selected,selected)
    equal(camp.army.squads[0].moving,true)
    deepEqual(camp.army.selectedTroops.map(({role,destination})=>[role,destination]),[['Guard','grain']])
    if (selected) equal(camp.state('Maud').station,'cart')
    else ok(camp.state('Maud').goal.equals(origin))
    for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.1)
    equal(camp.raid.sacks,3)
    equal(camp.raid.result,maud==='away'?'Guard':'Maud')
    equal(camp.army.squads[0].destination,'grain')
  }
})

test('a selected guard gets a travel-based deadline and can save the grain just before it',()=>{
  const start=(position:{x:number;z:number})=>{
    const camp=createCamp(true)
    equal(camp.buyPlan('track'),undefined)
    build(camp,'guard-tent')
    equal(camp.recruit('garrison'),undefined)
    equal(camp.army.moveGround(position),1)
    ok(camp.order('Maud',{x:-3,z:.65})); camp.update(0)
    ok(camp.beginWatch())
    for (let i=0;i<60 && !camp.warningOrder;i++) camp.update(.05)
    equal(camp.nightGuardPost()?.status,'ready')
    return camp
  }
  const rear=start({x:-9,z:2}), nearer=start({x:0,z:6}), late=start({x:-9,z:2})
  ok(nearer.nightGuardPost()!.seconds>rear.nightGuardPost()!.seconds+1)
  for (const camp of [rear,late]) {
    const seconds=camp.nightGuardPost()!.seconds
    const delay=seconds+(camp===rear?-.25:.25)
    for (let i=0;i<delay/.05;i++) camp.update(.05)
    equal(camp.nightGuardPost()?.status,camp===rear?'ready':'late')
    equal(camp.orderNightGuards()?.soldiers,camp===rear?1:undefined)
    if (camp===rear) {
      camp.update(.05)
      equal(camp.army.squads[0].moving,true)
    }
    for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.05)
    equal(camp.raid.result,camp===rear?'Guard':'stolen')
    equal(camp.raid.sacks,camp===rear?3:2)
  }
})

test('an effective manual guard post covers the approach without another order',()=>{
  const camp=createCamp(true)
  equal(camp.buyPlan('track'),undefined)
  build(camp,'guard-tent')
  equal(camp.recruit('garrison'),undefined)
  equal(camp.army.moveGround({x:3,z:1}),1)
  ok(camp.order('Maud',{x:-3,z:.65})); camp.update(0)
  ok(camp.beginWatch())
  for (let i=0;i<60 && !camp.warningOrder;i++) camp.update(.05)
  equal(camp.nightGuardPost()?.status,'covering')
  equal(camp.orderNightGuards(),undefined)
  equal(camp.army.squads[0].moving,false)
  for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.05)
  equal(camp.raid.result,'Guard')
  equal(camp.raid.sacks,3)
})

test('a paid guard can take the named grain post before the watch and drive off the prowler',()=>{
  const camp=createCamp(false)
  equal(camp.buyPlan('track'),undefined)
  build(camp,'guard-tent')
  equal(camp.recruit('garrison',true),undefined)
  ok(camp.order('Maud',{x:-3,z:.65}))
  const maudGoal=camp.state('Maud').goal.clone(), gold=camp.account.gold
  const origin=camp.army.selectedTroops[0].at.clone()
  equal(camp.orderGrainGuards(),1)
  equal(camp.orderGrainGuards(),0)
  equal(camp.account.gold,gold)
  equal(camp.army.squads[0].destination,'grain')
  equal(camp.army.squads[0].moving,true)
  camp.update(.05)
  ok(camp.army.selectedTroops[0].at.distanceToSquared(origin)>0)
  equal(camp.army.squads[0].moving,true)
  camp.update(10)
  equal(camp.army.squads[0].moving,false)
  equal(camp.army.squads[0].destination,'grain')
  ok(camp.beginWatch())
  for (let i=0;i<60 && !camp.warningOrder;i++) camp.update(.05)
  equal(camp.nightGuardPost()?.status,'covering')
  equal(camp.orderGrainGuards(),0)
  const guard=camp.army.selectedTroops[0].at.clone()
  camp.army.choose()
  const lantern=camp.group.getObjectByName('Guard lantern')!
  const prowler=camp.group.getObjectByName('Prowler')!
  equal(lantern.visible,false)
  for (let i=0;i<900 && !lantern.visible;i++) camp.update(.05)
  ok(lantern.visible && prowler.visible)
  const lowered=lantern.position.y
  for (let i=0;i<900 && camp.raid.phase==='approach';i++) camp.update(.05)
  equal(camp.raid.phase,'withdraw')
  ok(lantern.position.y>lowered+.6)
  ok(lantern.position.clone().setY(0).distanceTo(guard)<1)
  const soldiers=camp.group.children.find(o=>o.userData.instanceTargets) as InstancedMesh
  const pose=new Matrix4()
  soldiers.getMatrixAt(0,pose)
  ok(new Vector3(0,0,1).transformDirection(pose).dot(prowler.position.clone().sub(guard).normalize())>.99)
  const sceneContact=prowler.position.clone(), approachYaw=prowler.rotation.y
  camp.update(.25)
  ok(prowler.userData.figure.rotation.x<-.32)
  ok(prowler.position.distanceTo(sceneContact)>.3 && prowler.position.distanceTo(sceneContact)<.45)
  for (let i=0;i<9;i++) camp.update(.05)
  ok(prowler.visible && Math.cos(prowler.rotation.y-approachYaw)<-.5)
  const crossing=camp.raid.target!.at.clone()
  let visibleRun=0, crossedOpening=false, beyondOpening=0
  let previous=prowler.position.clone()
  for (let i=0;i<150 && prowler.visible;i++) {
    camp.update(.05)
    if (prowler.visible) {
      if (prowler.position.distanceTo(previous)>.08) visibleRun+=.05
      if (prowler.position.distanceTo(crossing)<.16) crossedOpening=true
      beyondOpening=Math.max(beyondOpening,prowler.position.z-crossing.z)
      ok(lantern.visible)
      previous.copy(prowler.position)
    }
  }
  ok(crossedOpening)
  ok(beyondOpening>5)
  ok(visibleRun>5.5 && visibleRun<6.5)
  equal(prowler.visible,false)
  equal(camp.account.gold,gold)
  for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.05)
  equal(lantern.visible,false)
  equal(camp.raid.result,'Guard')
  equal(camp.raid.sacks,3)
  equal(camp.account.gold,gold+2)
  ok(camp.state('Maud').goal.equals(maudGoal))
})

test('reduced motion shows the escape through the opening only for a guard who sees it',()=>{
  for (const atGrain of [true,false]) {
    const camp=createCamp(true)
    equal(camp.buyPlan('track'),undefined)
    build(camp,'guard-tent')
    equal(camp.recruit('garrison',true),undefined)
    ok(camp.order('Maud',{x:-3,z:.65}))
    equal(atGrain ? camp.orderGrainGuards() : camp.army.moveGround({x:-9,z:2}),1)
    camp.update(0)
    ok(camp.beginWatch())
    const lantern=camp.group.getObjectByName('Guard lantern')!
    const prowler=camp.group.getObjectByName('Prowler')!
    let seenOutside=false
    for (let i=0;i<900 && camp.raid.phase!=='finished';i++) {
      equal(camp.account.gold,0)
      camp.update(.05)
      if (!atGrain) equal(lantern.visible || prowler.visible,false)
      if (!prowler.visible) continue
      if (camp.raid.phase==='withdraw' && prowler.position.z>camp.raid.target!.at.z+5) seenOutside=true
      equal(prowler.userData.legs[0].rotation.x,0)
      equal(prowler.userData.figure.rotation.x,0)
    }
    equal(camp.raid.phase,'finished')
    equal(seenOutside,atGrain)
    equal(camp.raid.result,atGrain?'Guard':'stolen')
    equal(camp.raid.sacks,atGrain?3:2)
    equal(camp.account.gold,2)
  }
})

test('the Guardroom expands the tent roster to four and preserves its existing guards',()=>{
  const camp=village()
  build(camp,'guard-tent')
  equal(camp.recruit('garrison',true),undefined)
  equal(camp.recruit('garrison'),undefined)
  const soldiers=camp.army.squads
  build(camp,'garrison')
  deepEqual(camp.army.squads,soldiers)
  equal(camp.army.quote('garrison').capacity,4)
  const front=camp.army.forecast.fronts[0]
  camp.army.selectAll()
  equal(camp.army.order(front.id,front.at),2)
  ok(camp.order('Maud',{kind:'wall',id:front.id,at:front.at}))
  camp.update(0)
  watch(camp)
  equal(camp.army.battle?.result,'held')
  equal(camp.recruit('garrison'),undefined)
  equal(camp.recruit('garrison',true),undefined)
  equal(camp.recruit('garrison'),'This roster is full.')
  equal(camp.army.soldiers,4)
})

test('four earned guards must actually reach the first-light wall to hold it',()=>{
  function siege(post:'ready'|'late'|'none') {
    const camp=village()
    const before=camp.account.gold
    const room=build(camp,'garrison')
    equal(camp.account.gold,before-campProjects.garrison.price)
    ok(room.z>8 && room.z<14.1)
    ok(room.yaw!==undefined && Number.isInteger(room.yaw/projectYawStep))
    for (let i=0;i<4;i++) equal(camp.recruit('garrison'),undefined)
    equal(camp.recruit('garrison'),'This roster is full.')
    equal(camp.account.gold,before-campProjects.garrison.price-4)
    equal(camp.raid.siege,true)
    equal(camp.army.forecast.count,8)
    const [front]=camp.army.forecast.fronts
    equal(front.id,'track')
    const gold=camp.account.gold
    const grain=camp.raid.sacks
    if (post==='ready') {
      camp.army.selectAll()
      equal(camp.army.order(front.id,front.at),4)
      ok(camp.army.squads.every(s=>s.moving))
      camp.update(0)
      ok(camp.army.squads.every(s=>s.post===front.id))
      watch(camp)
    } else {
      ok(camp.beginWatch())
      for (let i=0;i<900 && camp.raid.phase!=='finished';i++) {
        if (post==='late' && camp.army.battle?.fronts.some(f=>f.units.some(e=>Math.hypot(e.at.x-5.55,e.at.z+3.72)<1.2)) &&
          !camp.army.squads.some(s=>s.moving)) {
          camp.army.selectAll()
          camp.army.order(front.id,front.at)
        }
        camp.update(.1)
      }
    }
    equal(camp.raid.phase,'finished')
    const battle=camp.army.battle
    ok(battle)
    equal(battle.count,8)
    equal(battle.fronts[0].units.length,8)
    const income=camp.account.income!
    equal(income.supplies,2)
    equal(camp.account.gold,gold+earnings(income))
    const endGold=camp.account.gold
    camp.update(5)
    equal(camp.account.gold,endGold)
    return {result:battle.result,lost:camp.raid.taken,damage:camp.yard.damage,reward:income.defence??0,startGold:gold,grain}
  }
  const posted=siege('ready'), missed=siege('none'), late=siege('late')
  equal(posted.result,'held')
  equal(posted.lost,0)
  equal(posted.reward,3)
  deepEqual(posted.damage,[])
  equal(missed.result,'breached')
  equal(missed.reward,0)
  equal(missed.startGold,posted.startGold)
  equal(missed.grain,posted.grain)
  deepEqual(missed.damage,['track'])
  equal(late.result,'breached')
})

test('moving the paid gate changes the forecast, and recruitment remains optional',()=>{
  const track=village('track'), river=village('west')
  const gateRoom=build(river,'garrison')
  ok(gateRoom.x<-9)
  equal(track.raid.siege,true)
  equal(river.army.forecast.fronts[0].id,'west')
  equal(track.army.soldiers,0)
  const [front]=track.army.forecast.fronts
  watch(track)
  equal(track.army.battle?.result,'breached')
  equal(track.army.battle?.fronts[0].id,front.id)
  ok(track.yard.damage.includes(front.id))
  const wall=track.group.children.find(o=>o.userData.target?.kind==='wall' && o.userData.target.id===front.id)!
  equal(track.buyRepair(front.id),undefined)
  equal(wall.parent,track.group)
  ok(!track.yard.damage.includes(front.id))
  equal(track.raid.nextDay,9)
  equal(track.startNightWatch(),false)
  equal(track.nextWatch(),true)
  equal(track.army.forecast.count,8)
})

function fullCampaign(deployment?:'companies'|'all infantry and knights') {
  const camp=village()
  build(camp,'garrison')
  const openingDay=camp.raid.day
  const siegeSizes:number[]=[]
  const distinctFronts=new Set<TimberSpan>()
  for (let day=openingDay;day<openingDay+6;day++) {
    if (day>openingDay) equal(camp.nextWatch(),true)
    equal(camp.raid.day,day)
    for (const id of camp.yard.damage) equal(camp.buyRepair(id),undefined)
    for (const id of musterHalls) {
      if (day===openingDay && id!=='garrison') continue
      if (!camp.completed.includes(id) && !camp.buildingLock(id)) build(camp,id)
      while (!camp.recruitIssue(id)) equal(camp.recruit(id),undefined)
    }
    if (camp.raid.siege) {
      if (camp.army.forecast.count===100 && !deployment) {
        build(camp,'mason')
        if (!camp.stoneIssue('stonegate','track')) equal(camp.buyStone('stonegate','track'),undefined)
        for (const front of camp.army.forecast.fronts)
          if (!camp.stoneIssue('stonewall',front.id)) equal(camp.buyStone('stonewall',front.id),undefined)
      }
      const forecast=camp.army.forecast
      siegeSizes.push(forecast.count)
      const squads=camp.army.squads
      for (const [index,front] of forecast.fronts.entries()) {
        distinctFronts.add(front.id)
        camp.army.choose()
        for (const [j,s] of squads.entries()) if (j%forecast.fronts.length===index) camp.army.choose(s.id,true)
        ok(camp.army.order(front.id,front.at)>0)
        camp.update(0)
      }
      if (forecast.count===100) {
        equal(camp.army.soldiers,50)
        deepEqual(musterHalls.map(id=>camp.army.count(id)),[4,16,18,12])
        equal(camp.residents.length,3)
        const gate=forecast.fronts.find(front=>front.id===camp.yard.gate)!
        if (deployment) {
          camp.army.choose()
          const posts=camp.army.squads
          const all=deployment==='all infantry and knights'
          if (!all) for (const role of ['Infantry','Knights']) {
            const squad=posts.find(p=>p.name===role && p.post===gate.id) ?? posts.find(p=>p.name===role)!
            camp.army.choose(squad.id,true)
          }
          const offer=camp.army.fieldOffer(all)!
          deepEqual([gate.id,gate.initial,offer.infantry,offer.knights,offer.archers],
            ['track',48,all?16:4,all?12:6,0])
          const gold=camp.account.gold
          equal(camp.army.fieldArmy(all),all?28:10)
          equal(camp.account.gold,gold)
          deepEqual(camp.army.squads.filter(p=>p.name==='Archers'||p.name==='Guards'),
            posts.filter(p=>p.name==='Archers'||p.name==='Guards'))
          if (all) {
            camp.update(0)
            const armyView=camp.group.getObjectByName('Bramblewick garrison and siege formations')!
            const rings=armyView.children.find(o=>o instanceof InstancedMesh && o.geometry.type==='RingGeometry') as InstancedMesh
            equal(camp.army.selected,0)
            equal(rings.count,28)
          }
          camp.update(1.2)
          equal(camp.army.fielded,all?28:10)
        }
        ok(camp.beginWatch())
        const battle=camp.army.battle!
        equal(battle.engines,3)
        equal(battle.fronts.flatMap(front=>front.units).filter(unit=>!unit.engine).length,100)
        const pick=camp.group.children.find(o=>o.userData.instanceTargets) as InstancedMesh
        equal(pick.userData.instanceTargets.length,50)
        const front=battle.fronts.find(f=>f.id===gate.id)!
        if (deployment) {
          const ranks=front.units.filter(enemy=>!enemy.engine)
          equal(ranks.filter(enemy=>enemy.file).length,48)
          ok(ranks.every(enemy=>bluffClearance(enemy.at.x,enemy.at.z)>3.4))
        }
        const crossing=new Set<string>(), positions=new Map<string,Vector3>(), matrix=new Matrix4()
        let engagedWidth=0
        for (let i=0;i<900 && camp.raid.phase!=='finished';i++) {
          camp.update(.1)
          if (!deployment) continue
          for (const [index,{id}] of pick.userData.instanceTargets.entries()) {
            pick.getMatrixAt(index,matrix)
            const here=new Vector3().setFromMatrixPosition(matrix), before=positions.get(id)
            if (before && before.z<gate.at.z && here.z>=gate.at.z && here.y<.5) {
              const x=before.clone().lerp(here,(gate.at.z-before.z)/(here.z-before.z)).x
              ok(Math.abs(x-gate.at.x)<.7)
              crossing.add(id)
            }
            if (here.z>gate.at.z+1 && here.y<1.5) {
              ok(bluffClearance(here.x,here.z)>1)
              ok(Math.abs(here.y-meadowY(here.x,here.z))<.5)
            }
            positions.set(id,here)
          }
          const striking=front.units.filter(e=>!e.engine && e.at.z>gate.at.z+1 && battle.elapsed-(e.swingAt??-Infinity)<.43)
          if (striking.length>1) {
            const x=striking.map(e=>e.at.x)
            engagedWidth=Math.max(engagedWidth,Math.max(...x)-Math.min(...x))
          }
        }
        equal(camp.raid.phase,'finished')
        equal(battle.result,'held',JSON.stringify(battle.fronts.map(({id,hp,breached})=>({id,hp,breached}))))
        equal(camp.account.income?.defence,20)
        ok(battle.fronts.some(front=>front.units.some(unit=>unit.engine==='ram' && unit.stride>0)))
        ok(battle.fronts.some(front=>front.units.some(unit=>unit.engine==='thrower' && unit.stride>0)))
        if (deployment) {
          ok(crossing.size>= (deployment==='companies'?9:25))
          ok(engagedWidth>(deployment==='companies'?1.8:4.5), `field contact spans ${engagedWidth}m`)
          ok(front.field?.clash && front.field.stopped>8 && front.field.lost>0)
          ok(front.field.routed && front.units.some(unit=>unit.departed))
          equal(camp.army.enemyRemaining,0)
          equal(camp.army.soldiers,50-battle.lost)
        }
      } else {
        watch(camp)
        equal(camp.army.battle?.result,'held',`Day ${day}, ${forecast.count} attackers, ${camp.army.soldiers} soldiers, ${camp.account.gold} gold`)
      }
    } else {
      camp.order('Maud','cart'); camp.update(0)
      watch(camp)
    }
  }
  deepEqual(siegeSizes,[8,14,24,40,64,100])
  ok(distinctFronts.size>=3)
}

test('the ordinary campaign funds 50 varied defenders against 100 attackers and three real engines',()=>{
  fullCampaign()
})

test('paid companies march through the gate, meet the first-light army and rout the survivors',()=>{
  fullCampaign('companies')
  fullCampaign('all infantry and knights')
})
