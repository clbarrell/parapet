import { deepEqual, equal, ok } from 'node:assert/strict'
import { test } from 'node:test'
import { musterHalls } from './camp-army.ts'
import { campProjects, commonSite, createCamp, earnings, projectYawStep, type CampProject } from './camp-site.ts'
import type { TimberSpan } from './camp-timber.ts'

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
  equal(camp.buyPlan('meadow'),undefined)
  ok(camp.order('Maud','cart'))
  camp.update(0)
  ready(camp,3)
  equal(camp.buyPalisade(),undefined)
  build(camp,'rough')
  ready(camp,4)
  build(camp,'hall')
  ok(camp.order('Nell','yard'))
  ok(camp.order('Bram','yard'))
  camp.update(0)
  ready(camp,6)
  build(camp,'stores')
  watch(camp)
  equal(camp.raid.nextDay,7)
  equal(camp.buyGate(gate),undefined)
  ok(camp.order('Maud','cart'))
  equal(camp.nextWatch(),true)
  return camp
}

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
  equal(track.raid.nextDay,8)
  equal(track.startNightWatch(),false)
  equal(track.nextWatch(),true)
  equal(track.army.forecast.count,8)
})

test('the ordinary campaign funds 50 varied defenders against 100 attackers and three real engines',()=>{
  const camp=village()
  build(camp,'garrison')
  const siegeSizes:number[]=[]
  const distinctFronts=new Set<TimberSpan>()
  for (let day=7;day<=12;day++) {
    if (day>7) equal(camp.nextWatch(),true)
    equal(camp.raid.day,day)
    for (const id of camp.yard.damage) equal(camp.buyRepair(id),undefined)
    for (const id of musterHalls) {
      if (day===7 && id!=='garrison') continue
      if (!camp.completed.includes(id) && !camp.buildingLock(id)) build(camp,id)
      while (!camp.recruitIssue(id)) equal(camp.recruit(id),undefined)
    }
    if (camp.raid.siege) {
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
        ok(camp.beginWatch())
        const battle=camp.army.battle!
        equal(battle.engines,3)
        equal(battle.fronts.flatMap(front=>front.units).filter(unit=>!unit.engine).length,100)
        const pick=camp.group.children.find(o=>o.userData.instanceTargets)!
        equal(pick.userData.instanceTargets.length,50)
        for (let i=0;i<900 && camp.raid.phase!=='finished';i++) camp.update(.1)
        equal(camp.raid.phase,'finished')
        equal(battle.result,'held')
        equal(camp.account.income?.defence,20)
        ok(battle.fronts.some(front=>front.units.some(unit=>unit.engine==='ram' && unit.stride>0)))
        ok(battle.fronts.some(front=>front.units.some(unit=>unit.engine==='thrower' && unit.stride>0)))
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
})
