import { deepEqual, equal, ok, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { enclosure, expansion, startDefence } from './defence.ts'
import { clearOfWalls, distance, extend, inside, lerp, moveCorner, placePerson, starterFort } from './model.ts'
import type { Post } from './model.ts'

const close = () => enclosure(starterFort()).fort
const wallPost = (id: string, slot: number): Post => ({ kind: 'wall', id, slot })
const towerPost = (slot: number): Post => ({ kind: 'tower', id: 'c1', slot })
const garrison = (wall: string) => close().people.reduce((fort, p, slot) => placePerson(fort, p.id, wallPost(wall, slot)), close())

test('construction prices the added spans and credits the one being replaced', () => {
  const direct = enclosure(starterFort())
  equal(direct.fort.enclosed, true)
  equal(direct.cost, 8)
  const open = extend(starterFort(), { x: -14, z: 0 })
  const drawn = enclosure(open)
  deepEqual(drawn.fort.walls.slice(0, 5), open.walls)
  deepEqual(drawn.fort.walls.at(-1), { id: 'w7', from: 'c6', to: 'c1', material: 'timber', gate: false })
  equal(drawn.cost, 10)
  equal(open.enclosed, false)
  throws(() => enclosure(direct.fort), /already enclosed/)
  equal(enclosure(extend(starterFort(), { x: -17, z: 14 })).cost, 14)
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
    deepEqual(expanded.fort.walls.slice(-2).map(w => [w.id, w.from, w.to]), [['w6', 'c5', 'c7'], ['w7', 'c7', 'c1']])
    equal(expanded.cost, 2)
    equal(expansion(fort, { x: -17 * sign, z: 14 }).cost, 6)
    const short = enclosure(extend(starter, { x: -12 * sign, z: 5 })).fort
    equal(expansion(short, { x: -15 * sign, z: 8 }).cost, 4)
    throws(() => expansion(fort, { x: -8 * sign, z: 0 }), /outside/)
    throws(() => expansion(fort, { x: -9.5 * sign, z: 0 }), /outside/)
    throws(() => expansion(fort, { x: -19 * sign, z: 0 }), /grassy bluff/)
    throws(() => expansion(placePerson(fort, 'maud', wallPost('w6', 0)), point), /resident/)
  }
})

test('a Raider walks in from the road and can breach only by striking after contact', () => {
  const fort = close(), defence = startDefence(fort, 4, 200)
  defence.advance(900)
  const raider = defence.raider!
  equal(raider.approach.entry, 'Gate road')
  equal(raider.approach.wallID, 'w1')
  deepEqual(raider.position, { x: 38, z: 42 })
  ok(clearOfWalls(fort, raider.position, 35), 'spawn is well outside the fort')
  defence.advance(1900)
  ok(Math.abs(distance(raider.position, raider.approach.route[0]) - 3.5) < 1e-8)
  equal(defence.walls.size, 0)
  defence.advance(15_400)
  equal(raider.phase, 'assaulting')
  equal(defence.walls.size, 0)
  defence.advance(16_800)
  equal(defence.walls.get('w1'), 2)
  equal(defence.finished, false)
  defence.advance(60_000)
  equal(defence.breached, 'w1')
  equal(defence.walls.get('w1'), 0)
  equal(defence.raiders.length, 1)
  equal(defence.finished, true)
  equal(fort.walls[0].gate, true)
})

test('the second dispatch reacts to defenders moved during the first raid', () => {
  for (const refillGate of [false, true]) {
    const fort = garrison('w1'), defence = startDefence(fort, 4, 0)
    for (const [i, person] of fort.people.entries()) defence.order(person.id, wallPost('w6', i), 800)
    const first = defence.raider!
    equal(first.approach.entry, 'Far meadow')
    equal(first.approach.wallID, 'w6')
    const { route } = first.approach
    ok(clearOfWalls(fort, route[0], 35), 'the meadow entry is not the riverbank beside the wall')
    for (let i = 1; i < route.length; i++) {
      for (let n = 0; n <= 20; n++) {
        const p = lerp(route[i - 1], route[i], n / 20)
        ok(!inside(fort.corners, p) && clearOfWalls(fort, p, .8))
      }
    }
    defence.advance(24_000)
    equal(first.phase, 'retreating')
    equal(defence.finished, false)
    if (refillGate) for (const [i, person] of fort.people.entries()) defence.order(person.id, wallPost('w1', i), 25_000)
    defence.advance(39_300)
    equal(first.phase, 'escaped')
    deepEqual(first.position, route[0])
    equal(first.struckAt, undefined)
    equal(defence.raider?.approach.wallID, refillGate ? 'w6' : 'w1')
    if (!refillGate) {
      defence.order('rowan', wallPost('w1', 1), 39_301)
      defence.advance(70_000)
      equal(defence.finished, true)
      equal(defence.breached, undefined)
      deepEqual(defence.raiders.map(r => r.phase), ['escaped', 'escaped'])
      equal(defence.shots.get('rowan')?.role, 'Swordsman')
    }
  }
})

test('every defender can repel a Raider without a manual attack order', () => {
  for (const [id, slot] of [['maud', 0], ['rowan', 1], ['edith', 1]] as const) {
    const defence = startDefence(close(), 4, 0)
    defence.order(id, wallPost('w1', slot), 701)
    const first = defence.raider!
    defence.advance(2700)
    equal(first.hp, 10, 'unit may not attack while walking to the post')
    defence.advance(21_000)
    ok(first.phase === 'retreating' || first.phase === 'escaped')
    equal(first.hp, id === 'maud' ? 2 : 1)
    deepEqual([...defence.shots.keys()], [id])
  }
})

test('a swordsman steps into range on his own deck and attacks without an order', () => {
  const fort = placePerson(close(), 'rowan', wallPost('w1', 2))
  const defence = startDefence(fort, 4, 0)
  defence.advance(12_600)
  equal(defence.moves.size, 0, 'the approaching Raider is still too far away')
  defence.advance(12_700)
  deepEqual(defence.moves.get('rowan')?.post, wallPost('w1', 1))
  defence.advance(14_699)
  equal(defence.shots.has('rowan'), false, 'no attacks during the walk')
  defence.advance(16_500)
  equal(defence.raider?.phase, 'retreating')
  equal(defence.raider?.struckAt, undefined)
  equal(defence.moves.size, 0)
})

test('a voluntary move cannot take a post already reserved by a player order', () => {
  const fort = placePerson(close(), 'rowan', wallPost('w1', 2))
  const defence = startDefence(fort, 4, 0)
  defence.order('edith', wallPost('w1', 1), 11_200)
  defence.advance(12_700)
  equal(defence.moves.has('rowan'), false)
  deepEqual(defence.moves.get('edith')?.post, wallPost('w1', 1))
})

test('a palisade expanded to the old riverbank entry still has a reachable meadow approach', () => {
  const { fort } = expansion(garrison('w1'), { x: -18, z: -15 })
  const defence = startDefence(fort, 4, 0)
  defence.advance(700)
  equal(defence.raider?.approach.wallID, 'w6')
  equal(defence.raider?.approach.entry, 'Far meadow')
  deepEqual(defence.raider?.position, { x: -18, z: -54 })
})

test('coordinated hits can defeat rather than drive off a Raider', () => {
  const fort = close(), defence = startDefence(fort, 4, 0)
  defence.order('maud', wallPost('w1', 0), 701)
  defence.order('rowan', wallPost('w1', 1), 701)
  defence.advance(19_000)
  equal(defence.raiders[0].phase, 'defeated')
  equal(defence.raiders[0].hp, 0)
  equal(defence.finished, false)
})

test('arrivals and combat outcomes do not depend on how often the view polls', () => {
  const play = (frequent: boolean) => {
    const defence = startDefence(close(), 4, 30_000)
    defence.order('edith', wallPost('w1', 1), 30_829)
    if (frequent) for (let now = 30_851; now < 54_000; now += 71) defence.advance(now)
    defence.advance(54_000)
    return { raiders: defence.raiders, elapsed: defence.elapsed, fort: defence.fort, shots: defence.shots, walls: defence.walls }
  }
  deepEqual(play(true), play(false))
})

test('moving defenders reserve destinations and rerouting frees the old post', () => {
  let fort = moveCorner(close(), 'c4', { x: 13, z: -6.5 })
  fort = placePerson(fort, 'maud', wallPost('w1', 0))
  fort = placePerson(fort, 'edith', towerPost(0))
  const defence = startDefence(fort, 4, 0)
  const first = wallPost('w3', 0), tooClose = wallPost('w3', 1)
  const next = { kind: 'tower', id: 'c3', slot: 1 } as const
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
  deepEqual(defence.moves.get('maud'), { person: fort.people[0], post: first, arrival: 2000 })
  defence.order('rowan', fort.people[0].post, 500)
  defence.order('maud', next, 1000)
  throws(() => defence.order('maud', fort.people[0].post, 1000), /occupied/)
  defence.order('edith', first, 1000)
  deepEqual(defence.moves.get('maud'), { person: fort.people[0], post: next, arrival: 3000 })
  defence.advance(2999)
  deepEqual(defence.fort.people.map(p => p.id), ['rowan'])
  defence.advance(3000)
  equal(defence.moves.size, 0)
  deepEqual(defence.fort.people.find(p => p.id === 'maud')?.post, next)
})
