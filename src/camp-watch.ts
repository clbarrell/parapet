import * as T from 'three'
import { provisionCart, resident } from './architecture.ts'
import type { Camper } from './camp-site.ts'
import type { TimberContact } from './camp-timber.ts'
import { meadowY } from './landscape.ts'
import type { Point } from './model.ts'

export type WatchResult = Camper | 'stolen' | 'empty' | 'damaged' | 'blocked'

export function createCampWatch(group: T.Group, track: T.CatmullRomCurve3, reducedMotion: boolean, timber: {
  barrier(from:Point,to:Point):TimberContact | undefined; hit(contact:TimberContact):boolean
}) {
  const cart = provisionCart(), stowed = cart.sacks.map(s => s.position.clone())
  cart.position.set(2.95, 0, -2.6); cart.rotation.y = -.36; group.add(cart)
  const visitor = resident('Prowler', 3, true)
  visitor.name = 'Prowler'; visitor.scale.setScalar(1.16)
  const fades = new Map<T.Material,T.Material>()
  function dress(model: T.Group, fading: boolean) {
    model.traverse(o => {
      if (!(o instanceof T.Mesh)) return
      const original: T.Material = o.userData.unfaded ?? o.material
      if (!fades.has(original)) { const m = original.clone(); m.transparent = true; fades.set(original,m) }
      o.userData.unfaded = original; o.material = fading ? fades.get(original)! : original
      o.castShadow = o.receiveShadow = !fading // VSM includes receivers in its shadow pass too.
    })
  }
  dress(visitor,true)
  const seenMark = new T.Mesh(new T.RingGeometry(.35,.44,28),new T.MeshBasicMaterial({color:0xffb48d,transparent:true,depthWrite:false,toneMapped:false}))
  seenMark.rotation.x = -Math.PI/2; seenMark.position.y = .07; visitor.add(seenMark)
  const path = new T.CatmullRomCurve3([
    new T.Vector3(10.8,0,24.6), new T.Vector3(6.6,0,18.4),
    ...Array.from({length:20}, (_,i) => track.getPointAt(1 - .49 * i/19)),
    new T.Vector3(7.4,0,4.5), new T.Vector3(6.6,0,1.15), new T.Vector3(5.18,0,-1.15), new T.Vector3(3.95,0,-2.4),
  ])
  const meadow = new T.CatmullRomCurve3([
    new T.Vector3(27,0,11.5), new T.Vector3(18.9,0,9.6),
    new T.Vector3(13.6,0,5.4), new T.Vector3(11.8,0,1.5), new T.Vector3(9,0,-1.3), new T.Vector3(6.3,0,-2.9), path.getPointAt(1),
  ])
  const approaches = [path.getPoints(80), meadow.getPoints(80)]
  const trailMarks = track.getSpacedPoints(18)
  const bootMarks: T.Vector3[] = []
  // Broken pairs of boot prints make the second approach readable in daylight.
  const sole = new T.Shape([[-.8,-1],[.72,-1],[.65,-.22],[1,.44],[.78,.88],[0,1],[-.84,.78],[-1,.33],[-.62,-.28]].map(([x,y]) => new T.Vector2(x,y)))
  const prints = new T.InstancedMesh(new T.ShapeGeometry(sole), new T.MeshBasicMaterial({color:0x6e5d45,transparent:true,opacity:.76,depthWrite:false}), 16)
  const print = new T.Object3D()
  for (let i=0; i<prints.count; i++) {
    const t = .43 + .48*i/(prints.count-1), dir = meadow.getTangentAt(t), side = i%2 ? .13 : -.13
    meadow.getPointAt(t,print.position); print.position.setY(.04); print.position.x += side*dir.z; print.position.z -= side*dir.x
    bootMarks.push(print.position.clone())
    print.rotation.set(-Math.PI/2,Math.atan2(dir.x,dir.z) + Math.PI + side,0,'YXZ'); print.scale.set(.115,.24,1); print.updateMatrix(); prints.setMatrixAt(i,print.matrix)
  }
  const actual = new T.Vector3()
  let night = 1, route = path
  let phase: 'ready' | 'approach' | 'withdraw' | 'finished' = 'ready'
  let result: WatchResult | undefined, witness: Camper | undefined, distance = 0, opacity = 0, spottedFor = 0
  let stolen: T.Group | undefined
  let obstacle: (TimberContact & {distance:number}) | undefined, contactFor = 0
  let contact: TimberContact | undefined
  let fenceCrossed: (TimberContact & {distance:number}) | undefined

  function reset() {
    night = 1; route = path; phase = 'ready'; result = undefined
    visitor.removeFromParent(); prints.removeFromParent(); stolen = undefined; witness = undefined; contact = fenceCrossed = undefined
    cart.sacks.forEach((s,i) => { dress(s,false); cart.add(s); s.position.copy(stowed[i]) })
  }
  function nextNight() {
    if (phase !== 'finished') return false
    night++; route = meadow; phase = 'ready'; result = undefined; witness = undefined; contact = fenceCrossed = undefined; group.add(prints)
    return true
  }
  function begin(replay = false) {
    if (phase === 'finished' && replay) reset()
    if (phase !== 'ready') return false
    phase = 'approach'; distance = opacity = spottedFor = 0; witness = undefined; stolen = undefined
    obstacle = undefined; contact = fenceCrossed = undefined; contactFor = 0
    const length = route.getLength(), stepCount = Math.ceil(length/.22)
    for (let i=1; i<=stepCount; i++) {
      const hit = timber.barrier(route.getPointAt((i-1)/stepCount),route.getPointAt(i/stepCount))
      if (hit) { obstacle = {...hit,distance:length*(i-1+hit.fraction)/stepCount}; break }
    }
    visitor.visible = false; group.add(visitor)
    return true
  }
  function tick(dt: number, sees: (p: T.Vector3) => Camper | undefined) {
    if (phase !== 'approach' && phase !== 'withdraw') return false
    const length = route.getLength()
    const stop = obstacle?.distance ?? length
    const advance = phase === 'approach' ? Math.max(0,dt-(stop-distance)/1.65) : 0
    distance = T.MathUtils.clamp(distance + dt * (phase === 'approach' ? 1.65 : -3),0,stop)
    route.getPointAt(distance/length,actual); actual.y = meadowY(actual.x,actual.z)
    if (fenceCrossed && distance>fenceCrossed.distance && distance<fenceCrossed.distance+1.6) {
      actual.y += .69*Math.sin(Math.PI*(distance-fenceCrossed.distance)/1.6)
    }
    const lookout = sees(actual)
    // When sight breaks, fade the last seen pose rather than disclosing the escape route.
    if (lookout) {
      witness ??= lookout; visitor.position.copy(actual)
      const dir = route.getTangentAt(distance/length)
      visitor.rotation.y = Math.atan2(dir.x,dir.z) + (phase === 'withdraw' ? Math.PI : 0)
      const swing = reducedMotion ? 0 : Math.sin(distance * 4.8) * .66
      const [l,r] = visitor.userData.legs; l.rotation.x = swing; r.rotation.x = -swing
    }
    opacity = reducedMotion ? Number(!!lookout) : T.MathUtils.clamp(opacity + dt*(lookout ? 2.5 : -1.8),0,1)
    visitor.visible = opacity > 0
    if (phase === 'approach') {
      if (witness) spottedFor += dt
      if (obstacle && distance === stop) { contact = obstacle; contactFor += advance }
      if (obstacle?.low && contactFor>=2.5 && spottedFor<1.25) {
        fenceCrossed = obstacle; obstacle = contact = undefined; contactFor = 0
      } else if (spottedFor >= 1.25 || distance === length || contactFor >= 2.5) {
        if (contact && spottedFor < 1.25) result = timber.hit(contact) ? 'damaged' : 'blocked'
        else {
          if (!witness) stolen = cart.sacks.filter(s => s.parent === cart).pop()
          result = witness ?? (stolen ? 'stolen' : 'empty')
        }
        phase = 'withdraw'
      }
    } else {
      // Until somebody sees the theft, the player knows only the last stock count.
      if (lookout && stolen?.parent === cart) { dress(stolen,true); visitor.add(stolen); stolen.position.set(-.24,.74,-.26) }
      if (!distance) { stolen?.removeFromParent(); visitor.removeFromParent(); phase = 'finished' }
    }
    for (const m of fades.values()) m.opacity = opacity
    seenMark.material.opacity = .84*opacity
    return true
  }
  function crossesApproach(blocked: (from: Point, to: Point) => boolean) {
    return approaches.some(line => line.some((p, i) => i > 0 && blocked(line[i - 1], p)))
  }
  cart.userData.target = {kind:'plot',id:'cart'}
  return {cart, begin, tick, reset, nextNight, crossesApproach, get marks() { return night === 1 ? trailMarks : bootMarks }, get contact() { return contact }, get fenceCrossed() { return fenceCrossed?.id },
    get warning() {
      if (night>1 && phase==='approach' && !witness && obstacle && distance >= Math.max(3.5,obstacle.distance-1.65*8)) return obstacle.id
    },
    get phase() { return phase }, get result() { return result }, get witness() { return witness }, get night() { return night },
    get sacks() { return cart.sacks.filter(s => s.parent === cart).length }}
}
