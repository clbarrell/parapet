import { deepEqual, equal, notDeepEqual, ok, throws } from 'node:assert/strict'
import { test } from 'node:test'
import { attachTower, construct, distance, extend, inside, inward, moveCorner, placePerson, positions, readFort, removeWall, resolvePost, setGate, splitWall, starterFort, upgrade } from './model.ts'

const closeCustom = () => extend(extend(starterFort(), { x: -14, z: 0 }), 'close')

test('drawing closes the loop and creates reproducible, shape-dependent plots', () => {
  const fort = closeCustom()
  deepEqual(closeCustom(), fort)
  equal(fort.walls.at(-1)!.to, fort.corners[0].id)
  equal(fort.walls.length, fort.corners.length)
  notDeepEqual(extend(starterFort(), 'close').plots, fort.plots)
  ok(fort.plots.some(p => !p.kind))
  ok(fort.plots.every(p => inside(fort.corners, p)))
  throws(() => extend(starterFort(), { x: -19, z: 0 }), /grassy bluff/)
  throws(() => extend(starterFort(), { x: 17, z: 1 }), /cannot cross/)
})

test('construction allows only one building of each type, including starter buildings', () => {
  const fort = closeCustom()
  const [first, second] = fort.plots.filter(p => !p.kind)
  throws(() => construct(fort, first.id, 'hall'), /already built/)
  const withMarket = upgrade(construct(fort, first.id, 'market'), 'building', first.id)
  throws(() => construct(withMarket, second.id, 'market'), /already built/)
  equal(construct(withMarket, second.id, 'workshop').plots.find(p => p.id === second.id)?.kind, 'workshop')
})

test('an expansion keeps built plots, wall identities and materials', () => {
  let fort = closeCustom()
  const plot = fort.plots.find(p => !p.kind)!
  fort = construct(fort, plot.id, 'market')
  fort = upgrade(fort, 'wall', 'w4')
  fort = splitWall(fort, 'w4')
  const joint = fort.corners.find(c => c.id === `c${fort.nextId - 1}`)!
  fort = moveCorner(fort, joint.id, { x: -2, z: -13 })
  deepEqual(fort.plots.find(p => p.id === plot.id), { ...plot, kind: 'market' })
  equal(fort.walls.filter(w => w.material === 'stone').length, 2)
  equal(fort.walls.find(w => w.id === 'w4')!.to, joint.id)
  throws(() => moveCorner(fort, 'c2', { x: -3, z: 1 }), /buildings clear|residents inside/)
})

test('gate conversion preserves the wall posts and protects occupied extra posts', () => {
  let fort = closeCustom()
  const middle = { kind: 'wall', id: 'w2', slot: 1 } as const
  fort = placePerson(fort, 'maud', middle)
  throws(() => placePerson(fort, 'rowan', middle), /already occupied/)
  fort = upgrade(fort, 'wall', 'w2')
  equal(resolvePost(fort, fort.people[0].post)!.y, 2.55)
  equal(fort.walls.find(w => w.id === 'w3')!.material, 'timber')
  const oldMiddle = resolvePost(fort, middle)
  fort = setGate(fort, 'w2', true)
  deepEqual(resolvePost(fort, middle), oldMiddle)
  deepEqual(positions(fort).filter(p => p.post.id === 'w2').map(p => p.post.slot), [0, 1, 2, 3, 4])
  fort = placePerson(fort, 'rowan', { kind: 'wall', id: 'w2', slot: 3 })
  throws(() => setGate(fort, 'w2', false), /gatehouse-only posts/)
  deepEqual(readFort(JSON.stringify(fort)), fort)
  fort = placePerson(fort, 'rowan', { kind: 'wall', id: 'w2', slot: 2 })
  fort = setGate(fort, 'w2', false)
  deepEqual(fort.walls.find(w => w.id === 'w2'), { id: 'w2', from: 'c2', to: 'c3', gate: false, material: 'stone' })
  equal(resolvePost(fort, fort.people[1].post)!.y, 2.55)
  deepEqual(positions(fort).filter(p => p.post.id === 'w2').map(p => p.post.slot), [0, 1, 2])
  fort = placePerson(fort, 'maud', { kind: 'yard', point: { x: -3.5, z: -1 } })
  equal(resolvePost(fort, fort.people[0].post)!.y, 0)
  throws(() => placePerson(fort, 'maud', { kind: 'yard', point: { x: -16, z: 0 } }), /courtyard/)
})

test('tower and minimum-width gate posts remain distinct and above their decks', () => {
  let fort = attachTower(closeCustom(), 'c2')
  const tower = { kind: 'tower', id: 'c2', slot: 2 } as const
  fort = placePerson(fort, 'maud', tower)
  fort = placePerson(fort, 'rowan', { ...tower, slot: 3 })
  const before = resolvePost(fort, tower)!
  fort = upgrade(fort, 'tower', 'c2')
  deepEqual(resolvePost(fort, tower), { ...before, y: 4.35 })
  const lookouts = positions(fort).filter(p => p.post.kind === 'tower' && p.post.id === 'c2')
  equal(lookouts.length, 4)
  ok(lookouts.every((p, i) => lookouts.slice(0, i).every(q => distance(p, q) >= 1.1)))

  for (const xSign of [1, -1]) {
    const short = starterFort()
    short.corners[1].x = -4
    for (const c of short.corners) c.x *= xSign
    const guards = positions(short).filter(p => p.post.id === 'w1')
    equal(guards.length, 5)
    ok(guards.every((p, i) => guards.slice(0, i).every(q => distance(p, q) >= 1.1)))
    deepEqual(guards.slice(3).map(p => p.z), [9, 9])
  }
})

test('reshaping cannot squeeze occupied posts together; saved assignments round-trip', () => {
  let fort = closeCustom()
  fort = placePerson(fort, 'maud', { kind: 'wall', id: 'w3', slot: 0 })
  fort = placePerson(fort, 'rowan', { kind: 'wall', id: 'w3', slot: 1 })
  throws(() => moveCorner(fort, 'c4', { x: 13, z: -6.5 }), /occupied posts/)
  deepEqual(readFort(JSON.stringify(fort)), fort)
  throws(() => readFort('{}'), /Invalid settlement/)
  throws(() => readFort(JSON.stringify({ ...fort, walls: fort.walls.slice(1) })), /Invalid settlement/)
})

test('removal leaves one redrawable chain without dropping other structures or posts', () => {
  let fort = closeCustom()
  throws(() => extend(fort, { x: -16, z: -3 }), /already enclosed/)
  fort = construct(fort, 'plot:6:-4.5', 'market')
  fort = placePerson(fort, 'maud', { kind: 'wall', id: 'w2', slot: 0 })
  throws(() => removeWall(fort, 'w2'), /resident off/)
  const opened = removeWall(fort, 'w1')
  equal(opened.enclosed, false)
  equal(opened.corners[0].id, 'c2')
  equal(opened.corners.at(-1)!.id, 'c1')
  deepEqual(opened.people, fort.people)
  deepEqual(opened.plots, fort.plots.filter(p => p.kind))
  deepEqual(readFort(JSON.stringify(opened)), opened)
  throws(() => removeWall(opened, 'w3'), /Only end spans/)
  equal(extend(opened, 'close').walls.length, fort.walls.length)
  const starterWithTail = extend(starterFort(), { x: -14, z: 0 })
  deepEqual(removeWall(starterWithTail, 'w6').corners, starterFort().corners)
})

test('the tower approach belongs to the courtyard on convex and concave corners in either winding', () => {
  const shape = [{ x: -8, z: 8 }, { x: 8, z: 8 }, { x: 9, z: -8 }, { x: 0, z: -2 }, { x: -9, z: -8 }]
  for (const corners of [shape, [...shape].reverse()]) for (const [i, c] of corners.entries()) {
    const dir = inward(corners, i)
    ok(inside(corners, { x: c.x + 1.4 * dir.x, z: c.z + 1.4 * dir.z }))
    ok(!inside(corners, { x: c.x - dir.x, z: c.z - dir.z }))
  }
})
