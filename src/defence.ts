import { Vector3 } from 'three'
import { cartSite, clearOfWalls, construct, distance, endpoints, extend, gateRoad, inside, intersects, inward, lerp, meadowApproach, placePerson, positions, resolvePost, samePost, splitWall, wallFace, wallHeight, winding } from './model.ts'
import type { Fort, Person, Point, Post, Wall } from './model.ts'
import { gapEdges, postInGap, walkingRoute } from './travel.ts'

function lastWall(fort: Fort) {
  const wall = fort.walls.at(-1)
  if (!wall) throw new Error('The perimeter needs a wall span.')
  return wall
}

const span = (fort: Fort, wall: Wall) => distance(...endpoints(fort, wall))
const spanCost = (fort: Fort, wall: Wall) => 2 + Math.ceil(span(fort, wall) / 4)
export const wallIntegrity = 5
export const defenderHealth = 8
export const keepHealth = 8
export const gateMarketCost = 2
export const gateMarketIncome = 3
export const finalNight = 3
export const gateMarketPlot = { id: 'gate-market', x: 5.5, z: 2.5, material: 'timber' } as const
export const campSite = { x: 6, z: -3.6, radius: 2.3 }
export const courtyardObstacles = [campSite, cartSite]
export const blockedCourtyardSpot = (point: Point) => courtyardObstacles.some(o => distance(point, o) < o.radius)

export const keepPosts = [
  { kind: 'yard', point: { x: -4, z: -4.5 } },
  { kind: 'yard', point: { x: -0.5, z: -8 } },
  { kind: 'yard', point: { x: 3, z: -4.5 } },
] as const satisfies readonly Post[]

export function wallFormation(fort: Fort, id: string, at: Point, count: number, gap?: Point): Post[] {
  const wall = fort.walls.find(w => w.id === id)!
  const [a, b] = endpoints(fort, wall), length = distance(a, b), spacing = 1.2
  const lo = a.tower ? 1.4 : .55, hi = length - (b.tower ? 1.4 : .55)
  const along = (p: Point) => ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / length
  const center = Math.min(hi, Math.max(lo, along(at)))
  const y = wallHeight(wall.material)
  const occupied = fort.people.map(p => resolvePost(fort, p.post)!).filter(p => Math.abs(p.y - y) < 1)
  // Keep a click inside an opening from silently sending soldiers to the other side.
  const opening = gap && !wall.gate ? gapEdges(a, b, gap) : undefined
  if (opening && center > opening[0] && center < opening[1]) return []
  const min = opening && center >= opening[1] ? Math.max(lo, opening[1] + .32) : lo
  const max = opening && center <= opening[0] ? Math.min(hi, opening[0] - .32) : hi
  let intervals: [number, number][] = min <= max ? [[min, max]] : []
  for (const other of occupied) {
    const d = along(other), offset = distance(other, lerp(a, b, d / length))
    if (offset >= spacing) continue
    const radius = Math.sqrt(spacing ** 2 - offset ** 2)
    intervals = intervals.flatMap(([from, to]) => {
      const left = Math.min(to, d - radius), right = Math.max(from, d + radius)
      return [...(left >= from ? [[from, left] as [number, number]] : []), ...(right <= to ? [[right, to] as [number, number]] : [])]
    })
  }
  return intervals.flatMap(([from, to]) => {
    const n = Math.min(count, 1 + Math.floor((to - from) / spacing)), width = (n - 1) * spacing
    const start = Math.max(from, Math.min(to - width, center - width / 2))
    return Array.from({ length: n }, (_, i) => start + i * spacing)
  }).sort((a, b) => Math.abs(a - center) - Math.abs(b - center)).reduce<number[]>((chosen, d) => {
    if (chosen.length < count && chosen.every(other => Math.abs(other - d) >= spacing - 1e-8)) chosen.push(d)
    return chosen
  }, []).map(d => ({ kind: 'wall', id, along: d / length }))
}

export function formationOrders(fort: Fort, ids: ReadonlySet<string>, at: Point, structure?: { kind: 'wall' | 'tower'; id: string }, gap?: Point) {
  let moving = fort.people.filter(p => ids.has(p.id))
  const orders = new Map<string, Post>()
  while (moving.length) {
    orders.clear()
    const free = { ...fort, people: fort.people.filter(p => !moving.includes(p)) }
    const choices: Post[] = structure?.kind === 'wall' ? wallFormation(free, structure.id, at, moving.length, gap)
      : structure?.kind === 'tower' ? positions(fort).filter(({ post }) => post.kind === 'tower' && post.id === structure.id).map(({ post }) => post)
      : Array.from({ length: 81 }, (_, i) => ({ kind: 'yard' as const, point: { x: at.x + (i % 9 - 4) * 1.25, z: at.z + (Math.floor(i / 9) - 4) * 1.25 } }))
        .sort((a, b) => distance(a.point, at) - distance(b.point, at))
    for (const post of choices) {
      if (orders.size === moving.length) break
      if (post.kind === 'yard' && blockedCourtyardSpot(post.point)) continue
      const to = resolvePost(fort, post)!
      const person = moving.filter(p => !orders.has(p.id))
        .sort((a, b) => distance(resolvePost(fort, a.post)!, to) - distance(resolvePost(fort, b.post)!, to))[0]
      try { placePerson(free, person.id, post) } catch { continue }
      orders.set(person.id, post)
      free.people.push({ ...person, post })
    }
    if (orders.size === moving.length) break
    moving = moving.filter(p => orders.has(p.id)) // The rest keep their reservations.
  }
  return orders
}

export function buyGateMarket(fort: Fort, gold: number) {
  if (gold < gateMarketCost) throw new Error(`The Gate Market costs ${gateMarketCost} gold.`)
  return { fort: construct({ ...fort, plots: [...fort.plots, gateMarketPlot] }, gateMarketPlot.id, 'market'), gold: gold - gateMarketCost }
}

export function enclosure(fort: Fort): { fort: Fort; cost: number } {
  const closed = extend(fort, 'close')
  const cost = closed.walls.slice(4).reduce((total, wall) => total + spanCost(closed, wall), 0)
  return { fort: closed, cost }
}

export function expansion(fort: Fort, point: Point, integrity?: ReadonlyMap<string, number>): { fort: Fort; cost: number } {
  const wall = lastWall(fort)
  if ((integrity?.get(wall.id) ?? wallIntegrity) < wallIntegrity) throw new Error('Repair this span before redrawing it.')
  const [a, b] = endpoints(fort, wall)
  const side = (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x)
  if (!(side * winding(fort.corners) < 0)) throw new Error('Choose a point outside the last wall.')
  const expanded = splitWall(fort, wall.id, point)
  const extra = expanded.walls.slice(-2).reduce((total, part) => total + spanCost(expanded, part), 0) - spanCost(fort, wall)
  return { fort: expanded, cost: Math.max(0, extra) }
}

export function repairWall(integrity: Map<string, number>, id: string, gold: number) {
  const health = integrity.get(id) ?? wallIntegrity
  if (health >= wallIntegrity || gold < 1) return gold
  integrity.set(id, health + 1)
  return gold - 1
}

type Move = { person: Person; post: Post; path: ReturnType<typeof walkingRoute>; departure: number; arrival: number }
const entries = [
  { name: 'Far meadow', lane: meadowApproach, road: false },
  { name: 'Gate road', lane: gateRoad.slice(1, 9).reverse(), road: true },
]
const roles = {
  Archer: { range: 10, damage: 2, recovery: 1350 },
  Swordsman: { range: 2.7, damage: 3, recovery: 850 },
  Pikeman: { range: 4.4, damage: 3, recovery: 1150 },
}
export const defenderRange = (role: Person['role']) => roles[role].range
const minSpawnDistance = 35
const step = 100, walkingSpeed = 6, resolveDelay = 1600
type Approach = { entry: string; route: Point[]; times: number[]; duration: number; wallPoint: Point; wallID: string }
type Phase = 'approaching' | 'assaulting' | 'entering' | 'inside' | 'retreating' | 'defeated' | 'escaped'
export type Raider = {
  approach: Approach; phase: Phase; hp: number; progress: number; position: Point
  nextStrike: number; struckAt?: number; resolvedAt?: number
  entryPath?: Point[]; strikeTarget?: string
}
export type DefenderShot = { from: Point & { y: number }; to: Point; time: number; role: Person['role'] }

// The river cuts across the western lane past the end of the bluff.
const clearApproach = (fort: Fort, p: Point) => !(p.x < -17.5 && p.z > 15.5) && !inside(fort.corners, p) && clearOfWalls(fort, p, .8) &&
  fort.corners.every(c => !c.tower || distance(c, p) > 1.7)

function approaches(fort: Fort, wall: Wall, gap?: Point): Approach[] {
  const [a, b] = endpoints(fort, wall), side = wallFace(fort.corners) / distance(a, b)
  const outward = { x: (a.z - b.z) * side, z: (b.x - a.x) * side }

  // The raid uses authored lanes on the bluff; every leg still has to clear the player's layout.
  const contacts = gap ? [gap] : (wall.gate ? [.5] : [.5, .19, .81]).map(fraction => lerp(a, b, fraction))
  return contacts.flatMap(wallPoint => {
    const near = { x: wallPoint.x + outward.x * 1.6, z: wallPoint.z + outward.z * 1.6 }
    return entries.flatMap(({ name, lane, road }) => {
      if (!clearOfWalls(fort, lane[0], minSpawnDistance)) return []
      // Every route follows its far approach before branching onto the grounds.
      const bend = { x: lane.at(-1)!.x, z: near.z }
      const choices = road ? [lane.slice(0, -2), lane.slice(0, -1), lane] : [lane, [...lane, bend]]
      return choices.flatMap(prefix => {
        const route = [...prefix, near], times = [0]
        for (let i = 1; i < route.length; i++) {
          const from = route[i - 1], to = route[i], leg = distance(from, to), steps = Math.max(1, Math.ceil(leg * 4))
          for (let step = 0; step <= steps; step++) if (!clearApproach(fort, lerp(from, to, step / steps))) return []
          // Only the shared gate-road legs get the speed bonus.
          times.push(times[i - 1] + 1000 * leg / (road && i < prefix.length ? 3.5 : 2.2))
        }
        return [{ entry: name, route, times, duration: times.at(-1)!, wallPoint, wallID: wall.id }]
      })
    })
  })
}

export function routePosition({ route, times, duration }: Approach, progress: number): Point {
  if (progress <= 0) return route[0]
  if (progress >= duration) return route.at(-1)!
  const i = times.findIndex(time => time > progress)
  return lerp(route[i - 1], route[i], (progress - times[i - 1]) / (times[i] - times[i - 1]))
}

function canReach(person: Person, at: Point, target: Point) {
  return person.post.kind !== 'yard' && distance(at, target) <= defenderRange(person.role)
}

export function startDefence(prepared: Fort, civilians: number, started: number, damaged: ReadonlyMap<string, number> = new Map(), night = 1, impacts: ReadonlyMap<string, Point> = new Map(), mobileGuards = false) {
  const routes = prepared.walls.filter((wall, i) => wall.gate || i >= 4).flatMap(wall => approaches(prepared, wall, damaged.get(wall.id) === 0 ? impacts.get(wall.id) : undefined))
  const posts = positions(prepared)
  const garrison = prepared.people.map(person => ({ person, at: resolvePost(prepared, person.post)! }))
  const [meadow, road] = entries.map(entry => entry.name)
  const gate = prepared.walls.find(wall => wall.gate)!
  // The two dispatches commit at dusk. Within each front, Raiders still avoid covered approaches.
  function dispatch(entry: string) {
    const candidates = routes.filter(route => route.entry === entry)
    const preferred = candidates.filter(route => (route.wallID === gate.id) === (entry === road))
    const score = (route: Approach) => route.duration + garrison.reduce((risk, { person, at }) => {
      let exposure = canReach(person, at, route.route.at(-1)!) ? 3700 : 0
      for (let t = 250; t < route.duration; t += 500) {
        if (canReach(person, at, routePosition(route, t))) exposure += 500
      }
      return risk + exposure * roles[person.role].damage / 2
    }, 0)
    return (preferred.length ? preferred : candidates).map(route => ({ route, score: score(route) }))
      .reduce<{ route: Approach; score: number } | undefined>((best, candidate) => !best || candidate.score < best.score ? candidate : best, undefined)?.route
  }
  const first = dispatch(night === 1 ? road : meadow), second = dispatch(night === 1 ? meadow : road)
  if (!first || !second) throw new Error('Both the road and meadow need a clear approach.')
  const secondAt = 700 + Math.max(night === 1 ? 3000 : 1000, first.duration - second.duration + (night === 1 ? 5000 : 600))
  const dispatches = [
    { at: 700, approach: first },
    { at: secondAt, approach: second },
    ...(night > 1 ? [{ at: 1400, approach: first }] : []),
    ...(night === finalNight ? [{ at: secondAt + 700, approach: second }] : []),
  ].sort((a, b) => a.at - b.at)
  const walls = new Map(damaged), damagePoints = new Map(impacts)
  const gaps = new Map([...damagePoints].filter(([id]) => walls.get(id) === 0))
  const keep = prepared.plots.find(plot => plot.kind === 'hall')!
  const boundary = prepared.walls.map(wall => endpoints(prepared, wall))
  const bends = prepared.corners.map((corner, i) => {
    const direction = inward(prepared.corners, i)
    return { x: corner.x + .45 * direction.x, z: corner.z + .45 * direction.z }
  }).filter(point => inside(prepared.corners, point))
  const defenderHP = new Map(prepared.people.map(person => [person.id, defenderHealth]))
  const raiders: Raider[] = []
  const shots = new Map<string, DefenderShot>()
  const moves = new Map<string, Move>()
  const lineOfSight = (a: Point, b: Point) => boundary.every(([c, d]) => !intersects(a, b, c, d)) &&
    [...prepared.plots.filter(p => p.kind), ...courtyardObstacles].every(p => {
      const span = distance(a, b)
      if (span < .01) return true
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / span ** 2))
      return distance(lerp(a, b, t), p) >= ('radius' in p ? p.radius : 1.85)
    })
  const guardAnchors = new Map(prepared.people.flatMap(p => p.post.kind === 'yard' ? [[p.id, p.post.point] as const] : []))
  let fort = prepared, elapsed = 0, simulated = 0, keepHP = keepHealth, won = false, gateHit = gaps.has(gate.id)
  const isFinished = () => keepHP === 0 || won

  function arriveBy(time: number) {
    for (const [id, move] of moves) {
      if (move.arrival > time) continue
      moves.delete(id)
      fort = { ...fort, people: [...fort.people, { ...move.person, post: move.post }] }
    }
  }

  function travelTo(person: Person, post: Post, time: number) {
    const at = resolvePost(fort, person.post)!, to = resolvePost(fort, post)!
    const moving = moves.get(person.id)
    const from = moving ? moving.path.getPoint(Math.min(1, Math.max(0, (time - moving.departure) / (moving.arrival - moving.departure)))) : new Vector3(at.x, at.y, at.z)
    const path = walkingRoute(fort, from, new Vector3(to.x, to.y, to.z), gaps, courtyardObstacles)
    const duration = Math.max(500, Math.ceil(path.getLength() * 1000 / (walkingSpeed * step)) * step)
    return { path, departure: time, arrival: time + duration }
  }

  function startMove(person: Person, post: Post, time: number, travel = travelTo(person, post, time)) {
    fort = { ...fort, people: fort.people.filter(p => p.id !== person.id) }
    moves.set(person.id, { person, post, ...travel })
  }

  function withReservations() {
    const held = [...moves.values()].map(move => ({ ...move.person, post: move.post }))
    return { ...fort, people: [...fort.people, ...held] }
  }

  function walkRaider(raider: Raider, target: Point, range: number) {
    const remaining = distance(raider.position, target) - range
    if (remaining <= .001) return true
    const advance = Math.min(remaining, 2.2 * step / 1000)
    raider.position = lerp(raider.position, target, advance / (remaining + range))
    return remaining <= advance + .001
  }

  function courtyardStep(from: Point, to: Point) {
    const clear = (a: Point, b: Point) => boundary.every(([c, d]) => !intersects(a, b, c, d))
    if (clear(from, to)) return to
    // A concave bend can hide the keep. Follow an interior corner before taking the next leg.
    const unseen = new Set(bends)
    const queue = [{ point: from, first: from }]
    for (const { point, first } of queue) {
      if (clear(point, to)) return first
      for (const bend of unseen) if (clear(point, bend)) {
        unseen.delete(bend)
        queue.push({ point: bend, first: point === from ? bend : first })
      }
    }
    return from
  }

  function openGap(id: string, point: Point, time: number) {
    gaps.set(id, point)
    for (const person of fort.people) if (person.post.kind === 'wall' && person.post.id === id && postInGap(fort, person.post, point)) {
      defenderHP.set(person.id, 0)
      fort = { ...fort, people: fort.people.filter(p => p.id !== person.id) }
    }
    for (const move of [...moves.values()]) {
      let post = move.post
      if (post.kind === 'wall' && post.id === id && postInGap(fort, post, point)) {
        const safe = [move.person.post, ...keepPosts, ...posts.map(at => at.post)].find(candidate => {
          if (candidate.kind === 'wall' && postInGap(fort, candidate, gaps.get(candidate.id))) return false
          try { placePerson(withReservations(), move.person.id, candidate); return true } catch { return false }
        })
        if (!safe) continue
        post = safe
      }
      startMove(move.person, post, time)
    }
  }

  function defenderAttack(raider: Raider, time: number, withinWalls: boolean) {
    for (const person of fort.people) {
      const { recovery, damage, range } = roles[person.role]
      const at = resolvePost(fort, person.post)!
      const able = withinWalls ? person.post.kind === 'yard' || person.role === 'Archer' : person.post.kind !== 'yard'
      if (!able || time - (shots.get(person.id)?.time ?? -Infinity) < recovery || distance(at, raider.position) > range) continue
      if (mobileGuards && person.post.kind === 'yard' && !lineOfSight(at, raider.position)) continue
      shots.set(person.id, { from: at, to: raider.position, time, role: person.role })
      raider.hp = Math.max(0, raider.hp - damage)
      if (raider.hp === 0) { raider.phase = 'defeated'; raider.resolvedAt = time; return true }
    }
    return false
  }

  function enterGap(raider: Raider, contact: Point) {
    const planned = raider.approach.wallPoint
    const near = raider.approach.route.at(-1)!
    const outside = { x: near.x + contact.x - planned.x, z: near.z + contact.z - planned.z }
    const detour = distance(near, outside) > .01
    if (detour) {
      const count = Math.ceil(distance(near, outside) * 4)
      for (let i = 0; i <= count; i++) if (!clearApproach(fort, lerp(near, outside, i / count))) {
        raider.phase = 'retreating'; return false
      }
    }
    let landAt = 1.2
    while (landAt > 1.01 && !inside(fort.corners, lerp(outside, contact, landAt))) landAt = 1 + (landAt - 1) / 2
    const landing = lerp(outside, contact, landAt)
    raider.phase = 'entering'
    raider.entryPath = detour ? [outside, landing] : [landing]
    return true
  }

  function simulateRaider(raider: Raider, time: number) {
    // Defenders hold their posts and disengage once a Raider breaks off.
    if (raider.phase === 'retreating') {
      raider.progress = Math.max(0, raider.progress - step * 1.65)
      raider.position = routePosition(raider.approach, raider.progress)
      if (!raider.progress) { raider.phase = 'escaped'; raider.resolvedAt = time }
      return
    }
    const id = raider.approach.wallID, gap = gaps.get(id)
    if (raider.phase === 'assaulting' && gap && !enterGap(raider, gap)) return
    if (raider.phase === 'entering') {
      if (defenderAttack(raider, time, inside(fort.corners, raider.position))) return
      const path = raider.entryPath!
      if (walkRaider(raider, path[0], 0)) {
        path.shift()
        if (!path.length) { raider.phase = 'inside'; raider.nextStrike = Infinity }
      }
      return
    }
    if (raider.phase === 'inside') {
      if (defenderAttack(raider, time, true)) return
      if (mobileGuards) for (const person of fort.people) {
        if (person.post.kind !== 'yard' || person.role === 'Archer') continue
        const at = person.post.point, anchor = guardAnchors.get(person.id), enemy = raider.position
        const separation = distance(at, enemy), range = defenderRange(person.role)
        if (!anchor || separation <= range || separation > 5 || !lineOfSight(at, enemy)) continue
        const dx = (enemy.x - at.x) / separation, dz = (enemy.z - at.z) / separation
        for (const turn of [0, .55, -.55, 1, -1]) {
          const c = Math.cos(turn), s = Math.sin(turn), step = Math.min(1.1, separation - range * .8)
          const point = { x: at.x + step * (dx * c - dz * s), z: at.z + step * (dx * s + dz * c) }
          if (distance(point, anchor) > 2.35 || distance(point, enemy) >= separation - .15 || blockedCourtyardSpot(point) || !lineOfSight(at, point)) continue
          const post = { kind: 'yard', point } as const
          try { placePerson(withReservations(), person.id, post) } catch { continue }
          startMove(person, post, time)
          break
        }
      }
      const guard = fort.people.filter(p => p.post.kind === 'yard' && distance(p.post.point, raider.position) <= 3)
        .sort((a, b) => distance(resolvePost(fort, a.post)!, raider.position) - distance(resolvePost(fort, b.post)!, raider.position))[0]
      const target = guard ? resolvePost(fort, guard.post)! : keep
      const stepTo = courtyardStep(raider.position, target)
      if ((!walkRaider(raider, stepTo, stepTo === target ? (guard ? 1.35 : 2.5) : 0)) || stepTo !== target) { raider.nextStrike = Infinity; return }
      const targetID = guard?.id ?? 'keep'
      if (raider.nextStrike === Infinity || raider.strikeTarget !== targetID) {
        raider.strikeTarget = targetID
        raider.nextStrike = Math.max(time + 950, (raider.struckAt ?? -Infinity) + 1300)
      }
      if (time < raider.nextStrike) return
      raider.struckAt = time; raider.nextStrike = time + 1300
      if (guard) {
        const hp = Math.max(0, defenderHP.get(guard.id)! - 2)
        defenderHP.set(guard.id, hp)
        if (hp === 0) fort = { ...fort, people: fort.people.filter(p => p.id !== guard.id) }
      } else keepHP = Math.max(0, keepHP - 2)
      return
    }
    if (raider.phase === 'approaching') {
      raider.progress = Math.min(raider.approach.duration, raider.progress + step)
      raider.position = routePosition(raider.approach, raider.progress)
      if (raider.progress === raider.approach.duration) {
        if (gap) { if (enterGap(raider, gap)) defenderAttack(raider, time, false); return }
        raider.phase = 'assaulting'; raider.nextStrike = time + 1350
      }
    }
    if (defenderAttack(raider, time, false)) return
    if (raider.hp <= 2) { raider.phase = 'retreating'; return }

    const contact = raider.approach.route.at(-1)!
    for (const person of fort.people) {
      const home = person.post
      if (home.kind === 'yard') continue
      const at = resolvePost(fort, home)!, range = defenderRange(person.role)
      const separation = distance(at, raider.position)
      if (separation <= range || separation > range + 5 || canReach(person, at, contact)) continue
      // Stay on the assigned deck. Pick a post that still works when the Raider reaches the wall.
      const choices = mobileGuards && home.kind === 'wall' ? [
        ...wallFormation(withReservations(), home.id, at, 9, gaps.get(home.id)).map(post => ({ ...resolvePost(fort, post)!, post })),
        ...posts,
      ] : posts
      const nearby = choices.filter(candidate => candidate.post.kind === home.kind &&
        candidate.post.id === home.id && distance(at, candidate) <= 7 &&
        canReach(person, candidate, contact))
        .sort((a, b) => distance(at, a) - distance(at, b))
      for (const { post } of nearby) {
        if (post.kind === 'wall' && postInGap(fort, post, gaps.get(post.id))) continue
        try { placePerson(withReservations(), person.id, post) } catch { continue }
        const walk = travelTo(person, post, time)
        if (!canReach(person, resolvePost(fort, post)!, routePosition(raider.approach, raider.progress + walk.arrival - time))) continue
        startMove(person, post, time, walk)
        break
      }
    }

    if (time >= raider.nextStrike) {
      if (id === gate.id) gateHit = true
      const integrity = (walls.get(id) ?? wallIntegrity) - 1
      walls.set(id, integrity)
      damagePoints.set(id, raider.approach.wallPoint)
      raider.struckAt = time
      raider.nextStrike = time + 2200
      if (integrity === 0) { openGap(id, raider.approach.wallPoint, time); enterGap(raider, raider.approach.wallPoint) }
    }
  }

  function simulate(time: number) {
    for (const raider of raiders) {
      if (raider.resolvedAt === undefined) simulateRaider(raider, time)
      if (keepHP === 0) return
    }
    const dispatch = dispatches[raiders.length]
    if (dispatch && time >= dispatch.at) {
      const { approach } = dispatch
      raiders.push({ approach, phase: 'approaching', hp: 10, progress: 0, position: approach.route[0], nextStrike: Infinity })
    }
    won = raiders.length === dispatches.length && raiders.every(r => r.resolvedAt !== undefined && time >= r.resolvedAt + resolveDelay)
  }

  function advance(now: number) {
    if (isFinished()) return
    const until = Math.max(elapsed, now - started)
    while (simulated + step <= until) {
      simulated += step
      arriveBy(simulated)
      simulate(simulated)
      if (isFinished()) { elapsed = simulated; return }
    }
    arriveBy(until)
    elapsed = until
  }

  function order(id: string, post: Post, now: number) {
    advance(now)
    if (isFinished()) throw new Error('The defence is over.')
    const moving = moves.get(id)
    const person = moving?.person ?? fort.people.find(p => p.id === id)
    if (!person) throw new Error('Choose a resident already placed in the fort.')
    if (post.kind === 'wall' && postInGap(fort, post, gaps.get(post.id))) throw new Error('That post fell with the wall.')
    const current = moving?.post ?? person.post
    if (samePost(current, post)) {
      throw new Error('This resident is already assigned to that post.')
    }
    // Validate occupied and reserved destinations together using the same spacing rules.
    if (post.kind === 'yard' && blockedCourtyardSpot(post.point)) throw new Error('Choose open ground clear of the tent and cart.')
    placePerson(withReservations(), id, post)
    if (post.kind === 'yard') guardAnchors.set(id, post.point)
    startMove(person, post, elapsed)
  }

  function orderGroup(ids: ReadonlySet<string>, point: Point, structure: { kind: 'wall' | 'tower'; id: string } | undefined, now: number) {
    advance(now)
    if (isFinished()) return 0
    const reserved = withReservations()
    const orders = formationOrders(reserved, ids, point, structure, structure?.kind === 'wall' ? gaps.get(structure.id) : undefined)
    let sent = 0
    for (const [id, post] of orders) {
      const person = moves.get(id)?.person ?? fort.people.find(p => p.id === id)!
      if (samePost(moves.get(id)?.post ?? person.post, post)) continue
      if (post.kind === 'yard') guardAnchors.set(id, post.point)
      startMove(person, post, elapsed)
      sent++
    }
    return sent
  }

  return {
    get fort() { return fort },
    get civilians() { return keepHP === 0 ? 0 : civilians },
    started,
    get elapsed() { return elapsed },
    raiderCount: dispatches.length,
    get finished() { return isFinished() },
    get keepHP() { return keepHP },
    get raider() { return raiders.at(-1) },
    get income() { return won && !gateHit && prepared.plots.some(p => p.id === 'gate-market' && p.kind === 'market') ? gateMarketIncome : 0 },
    raiders: raiders as readonly Raider[],
    moves: moves as ReadonlyMap<string, Move>,
    walls: walls as ReadonlyMap<string, number>,
    gaps: gaps as ReadonlyMap<string, Point>,
    damagePoints: damagePoints as ReadonlyMap<string, Point>,
    defenderHP: defenderHP as ReadonlyMap<string, number>,
    shots: shots as ReadonlyMap<string, DefenderShot>,
    transferTime(id: string, post: Post) {
      const person = moves.get(id)?.person ?? fort.people.find(p => p.id === id)!
      return travelTo(person, post, elapsed).arrival - elapsed
    },
    advance,
    order,
    orderGroup,
  }
}
