import { deepEqual, equal, ok, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { buyGateMarket, enclosure, expansion, formationOrders, keepPosts, repairWall, startDefence } from './defence.ts'
import { cartSite, clearOfWalls, distance, endpoints, extend, inside, lerp, moveCorner, placePerson, removeWall, resolvePost, setGate, starterFort } from './model.ts'
import type { Post } from './model.ts'

const close = () => enclosure(starterFort()).fort
const wallPost = (id: string, slot: number): Post => ({ kind: 'wall', id, slot })
const towerPost = (slot: number): Post => ({ kind: 'tower', id: 'c1', slot })
const garrison = (wall: string) => close().people.reduce((fort, p, slot) => placePerson(fort, p.id, wallPost(wall, slot)), close())
function until(battle: ReturnType<typeof startDefence>, condition: () => boolean) {
  for (let delta = 100; delta <= 70_000 && !condition() && !battle.finished; delta += 100) battle.advance(battle.started + battle.elapsed + 100)
  ok(condition())
  return battle.started + battle.elapsed
}

test('courtyard orders park soldiers beside the cart and route them around it', () => {
  const base = close(), id = base.people[0].id
  const fort = placePerson(base, id, { kind: 'yard', point: { x: 2.1, z: 7.1 } })
  const ids = new Set([id])
  const post = formationOrders(fort, ids, cartSite).get(id)
  ok(post?.kind === 'yard' && distance(post.point, cartSite) >= cartSite.radius)
  const battle = startDefence(fort, 4, 0)
  battle.order(id, { kind: 'yard', point: { x: 7.6, z: 7.1 } }, 0)
  const path = battle.moves.get(id)!.path
  for (let i = 0; i <= 30; i++) ok(distance(path.getPoint(i / 30), cartSite) >= 1.85)
})

test('a live group takes four evenly spaced wall positions centered on the click without restarting the same order', () => {
  const base = close(), fourth = { ...base.people[0], id: 'fourth' }
  const fort = { ...base, people: [...base.people, fourth] }
  const ids = new Set(fort.people.map(p => p.id)), battle = startDefence(fort, 4, 0)
  const point = { x: 2.37, z: 10 }, gate = { kind: 'wall', id: 'w1' } as const
  equal(battle.orderGroup(ids, point, gate, 0), 4)
  const moves = [...battle.moves.values()]
  const xs = moves.map(({ post }) => resolvePost(fort, post)!.x).sort((a, b) => a - b)
  deepEqual(xs.map(x => +x.toFixed(2)), [.57, 1.77, 2.97, 4.17])
  equal(battle.orderGroup(ids, point, gate, 200), 0)
  deepEqual([...battle.moves.values()].map(m => m.arrival), moves.map(m => m.arrival))
})

test('wall orders find room beyond a guard on the next wall and stay on the clicked side of a breach', () => {
  const base = close(), wall = base.walls.find(w => w.id === 'w4')!, [a, b] = endpoints(base, wall)
  const approach = { kind: 'wall', id: 'w3', along: .94 } as const
  const fort = placePerson(base, base.people[0].id, approach)
  const gap = lerp(a, b, .48), target = { kind: 'wall', id: wall.id } as const
  const id = base.people[1].id, ids = new Set([id])
  const post = formationOrders(fort, ids, a, target, gap).get(id)
  ok(post?.kind === 'wall' && post.along !== undefined && post.along < .3)
  ok(distance(resolvePost(fort, post)!, resolvePost(fort, approach)!) >= 1.1)
  equal(formationOrders(fort, ids, gap, target, gap).size, 0)
})

test('a courtyard swordsman steps toward a visible intruder without leaving his assigned area', () => {
  const base = close(), point = { x: 3.5, z: 5 }, guard = { ...base.people[1], post: { kind: 'yard', point } as const }
  const battle = startDefence({ ...base, people: [guard] }, 4, 0, new Map([['w1', 0]]), 1, new Map([['w1', { x: 0, z: 10 }]]), true)
  until(battle, () => battle.moves.has(guard.id))
  const enemy = battle.raiders.find(r => r.phase === 'inside')!
  const first = resolvePost(battle.fort, battle.moves.get(guard.id)!.post)!
  ok(distance(first, enemy.position) < distance(point, enemy.position))
  for (let i = 0; i < 200 && !battle.finished; i++) {
    battle.advance(battle.elapsed + 100)
    const post = battle.moves.get(guard.id)?.post ?? battle.fort.people.find(p => p.id === guard.id)?.post
    if (post) ok(distance(point, resolvePost(battle.fort, post)!) <= 2.35)
  }
})

test('a defender taking a night order from camp walks around the tent', () => {
  const prepared = placePerson(close(), 'rowan', { kind: 'yard', point: { x: 7.8, z: -1 } })
  const battle = startDefence(prepared, 4, 0)
  battle.order('rowan', keepPosts[2], 0)
  const move = battle.moves.get('rowan')!
  deepEqual(move.post, keepPosts[2])
  for (let i = 0; i <= 20; i++) ok(distance(move.path.getPoint(i / 20), { x: 6, z: -3.6 }) > 1.9)
})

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

test('a full wall holds for four hits, breaches on the fifth, then the undefended keep falls', () => {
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
  equal(defence.walls.get('w1'), 4)
  equal(defence.finished, false)
  for (const health of [3, 2, 1]) {
    until(defence, () => defence.walls.get('w1') === health)
    equal(defence.gaps.has('w1'), false)
  }
  until(defence, () => defence.gaps.has('w1'))
  deepEqual(defence.gaps.get('w1'), { x: 0, z: 10 })
  equal(defence.walls.get('w1'), 0)
  equal(defence.keepHP, 8)
  equal(defence.finished, false)
  until(defence, () => raider.phase === 'inside')
  ok(inside(fort.corners, raider.position))
  until(defence, () => defence.finished)
  equal(defence.keepHP, 0)
  equal(defence.civilians, 0)
})

test('the two fronts overlap more as reinforcements arrive on nights two and three', () => {
  for (const [night, meadow, road] of [[1, 1, 1], [2, 2, 1], [3, 2, 2]]) {
    const fort = garrison('w1'), defence = startDefence(fort, 4, 0, new Map(), night)
    defence.advance(700)
    const [first] = defence.raiders
    equal(first.approach.wallID, night === 1 ? 'w1' : 'w6')
    equal(defence.raiders.length, 1)
    until(defence, () => defence.raiders.length === meadow + road)
    equal(defence.raiderCount, meadow + road)
    equal(defence.raiders.filter(r => r.approach.wallID === 'w6').length, meadow)
    equal(defence.raiders.filter(r => r.approach.wallID === 'w1').length, road)
    ok(defence.raiders.every(r => r.phase === 'approaching'))
    const { route } = defence.raiders.find(r => r.approach.wallID === 'w6')!.approach
    ok(clearOfWalls(fort, route[0], 35), 'the meadow entry is not the riverbank beside the wall')
    for (let i = 1; i < route.length; i++) {
      for (let n = 0; n <= 20; n++) {
        const p = lerp(route[i - 1], route[i], n / 20)
        ok(!inside(fort.corners, p) && clearOfWalls(fort, p, .8))
      }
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
  until(defence, () => defence.moves.has('rowan'))
  deepEqual(defence.moves.get('rowan')?.post, wallPost('w1', 1))
  defence.advance(defence.moves.get('rowan')!.arrival - 1)
  equal(defence.shots.has('rowan'), false, 'no attacks during the walk')
  until(defence, () => defence.raiders[0].phase === 'retreating')
  equal(defence.shots.has('rowan'), true)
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
  const defence = startDefence(fort, 4, 0, new Map(), 2)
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
  throws(() => defence.order('rowan', { kind: 'yard', point: { x: 32, z: 0 } }, 0), /courtyard/)
  throws(() => defence.order('rowan', wallPost('w3', 99), 0), /marked posts/)
  throws(() => defence.order('maud', fort.people[0].post, 0), /already assigned/)
  equal(defence.fort, fort)
  const eta = defence.transferTime('maud', first)
  defence.order('maud', first, 0)
  throws(() => defence.order('maud', first, 500), /already assigned/)
  throws(() => defence.order('maud', towerPost(0), 500), /occupied/)
  throws(() => defence.order('rowan', first, 500), /occupied/)
  throws(() => defence.order('rowan', tooClose, 500), /occupied/)
  const original = defence.moves.get('maud')!
  equal(original.arrival, eta)
  defence.order('rowan', fort.people[0].post, 500)
  defence.order('maud', next, 1000)
  throws(() => defence.order('maud', fort.people[0].post, 1000), /occupied/)
  defence.order('edith', first, 1000)
  const reroute = defence.moves.get('maud')!
  ok(reroute.path.getPoint(0).distanceTo(original.path.getPoint(1000 / eta)) < .001)
  defence.advance(reroute.arrival - 1)
  ok(defence.moves.has('maud'))
  defence.advance(Math.max(reroute.arrival, ...Array.from(defence.moves.values(), move => move.arrival)))
  equal(defence.moves.size, 0)
  deepEqual(defence.fort.people.find(p => p.id === 'maud')?.post, next)
})

test('orders after a breach save the keep, and the exact opening remains at dawn until paid repair', () => {
  let fort = placePerson(close(), 'rowan', wallPost('w1', 1))
  fort = placePerson(fort, 'maud', wallPost('w2', 1))
  fort = placePerson(fort, 'edith', wallPost('w4', 0))
  const first = startDefence(fort, 4, 0)
  const time = until(first, () => first.gaps.has('w6'))
  equal(first.finished, false)
  first.order('edith', keepPosts[0], time)
  first.order('maud', keepPosts[1], time)
  until(first, () => first.finished)
  equal(first.civilians, 4)
  equal(first.raiders.find(raider => raider.approach.entry === 'Far meadow')!.hp, 0)
  ok(first.defenderHP.get('edith')! < 8, 'the Raider fought the responding defender')
  const dawn = new Map(first.walls), contact = first.damagePoints.get('w6')!
  equal(dawn.get('w6'), 0)
  ok(distance(contact, { x: -9.19, z: -6.2 }) < .01)
  throws(() => expansion(first.fort, { x: -14, z: 0 }, dawn), /Repair this span/)
  const unpatched = startDefence(first.fort, 4, 0, dawn, 2, first.damagePoints)
  deepEqual(unpatched.gaps.get('w6'), contact)
  throws(() => unpatched.order('rowan', wallPost('w6', 0), 0), /fell with the wall/)
  unpatched.advance(700)
  deepEqual(unpatched.raider!.approach.wallPoint, contact)
  equal(repairWall(dawn, 'w6', 0), 0)
  equal(dawn.get('w6'), 0)
  equal(repairWall(dawn, 'w6', 4), 3)
  const patched = startDefence(first.fort, 4, 0, dawn, 2, first.damagePoints)
  equal(patched.gaps.size, 0)
  equal(patched.walls.get('w6'), 1)
  equal(patched.walls.has('w1'), false)
})

test('the market costs treasury gold and pays only when the Gatehouse stays shut and unhit', () => {
  let fort = placePerson(close(), 'maud', wallPost('w6', 1))
  fort = placePerson(fort, 'edith', wallPost('w6', 0))
  throws(() => buyGateMarket(fort, 1), /2 gold/)
  const market = buyGateMarket(fort, 2)
  equal(market.gold, 0)
  const guarded = startDefence(placePerson(market.fort, 'rowan', wallPost('w1', 1)), 4, 0)
  until(guarded, () => guarded.finished)
  equal(guarded.civilians, 4)
  equal(guarded.income, 3)
  const late = startDefence(placePerson(market.fort, 'rowan', wallPost('w2', 0)), 4, 0)
  const time = until(late, () => late.walls.has('w1'))
  late.order('rowan', wallPost('w1', 1), time)
  until(late, () => late.finished)
  equal(late.civilians, 4)
  equal(late.income, 0)
})

test('a bend changes the travel quote between the same named posts', () => {
  const bend = enclosure(extend(starterFort(), { x: -14, z: 0 })).fort
  const to = wallPost('w6', 1)
  const travel = (fort: typeof bend) => startDefence(placePerson(fort, 'maud', wallPost('w1', 0)), 4, 0).transferTime('maud', to)
  ok(travel(bend) > travel(close()), 'the drawn corner lengthens the route from the gate to this meadow post')
})

test('a Raider follows the courtyard around a concave extension after entering the gap', () => {
  const { fort } = expansion(close(), { x: -15, z: -15 })
  const defence = startDefence({ ...fort, people: [] }, 4, 0, new Map(), 2)
  const first = () => defence.raiders[0]
  until(defence, () => first()?.phase === 'inside')
  until(defence, () => {
    ok(inside(fort.corners, first().position), 'the Raider must not walk back out across an intact span')
    return defence.keepHP < 8
  })
})

test('attackers routed to different points on one span cross at the same opening', () => {
  const moved = moveCorner(close(), 'c2', { x: 10, z: 12 })
  const fort = enclosure(removeWall(setGate(setGate(moved, 'w1', false), 'w4', true), 'w1')).fort
  const battle = startDefence({ ...fort, people: [] }, 4, 0, new Map(), 2)
  const entered = new Set()
  until(battle, () => {
    for (const raider of battle.raiders) {
      if (entered.has(raider) || !inside(fort.corners, raider.position)) continue
      entered.add(raider)
      ok(distance(raider.position, battle.gaps.get('w7')!) < .3, 'first step inside is at the actual gap')
    }
    return entered.size === 3
  })
  equal(battle.walls.get('w7'), 0)
  deepEqual(battle.gaps.get('w7'), battle.damagePoints.get('w7'))
})
