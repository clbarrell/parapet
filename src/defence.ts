import { distance, endpoints, extend, placePerson, splitWall, winding } from './model.ts'
import type { Fort, Person, Point, Post, Wall } from './model.ts'

function lastWall(fort: Fort) {
  const wall = fort.walls.at(-1)
  if (!wall) throw new Error('The perimeter needs a wall span.')
  return wall
}

const span = (fort: Fort, wall: Wall) => distance(...endpoints(fort, wall))
const spanCost = (fort: Fort, wall: Wall) => 2 + Math.ceil(span(fort, wall) / 4)

export function spanNeed(fort: Fort): number {
  return span(fort, lastWall(fort)) <= 16 ? 1 : 2
}

export function enclosure(fort: Fort): { fort: Fort; cost: number; need: number } {
  const closed = extend(fort, 'close')
  const cost = closed.walls.slice(4).reduce((total, wall) => total + spanCost(closed, wall), 0)
  return { fort: closed, cost, need: spanNeed(closed) }
}

export function expansion(fort: Fort, point: Point): { fort: Fort; cost: number; need: number } {
  const wall = lastWall(fort)
  const [a, b] = endpoints(fort, wall)
  const side = (b.x - a.x) * (point.z - a.z) - (b.z - a.z) * (point.x - a.x)
  if (!(side * winding(fort.corners) < 0)) throw new Error('Choose a point outside the last wall.')
  const expanded = splitWall(fort, wall.id, point)
  const extra = expanded.walls.slice(-2).reduce((total, part) => total + spanCost(expanded, part), 0) - spanCost(fort, wall)
  return { fort: expanded, cost: Math.max(0, extra), need: spanNeed(expanded) }
}

type WallName = 'gate' | 'closing'
type Pressure = { wall: WallName; time: number; need: number }
type Tick = Pressure & { covered: number; lost: boolean }
type Warning = Pressure & { id: string; covered: number }
type Move = { person: Person; post: Post; arrival: number }
type Defence = {
  readonly fort: Fort
  readonly civilians: number
  readonly elapsed: number
  readonly finished: boolean
  readonly ticks: Tick[]
  readonly moves: ReadonlyMap<string, Move>
  readonly warnings: Warning[]
  advance(now: number): void
  order(id: string, post: Post, now: number): void
}

const duration = 40_000, travel = 2_000
const warningStarts = { gate: 0, closing: 20_000 }

export function startDefence(prepared: Fort, civilians: number, started: number): Defence {
  const gate = prepared.walls.find(wall => wall.gate)
  if (!gate) throw new Error('The defence needs a gate.')
  const ids = { gate: gate.id, closing: lastWall(prepared).id }
  const closingNeed = spanNeed(prepared)
  const schedule: Pressure[] = [
    { wall: 'gate', time: 10_000, need: 3 },
    { wall: 'gate', time: 14_000, need: 3 },
    { wall: 'gate', time: 24_000, need: 2 },
    ...[28_000, 32_000, 36_000].map(time => ({ wall: 'closing' as const, time, need: closingNeed })),
  ]

  let fort = prepared, elapsed = 0
  const ticks: Tick[] = []
  const moves = new Map<string, Move>()
  const isFinished = () => civilians <= 0 || elapsed === duration
  const covered = (wall: WallName) => fort.people.filter(({ post }) => post.kind === 'wall' && post.id === ids[wall]).length

  function arriveBy(time: number) {
    for (const [id, move] of moves) {
      if (move.arrival > time) break
      moves.delete(id)
      fort = { ...fort, people: [...fort.people, { ...move.person, post: move.post }] }
    }
  }

  function advance(now: number) {
    if (isFinished()) return
    const until = Math.min(duration, Math.max(elapsed, now - started))
    for (const tick of schedule.slice(ticks.length)) {
      if (tick.time > until) break
      // Arrivals at the tick count, but an order at the tick hasn't been applied yet.
      arriveBy(tick.time)
      elapsed = tick.time
      const count = covered(tick.wall)
      const lost = count < tick.need
      ticks.push({ ...tick, covered: count, lost })
      if (lost) civilians--
      if (isFinished()) return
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
    const held = [...moves.values()].map(move => ({ ...move.person, post: move.post }))
    placePerson({ ...fort, people: [...fort.people, ...held] }, id, post)
    fort = { ...fort, people: fort.people.filter(p => p.id !== id) }
    // Reinsert reroutes so the map stays ordered by arrival time.
    moves.delete(id)
    moves.set(id, { person, post, arrival: elapsed + travel })
  }

  return {
    get fort() { return fort },
    get civilians() { return civilians },
    get elapsed() { return elapsed },
    get finished() { return isFinished() },
    get ticks() { return ticks },
    get moves() { return moves },
    get warnings() {
      if (isFinished()) return []
      const next: Warning[] = []
      for (const tick of schedule.slice(ticks.length)) {
        const { wall } = tick
        if (elapsed >= warningStarts[wall] && !next.some(warning => warning.wall === wall)) {
          next.push({ ...tick, id: ids[wall], covered: covered(wall) })
        }
      }
      return next
    },
    advance,
    order,
  }
}
