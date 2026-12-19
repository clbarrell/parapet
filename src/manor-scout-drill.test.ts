import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {scoutDrill} from './manor-drill.ts'

test('both scout rehearsals open on the same working market with one masonry project to spend',()=>{
  const a=scoutDrill('fields'),b=scoutDrill('stores')
  deepEqual(a.camera,b.camera)
  const {sim}=a
  equal(sim.scenario.seed,229)
  equal(sim.time,b.sim.time)
  equal(sim.nextRaid,b.sim.nextRaid)
  deepEqual(sim.resources,b.sim.resources)
  deepEqual(sim.jobs,b.sim.jobs)
  deepEqual(sim.streets.lines,b.sim.streets.lines)
  deepEqual(sim.buildings,b.sim.buildings)
  ok(sim.buildings.some(lot=>lot.kind==='square'&&lot.progress===1))
  ok(sim.people.some(p=>p.job==='trade'&&p.deliveries))
  equal(sim.saleLock('timber'),undefined)
  equal(sim.queue.length,0)
  ok(sim.stonePlan().stone>sim.resources.stone)
  equal(sim.masonryQuote(undefined,'edge-2','tower').error,undefined)
  equal(sim.upgradeWall(undefined,'edge-2','stone'),undefined)
  ok(sim.masonryQuote(undefined,'edge-1','stone').error)
  sim.update(sim.nextRaid-sim.time-61)
  equal(sim.phase,'peace')
  ok(sim.masonryAt(undefined,'edge-2').stone)
})

for(const drill of ['fields','stores'] as const){
  test(drill+' sends an actual scout home before the tower and the reported force follows that approach',()=>{
    const {sim}=scoutDrill(drill)
    const scout=sim.people.find(p=>p.order==='scout')
    ok(scout?.mounted&&scout.returning&&scout.scoutStage==='return')
    const start=sim.time
    ok(sim.camp)
    equal(sim.intel,undefined)
    sim.update(3)
    equal(sim.scoutReport,undefined)
    sim.update(5)
    const report=sim.scoutReport
    ok(report&&report.at-start<8&&report.at-start>3)
    equal(report.id,scout.id)
    equal(report.name,scout.name)
    equal(sim.intel?.source,'scout')
    equal(sim.intel?.intent,drill==='fields'?'Farms':'Stores')
    ok(sim.nextRaid-report.at>120)
    const sites=report.targets.map(t=>t.site.id)
    if(drill==='fields'){
      ok(sites.length>1)
      ok(report.targets.every(t=>t.site.kind==='farm'&&!t.crossing))
    }else{
      equal(report.targets.length,1)
      equal(report.targets[0].site.kind,'store')
      equal(report.targets[0].crossing?.gate,0)
    }
    sim.update(sim.nextRaid-sim.time-59)
    equal(sim.phase,'warning')
    equal(sim.enemies.length,18)
    ok(sim.enemies.every(e=>drill==='fields'?e.exit.x< -50:e.exit.z>50))
    for(const target of report.targets){
      equal(sim.enemies.filter(e=>e.objective===target.site).length,target.count)
    }
  })

  test(drill+' gives the player time to post guards, recall workers and protect the target',()=>{
    function play(respond:boolean){
      const {sim}=scoutDrill(drill)
      sim.update(10)
      const watch=sim.people.filter(p=>p.job==='guard').map(p=>p.id)
      if(respond)equal(sim.order(watch,drill==='fields'?'fields':'gate'),undefined)
      sim.update(sim.nextRaid-sim.time-59)
      if(respond)equal(sim.recall(),undefined)
      sim.update(230)
      equal(sim.completed,1)
      equal(sim.phase,'peace')
      const result=sim.aftermath
      ok(result?.scout)
      return result
    }
    const unprepared=play(false),defended=play(true)
    ok(defended.scout!.targets.every(t=>!t.hit))
    equal(defended.shaken,0)
    if(drill==='fields'){
      ok(unprepared.ruinedFarms>0)
      equal(defended.ruinedFarms,0)
    }else{
      ok(unprepared.shaken>defended.shaken)
      equal(defended.taken.gold,0)
    }
  })
}
