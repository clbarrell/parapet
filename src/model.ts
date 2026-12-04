export type Point = { x: number; z: number }
export type Material = 'timber' | 'stone'
export const buildings = ['hall', 'cottage', 'market', 'workshop'] as const
export type Building = typeof buildings[number]
export type Corner = Point & { id: string; tower?: Material }
export type Wall = { id: string; from: string; to: string; material: Material; gate: boolean }
export type Plot = Point & { id: string; kind?: Building; material: Material }
export type Post = { kind: 'yard'; point: Point } | { kind: 'wall' | 'tower'; id: string; slot: number; along?: never }
  | { kind: 'wall'; id: string; along: number; slot?: never }
export type Person = { id: string; name: string; role: 'Archer' | 'Swordsman' | 'Pikeman'; post: Post }
export type Fort = {
  terrain: 'alder-bend'; corners: Corner[]; walls: Wall[]; enclosed: boolean;
  plots: Plot[]; people: Person[]; nextId: number;
}

const timber = 'timber' as const
const wallPostFractions = [.19, .5, .81]
const gatePostOffsets = [-.66, .66]
export const wallPostCount = wallPostFractions.length
export const gatePostCount = wallPostCount + gatePostOffsets.length
export const gatePostDepth = 1
export const gateDeckHalfWidth = 1.34
export const towerDeckHalfWidth = 1.38
export const towerPostCount = 4
export const wallHeight = (material: Material) => material === 'timber' ? 1.85 : 2.55
export const towerHeight = (material: Material) => material === 'timber' ? 3.55 : 4.35
export const isBuildable = ({ x, z }: Point) => Math.abs(x) <= 18 && Math.abs(z) <= 15
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })
export const endpoints = (fort: Fort, wall: Wall) => [fort.corners.find(c => c.id === wall.from)!, fort.corners.find(c => c.id === wall.to)!] as const
export const gateRoad = [
  [0, 8.5], [0, 12.5], [1.3, 15.6], [4.9, 17.8], [10, 19.7], [15.8, 23.5],
  [23, 29], [30, 34], [38, 42], [43, 54], [51, 68],
].map(([x, z]) => ({ x, z }))
export const meadowApproach = [{ x: -18, z: -54 }, { x: -18, z: -43 }, { x: -19.5, z: -26 }, { x: -19, z: -18 }]
export const cartSite = { x: 4.9, z: 7.1, radius: 2.05 }

export function starterFort(): Fort {
  return {
    terrain: 'alder-bend', enclosed: false, nextId: 6,
    corners: [
      { id: 'c1', x: -10, z: 10, tower: timber }, { id: 'c2', x: 10, z: 10 },
      { id: 'c3', x: 13, z: -3, tower: timber }, { id: 'c4', x: 8, z: -10 }, { id: 'c5', x: -9, z: -10 },
    ],
    walls: ['1', '2', '3', '4'].map((n, i) => ({ id: `w${n}`, from: `c${n}`, to: `c${i + 2}`, material: timber, gate: i === 0 })),
    plots: [
      { id: 'hall', x: -0.5, z: -4.5, kind: 'hall', material: timber },
      { id: 'cottage', x: -5.5, z: 3, kind: 'cottage', material: timber },
    ],
    people: [
      { id: 'maud', name: 'Maud Alder', role: 'Archer', post: { kind: 'yard', point: { x: 2, z: 2.5 } } },
      { id: 'rowan', name: 'Rowan Holt', role: 'Swordsman', post: { kind: 'yard', point: { x: -0.5, z: 5 } } },
      { id: 'edith', name: 'Edith Fen', role: 'Pikeman', post: { kind: 'yard', point: { x: 3.5, z: -0.5 } } },
    ],
  }
}

function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dz = b.z - a.z
  return distance(p, lerp(a, b, Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))))
}

const turn = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
export function intersects(a: Point, b: Point, c: Point, d: Point) {
  return Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <= Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) &&
    Math.max(Math.min(a.z, b.z), Math.min(c.z, d.z)) <= Math.min(Math.max(a.z, b.z), Math.max(c.z, d.z)) &&
    turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0
}

export function inside(corners: Point[], p: Point) {
  let hit = false
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const a = corners[i], b = corners[j]
    if ((a.z > p.z) !== (b.z > p.z) && p.x < (b.x - a.x) * (p.z - a.z) / (b.z - a.z) + a.x) hit = !hit
  }
  return hit
}

export function winding(corners: Point[]) {
  return Math.sign(corners.reduce((area, a, i) => {
    const b = corners[(i + 1) % corners.length]
    return area + a.x * b.z - b.x * a.z
  }, 0))
}

// The courtyard side of a corner is the interior angle between its spans.
// An open perimeter uses the same prospective closing edge as the editor.
export function inward(corners: Point[], index: number): Point {
  const c = corners[index], a = corners[(index - 1 + corners.length) % corners.length], b = corners[(index + 1) % corners.length]
  const side = winding(corners) || -1
  const ab = distance(a, c), bc = distance(c, b)
  const x = side * ((a.z - c.z) / ab + (c.z - b.z) / bc)
  const z = side * ((c.x - a.x) / ab + (b.x - c.x) / bc)
  const length = Math.hypot(x, z)
  return length > 1e-8 ? { x: x / length, z: z / length } : { x: side * (c.z - b.z) / bc, z: side * (b.x - c.x) / bc }
}

export function towerYaw(corners: Point[], index: number) {
  const dir = inward(corners, index)
  return Math.atan2(-dir.x, -dir.z)
}

export function wallFace(corners: Point[]) { return winding(corners) > 0 ? -1 : 1 }

export const plotRadius = 2.7
export function clearOfWalls(fort: Fort, p: Point, clearance: number) {
  return fort.walls.every(w => segmentDistance(p, ...endpoints(fort, w)) >= clearance)
}

function suggestPlots(fort: Fort) {
  const plots = fort.plots.filter(p => p.kind)
  if (!fort.enclosed) return plots
  const candidates = [{ x: 6, z: -4.5 }, { x: 7, z: 3.5 }, { x: -7, z: -4 }, { x: 0, z: 0.5 }]
  for (let z = -10; z <= 10; z += 5) for (let x = -13; x <= 13; x += 5) candidates.push({ x, z })
  for (const point of candidates) {
    if (plots.length >= 7) break
    if (inside(fort.corners, point) && clearOfWalls(fort, point, plotRadius + 0.8) &&
        plots.every(p => distance(p, point) >= 5.4) &&
        fort.people.every(p => p.post.kind !== 'yard' || distance(p.post.point, point) >= plotRadius)) {
      plots.push({ id: `plot:${point.x}:${point.z}`, ...point, material: timber })
    }
  }
  return plots
}

function validatePerimeter(fort: Fort) {
  if (fort.corners.some(c => !isBuildable(c))) throw new Error('Keep the wall on the grassy bluff.')
  fort.walls.forEach((wall, i) => {
    const [a, b] = endpoints(fort, wall)
    if (distance(a, b) < (wall.gate ? 6 : 3.5)) throw new Error(wall.gate ? 'Leave at least six paces for a gate span.' : 'Leave some room between corners.')
    for (const other of fort.walls.slice(0, i)) {
      const [c, d] = endpoints(fort, other)
      const joint = [a, b].find(p => p === c || p === d)
      if (joint) {
        const p = a === joint ? b : a, q = c === joint ? d : c
        const cosine = ((p.x - joint.x) * (q.x - joint.x) + (p.z - joint.z) * (q.z - joint.z)) / (distance(p, joint) * distance(q, joint))
        if (cosine > 0.86) throw new Error('Give that corner a wider angle.')
      } else if (intersects(a, b, c, d) || Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d), segmentDistance(c, a, b), segmentDistance(d, a, b)) < 2.5) {
        throw new Error('Wall spans need room and cannot cross.')
      }
    }
  })
  for (const p of fort.plots.filter(p => p.kind)) {
    if (!clearOfWalls(fort, p, plotRadius + 0.8) || (fort.enclosed && !inside(fort.corners, p))) throw new Error('Keep existing buildings clear and inside the perimeter.')
  }
  for (const { post } of fort.people) {
    if (post.kind === 'yard' && (!clearOfWalls(fort, post.point, 1.5) || fort.corners.some(c => c.tower && distance(c, post.point) < 2.1) || (fort.enclosed && !inside(fort.corners, post.point)))) throw new Error('Keep the residents inside and clear of the walls.')
  }
  const occupied = fort.people.map(p => resolvePost(fort, p.post)!)
  if (occupied.some((spot, i) => occupied.slice(0, i).some(other => crowded(spot, other)))) throw new Error('Leave more room between occupied posts.')
}

export function extend(fort: Fort, point: Point | 'close'): Fort {
  if (fort.enclosed) throw new Error('The perimeter is already enclosed.')
  const from = fort.corners.at(-1)!.id
  const n = fort.nextId
  const to = point === 'close' ? fort.corners[0].id : `c${n}`
  const result = { ...fort, nextId: n + 1, enclosed: point === 'close',
    corners: point === 'close' ? fort.corners : [...fort.corners, { ...point, id: to }],
    walls: [...fort.walls, { id: `w${n}`, from, to, material: timber, gate: false }],
  }
  validatePerimeter(result)
  return { ...result, plots: suggestPlots(result) }
}

export function moveCorner(fort: Fort, id: string, point: Point): Fort {
  const result = { ...fort, corners: fort.corners.map(c => c.id === id ? { ...c, ...point } : c) }
  validatePerimeter(result)
  return { ...result, plots: suggestPlots(result) }
}

export function splitWall(fort: Fort, id: string, point?: Point): Fort {
  const wall = fort.walls.find(w => w.id === id)!
  if (wall.gate || fort.people.some(p => p.post.kind === 'wall' && p.post.id === id)) throw new Error('Use a span without a gate or a resident.')
  const [a, b] = endpoints(fort, wall)
  const n = fort.nextId
  const corner = { id: `c${n}`, ...(point ?? lerp(a, b, 0.5)) }
  const corners = [...fort.corners]
  corners.splice(corners.indexOf(a) + 1, 0, corner)
  const walls = fort.walls.flatMap(w => w !== wall ? [w] : [{ ...w, to: corner.id }, { ...w, id: `w${n}`, from: corner.id }])
  const result = { ...fort, corners, walls, nextId: n + 1 }
  validatePerimeter(result)
  return { ...result, plots: suggestPlots(result) }
}

export function wallRemovalIssue(fort: Fort, id: string) {
  if (fort.people.some(p => p.post.kind === 'wall' && p.post.id === id)) return 'Move the resident off this span before removing it.'
  if (fort.enclosed) return
  const first = fort.walls[0].id === id, last = fort.walls.at(-1)!.id === id
  if (!first && !last) return 'Only end spans can be removed while the perimeter is open.'
  if (fort.corners.length <= 3) return 'Keep at least three corners to redraw the perimeter.'
  const corner = first ? fort.corners[0] : fort.corners.at(-1)!
  if (corner.tower) return 'Keep this watchtower and redraw from the other end.'
}

export function removeWall(fort: Fort, id: string): Fort {
  const issue = wallRemovalIssue(fort, id)
  if (issue) throw new Error(issue)
  const i = fort.walls.findIndex(w => w.id === id)
  const walls = fort.enclosed ? [...fort.walls.slice(i + 1), ...fort.walls.slice(0, i)] : fort.walls.filter(w => w.id !== id)
  const corners = fort.enclosed ? [...fort.corners.slice(i + 1), ...fort.corners.slice(0, i + 1)] :
    i === 0 ? fort.corners.slice(1) : fort.corners.slice(0, -1)
  const result = { ...fort, enclosed: false, walls, corners }
  validatePerimeter(result)
  return { ...result, plots: suggestPlots(result) }
}

export function gateConversionIssue(fort: Fort, wall: Wall) {
  if (wall.gate) {
    if (fort.people.some(p => p.post.kind === 'wall' && p.post.id === wall.id && (p.post.slot ?? -1) >= wallPostCount)) {
      return 'Move residents off the gatehouse-only posts before removing its deck.'
    }
  } else if (distance(...endpoints(fort, wall)) < 6) return 'A gate needs a span at least 6 paces long.'
}

export function setGate(fort: Fort, id: string, gate: boolean): Fort {
  const wall = fort.walls.find(w => w.id === id)!
  if (wall.gate === gate) return fort
  const issue = gateConversionIssue(fort, wall)
  if (issue) throw new Error(issue)
  const result = { ...fort, walls: fort.walls.map(w => w.id === id ? { ...w, gate } : w) }
  validatePerimeter(result)
  return result
}

export function attachTower(fort: Fort, id: string): Fort {
  const corner = fort.corners.find(c => c.id === id)!
  if (fort.people.some(p => p.post.kind === 'yard' && distance(p.post.point, corner) < 2.1)) throw new Error('Move the resident away from the tower site first.')
  return { ...fort, corners: fort.corners.map(c => c === corner ? { ...c, tower: timber } : c) }
}

export function plotOccupant(fort: Fort, plot: Point) {
  return fort.people.find(p => p.post.kind === 'yard' && distance(p.post.point, plot) < plotRadius)
}

export function construct(fort: Fort, id: string, kind: Building): Fort {
  if (fort.plots.some(p => p.kind === kind)) throw new Error('This building type is already built.')
  const occupant = plotOccupant(fort, fort.plots.find(p => p.id === id)!)
  if (occupant) throw new Error(`Move ${occupant.name.split(' ')[0]} off this plot first.`)
  return { ...fort, plots: fort.plots.map(p => p.id === id && !p.kind ? { ...p, kind } : p) }
}

export function upgrade(fort: Fort, kind: 'tower' | 'wall' | 'building', id: string): Fort {
  if (kind === 'wall') return { ...fort, walls: fort.walls.map(w => w.id === id ? { ...w, material: 'stone' } : w) }
  if (kind === 'tower') return { ...fort, corners: fort.corners.map(c => c.id === id && c.tower ? { ...c, tower: 'stone' } : c) }
  return { ...fort, plots: fort.plots.map(p => p.id === id && p.kind ? { ...p, material: 'stone' } : p) }
}

export function positions(fort: Fort) {
  const face = wallFace(fort.corners)
  return [
    ...fort.corners.flatMap((c, i) => {
      if (!c.tower) return []
      const yaw = towerYaw(fort.corners, i), sin = Math.sin(yaw), cos = Math.cos(yaw)
      return Array.from({ length: towerPostCount }, (_, slot) => {
        const x = slot % 2 ? .62 : -.62, z = slot < 2 ? .62 : -.62
        return { post: { kind: 'tower', id: c.id, slot } as const, x: c.x + x * cos + z * sin, z: c.z - x * sin + z * cos, y: towerHeight(c.tower!) }
      })
    }),
    ...fort.walls.flatMap(w => {
      const [a, b] = endpoints(fort, w)
      const length = distance(a, b), y = wallHeight(w.material)
      const posts = wallPostFractions.map((t, slot) => ({ post: { kind: 'wall', id: w.id, slot } as const, ...lerp(a, b, t), y }))
      if (w.gate) for (const [i, along] of gatePostOffsets.entries()) {
        const mid = lerp(a, b, .5 + along / length)
        posts.push({ post: { kind: 'wall', id: w.id, slot: wallPostCount + i },
          x: mid.x - face * gatePostDepth * (a.z - b.z) / length,
          z: mid.z - face * gatePostDepth * (b.x - a.x) / length, y })
      }
      return posts
    }),
  ]
}

export function resolvePost(fort: Fort, post: Post) {
  if (post.kind === 'yard') return { ...post.point, y: 0 }
  if (post.along !== undefined) {
    const wall = fort.walls.find(w => w.id === post.id)
    if (!wall || !Number.isFinite(post.along) || post.along < 0 || post.along > 1) return
    return { ...lerp(...endpoints(fort, wall), post.along), y: wallHeight(wall.material) }
  }
  return positions(fort).find(p => samePost(p.post, post))
}

export const samePost = (a: Post, b: Post) => a.kind === 'yard' ? b.kind === 'yard' && distance(a.point, b.point) < .01
  : b.kind !== 'yard' && a.kind === b.kind && a.id === b.id && a.slot === b.slot && a.along === b.along
const crowded = (a: Point & { y: number }, b: Point & { y: number }) => Math.abs(a.y - b.y) < 1 && distance(a, b) < 1.1

export function placePerson(fort: Fort, id: string, post: Post): Fort {
  if (post.kind === 'yard') {
    const p = post.point
    if (!isBuildable(p) || !inside(fort.corners, p)) throw new Error('Choose a spot in the courtyard.')
    if (!clearOfWalls(fort, p, 1.5) || fort.corners.some(c => c.tower && distance(c, p) < 2.1) || fort.plots.some(b => b.kind && distance(b, p) < plotRadius)) throw new Error('Choose a spot clear of the buildings and walls.')
  }
  const target = resolvePost(fort, post)
  if (!target) throw new Error('Choose one of the marked posts.')
  if (fort.people.some(p => {
    if (p.id === id) return false
    const other = resolvePost(fort, p.post)!
    return samePost(p.post, post) || crowded(other, target)
  })) throw new Error('That spot is already occupied.')
  return { ...fort, people: fort.people.map(p => p.id === id ? { ...p, post } : p) }
}

export function readFort(json: string): Fort {
  const fort = JSON.parse(json) as Fort
  const roster = starterFort().people
  const material = (value: Material) => value === 'timber' || value === 'stone'
  const point = (p: Point) => Number.isFinite(p?.x) && Number.isFinite(p?.z) && isBuildable(p)
  if (fort?.terrain !== 'alder-bend' || !Number.isSafeInteger(fort.nextId) || fort.nextId < 6 ||
      typeof fort.enclosed !== 'boolean' || !Array.isArray(fort.corners) || fort.corners.length < 3 ||
      !Array.isArray(fort.walls) || fort.walls.length !== fort.corners.length - Number(!fort.enclosed) ||
      !Array.isArray(fort.plots) || !Array.isArray(fort.people)) throw new Error('Invalid settlement file.')
  const entities = [...fort.corners, ...fort.walls, ...fort.plots, ...fort.people]
  if (entities.some(e => typeof e?.id !== 'string') || new Set(entities.map(e => e.id)).size !== entities.length ||
      entities.some(e => /^[cw]\d+$/.test(e.id) && Number(e.id.slice(1)) >= fort.nextId) ||
      fort.corners.some(c => !point(c) || (c.tower !== undefined && !material(c.tower))) ||
      fort.walls.some((w, i) => !material(w.material) || typeof w.gate !== 'boolean' || w.from !== fort.corners[i].id || w.to !== fort.corners[(i + 1) % fort.corners.length].id) ||
      fort.plots.some(p => !point(p) || !material(p.material) || (p.kind !== undefined && !buildings.includes(p.kind))) ||
      fort.people.length !== roster.length || fort.people.some((p, i) => p.id !== roster[i].id || p.name !== roster[i].name || p.role !== roster[i].role ||
        (p.post?.kind === 'yard' ? !point(p.post.point) : !p.post || !resolvePost(fort, p.post)))) throw new Error('Invalid settlement file.')
  validatePerimeter(fort)
  return fort
}
