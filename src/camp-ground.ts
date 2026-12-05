import * as T from 'three'
import type { Point } from './model.ts'

// The camp sits on the level terrace, inside the tree line and river lip.
export const onTerrace = (p: Point) => Math.abs(p.x) <= 17.8 && Math.abs(p.z) <= 15.5

export function footprint(model: T.Object3D, halfWidth: number, halfDepth: number, opaque = false, offsetZ = 0, offsetX = 0) {
  const c = Math.cos(model.rotation.y), s = Math.sin(model.rotation.y)
  function local(p: Point) {
    const dx = p.x-model.position.x, dz = p.z-model.position.z
    return [dx*c-dz*s-offsetX, dx*s+dz*c-offsetZ]
  }
  const corners = [-1,1].flatMap(x => [-1,1].map(z => model.localToWorld(new T.Vector3(offsetX+x*(halfWidth+.24),0,offsetZ+z*(halfDepth+.24)))))
  // Clip a segment against the two slabs in the prop's own coordinates.
  function entry(from: Point, to: Point, padding: number) {
    const a = local(from), b = local(to)
    let lo = 0, hi = 1
    for (const [i, extent] of [halfWidth+padding,halfDepth+padding].entries()) {
      const d = b[i]-a[i]
      if (Math.abs(d)<1e-8) { if (Math.abs(a[i]) >= extent) return; continue }
      const t0 = (-extent-a[i])/d, t1 = (extent-a[i])/d
      lo = Math.max(lo,Math.min(t0,t1)); hi = Math.min(hi,Math.max(t0,t1))
      if (hi <= lo) return
    }
    return lo
  }
  return {model, corners, entry, crosses: (a:Point,b:Point,padding:number) => entry(a,b,padding) !== undefined, opaque}
}

export type Footprint = ReturnType<typeof footprint>

export function overlaps(a: Footprint, b: Footprint) {
  const edges = [[0,1],[1,3],[3,2],[2,0]]
  const center = (f:Footprint) => f.corners[0].clone().lerp(f.corners[3],.5)
  return edges.some(([i,j])=>a.crosses(b.corners[i],b.corners[j],.12) || b.crosses(a.corners[i],a.corners[j],.12))
    || a.crosses(center(b),center(b),.12) || b.crosses(center(a),center(a),.12)
}

// Continuous destinations. Corners are detours, never places a click snaps to.
export function groundRoute(from: T.Vector3, to: T.Vector3, props: ReturnType<typeof footprint>[]) {
  const clear = (a: T.Vector3,b: T.Vector3) => props.every(p => !p.crosses(a,b,.19))
  if (!onTerrace(to) || !clear(to,to)) return
  if (clear(from,to)) return [to]
  const nodes = [from,to,...props.flatMap(p => p.corners).filter(p => onTerrace(p) && clear(p,p))]
  const cost = nodes.map(() => Infinity), previous = nodes.map(() => -1), open = new Set(nodes.keys())
  cost[0] = 0
  while (open.size) {
    const i = [...open].reduce((a,b) => cost[a] < cost[b] ? a : b)
    if (!Number.isFinite(cost[i])) return
    if (i === 1) {
      const points = [to]
      for (let j=previous[i]; j>0; j=previous[j]) points.unshift(nodes[j])
      return points
    }
    open.delete(i)
    for (const j of open) {
      const d = cost[i]+nodes[i].distanceTo(nodes[j])
      if (d < cost[j] && clear(nodes[i],nodes[j])) { cost[j]=d; previous[j]=i }
    }
  }
}
