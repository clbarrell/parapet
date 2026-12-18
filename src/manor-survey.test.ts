import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {createSurvey} from './manor-survey.ts'
import {palisade} from './manor-palisade.ts'

const start=()=>createManor(makeScenario(9182,{estate:'woodland',landscape:'hill'}))

test('a drag is one undo and neither a draft nor an invalid confirmation spends resources',()=>{
  const m=start(),s=createSurvey(m),saved={...m.resources}
  s.yard()
  const initial=structuredClone(s.result.plan)
  s.move(1,{x:7,z:-16},true)
  s.move(1,{x:4,z:-8},false)
  ok(s.confirm())
  deepEqual(m.resources,saved)
  s.undo()
  deepEqual(s.result.plan,initial)
  s.reset()
  equal(s.canUndo,false)
  equal(m.queue.length,0)
  deepEqual(m.resources,saved)
})

test('a player can insert corners and toggle additional gates without removing road crossings',()=>{
  const m=start(),s=createSurvey(m)
  s.yard()
  s.click({x:0,z:-16},-1)
  equal(s.draft.points.length,5)
  s.toggleGates()
  s.click({x:-10,z:-9},-1)
  equal(s.result.plan.gates.length,2)
  s.click({x:-10,z:-9},-1)
  equal(s.result.plan.gates.length,1)
  ok(s.click({x:0,z:-3},-1))
  equal(s.result.plan.gates.length,1)
  equal(s.confirm(),undefined)
  s.reset()
  equal(m.queue[0].enclosure!.points.length,5)
})

test('closing on the first stake previews enclosed homes and rejects an unaffordable plan until funded',()=>{
  const m=start(),s=createSurvey(m)
  for(const [x,z] of [[-10,-16],[8,-16],[12,-9],[9,0],[5,11],[-8,11],[-12,0]])s.click({x,z},-1)
  ok(s.confirm())
  s.click(s.draft.points[0],0)
  equal(s.residents,3)
  equal(s.result.enclosed,3)
  m.resources.timber=10
  ok(s.confirm())
  m.resources.timber=85
  equal(s.confirm(),undefined)
  equal(m.resources.timber,0)
})

test('a suggested extension counts only newly enclosed homes and can be undone in one step',()=>{
  const m=createManor(makeScenario(9182,{estate:'woodland',landscape:'hill',stage:'fort'}))
  const s=createSurvey(m)
  s.reset(true)
  s.pull(2,{x:0,z:6},true)
  s.pull(2,{x:0,z:7},false)
  s.undo()
  equal(s.draft.points.length,0)
  equal(s.canUndo,false)
  equal(s.suggest(2),undefined)
  equal(s.lock(),undefined)
  equal(s.result.enclosed,2)
  equal(s.residents,6)
  ok(s.result.extension)
  s.undo()
  equal(s.draft.closed,false)
  equal(s.residents,0)
  equal(m.queue.length,0)
})

test('freehand extension starts and ends on the wall and charges only for the addition',()=>{
  const m=createManor(makeScenario(1,{estate:'woodland',landscape:'hill',stage:'fort'}))
  const s=createSurvey(m)
  s.reset(true)
  ok(s.click({x:1,z:-22},-1))
  for(const [x,z] of [[1,-16],[1,-22],[7,-22],[7,-16]])equal(s.click({x,z},-1),undefined)
  equal(s.draft.closed,true)
  const before=m.resources.timber
  const cost=s.result.plan.timber
  equal(s.confirm(),undefined)
  equal(m.resources.timber,before-cost)
  ok(m.queue[0].extension)
})

test('drawing between cliff ends closes the same yard as the preset without building on the rim',()=>{
  const m=start(),s=createSurvey(m)
  ok(s.hasCliffPlan)
  s.cliffPlan()
  const draft=structuredClone(s.draft.points),plan=structuredClone(s.result.plan)
  equal(s.result.error,undefined)
  ok(plan.natural?.length)
  s.undo()
  equal(s.draft.points.length,0)
  for(const {x,z} of draft){
    const offset=s.rimAt({x,z},.02)?Math.sign(x)*.5:0
    equal(s.click({x:x+offset,z},-1),undefined)
  }
  equal(s.draft.closed,true)
  deepEqual(s.result.plan,plan)
  s.toggleGates()
  ok(s.click(s.rims[0][2],-1))
  equal(s.draft.extras.length,0)
  const timber=m.resources.timber
  equal(s.confirm(),undefined)
  equal(m.resources.timber,timber-plan.timber)
  deepEqual(m.queue[0].enclosure,plan)
  for(const preview of [true,false]){
    const wall=palisade(plan,()=>0,preview)
    const edges=new Set(wall.children.flatMap(mesh=>mesh.userData.edges??[]))
    for(const i of plan.points.keys())equal(edges.has(i),!plan.natural?.includes(i))
  }
})

test('ordinary estates without a cliff keep the original survey tools',()=>{
  const s=createSurvey(createManor(makeScenario(9182,{estate:'woodland',landscape:'bend'})))
  equal(s.hasCliffPlan,false)
  s.cliffPlan()
  equal(s.canUndo,false)
  equal(s.draft.points.length,0)
})

test('an extension follows the cliff before the last stake rejoins the old wall',()=>{
  const m=createManor(makeScenario(2,{estate:'woodland',landscape:'hill',stage:'fort'}))
  const s=createSurvey(m)
  s.reset(true)
  const [west,east]=s.base!.points,rim=s.rims[0]
  for(const p of [west,rim[0],rim[rim.length-1]])equal(s.click(p,-1),undefined)
  equal(s.draft.closed,false)
  const preview=s.result.plan.natural
  ok(preview?.length)
  equal(s.click(east,-1),undefined)
  equal(s.draft.closed,true)
  deepEqual(s.result.plan.natural,preview)
  equal(s.confirm(),undefined)
  deepEqual(m.queue[0].extension?.addition.natural,preview)
})

test('pulling one span over two buildings shows both conflicts and the gap, then clears on repair',()=>{
  const m=createManor(makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  const s=createSurvey(m)
  s.reset(true)
  s.pull(0,{x:0,z:-21},true)
  const preview=s.feedback()
  ok(s.lock())
  equal(preview.blocked.length,2)
  ok(preview.obstructed(-5,-21))
  ok(preview.obstructed(5,-21))
  ok(!preview.obstructed(0,-21))
  ok(!preview.obstructed(10,-18))
  ok(preview.blocked.some(r=>r.reason?.includes('Stable')))
  s.pull(0,{x:0,z:-27},false)
  equal(s.result.error,undefined)
  equal(s.feedback().blocked.length,0)
  s.undo()
  equal(s.feedback().runs.length,0)
})

test('the live cord finds a blocked building before a stake is committed',()=>{
  const m=start(),s=createSurvey(m)
  s.click({x:-12,z:-10},-1,true)
  const cursor=s.feedback({x:12,z:-10})
  ok(cursor.obstructed(0,-10))
  ok(!cursor.obstructed(-10,-10))
  equal(s.feedback().blocked.length,0)
  equal(s.draft.points.length,1)
})

test('crossed walls mark both intersecting stretches before closing',()=>{
  const s=createSurvey(start())
  for(const p of [{x:16,z:30},{x:26,z:40},{x:16,z:40}])s.click(p,-1,true)
  const preview=s.feedback({x:26,z:30})
  equal(preview.blocked.filter(r=>r.reason==='Walls cannot cross.').length,2)
  ok(!preview.obstructed(16,30))
})

test('a valid road gate remains visible between blocked parts of a Stronghold extension',()=>{
  const m=createManor(makeScenario(16,{stage:'stronghold',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet'}))
  const s=createSurvey(m)
  s.reset(true)
  s.pull(2,{x:0,z:4},true)
  const marks=s.feedback()
  ok(s.result.error)
  ok(marks.blocked.length>=2)
  ok(marks.gates.some(g=>g.edge===1&&!marks.obstructed(g.x,g.z)))
})
