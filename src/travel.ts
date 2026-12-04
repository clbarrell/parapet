import * as T from 'three'
import { wallStairs } from './architecture.ts'
import { distance, endpoints, plotRadius, resolvePost, towerHeight, wallFace, wallHeight, type Fort, type Point, type Post } from './model.ts'

function alongWall(a: Point, b: Point, point: Point) {
  return ((point.x - a.x) * (b.x - a.x) + (point.z - a.z) * (b.z - a.z)) / distance(a, b)
}

export function gapEdges(a: Point, b: Point, gap: Point) {
  const along = alongWall(a, b, gap), span = distance(a, b)
  const half = Math.min(.95, along * .82, (span - along) * .82)
  return [along - half, along + half] as const
}

export function postInGap(fort: Fort, post: Post, gap?: Point) {
  if (!gap || post.kind !== 'wall') return false
  const wall = fort.walls.find(w => w.id === post.id)!
  if (wall.gate) return false // The gate passage opens below its intact deck.
  const at = resolvePost(fort, post)
  if (!at) return false
  const [a, b] = endpoints(fort, wall), [from, to] = gapEdges(a, b, gap)
  const along = alongWall(a, b, at)
  return along > from && along < to
}

// Route only when an order changes. Snap each endpoint to the nearest deck or
// stair segment, including a rerouted walker's position partway along a span.
export function walkingRoute(fort: Fort, from: T.Vector3, to: T.Vector3, gaps?: ReadonlyMap<string, Point>, props: readonly (Point & { radius: number })[] = []) {
  const edges: [T.Vector3, T.Vector3][] = [], feet: T.Vector3[] = []
  const joints = fort.corners.map(c => new T.Vector3(c.x, c.tower ? towerHeight(c.tower) : wallHeight('timber'), c.z))
  const face = wallFace(fort.corners)
  for (const wall of fort.walls) {
    const [a, b] = endpoints(fort, wall), length = distance(a, b), y = wallHeight(wall.material)
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length
    const at = (along: number, height: number, side = 0) => new T.Vector3(a.x + along * dx - side * face * dz, height, a.z + along * dz + side * face * dx)
    const gap = gaps?.get(wall.id)
    const opening = gap && !wall.gate ? gapEdges(a, b, gap) : undefined
    for (const [low, high] of opening ? [[0, opening[0]], [opening[1], length]] : [[0, length]]) {
      const from = low === 0 && a.tower ? Math.min(1.3, high) : low
      const to = high === length && b.tower ? Math.max(low, length - 1.3) : high
      const start = at(from, y), end = at(to, y)
      if (low === 0) edges.push([joints[fort.corners.indexOf(a)], start])
      if (high === length) edges.push([end, joints[fort.corners.indexOf(b)]])
      const stair = wallStairs(high - low, wall.material === 'stone', wall.gate)
      if (!stair) { edges.push([start, end]); continue }
      const middle = (low + high) / 2, along = middle + stair.end - .15
      const foot = at(middle + stair.start, 0, stair.z), top = at(along, y, stair.z)
      const landing = at(Math.min(to, Math.max(from, along)), y)
      feet.push(foot)
      edges.push([start, landing], [landing, end], [foot, top], [top, landing])
    }
  }
  const ground = [from, to].filter(p => p.y < .02)
  function attach(p: T.Vector3) {
    if (ground.includes(p)) return []
    let best = Infinity, index = 0, closest = p
    edges.forEach(([a, b], i) => {
      if (a.equals(b)) return
      const point = new T.Line3(a, b).closestPointToPoint(p, true, new T.Vector3())
      const d = point.distanceToSquared(p)
      if (d < best) { best = d; closest = point; index = i }
    })
    const [a, b] = edges[index]
    edges.splice(index, 1, [a, closest], [closest, b])
    return [[p, closest] as [T.Vector3, T.Vector3]]
  }
  const startLinks = attach(from), endLinks = attach(to)
  edges.push(...startLinks, ...endLinks)
  if (ground.length || gaps?.size) {
    const obstacles = fort.plots.filter(p => p.kind).map(p => ({ at: new T.Vector3(p.x, 0, p.z), radius: plotRadius }))
    for (const p of props) obstacles.push({ at: new T.Vector3(p.x, 0, p.z), radius: p.radius })
    const bypass = obstacles.flatMap(({ at, radius }) => Array.from({ length: 8 }, (_, i) => {
      const angle = i * Math.PI / 4
      return new T.Vector3(at.x + radius * Math.cos(angle), 0, at.z + radius * Math.sin(angle))
    }))
    const yard = [...ground, ...feet, ...bypass]
    for (const [i, a] of yard.entries()) for (const b of yard.slice(i + 1)) {
      const line = new T.Line3(a, b)
      if (obstacles.every(({ at, radius }) => line.closestPointToPoint(at, true, new T.Vector3()).distanceTo(at) > radius * .91)) edges.push([a, b])
    }
  }

  const costs = new Map([[from, 0]]), previous = new Map<T.Vector3, T.Vector3>(), pending = new Set([from])
  while (pending.size) {
    const current = [...pending].reduce((a, b) => costs.get(a)! <= costs.get(b)! ? a : b)
    if (current === to) break
    pending.delete(current)
    for (const [a, b] of edges) {
      const next = current === a ? b : current === b ? a : undefined
      if (!next) continue
      const cost = costs.get(current)! + current.distanceTo(next)
      if (cost >= (costs.get(next) ?? Infinity)) continue
      costs.set(next, cost); previous.set(next, current); pending.add(next)
    }
  }
  const path = new T.CurvePath<T.Vector3>()
  const points = [to]
  while (previous.has(points[0])) points.unshift(previous.get(points[0])!)
  if (points[0] !== from) points.unshift(from)
  for (let i = 1; i < points.length; i++) if (!points[i].equals(points[i - 1])) path.add(new T.LineCurve3(points[i - 1], points[i]))
  if (!path.curves.length) path.add(new T.LineCurve3(from, to))
  return path
}
