import * as T from 'three'
import { building, campDeck, campHearth, campWatch, canvasTent, carvedDefender, resident, timberLoad } from './architecture.ts'
import { createCampWatch } from './camp-watch.ts'
import { footprint, groundRoute, onTerrace } from './camp-ground.ts'
import type { Point } from './model.ts'

export type CampBuild = 'cottage' | 'watch'
const campRoles = {Maud:'Archer', Nell:'Villager', Bram:'Villager', Rowan:'Foot guard'} as const
export type Camper = keyof typeof campRoles
export type Destination = Point | 'cart' | 'watch' | 'home'
export const cottagePrice = 4
export const dawnIncome = 2

export function createCamp(reducedMotion = false, mode: 'campaign' | 'study' = 'campaign') {
  const study = mode === 'study'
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
  if (study) { cottage.position.copy(redTent.position); cottage.rotation.y = .14 }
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
    footprint(logs,.72,1.08), footprint(raid.cart,.8,1.64,false,-.61), footprint(watch,3.46,.84),
    footprint(watch,.53,(campDeck.landingZ-campDeck.footZ)/2,false,(campDeck.footZ+campDeck.landingZ)/2,campDeck.stairX)]
  if (study) props.push(footprint(cottage,1.55,1.55,true))
  const present = () => props.filter(p => p.model.parent === group)
  function camper(id: Camper, model: T.Group, home: T.Vector3) {
    model.userData.target = {kind:'person',id}; model.position.copy(home); model.rotation.y = .55
    if (id !== 'Rowan') group.add(model)
    return {id, model, home, goal:home, station:'home', route:[] as T.Vector3[], stride:0, assigned:false}
  }
  const people = {Maud:camper('Maud',carvedDefender('Archer',0),atFire), Nell:camper('Nell',resident('Civilian',0,true),v(-2.45,0,2)),
    Bram:camper('Bram',resident('Civilian',1,true),v(-.95,0,-1)), Rowan:camper('Rowan',study ? carvedDefender('Swordsman',1) : resident('Civilian',2,true),doorstep)}
  const role = (id: Camper) => id === 'Rowan' && !study ? 'Villager' : campRoles[id]
  const presentPeople = () => Object.values(people).filter(p => p.model.parent === group)
  const settlers = () => presentPeople().filter(p => role(p.id) === 'Villager')
  const shelterDoor = (id: Camper) => id === 'Rowan' ? people.Rowan.home : tentDoor
  const cartPost = v(5.55,0,-3.72)
  const ring = (inner:number,outer:number,color:number) => {
    const mesh = new T.Mesh(new T.RingGeometry(inner,outer,40),new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false}))
    mesh.renderOrder=2; mesh.rotation.x=-Math.PI/2; mesh.raycast = () => {}; group.add(mesh); return mesh
  }
  const selectedRing = ring(.58,.70,0xffda89), destinationRing = ring(.36,.48,0xa2d9c8), labelAt = new T.Vector3()
  let selected: Camper | undefined
  let built: CampBuild | undefined, dirty = true
  let gold = 2, arrived: Camper | undefined
  const ghost = new T.Group()
  const probe = new T.Object3D()
  const ghostMaterial = new T.MeshBasicMaterial({transparent:true, opacity:.48, depthWrite:false, toneMapped:false})
  const halfWidth = 1.55, halfDepth = 1.83, offsetZ = .42
  const edges = [v(-halfWidth,0,offsetZ-halfDepth), v(halfWidth,0,offsetZ-halfDepth),
    v(halfWidth,0,offsetZ+halfDepth), v(-halfWidth,0,offsetZ+halfDepth)]
  if (!study) {
    const model = cottage.clone()
    delete model.userData.target
    model.traverse(mesh => {
      if (!(mesh instanceof T.Mesh)) return
      if (mesh.material instanceof T.ShaderMaterial) { mesh.visible = false; return }
      mesh.material = ghostMaterial; mesh.castShadow = mesh.receiveShadow = false
    })
    const outline = new T.LineLoop(new T.BufferGeometry().setFromPoints(edges.map(p => p.clone().setY(.06))),
      new T.LineBasicMaterial({toneMapped:false}))
    ghost.add(model, outline); ghost.visible = false; group.add(ghost)
  }
  const builtHome = () => cottage.parent === group
  const activeWatch = () => raid.phase === 'approach' || raid.phase === 'withdraw'
  const houseDoor = (at: Point) => v(at.x-.55,0,at.z+2.78)
  const houseFootprint = (at: T.Object3D) => footprint(at,halfWidth,halfDepth,true,offsetZ)

  function cottageIssue(at: Point) {
    if (study || activeWatch()) return 'Build between watches.'
    if (builtHome()) return 'A cottage is already standing.'
    if (gold < cottagePrice) return `Earn ${cottagePrice - gold} more gold at dawn.`
    const door = houseDoor(at), corners = edges.map(p=>v(at.x+p.x,0,at.z+p.z))
    if (![door,...corners].every(p=>onTerrace(p) && p.x >= -16)) return 'Keep the cottage and door on the open bluff.'
    probe.position.set(at.x,0,at.z)
    const draft = houseFootprint(probe), propsHere = present()
    if (propsHere.some(p => corners.some((a,i)=>p.crosses(a,corners[(i+1)%4],.25)) ||
      p.corners.some(c=>draft.crosses(c,c,.25)))) return 'Leave room around the camp structures.'
    if ([tentDoor,cartPost].some(p=>draft.crosses(p,p,.44))) return 'Keep the tent door and grain post clear.'
    if (raid.crossesApproach((a,b)=>draft.crosses(a,b,.55))) return 'Keep the track and meadow crossing clear.'
    if (presentPeople().some(p => {
      const points = [p.model.position,...p.route,p.goal]
      return draft.crosses(p.home,p.home,.44) || points.some((to,i)=>draft.crosses(points[Math.max(0,i-1)],to,.44))
    })) return 'Leave room for residents and their orders.'
    if (!groundRoute(tentDoor,door,[...propsHere,draft])) return 'Leave the cottage door clear.'
  }

  function previewCottage(at?: Point) {
    if (study) return
    ghost.visible = !!at
    if (!at) return
    const issue = cottageIssue(at)
    ghost.position.set(at.x,0,at.z)
    const outline = ghost.children[1] as T.LineLoop<T.BufferGeometry,T.LineBasicMaterial>
    const color = issue ? 0xf29a7d : 0xa6e7d4
    ghostMaterial.color.setHex(color); outline.material.color.setHex(color)
    return issue
  }

  function buyCottage(at: Point) {
    const issue = cottageIssue(at)
    if (issue) return issue
    cottage.position.set(at.x,0,at.z); group.add(cottage)
    props.push(houseFootprint(cottage)); gold -= cottagePrice; dirty = true
    people.Rowan.home.copy(houseDoor(at)); previewCottage()
  }
  function walk(id: Camper, goal: T.Vector3, station: string) {
    const p = people[id], from = p.model.position, elevated = from.y > 0, toDeck = goal === atWatch
    if (!p.model.parent) return false
    const occupied = (spot: T.Vector3) => presentPeople().some(other => other !== p && other.goal.distanceToSquared(spot) < .48)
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
    const p = people[id], isHome = where === 'home', shelter = isHome && role(id) === 'Villager' && activeWatch()
    const goal = typeof where !== 'string' ? v(where.x,0,where.z) : where === 'cart' ? cartPost : where === 'watch' ? atWatch : shelter ? shelterDoor(id) : p.home
    if (!walk(id,goal,shelter ? 'shelter' : typeof where === 'string' ? where : 'ground')) return false
    p.assigned = !isHome; return true
  }
  function build(choice: CampBuild) {
    if (!study || built || activeWatch()) return false
    built = choice; logs.removeFromParent(); dirty = true
    if (choice === 'cottage') { redTent.removeFromParent(); group.add(cottage, people.Rowan.model) }
    else { group.add(watch); order('Maud','watch') }
    return true
  }
  function restart() {
    if (!study) return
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
  function nextWatch() {
    if (study || !raid.nextNight()) return false
    arrived = undefined
    dirty = true
    return true
  }
  function beginWatch() {
    if (!raid.begin(study)) return false
    for (const p of settlers()) if (!p.assigned) walk(p.id,shelterDoor(p.id),'shelter')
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
    if (raid.phase === 'finished' && before !== 'finished') {
      for (const p of settlers()) if (!p.assigned) walk(p.id,p.home,'home')
      if (!study) {
        gold += dawnIncome
        const rowan = people.Rowan
        if (builtHome() && !rowan.model.parent) {
          const nearby = Array.from({length:8}, (_,i)=>v(rowan.home.x+Math.cos(i*Math.PI/4),0,rowan.home.z+Math.sin(i*Math.PI/4)))
          const spot = [rowan.home,...nearby].find(p=>groundRoute(tentDoor,p,present()) &&
            presentPeople().every(other=>other.model.position.distanceToSquared(p)>=.48 && other.goal.distanceToSquared(p)>=.48))
          if (spot) {
            rowan.model.position.copy(spot); rowan.goal = spot; group.add(rowan.model); arrived = 'Rowan'
          }
        }
      }
    }
    const p = selected && people[selected]
    selectedRing.visible = !!p && p.model.visible; destinationRing.visible = !!p && !!p.route.length
    if (p) {
      selectedRing.position.copy(p.model.position).y += .055; destinationRing.position.copy(p.goal).y += .06
      const hiddenHome = p.id === 'Rowan' ? cottage.position : common.position
      labelAt.copy(p.model.visible ? p.model.position : hiddenHome).y += p.model.visible ? (selected==='Maud' ? 2.55 : 2) : 4.15
    }
    return changed || active
  }
  return {group, labelAt, build, restart, role, order, state, update, beginWatch, nextWatch, previewCottage, buyCottage,
    select(id: Camper) { if (people[id].model.parent) selected=id }, get selected(){return selected},
    get residents() { return presentPeople().map(p=>p.id) },
    get account() { return {gold, capacity:builtHome() ? 4 : 3, cottage:builtHome(), arrived} },
    get raid() { return raid as Pick<typeof raid, 'night' | 'phase' | 'result' | 'witness' | 'sacks'> }, get built() { return built }}
}
