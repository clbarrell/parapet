import { clearOfWalls, distance, endpoints, extend, gateRoad, inside, lerp, meadowApproach, placePerson, positions, resolvePost, splitWall, wallFace, winding } from './model.ts'
import type { Fort, Person, Point, Post, Wall } from './model.ts'

function lastWall(fort: Fort) {
  const wall = fort.walls.at(-1)
  if (!wall) throw new Error('The perimeter needs a wall span.')
  return wall
}

const span = (fort: Fort, wall: Wall) => distance(...endpoints(fort, wall))
const spanCost = (fort: Fort, wall: Wall) => 2 + Math.ceil(span(fort, wall) / 4)

export function enclosure(fort: Fort): { fort: Fort; cost: number } {
  const closed = extend(fort, 'close')
  const cost = closed.walls.slice(4).reduce((total, wall) => total + spanCost(closed, wall), 0)
  return { fort: closed, cost }
}

export function expansion(fort: Fort, point: Point): { fort: Fort; cost: number } {
  const wall = lastWall(fort)
  const [a, b] = endpoints(fort, wall)
  const side = (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x)
  if (!(side * winding(fort.corners) < 0)) throw new Error('Choose a point outside the last wall.')
  const expanded = splitWall(fort, wall.id, point)
  const extra = expanded.walls.slice(-2).reduce((total, part) => total + spanCost(expanded, part), 0) - spanCost(fort, wall)
  return { fort: expanded, cost: Math.max(0, extra) }
}

type Move = { person: Person; post: Post; arrival: number }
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
export const wallIntegrity = 3
export const waveSize = 2
const minSpawnDistance = 35
const step = 100, travel = 2000, resolveDelay = 1600
type Approach = { entry: string; route: Point[]; times: number[]; duration: number; wallPoint: Point; wallID: string }
type Phase = 'approaching' | 'assaulting' | 'retreating' | 'defeated' | 'escaped'
export type Raider = {
  approach: Approach; phase: Phase; hp: number; progress: number; position: Point
  nextStrike: number; struckAt?: number; resolvedAt?: number
}
export type DefenderShot = { from: Point & { y: number }; to: Point; time: number; role: Person['role'] }

function approaches(fort: Fort, wall: Wall): Approach[] {
  const [a, b] = endpoints(fort, wall), side = wallFace(fort.corners) / distance(a, b)
  const outward = { x: (a.z - b.z) * side, z: (b.x - a.x) * side }
  // The river cuts across the western lane past the end of the bluff.
  const safe = (p: Point) => !(p.x < -17.5 && p.z > 15.5) && !inside(fort.corners, p) && clearOfWalls(fort, p, .8) &&
    fort.corners.every(c => !c.tower || distance(c, p) > 1.7)

  // The raid uses authored lanes on the bluff; every leg still has to clear the player's layout.
  return (wall.gate ? [.5] : [.5, .19, .81]).flatMap(fraction => {
    const wallPoint = lerp(a, b, fraction)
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
          for (let step = 0; step <= steps; step++) if (!safe(lerp(from, to, step / steps))) return []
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

export function startDefence(prepared: Fort, civilians: number, started: number) {
  const routes = prepared.walls.filter((wall, i) => wall.gate || i >= 4).flatMap(wall => approaches(prepared, wall))
  if (!routes.length) throw new Error('The raid needs a clear approach.')
  const posts = positions(prepared)
  const walls = new Map<string, number>()
  const raiders: Raider[] = []
  const shots = new Map<string, DefenderShot>()
  const moves = new Map<string, Move>()
  let fort = prepared, elapsed = 0, simulated = 0, breached: string | undefined, won = false
  const isFinished = () => Boolean(breached) || won

  function arriveBy(time: number) {
    for (const [id, move] of moves) {
      if (move.arrival > time) break
      moves.delete(id)
      fort = { ...fort, people: [...fort.people, { ...move.person, post: move.post }] }
    }
  }

  function startMove(person: Person, post: Post, time: number) {
    fort = { ...fort, people: fort.people.filter(p => p.id !== person.id) }
    // Reinsert reroutes so the map stays ordered by arrival time.
    moves.delete(person.id)
    moves.set(person.id, { person, post, arrival: time + travel })
  }

  function withReservations() {
    const held = [...moves.values()].map(move => ({ ...move.person, post: move.post }))
    return { ...fort, people: [...fort.people, ...held] }
  }

  function simulate(time: number) {
    let raider = raiders.at(-1)
    if (!raider || raider.resolvedAt !== undefined) {
      if (time < (raider ? raider.resolvedAt! + resolveDelay : 700)) return
      if (raiders.length === waveSize) { won = true; return }
      const posts = fort.people.map(person => ({ person, at: resolvePost(fort, person.post)! }))
      // Predict exposure on the way in, and give close defenders at the destination weight too.
      const score = (route: Approach) => route.duration + posts.reduce((risk, { person, at }) => {
        let exposure = canReach(person, at, route.route.at(-1)!) ? 3700 : 0
        for (let t = 250; t < route.duration; t += 500) {
          if (canReach(person, at, routePosition(route, t))) exposure += 500
        }
        return risk + exposure * roles[person.role].damage / 2
      }, 0)
      const approach = routes.map(route => ({ route, score: score(route) })).reduce((best, candidate) => candidate.score < best.score ? candidate : best).route
      raiders.push({ approach, phase: 'approaching', hp: 10, progress: 0, position: approach.route[0], nextStrike: Infinity })
      return
    }

    // Defenders hold their posts and disengage once a Raider breaks off.
    if (raider.phase === 'retreating') {
      raider.progress = Math.max(0, raider.progress - step * 1.65)
      raider.position = routePosition(raider.approach, raider.progress)
      if (!raider.progress) { raider.phase = 'escaped'; raider.resolvedAt = time }
      return
    }
    if (raider.phase === 'approaching') {
      raider.progress = Math.min(raider.approach.duration, raider.progress + step)
      raider.position = routePosition(raider.approach, raider.progress)
      if (raider.progress === raider.approach.duration) {
        raider.phase = 'assaulting'
        raider.nextStrike = time + 1350
      }
    }
    for (const person of fort.people) {
      const { recovery, damage } = roles[person.role]
      const at = resolvePost(fort, person.post)!
      if (time - (shots.get(person.id)?.time ?? -Infinity) < recovery || !canReach(person, at, raider.position)) continue
      shots.set(person.id, { from: at, to: raider.position, time, role: person.role })
      raider.hp = Math.max(0, raider.hp - damage)
      if (raider.hp === 0) { raider.phase = 'defeated'; raider.resolvedAt = time; return }
    }
    if (raider.hp <= 2) { raider.phase = 'retreating'; return }

    const onArrival = routePosition(raider.approach, raider.progress + travel)
    const contact = raider.approach.route.at(-1)!
    for (const person of fort.people) {
      const home = person.post
      if (home.kind === 'yard') continue
      const at = resolvePost(fort, home)!, range = defenderRange(person.role)
      const separation = distance(at, raider.position)
      if (separation <= range || separation > range + 5 || canReach(person, at, contact)) continue
      // Stay on the assigned deck. Pick a post that still works when the Raider reaches the wall.
      const nearby = posts.filter(candidate => candidate.post.kind === home.kind &&
        candidate.post.id === home.id && distance(at, candidate) <= 7 &&
        canReach(person, candidate, onArrival) && canReach(person, candidate, contact))
        .sort((a, b) => distance(at, a) - distance(at, b))
      for (const { post } of nearby) {
        try { placePerson(withReservations(), person.id, post) } catch { continue }
        startMove(person, post, time)
        break
      }
    }

    if (time >= raider.nextStrike) {
      const id = raider.approach.wallID
      const integrity = (walls.get(id) ?? wallIntegrity) - 1
      walls.set(id, integrity)
      raider.struckAt = time
      raider.nextStrike = time + 2200
      if (integrity === 0) breached = id
    }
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
    if (post.kind === 'yard') throw new Error('Choose a wall or tower post during the defence.')
    const current = moving?.post ?? person.post
    if (current.kind === post.kind && current.id === post.id && current.slot === post.slot) {
      throw new Error('This resident is already assigned to that post.')
    }
    // Validate occupied and reserved destinations together using the same spacing rules.
    placePerson(withReservations(), id, post)
    startMove(person, post, elapsed)
  }

  return {
    get fort() { return fort },
    civilians,
    started,
    get elapsed() { return elapsed },
    get finished() { return isFinished() },
    get breached() { return breached },
    get raider() { return raiders.at(-1) },
    raiders: raiders as readonly Raider[],
    moves: moves as ReadonlyMap<string, Move>,
    walls: walls as ReadonlyMap<string, number>,
    shots: shots as ReadonlyMap<string, DefenderShot>,
    advance,
    order,
  }
}
