import { deepEqual, equal, notEqual, ok, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { enclosure, expansion, spanNeed, startDefence } from './defence.ts'
import { extend, moveCorner, placePerson, setGate, starterFort } from './model.ts'
import type { Fort, Post } from './model.ts'

const wallPost = (id: string, slot: number): Post => ({ kind: 'wall', id, slot })
const towerPost = (slot: number): Post => ({ kind: 'tower', id: 'c1', slot })
const close = () => enclosure(starterFort()).fort
const prepareGate = (fort: Fort, id = 'w1') => fort.people.reduce(
  (ready, person, slot) => placePerson(ready, person.id, wallPost(id, slot)), fort,
)

test('enclosure quotes only the added spans and uses the real closing length', () => {
  const direct = enclosure(starterFort())
  equal(direct.fort.enclosed, true)
  equal(direct.cost, 8)
  equal(direct.need, 2)

  const open = extend(starterFort(), { x: -14, z: 0 })
  const drawn = enclosure(open)
  deepEqual(drawn.fort.walls.slice(0, 5), open.walls)
  deepEqual(drawn.fort.walls.at(-1), { id: 'w7', from: 'c6', to: 'c1', material: 'timber', gate: false })
  equal(drawn.cost, 10)
  equal(drawn.need, 1)
  equal(open.enclosed, false)
  throws(() => enclosure(direct.fort), /already enclosed/)
  equal(enclosure(extend(starterFort(), { x: -17, z: 14 })).cost, 14)

  const threshold = moveCorner(direct.fort, 'c5', { x: -10, z: -6 })
  equal(spanNeed(threshold), 1)
  equal(spanNeed(moveCorner(threshold, 'c5', { x: -10, z: -6.01 })), 2)
})

test('expansion moves a split corner outward and credits the replaced span, for either winding', () => {
  for (const sign of [1, -1]) {
    const starter = starterFort()
    const reflect = <P extends { x: number }>(p: P): P => ({ ...p, x: p.x * sign })
    starter.corners = starter.corners.map(reflect)
    starter.plots = starter.plots.map(reflect)
    starter.people = starter.people.map(p => p.post.kind === 'yard' ? { ...p, post: { ...p.post, point: reflect(p.post.point) } } : p)
    const fort = enclosure(starter).fort
    const point = { x: -14 * sign, z: 0 }
    const expanded = expansion(fort, point)
    deepEqual(expanded.fort.walls.slice(0, 4), fort.walls.slice(0, 4))
    deepEqual(expanded.fort.corners.at(-1), { id: 'c7', ...point })
    deepEqual(expanded.fort.walls.slice(-2).map(w => [w.id, w.from, w.to]), [['w6', 'c5', 'c7'], ['w7', 'c7', 'c1']])
    equal(expanded.cost, 2)
    equal(expanded.need, 1)
    equal(expansion(fort, { x: -17 * sign, z: 14 }).cost, 6)
    const short = enclosure(extend(starter, { x: -12 * sign, z: 5 })).fort
    equal(expansion(short, { x: -15 * sign, z: 8 }).cost, 4)
    throws(() => expansion(fort, { x: -8 * sign, z: 0 }), /outside/)
    throws(() => expansion(fort, { x: -9.5 * sign, z: 0 }), /outside/)
    throws(() => expansion(fort, { x: -19 * sign, z: 0 }), /grassy bluff/)
    throws(() => expansion(placePerson(fort, 'maud', wallPost('w6', 0)), point), /resident/)
  }
})

test('early and exact arrivals make the gate tick, late arrivals and exact-time clicks do not', () => {
  let prepared = setGate(setGate(close(), 'w1', false), 'w2', true)
  prepared = placePerson(placePerson(prepared, 'maud', wallPost('w2', 0)), 'rowan', wallPost('w2', 1))
  const started = 50_000
  for (const [ordered, count] of [[7_999, 3], [8_000, 3], [8_001, 2], [10_000, 2]]) {
    const defence = startDefence(prepared, 6, started)
    equal(defence.fort, prepared)
    deepEqual(defence.ticks, [])
    deepEqual(defence.warnings, [{ wall: 'gate', id: 'w2', time: 10_000, need: 3, covered: 2 }])
    defence.order('edith', wallPost('w2', 2), started + ordered)
    notEqual(defence.fort, prepared)
    ok(!defence.fort.people.some(p => p.id === 'edith'))
    deepEqual(defence.moves.get('edith'), { person: prepared.people[2], post: wallPost('w2', 2), arrival: ordered + 2_000 })
    equal(defence.ticks.length, Number(ordered === 10_000))
    defence.advance(started + 14_000)
    deepEqual(defence.ticks, [
      { wall: 'gate', time: 10_000, need: 3, covered: count, lost: count < 3 },
      { wall: 'gate', time: 14_000, need: 3, covered: 3, lost: false },
    ])
    equal(defence.civilians, count === 3 ? 6 : 5)
    equal(defence.moves.size, 0)
    deepEqual(defence.fort.people.find(p => p.id === 'edith')?.post, wallPost('w2', 2))
  }
})

test('overlapping warnings show the next tick and closing outcomes depend on length and staffing', () => {
  for (const short of [false, true]) for (const sent of [1, 2]) {
    const fort = prepareGate(short ? expansion(close(), { x: -14, z: 0 }).fort : close())
    const defence = startDefence(fort, 6, 0)
    const closing = fort.walls.at(-1)!.id
    const need = short ? 1 : 2
    defence.advance(19_999)
    deepEqual(defence.warnings, [{ wall: 'gate', id: 'w1', time: 24_000, need: 2, covered: 3 }])
    defence.order('maud', wallPost(closing, 0), 20_000)
    deepEqual(defence.warnings, [
      { wall: 'gate', id: 'w1', time: 24_000, need: 2, covered: 2 },
      { wall: 'closing', id: closing, time: 28_000, need, covered: 0 },
    ])
    if (sent === 2) defence.order('rowan', wallPost(closing, 1), 26_000)
    defence.advance(36_000)
    deepEqual(defence.ticks.slice(2), [
      { wall: 'gate', time: 24_000, need: 2, covered: 2, lost: false },
      ...[28_000, 32_000, 36_000].map(time => ({ wall: 'closing', time, need, covered: sent, lost: sent < need })),
    ])
    equal(defence.civilians, sent < need ? 3 : 6)
    equal(defence.finished, false)
    deepEqual(defence.warnings, [])
    defence.advance(100_000)
    equal(defence.finished, true)
    equal(defence.elapsed, 40_000)
  }
})

test('polling cadence does not change whether a rerouted defender makes the closing wall check', () => {
  const prepared = prepareGate(close())
  const closing = prepared.walls.at(-1)!.id
  const maudPost = wallPost(closing, 0), rowanPost = wallPost(closing, 1)
  const started = 92_000

  function play(rerouteAt: number, frequent: boolean) {
    const defence = startDefence(prepared, 4, started)
    const orders = [[20_000, 'maud', maudPost], [25_000, 'rowan', towerPost(0)], [rerouteAt, 'rowan', rowanPost]] as const
    // Offset the polls so they never land on a scheduled pressure check.
    let poll = 37
    function pollBefore(time: number) {
      if (frequent) for (; poll < time; poll += 100) defence.advance(started + poll)
    }
    for (const [time, id, post] of orders) {
      pollBefore(time)
      defence.order(id, post, started + time)
    }
    pollBefore(40_000)
    defence.advance(started + 40_007)
    return {
      ticks: defence.ticks, finished: defence.finished, elapsed: defence.elapsed, civilians: defence.civilians,
      posts: Object.fromEntries(defence.fort.people.map(p => [p.id, p.post])), pending: defence.moves.size,
    }
  }

  for (const [rerouteAt, covered, survivors] of [[26_000, 2, 4], [26_001, 1, 3]]) {
    const end = play(rerouteAt, false)
    deepEqual(play(rerouteAt, true), end)
    deepEqual(end.ticks.find(tick => tick.time === 28_000), {
      wall: 'closing', time: 28_000, need: 2, covered, lost: covered < 2,
    })
    equal(end.finished, true)
    equal(end.elapsed, 40_000)
    equal(end.civilians, survivors)
    deepEqual(end.posts, { maud: maudPost, rowan: rowanPost, edith: wallPost('w1', 2) })
    equal(end.pending, 0)
  }
})

test('catch-up stops exactly at the fatal tick and does not resolve later arrivals or ticks', () => {
  const defence = startDefence(close(), 2, 200)
  defence.order('maud', wallPost('w1', 0), 8_700)
  defence.order('rowan', towerPost(0), 13_200)
  throws(() => defence.order('edith', wallPost('w1', 1), 100_000), /over/)
  equal(defence.elapsed, 14_000)
  equal(defence.finished, true)
  equal(defence.civilians, 0)
  deepEqual(defence.ticks, [
    { wall: 'gate', time: 10_000, need: 3, covered: 0, lost: true },
    { wall: 'gate', time: 14_000, need: 3, covered: 1, lost: true },
  ])
  equal(defence.moves.get('rowan')?.arrival, 15_000)
  ok(!defence.fort.people.some(p => p.id === 'rowan'))
  deepEqual(defence.warnings, [])
  const stopped = defence.fort
  defence.advance(200_000)
  equal(defence.fort, stopped)
  equal(defence.ticks.length, 2)
})

test('a frame past the time limit arrives only the moves due by 40 seconds', () => {
  const fort = close()
  const defence = startDefence(fort, 7, 0)
  defence.order('maud', wallPost('w1', 0), 38_000)
  defence.order('rowan', wallPost('w1', 1), 38_001)
  defence.advance(50_000)
  equal(defence.elapsed, 40_000)
  equal(defence.finished, true)
  equal(defence.civilians, 1)
  deepEqual(defence.fort.people, [fort.people[2], { ...fort.people[0], post: wallPost('w1', 0) }])
  deepEqual([...defence.moves.keys()], ['rowan'])
})

test('orders reserve real posts, and rerouting releases only the old destination', () => {
  let fort = moveCorner(close(), 'c4', { x: 13, z: -6.5 })
  fort = placePerson(fort, 'maud', wallPost('w1', 0))
  fort = placePerson(fort, 'edith', towerPost(0))
  const defence = startDefence(fort, 6, 0)
  const first = wallPost('w3', 0), tooClose = wallPost('w3', 1), next = towerPost(1)
  throws(() => defence.order('reserve', first, 0), /resident/)
  throws(() => defence.order('rowan', { kind: 'yard', point: { x: 0, z: 0 } }, 0), /wall or tower/)
  throws(() => defence.order('rowan', wallPost('w3', 99), 0), /marked posts/)
  throws(() => defence.order('maud', fort.people[0].post, 0), /already assigned/)
  equal(defence.fort, fort)
  defence.order('maud', first, 0)
  throws(() => defence.order('maud', first, 500), /already assigned/)
  throws(() => defence.order('maud', towerPost(0), 500), /occupied/)
  throws(() => defence.order('rowan', first, 500), /occupied/)
  throws(() => defence.order('rowan', tooClose, 500), /occupied/)
  deepEqual(defence.moves.get('maud'), { person: fort.people[0], post: first, arrival: 2_000 })
  defence.order('rowan', fort.people[0].post, 500)
  defence.order('maud', next, 1_000)
  throws(() => defence.order('maud', fort.people[0].post, 1_000), /occupied/)
  defence.order('edith', first, 1_000)
  deepEqual(defence.moves.get('maud'), { person: fort.people[0], post: next, arrival: 3_000 })
  defence.advance(2_999)
  deepEqual(defence.fort.people.map(p => p.id), ['rowan'])
  defence.advance(3_000)
  equal(defence.moves.size, 0)
  deepEqual(defence.fort.people.find(p => p.id === 'maud')?.post, next)
  deepEqual(defence.fort.people.find(p => p.id === 'edith')?.post, first)
})
