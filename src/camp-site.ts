import * as T from 'three'
import { building, campDeck, campHearth, campWatch, canvasTent, carvedDefender, resident, timberLoad } from './architecture.ts'
import { createCampWatch } from './camp-watch.ts'
import { footprint, groundRoute } from './camp-ground.ts'
import type { Point } from './model.ts'

export type CampBuild = 'cottage' | 'watch'
export const campRoles = {Maud:'Archer', Nell:'Villager', Bram:'Villager', Rowan:'Foot guard'} as const
export type Camper = keyof typeof campRoles
export type Destination = Point | 'cart' | 'watch' | 'home'

export function createCamp(reducedMotion = false) {
  const group = new T.Group()
  function place(model: T.Group, x: number, z: number, yaw: number, id: string) {
    model.position.set(x, 0, z); model.rotation.y = yaw
    model.userData.target = { kind: 'plot', id }
    group.add(model)
    return model
  }
  const common = place(canvasTent(true), -.5, -4.5, .12, 'common')
  const redTent = place(canvasTent(false), -5.5, 3, .7, 'red-tent')
  const hearth = place(campHearth(), -.5, .65, 0, 'hearth')
  const logs = place(timberLoad(), 3.82, -.62, -.58, 'logs')

  const cottage = building('cottage', false), watch = campWatch()
  cottage.position.copy(redTent.position); cottage.rotation.y = .14
  watch.position.set(10.775, 0, 6.64); watch.rotation.y = Math.atan2(6.72, 1.55)
  watch.userData.target = { kind: 'plot', id: 'watch' }
  cottage.userData.target = { kind: 'plot', id: 'cottage' }
  const v = (x: number, y: number, z: number) => new T.Vector3(x,y,z)
  const stair = (z: number, y: number) => watch.localToWorld(v(campDeck.stairX, y, z))
  const foot = stair(campDeck.footZ-.24, 0), atFire = v(.5, 0, 3.75)
  const doorstep = cottage.localToWorld(v(.78, 0, 2.78))
  const atWatch = watch.localToWorld(v(.25, campDeck.height, .05))
  // The worn path stays visible as a planning clue, even in an unstaffed camp.
  const track = new T.CatmullRomCurve3([v(-.6,0,.4), v(3.75,0,3.65), v(6.95,0,6.95),
    v(6.5,0,9.1), v(5.35,0,12.6), v(5.75,0,15.5)])
  const dirt = new T.PlaneGeometry(2, 1, 5, 52).rotateX(-Math.PI/2)
  const pos = dirt.getAttribute('position'), tones = []
  for (let i=0; i<pos.count; i++) {
    const u = pos.getX(i), t = pos.getZ(i) + .5
    const center = track.getPoint(t), tangent = track.getTangent(t)
    const width = 1.16 + .14*Math.sin(t*38 + u) + .09*Math.cos(t*66)
    pos.setXYZ(i, center.x + tangent.z*u*width, .021, center.z - tangent.x*u*width)
    const fade = Math.min(1, t*12, (1-t)*7)
    tones.push(1,1,1, (1 - u*u) * fade * (.66 + .16*Math.cos(t*27 + u*3)))
  }
  dirt.setAttribute('color', new T.Float32BufferAttribute(tones, 4))
  const trail = new T.Mesh(dirt, new T.MeshStandardMaterial({color:0xc5a37c, vertexColors:true, transparent:true, depthWrite:false, side:T.DoubleSide}))
  trail.receiveShadow = true; group.add(trail)
  const raid = createCampWatch(group, track, reducedMotion)
  const tentDoor = common.localToWorld(v(0,0,2.95)), landing = stair(campDeck.landingZ,campDeck.height)
  const props = [footprint(common,2.12,2.62,true), footprint(redTent,1.48,1.8,true), footprint(hearth,.79,.73),
    footprint(logs,.72,1.08), footprint(raid.cart,.8,1.64,false,-.61), footprint(cottage,1.55,1.55,true), footprint(watch,3.46,.84),
    footprint(watch,.53,(campDeck.landingZ-campDeck.footZ)/2,false,(campDeck.footZ+campDeck.landingZ)/2,campDeck.stairX)]
  const present = () => props.filter(p => p.model.parent === group)
  function camper(id: Camper, model: T.Group, home: T.Vector3) {
    model.userData.target = {kind:'person',id}; model.position.copy(home); model.rotation.y = .55
    if (id !== 'Rowan') group.add(model)
    return {id, model, home, goal:home, station:'home', route:[] as T.Vector3[], stride:0, assigned:false}
  }
  const people = {Maud:camper('Maud',carvedDefender('Archer',0),atFire), Rowan:camper('Rowan',carvedDefender('Swordsman',1),doorstep),
    Nell:camper('Nell',resident('Civilian',0,true),v(-2.45,0,2)), Bram:camper('Bram',resident('Civilian',1,true),v(-.95,0,-1))}
  const settlers = Object.values(people).filter(p => campRoles[p.id] === 'Villager')
  const cartPost = v(5.55,0,-3.72)
  const ring = (inner:number,outer:number,color:number) => {
    const mesh = new T.Mesh(new T.RingGeometry(inner,outer,40),new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false}))
    mesh.renderOrder=2; mesh.rotation.x=-Math.PI/2; mesh.raycast = () => {}; group.add(mesh); return mesh
  }
  const selectedRing = ring(.58,.70,0xffda89), destinationRing = ring(.36,.48,0xa2d9c8), labelAt = new T.Vector3()
  let selected: Camper | undefined
  let built: CampBuild | undefined, dirty = true
  function walk(id: Camper, goal: T.Vector3, station: string) {
    const p = people[id], from = p.model.position, elevated = from.y > 0, toDeck = goal === atWatch
    if (!p.model.parent) return false
    const occupied = (spot: T.Vector3) => Object.values(people).some(other => other !== p && other.model.parent && other.goal.distanceToSquared(spot) < .48)
    if (station !== 'shelter' && occupied(goal)) {
      if (station !== 'home') return false
      // A lookout can claim a vacated home. Return beside them rather than stacking figures.
      const nearby = Array.from({length:8}, (_,i) => v(goal.x + Math.cos(i*Math.PI/4), 0, goal.z + Math.sin(i*Math.PI/4)))
        .find(spot => !occupied(spot) && groundRoute(elevated ? foot : from,spot,present()))
      if (!nearby) return false
      goal = nearby
    }
    const viaGround = groundRoute(elevated ? foot : from,toDeck ? foot : goal,present())
    if (!viaGround) return false
    const stepsDown = from.y >= campDeck.height-.001 ? [landing,foot] : [foot]
    p.route = elevated && toDeck ? [landing,atWatch] : [...(elevated ? stepsDown : []), ...viaGround, ...(toDeck ? [landing,atWatch] : [])]
    p.goal = goal; p.station = station; p.model.visible = true; dirty = true
    return true
  }
  function order(id: Camper, where: Destination) {
    if (where === 'watch' && built !== 'watch') return false
    const p = people[id], isHome = where === 'home', shelter = isHome && settlers.includes(p) && (raid.phase === 'approach' || raid.phase === 'withdraw')
    const goal = typeof where !== 'string' ? v(where.x,0,where.z) : where === 'cart' ? cartPost : where === 'watch' ? atWatch : shelter ? tentDoor : p.home
    if (!walk(id,goal,shelter ? 'shelter' : typeof where === 'string' ? where : 'ground')) return false
    p.assigned = !isHome; return true
  }
  function build(choice: CampBuild) {
    if (built || raid.night === 2 || raid.phase === 'approach' || raid.phase === 'withdraw') return false
    built = choice; logs.removeFromParent(); dirty = true
    if (choice === 'cottage') { redTent.removeFromParent(); group.add(cottage, people.Rowan.model) }
    else { group.add(watch); order('Maud','watch') }
    return true
  }
  function restart() {
    built = undefined; dirty = true
    raid.reset(); selected = undefined
    group.remove(cottage, watch, people.Rowan.model); group.add(logs, redTent)
    for (const p of Object.values(people)) {
      p.route=[]; p.goal=p.home; p.assigned=false; p.station='home'; p.model.visible=true; p.model.position.copy(p.home); p.model.rotation.y = .55
      for (const leg of p.model.userData.legs) leg.rotation.x = 0
    }
  }
  function state(id: Camper) {
    const p = people[id]; return {station:p.station, moving:!!p.route.length, goal:p.goal, visible:p.model.visible}
  }
  function secondNight() {
    if (built || !raid.secondNight()) return false
    dirty = true
    return true
  }
  function beginWatch() {
    if (!raid.begin()) return false
    for (const p of settlers) if (!p.assigned) walk(p.id,tentDoor,'shelter')
    dirty = true
    return true
  }
  function observer(point: T.Vector3): Camper | undefined {
    for (const p of Object.values(people)) {
      const reach = 7 + 2.9*p.model.position.y
      if (p.model.parent && p.model.visible && p.model.position.distanceToSquared(point) <= reach*reach &&
          !props.some(b => b.opaque && b.model.parent === group && b.crosses(p.model.position,point,-.15))) {
        p.model.rotation.y = Math.atan2(point.x-p.model.position.x,point.z-p.model.position.z)
        return p.id
      }
    }
  }
  function update(delta: number, onArrival?: () => void) {
    let changed = dirty; dirty = false
    for (const p of Object.values(people)) {
      if (!p.route.length) continue
      let budget = reducedMotion && (raid.phase === 'ready' || raid.phase === 'finished') ? Infinity : delta*3.9
      const pos = p.model.position
      while (p.route.length) {
        const next = p.route[0], d = pos.distanceTo(next)
        if (d>0) p.model.rotation.y = Math.atan2(next.x-pos.x,next.z-pos.z)
        if (budget < d) { pos.lerp(next,budget/d); p.stride += budget; break }
        pos.copy(next); p.stride += d; budget -= d; p.route.shift()
      }
      if (!p.route.length) { p.model.visible = p.station !== 'shelter'; onArrival?.() }
      const swing = reducedMotion || !p.route.length ? 0 : Math.sin(p.stride * 4.4) * .63
      const [left,right] = p.model.userData.legs
      left.rotation.x = swing; right.rotation.x = -swing; changed = true
    }
    const before = raid.phase, active = raid.tick(delta,observer)
    if (raid.phase === 'finished' && before !== 'finished') for (const p of settlers) if (!p.assigned) walk(p.id,p.home,'home')
    const p = selected && people[selected]
    selectedRing.visible = !!p && p.model.visible; destinationRing.visible = !!p && !!p.route.length
    if (p) {
      selectedRing.position.copy(p.model.position).y += .055; destinationRing.position.copy(p.goal).y += .06
      labelAt.copy(p.model.visible ? p.model.position : common.position).y += p.model.visible ? (selected==='Maud' ? 2.55 : 2) : 4.15
    }
    return changed || active
  }
  return {group, labelAt, build, restart, order, state, update, beginWatch, secondNight, select(id: Camper) { selected=id }, get selected(){return selected},
    get raid() { return raid as Pick<typeof raid, 'night' | 'phase' | 'result' | 'witness' | 'sacks'> }, get built() { return built }}
}
