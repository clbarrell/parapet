import * as T from 'three'
import { building, campDeck, campHearth, campStores, campWatch, canvasTent, carvedDefender, guardTent, innerRefuge, masonsYard, musterBuilding, protectedSupplies, refugeShelf, resident, timberLoad, workProps } from './architecture.ts'
import { createConstruction, type ConstructionWork } from './camp-construction.ts'
import { createCampWatch, type WatchObserver } from './camp-watch.ts'
import { footprint, groundRoute, onTerrace, overlaps, type Footprint } from './camp-ground.ts'
import { createCampTimber, gatePrice, palisadePrice, repairPrice, spanIds, stoneGatePrice, stoneSpanPrice, timberCorners, timberDraft, timberPlans, type Masonry, type TimberPlan, type TimberSpan, type WalkDeck } from './camp-timber.ts'
import { inside, type Point } from './model.ts'
import { meadowY } from './landscape.ts'
import { raisedRefuge, refugeWorks, unmetProjects, type RefugeStage, type RefugeWork } from './camp-refuge.ts'
import { replaceCampArt, type CampArt } from './camp-art.ts'
import { createYardSurfaces } from './camp-yard-surfaces.ts'
import { createCampArmy, muster, musterHalls, tentGuardCapacity, type MusterHall } from './camp-army.ts'
import { createCampApproaches } from './camp-approaches.ts'

export type CampBuild = 'cottage' | 'watch'
const campRoles = {Maud:'Archer', Nell:'Villager', Bram:'Villager', Rowan:'Villager', Tess:'Villager'} as const
const householdNames = ['Rowan','Tess'] as const
type Household = typeof householdNames[number]
export type Income = {camp:number; yard:Camper[]; cottages:Household[]; supplies?:number; defence?:number}
export const earnings = (payment:Income) =>
  payment.camp+payment.yard.length+payment.cottages.length+(payment.supplies??0)+(payment.defence??0)
export type Camper = keyof typeof campRoles
export type WallOrder = {kind:'wall'; id:TimberSpan; at?:Point}
export type Destination = Point | WallOrder | 'cart' | 'watch' | 'lookout' | 'gate' | 'home' | 'refuge' | 'yard'
type Step = {at:T.Vector3; deck?:WalkDeck}
function travel(steps:Step[], from:number, at:T.Vector3, deck:WalkDeck|undefined, budget:number) {
  let index = from, stride = 0, facing:number|undefined
  for (;index<steps.length;index++) {
    const step = steps[index], next = step.at, d = at.distanceTo(next)
    if (step.deck) deck = step.deck
    if (d>0) facing = Math.atan2(next.x-at.x,next.z-at.z)
    if (budget<d) { at.lerp(next,budget/d); stride += budget; break }
    at.copy(next); deck = step.deck; stride += d; budget -= d
  }
  return {index,deck,stride,facing}
}
const pace = 3.9
export const startingGold = 4
export const cottagePrice = 4
export const dawnIncome = 2
const daySupplies = 2
const maxNightProbes = 6
export const reserveCapacity = 2
export const commonSite = {x:-.5,z:-4.5} as const
const shelterPlot = {width:2.12,depth:2.62,shiftZ:0,shiftX:0,doorX:0,doorZ:2.95,preferred:commonSite}
export const campProjects = {
  cottage:{name:'Cottage',price:cottagePrice,effect:'+1 bed · New resident can earn +1 at dawn',width:1.55,depth:1.83,shiftZ:.42,shiftX:0,doorX:-.55,doorZ:2.78,preferred:{x:-6,z:-3}},
  rough:{name:'Rough hall',price:2,effect:'Raise the main tent on log walls',...shelterPlot},
  hall:{name:'Timber hall',price:2,effect:'Opens a second work yard job',...shelterPlot},
  yard:{name:'Work yard',price:2,effect:'+1 gold with a worker',width:1.56,depth:1.76,shiftZ:.48,shiftX:-.10,doorX:.27,doorZ:2.5,preferred:{x:-11,z:-6}},
  stores:{name:'Stores',price:5,effect:'Keep up to 2 sacks in reserve',width:1.31,depth:1.12,shiftZ:0,shiftX:0,doorX:0,doorZ:1.46,preferred:{x:-5.7,z:-7.7}},
  lookout:{name:'Lookout platform',price:8,effect:'Staff it for earlier warning',width:1.71,depth:2.22,shiftZ:-1.22,shiftX:0,doorX:campDeck.stairX*.46,doorZ:campDeck.footZ-.46,preferred:{x:3.55,z:5.9}},
  mason:{name:'Mason’s yard',price:3,effect:'Commission the gatehouse and stone curtain',width:1.37,depth:1.09,shiftZ:-.06,shiftX:0,doorX:0,doorZ:1.43,preferred:{x:-8.8,z:-1.9}},
  'guard-tent':{name:'Guard tent',price:2,effect:'Two military berths · Hire guards for 1 gold each',width:1.72,depth:1.57,shiftZ:0,shiftX:0,doorX:0,doorZ:1.92,preferred:{x:2.5,z:6.5}},
  garrison:{name:'Guardroom',price:4,effect:'Expand the shared guard roster to 4',width:1.23,depth:1.01,shiftZ:0,shiftX:0,doorX:0,doorZ:1.47,preferred:{x:2.65,z:5.9}},
  barracks:{name:'Barracks',price:6,effect:'Train up to 16 infantry',width:1.95,depth:1.34,shiftZ:0,shiftX:0,doorX:0,doorZ:1.82,preferred:{x:-9.85,z:-8.15}},
  range:{name:'Archery range',price:6,effect:'Train up to 18 archers',width:1.75,depth:1.37,shiftZ:0,shiftX:0,doorX:0,doorZ:1.83,preferred:{x:-6.35,z:-8}},
  stable:{name:'Stable',price:7,effect:'Train up to 12 mounted knights',width:1.50,depth:1.18,shiftZ:0,shiftX:0,doorX:0,doorZ:1.61,preferred:{x:5.6,z:-8.15}},
  hold:{name:'Timber strongpoint',price:4,effect:'Separate fallback for the residents',width:1.62,depth:1.88,shiftZ:.26,shiftX:0,doorX:0,doorZ:2.65,preferred:{x:4.5,z:-8}},
} as const
export type CampProject = keyof typeof campProjects
export type ProjectSite = Point & {yaw?:number}
export const projectYawStep = Math.PI/4
export function snapProjectYaw(yaw:number) {
  const octant = (Math.round(yaw % (2*Math.PI) / projectYawStep)+8)%8
  return (octant>4 ? octant-8 : octant)*projectYawStep
}
export const frontOffset = (id:CampProject) => id==='lookout' ? Math.PI : 0
export const shelterUpgrade = (id:CampProject): id is 'rough'|'hall' => id==='rough' || id==='hall'
const projectIds = Object.keys(campProjects) as CampProject[]
const planIds = Object.keys(timberPlans) as TimberPlan[]
const raisedBody={width:1.92,depth:2.44,shoulder:1.25,shoulderStart:1.57}

export function createCamp(reducedMotion = false, mode: 'campaign' | 'study' = 'campaign', authored = false) {
  const study = mode === 'study'
  const group = new T.Group()
  const surfaces = authored ? createYardSurfaces() : undefined
  if (surfaces) group.add(surfaces.group)
  const timber = createCampTimber(group)
  const construction=createConstruction(group,reducedMotion || study)
  let finishedWork:ConstructionWork[]=[]
  const pendingArt = new Map<string,T.Group>()
  function place(model: T.Group, x: number, z: number, yaw: number, id: string) {
    model.position.set(x, 0, z); model.rotation.y = yaw
    model.userData.target = { kind: 'plot', id }
    group.add(model)
    return model
  }
  const common = place(new T.Group(),commonSite.x,commonSite.z,.12,'common')
  const shelters = {tent:canvasTent(true),rough:canvasTent(true,true),hall:building('hall',false)}
  // Keep the low timber trim clear of the adjacent grain cart on the original tent plot.
  shelters.hall.scale.x = .93
  let shelterStage:'tent'|'rough'|'hall' = 'tent'
  common.add(shelters.tent)
  const redTent = place(canvasTent(false), -5.5, 3, .7, 'red-tent')
  const hearth = place(campHearth(), -.5, .65, 0, 'hearth')
  const logs = place(timberLoad(), 3.82, -.62, -.58, 'logs')

  const cottage = building('cottage', false), secondCottage=building('cottage',false), watch = campWatch(), stores = campStores()
  const lookout = new T.Group(), platform = campWatch()
  platform.scale.set(.46,2.03,1); lookout.add(platform)
  const hold = new T.Group(), holdForms = {hold:innerRefuge('hold'),tower:innerRefuge('tower'),shell:innerRefuge('shell')}
  const shelf = new T.Group(), rock = refugeShelf(raisedRefuge.height)
  rock.rotation.y = raisedRefuge.yaw; rock.scale.x = .70; shelf.add(rock)
  shelf.name = 'Raised refuge shelf'
  shelf.position.set(raisedRefuge.x,0,raisedRefuge.z)
  shelf.userData.target = {kind:'plot',id:'refuge-shelf'}
  hold.add(holdForms.hold)
  const houses={Rowan:cottage,Tess:secondCottage}
  const occupiedHouses = () => householdNames.filter(id=>houses[id].parent===group)
  const house = (id:Camper) => id==='Rowan' || id==='Tess' ? houses[id] : undefined
  const yardTools=[workProps('split').station,workProps('stack').station]
  for (const tool of yardTools) { tool.visible=false; tool.scale.setScalar(.75); group.add(tool) }
  const wornWorkSpots = new Map<number,Point>()
  const projects = {cottage, rough:shelters.rough, hall:shelters.hall, yard:building('workshop',false), stores, lookout, mason:masonsYard(),hold,'guard-tent':guardTent(),
    garrison:musterBuilding('garrison'),barracks:musterBuilding('barracks'),range:musterBuilding('range'),stable:musterBuilding('stable')}
  let lookoutPost:{deck:WalkDeck;point:T.Vector3} | undefined
  let refugeDeck:WalkDeck|undefined, refugeStage:RefugeStage='hold', supplies:ReturnType<typeof protectedSupplies>|undefined
  let protectedReserve = 0, shelteredLast:Camper[] = [], rattled:Camper[] = [], protectedUsed = 0, outerLost = 0
  const restUntil = new Map<Camper,number>()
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
  const approaches = authored ? createCampApproaches(track) : undefined
  if (approaches) group.add(approaches.group)
  let warned = false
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
  trail.receiveShadow = true
  if (!approaches) group.add(trail)
  const army=createCampArmy(group,timber,reducedMotion,()=>present(),()=>presentPeople().flatMap(p=>[p.model.position,p.goal]),
    ()=>!people.Maud.route.length && people.Maud.model.visible ? {at:people.Maud.model.position,span:people.Maud.post?.span} : undefined,
    ()=>hasProject('garrison') ? muster.garrison.capacity : hasProject('guard-tent') ? tentGuardCapacity : 0)
  const raid = createCampWatch(group, track, reducedMotion, timber, from=>groundRoute(from,cartPost,present()),
    army,next=>!study && (next>maxNightProbes || !!timber.stoneGate || hasProject('garrison') ||
      timber.raised && !!timber.gate && shelterStage==='hall'))
  const tentDoor = common.localToWorld(v(0,0,2.95)), landing = stair(campDeck.landingZ,campDeck.height)
  const studyDeck:WalkDeck = {entry:foot,foot,landing,walkway:[]}
  const props = [footprint(common,2.12,2.62,true), footprint(redTent,1.48,1.8,true), footprint(hearth,.79,.73),
    footprint(logs,.72,1.08), footprint(raid.cart,.8,1.64,false,-.61), footprint(watch,3.46,.84),
    footprint(watch,.53,(campDeck.landingZ-campDeck.footZ)/2,false,(campDeck.footZ+campDeck.landingZ)/2,campDeck.stairX)]
  if (study) props.push(footprint(cottage,1.55,1.55,true))
  const shelfPlot = footprint(shelf,raisedRefuge.depth,raisedRefuge.width)
  if (!study) { group.add(shelf); props.push(shelfPlot) }
  const onShelf = (at:Point) => shelf.parent===group && Math.abs(at.x-raisedRefuge.x)<.001 && Math.abs(at.z-raisedRefuge.z)<.001
  const terrainProps = () => props.filter(p => p.model.parent === group)
  const present = () => [...terrainProps(), ...timber.obstacles.map(w=>w.footprint)]
  function camper(id: Camper, model: T.Group, home: T.Vector3) {
    model.userData.target = {kind:'person',id}; model.position.copy(home); model.rotation.y = .55
    if (id !== 'Rowan' && id !== 'Tess') group.add(model)
    return {id, model, home, goal:home, station:'home', route:[] as Step[], deck:undefined as WalkDeck | undefined,
      post:undefined as WalkDeck | undefined, stride:0, assigned:false, yardSlot:undefined as number|undefined}
  }
  const people = {Maud:camper('Maud',carvedDefender('Archer',0,!study),atFire), Nell:camper('Nell',resident('Civilian',0,true),v(-2.45,0,2)),
    Bram:camper('Bram',resident('Civilian',1,true),v(-.95,0,-1)), Rowan:camper('Rowan',study ? carvedDefender('Swordsman',1) : resident('Civilian',2,true),doorstep), Tess:camper('Tess',resident('Civilian',3,true),v(0,0,0))}
  const role = (id: Camper) => study && id==='Rowan' ? 'Foot guard' : campRoles[id]
  const presentPeople = () => Object.values(people).filter(p => p.model.parent === group)
  const settlers = () => presentPeople().filter(p => role(p.id) === 'Villager')
  const hasProject = (id:CampProject) => id==='rough' ? shelterStage!=='tent' : id==='hall' ? shelterStage==='hall' : projects[id].parent===group
  const shelter = (id:Camper) => house(id)?.parent===group ? 'cottage' : shelterStage!=='tent' ? shelterStage : 'common'
  const shelterDoor = (id: Camper) => shelter(id)==='cottage' ? people[id].home : tentDoor
  const cartPost = v(5.55,0,-3.72)
  const guardGrainPost = {x:cartPost.x+.84,z:cartPost.z}
  const ring = (inner:number,outer:number,color:number) => {
    const mesh = new T.Mesh(new T.RingGeometry(inner,outer,40),new T.MeshBasicMaterial({color,toneMapped:false,transparent:true,depthWrite:false}))
    mesh.renderOrder=2; mesh.rotation.x=-Math.PI/2; mesh.raycast = () => {}; group.add(mesh); return mesh
  }
  const selectedRing = ring(.58,.70,0xffda89), destinationRing = ring(.55,.71,0xc7f5e8), labelAt = new T.Vector3()
  const warningRing = ring(.69,.88,0xf2b377)
  const warningTarget={kind:'plot',id:'watch-warning'}
  if (!authored) warningRing.raycast=T.Mesh.prototype.raycast
  warningRing.material.side=T.DoubleSide
  const warningSpan=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),warningRing.material)
  warningSpan.renderOrder=3; group.add(warningSpan)
  const warningHit = new T.Mesh(new T.CircleGeometry(1.02,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({visible:false,side:T.DoubleSide}))
  if (authored) {
    for (const marker of [warningSpan,warningHit]) {
      marker.userData.pickAssist='warning'
      marker.userData.target=warningTarget
    }
    warningRing.visible=warningSpan.visible=warningHit.visible=false
    group.add(warningHit)
  }
  const destinationAt = new T.Vector3(), warningAt = new T.Vector3()
  const interceptAt = new T.Vector3()
  let firstSight:{id:WatchObserver; at:T.Vector3; moving:boolean} | undefined
  const destinationStake = new T.Mesh(new T.CylinderGeometry(.027,.037,.78,8),new T.MeshBasicMaterial({color:0xc7f5e8,toneMapped:false}))
  group.add(destinationStake)
  let selected: Camper | undefined, lastOrdered: Camper | undefined
  function orderedResident() {
    const id = selected && people[selected].assigned ? selected : lastOrdered
    if (!id) return
    const person = people[id]
    if (person.route.length || person.post?.span || person.station==='lookout') return person
  }
  let built: CampBuild | undefined, dirty = true
  let gold = study?2:startingGold, arrivals:Household[]=[]
  let reserve = 0, restored = 0, banked = 0
  let income:Income|undefined, lastFenceApproach:TimberSpan|undefined
  const ghosts = new Map<CampProject,T.Group>()
  let markedSites:ProjectSite[] = []
  let refugeGhost:T.Group|undefined
  const buildMarks = new T.Group()
  const markGeometry = new T.RingGeometry(.32,.46,20).rotateX(-Math.PI/2)
  const markMaterial = new T.MeshBasicMaterial({color:0xf9e8b5,toneMapped:false,depthWrite:false})
  buildMarks.userData.target={kind:'plot',id:'build-guides'}
  buildMarks.userData.construction=true
  group.add(buildMarks)
  const probe = new T.Object3D()
  const entryGuide = new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(18),3)),
    new T.LineBasicMaterial({transparent:true,opacity:.93,depthTest:false,toneMapped:false}))
  entryGuide.renderOrder=5; entryGuide.visible=false; entryGuide.frustumCulled=false; group.add(entryGuide)
  const ghostMaterial = new T.MeshBasicMaterial({transparent:true, opacity:.48, depthWrite:false, toneMapped:false})
  const planFootprints = {track:timberDraft('track'),meadow:timberDraft('meadow')}
  const activeWatch = () => raid.phase === 'approach' || raid.phase === 'withdraw'

  function completedProjects() {
    const done = new Set(['camp',...projectIds.filter(hasProject)])
    if (timber.plan) done.add('fence')
    if (hasProject('stores')) done.add('store')
    if (timber.raised) done.add('wall')
    if (timber.gate) done.add('gate')
    if (timber.stoneGate) done.add('stonegate')
    if (timber.spans.length===spanIds.length && timber.spans.every(span=>span.stone)) done.add('stonewall')
    if (refugeStage!=='hold') done.add(refugeStage)
    if (supplies) done.add('ready')
    return done
  }
  function graphIssue(id:string) {
    const missing = unmetProjects(id,completedProjects())
    const needs = [...missing.all,missing.any.join(' or ')].filter(Boolean)
    if (needs.length) return `Needs ${needs.join(' and ')}.`
  }
  const onRaisedSite = (id:CampProject,at:Point) => id==='hold' && onShelf(at)
  const placementYaw = study ? (yaw:number)=>yaw : snapProjectYaw
  function projectFacing(id:CampProject,at:ProjectSite) {
    return shelterUpgrade(id) ? common.rotation.y : placementYaw(at.yaw ?? (onRaisedSite(id,at)?raisedRefuge.yaw:0))
  }
  function stairShift(yaw:number) {
    // Fit the same run of treads to the fixed oval rim in the selected direction.
    const rim=2.5, narrow=rim*.70
    return 1/Math.hypot(Math.sin(yaw)/rim,Math.cos(yaw)/narrow)-rim
  }
  function projectDoor(id:CampProject,model:T.Object3D) {
    const {doorX,doorZ} = campProjects[id]
    const reach=onRaisedSite(id,model.position) ? Math.max(2.94,3.5+stairShift(model.rotation.y)) : doorZ
    const door=model.localToWorld(v(doorX,0,reach))
    return door.setY(0)
  }
  function dressYard() {
    if (!surfaces) return
    const doors = [tentDoor,redTent.localToWorld(v(0,0,2.16)),cartPost]
    for (const id of projectIds) {
      if (!shelterUpgrade(id) && hasProject(id)) doors.push(projectDoor(id,projects[id]))
    }
    if (secondCottage.parent===group) doors.push(projectDoor('cottage',secondCottage))
    const approach = timber.gate && timber.approach(timber.gate)
    const entry = approach ? {at:approach.at(-2)!,inside:approach.at(-1)!,stone:timber.stoneGate} : undefined
    const center = v(.46,0,2.28)
    const link = entry && groundRoute(center,entry.inside,present())
    const innerRoad = link ? [center,...link] : []
    approaches?.updateRoad(timber.plan && timberPlans[timber.plan].front,
      approach || (timber.plan && !timber.raised ? timber.approach('track') : undefined),!!timber.gate,innerRoad)
    const paths = doors.flatMap(door=>{
      const route = groundRoute(center,door,present())
      return route ? [[center,...route].map(({x,z})=>({x,z}))] : []
    })
    if (innerRoad.length) paths.push(innerRoad)
    surfaces.update({paths,doors,corners:timber.plan ? timberCorners(timber.plan) : [],raised:timber.raised,
      buildings:present().map(({corners})=>[corners[0],corners[1],corners[3],corners[2]].map(({x,z})=>({x,z}))),
      work:[...wornWorkSpots.values()],stone:timber.spans.filter(span=>span.stone).length,entry})
  }
  function projectFootprints(id:CampProject,model:T.Object3D) {
    if (onRaisedSite(id,model.position)) {
      const {width,depth,shoulder,shoulderStart}=raisedBody
      const end=(depth+shoulderStart)/2, half=(depth-shoulderStart)/2
      return [footprint(model,width,shoulderStart,true),
        footprint(model,shoulder,half,true,-end),footprint(model,shoulder,half,true,end)]
    }
    const {width,depth,shiftZ,shiftX}=campProjects[id]
    return [footprint(model,width,depth,true,shiftZ,shiftX)]
  }
  function stairFootprint(model:T.Object3D) {
    return footprint(model,.56,.62,false,2.62+stairShift(model.rotation.y))
  }
  function placeEntryGuide(id:CampProject,ghost:T.Group,color:number) {
    const door=projectDoor(id,ghost)
    door.y=.13
    const side=id==='lookout'?-1:1
    const direction=v(0,0,side).applyAxisAngle(T.Object3D.DEFAULT_UP,ghost.rotation.y)
    const cross=v(direction.z,0,-direction.x).multiplyScalar(.32)
    const tip=door.clone().addScaledVector(direction,1.12)
    const feather=tip.clone().addScaledVector(direction,-.42)
    const points=[door,tip,tip,feather.clone().add(cross),tip,feather.clone().sub(cross)]
    const vertices=entryGuide.geometry.getAttribute('position')
    points.forEach((p,i)=>vertices.setXYZ(i,p.x,p.y,p.z))
    vertices.needsUpdate=true
    entryGuide.material.color.setHex(color)
    entryGuide.visible=true
  }
  function projectGhostModel(id:CampProject) {
    const model = (id==='hold' ? holdForms.hold : projects[id]).clone()
    model.position.set(0,0,0); model.rotation.set(0,0,0); model.visible=true
    delete model.userData.target
    model.traverse(mesh => {
      if (!(mesh instanceof T.Mesh)) return
      if (mesh.material instanceof T.ShaderMaterial) { mesh.visible = false; return }
      mesh.material = ghostMaterial; mesh.castShadow = mesh.receiveShadow = false
    })
    return model
  }
  function projectGhost(id:CampProject) {
    const existing = ghosts.get(id)
    if (existing) return existing
    const ghost = new T.Group(), model = projectGhostModel(id)
    const outline = new T.LineLoop(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(36),3)),
      new T.LineBasicMaterial({toneMapped:false,transparent:true,opacity:.85,depthTest:false}))
    outline.frustumCulled=false
    outline.renderOrder=4; ghost.add(model,outline)
    if (id==='hold') {
      const steps=rock.steps.clone()
      steps.traverse(mesh=>{
        if (mesh instanceof T.Mesh) { mesh.material=ghostMaterial; mesh.castShadow=mesh.receiveShadow=false }
      })
      steps.visible=false
      ghost.add(steps)
    }
    group.add(ghost); ghosts.set(id,ghost)
    return ghost
  }
  const buildingComplete = (id:CampProject) => id==='cottage' ? occupiedHouses().length===householdNames.length : hasProject(id)
  function buildingLock(id:CampProject) {
    if (study || activeWatch()) return 'Build between watches.'
    const {name,price} = campProjects[id]
    if (buildingComplete(id))
      return id==='cottage'?'Both cottages are built.':`${name} already built.`
    if (id==='hall' && shelterStage!=='rough') return 'Raise a rough hall from the main tent first.'
    if (id==='stores' && shelterStage!=='hall') return 'Needs the timber hall.'
    if (id==='lookout' && !timber.raised) return 'Needs the bank and palisade.'
    if (id==='mason' && !hasProject('yard')) return 'Needs the work yard.'
    if (id==='guard-tent'||id==='garrison'||id==='barracks'||id==='range'||id==='stable'||id==='hold') {
      const issue = graphIssue(id)
      if (issue) return issue
    }
    if (gold < price) return `Earn ${price-gold} more gold at dawn.`
  }
  function crossesOrders(draft:Footprint) {
    return presentPeople().some(p => {
      const points = [p.model.position,...p.route.map(step=>step.at),p.goal]
      return draft.crosses(p.home,p.home,.36) || points.some((to,i)=>{
        const from = points[Math.max(0,i-1)]
        return Math.min(from.y,to.y)<.3 && draft.crosses(from,to,.36)
      })
    })
  }
  function fitsPlan(id:TimberPlan,propsHere:Footprint[]) {
    const corners = timberCorners(id)
    return propsHere.every(p=>p===shelfPlot || p.corners.every(point=>inside(corners,point)) &&
      planFootprints[id].every(span=>!overlaps(span.blocked,p) && !overlaps(span.stairAccess,p)))
  }
  function projectIssue(id:CampProject,at:ProjectSite) {
    const locked = buildingLock(id)
    if (locked) return locked
    if (shelterUpgrade(id)) return at.x!==commonSite.x || at.z!==commonSite.z ? 'Upgrade on the original main tent plot.' : undefined
    probe.position.set(at.x,0,at.z)
    probe.rotation.y=projectFacing(id,at)
    if (!Number.isFinite(probe.rotation.y)) return 'Choose a facing on the map.'
    const door=projectDoor(id,probe)
    const raised=onRaisedSite(id,at)
    const drafts = [...projectFootprints(id,probe),...(raised ? [stairFootprint(probe)] : [])]
    const corners=drafts.flatMap(draft=>draft.corners)
    const propsHere = present()
    const touches=(other:Footprint)=>drafts.some(draft=>overlaps(other,draft))
    if (![door,...corners].every(p=>onTerrace(p) && p.x >= -16)) return 'Keep the footprint and entrance on the open bluff.'
    if (propsHere.some(p=>(!raised || p!==shelfPlot) && touches(p))) return 'Leave room around the camp structures.'
    if (drafts.some(draft=>[tentDoor,cartPost].some(p=>draft.crosses(p,p,.44)))) return 'Keep the shared doorway and grain post clear.'
    if (raid.crossesApproach((a,b)=>drafts.some(draft=>draft.crosses(a,b,.55)))) return 'Keep the track and meadow crossing clear.'
    if (drafts.some(crossesOrders)) return 'Leave room for residents and their orders.'
    if (drafts.some(army.intersectsOrder)) return 'Move the soldiers and their orders clear of this site.'
    if (timber.plan && (![door,...corners].every(timber.inside) || timber.spans.some(span=>touches(span.blocked)))) return 'Keep the project and its door inside and clear of the future wall.'
    if (timber.spans.some(span=>touches(span.stairAccess))) return 'Leave this wall’s stair and landing clear.'
    if (!timber.plan && !planIds.some(plan=>fitsPlan(plan,[...propsHere,...drafts]) && inside(timberCorners(plan),door))) return 'Leave room inside a future fence line and clear of its stairs.'
    const entry = timber.gate && timber.approach(timber.gate)?.at(-1)
    if (entry && !groundRoute(entry,cartPost,[...terrainProps(),...drafts])) return 'Keep a clear route from the gate to the grain.'
    if (!groundRoute(tentDoor,door,[...propsHere,...drafts])) return 'Leave a clear way to the door.'

  }
  function previewProject(id:CampProject,at:ProjectSite,chosen=true) {
    const issue = projectIssue(id,at), ghost = projectGhost(id)
    ghost.visible = true
    ghost.children[0].visible = chosen
    ghost.position.set(at.x,id==='hold' && onShelf(at) ? raisedRefuge.height : 0,at.z)
    ghost.rotation.y=projectFacing(id,at)
    if (id==='hold') {
      const steps=ghost.children[2]
      steps.visible=chosen && onShelf(at)
      if (steps.visible) steps.position.set(0,-raisedRefuge.height,stairShift(ghost.rotation.y))
    }
    if (shelterUpgrade(id)) {
      if (shelters[shelterStage].visible) dirty = true
      shelters[shelterStage].visible = false
    }
    const outline = ghost.children[1] as T.LineLoop<T.BufferGeometry,T.LineBasicMaterial>
    const border=outline.geometry.getAttribute('position')
    const {width:w,depth:d,shiftZ:z,shiftX:x}=campProjects[id]
    const raised=onRaisedSite(id,at)
    const {width,depth,shoulder,shoulderStart}=raisedBody
    for (const [i,[px,pz]] of (raised
      ? [[-shoulder,-depth],[shoulder,-depth],[shoulder,-shoulderStart],[width,-shoulderStart],
        [width,shoulderStart],[shoulder,shoulderStart],[shoulder,depth],[-shoulder,depth],
        [-shoulder,shoulderStart],[-width,shoulderStart],[-width,-shoulderStart],[-shoulder,-shoulderStart]]
      : [[x-w,z-d],[x+w,z-d],[x+w,z+d],[x-w,z+d]]).entries()) border.setXYZ(i,px,.06,pz)
    outline.geometry.setDrawRange(0,raised?12:4)
    border.needsUpdate=true
    const color = issue ? 0xf29a7d : 0xa6e7d4
    ghostMaterial.color.setHex(color); outline.material.color.setHex(color)
    entryGuide.visible=false
    if (chosen && !shelterUpgrade(id) && Number.isFinite(ghost.rotation.y)) placeEntryGuide(id,ghost,color)
    return issue
  }
  function projectSites(id:CampProject, limit=7, reserved:Point[]=[]):ProjectSite[] {
    const preferred=id==='cottage' && hasProject('cottage') ? {x:-6,z:-8} : campProjects[id].preferred
    const gate=timber.gate && timber.approach(timber.gate)
    const gateSites:ProjectSite[]=[]
    if (id==='garrison' && gate) {
      const inside=gate.at(-1)!, outward=gate.at(-2)!.clone().sub(inside).normalize()
      const inwardYaw=placementYaw(Math.atan2(-outward.x,-outward.z))
      for (const depth of [1.28,2.55,3.36]) for (const side of [-2.8,2.8,-4.05,4.05]) {
        gateSites.push({x:inside.x-outward.x*depth+outward.z*side,
          z:inside.z-outward.z*depth-outward.x*side,yaw:inwardYaw})
      }
    }
    const options = [...gateSites,preferred,
      ...(id==='hold' ? [...(shelf.parent===group ? [raisedRefuge] : []),{x:-10,z:4.5}] : []),
      ...(id==='lookout' ? [{x:5.2,z:-6.55},{x:3.3,z:6.6},{x:-6.5,z:7.2}] : []),
      {x:-6,z:-3},{x:-6,z:-8},{x:3,z:-8},{x:-10,z:-5},{x:-9.5,z:3.5},{x:-6,z:7.25},{x:2.5,z:6.5},{x:6.5,z:-6.75},{x:7,z:3.5},
      ...[-11,-7,-3,1,5,9,13].flatMap(x=>[-10,-7,-3,1,5,9,12].map(z=>({x,z}))),
      {x:-10.5,z:4.25},{x:-11.25,z:4},{x:-9.75,z:5.5}]
    if (buildingLock(id)) return []
    const marked:ProjectSite[] = []
    const facings=[0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4,3*Math.PI/4,-3*Math.PI/4]
    const extra = (musterHalls.includes(id as MusterHall) || id==='guard-tent') && timber.plan
      ? Array.from({length:26},(_,x)=>Array.from({length:25},(_,z)=>({x:x-14.5,z:z-11.5}))).flat()
        .sort((a,b)=>Math.hypot(a.x-preferred.x,a.z-preferred.z)-Math.hypot(b.x-preferred.x,b.z-preferred.z))
      : []
    for (const at of [...options,...extra]) {
      if ([...reserved,...marked].some(p=>Math.hypot(p.x-at.x,p.z-at.z)<2.3)) continue
      const initial=projectFacing(id,at)
      const yaw=[initial,...facings.filter(heading=>heading!==initial)].find(yaw=>!projectIssue(id,{...at,yaw}))
      if (yaw===undefined) continue
      marked.push(yaw===initial?at:{...at,yaw})
      if (marked.length===limit) break
    }
    return marked
  }
  function markSites(id:CampProject) {
    buildMarks.clear()
    markedSites=projectSites(id)
    for (const [i,at] of markedSites.entries()) {
      const mark = new T.Mesh(markGeometry,markMaterial)
      mark.userData.target={kind:'plot',id:`site-${i}`}
      mark.position.set(at.x,id==='hold' && onShelf(at) ? raisedRefuge.height+.07 : .07,at.z); mark.renderOrder=3; buildMarks.add(mark)
    }
    return markedSites
  }
  function clearBuildPreview() {
    entryGuide.visible=false
    for (const ghost of ghosts.values()) ghost.visible = false
    if (!shelters[shelterStage].visible) dirty = true
    shelters[shelterStage].visible = true
    if (refugeGhost) { refugeGhost.visible = false; refugeGhost = undefined; dirty = true }
    holdForms[refugeStage].visible = true
    markedSites = []; buildMarks.clear(); timber.clearGuide()
  }
  function buyProject(id:CampProject,at:ProjectSite) {
    const issue = projectIssue(id,at)
    if (issue) return issue
    const incoming=id==='cottage' ? householdNames.find(name=>houses[name].parent!==group) : undefined
    const model=incoming ? houses[incoming] : projects[id]
    if (shelterUpgrade(id)) {
      shelters[shelterStage].removeFromParent(); common.add(model); shelterStage = id
    } else {
      place(model,at.x,at.z,projectFacing(id,at),incoming==='Tess'?'cottage-2':id)
      if (id==='lookout') {
        const x = campDeck.stairX*.46
        const lower = projectDoor(id,model)
        const upper = model.localToWorld(v(x,campDeck.height*2.03,campDeck.landingZ))
        const stairDepth = (campDeck.landingZ-campDeck.footZ)/2
        lookoutPost = {deck:{entry:lower,foot:lower,landing:upper,walkway:[]},point:model.localToWorld(v(0,upper.y,.05))}
        props.push(footprint(model,1.61,.84),footprint(model,.244,stairDepth,false,campDeck.footZ+stairDepth,x))
      } else if (id==='hold') {
        const raised = onShelf(at)
        const entry = projectDoor(id,model)
        const offset=raised?stairShift(model.rotation.y):0
        const foot = raised ? model.localToWorld(v(0,0,3.28+offset)) : entry
        const landing = model.localToWorld(v(0,raised?raisedRefuge.height:0,raised?Math.max(1.6,2.02+offset):1.55))
        model.position.y = landing.y
        refugeDeck = {entry,foot,landing,walkway:[]}
        if (raised) {
          rock.steps.position.set(0,-raisedRefuge.height,offset)
          model.add(rock.steps)
          props.push(stairFootprint(model))
        }
        props.push(...projectFootprints(id,model))
      } else props.push(...projectFootprints(id,model))
      if (incoming) people[incoming].home.copy(projectDoor(id,model))
    }
    const courses=id==='rough' ? [.14,1.62,2.7] : id==='hall' ? [.23,2.12,4.2] : [.24,1.56,2.65]
    finishedWork=[{root:model,courses}]
    gold -= campProjects[id].price; dirty = true
    clearBuildPreview()
  }

  function planIssue(id:TimberPlan) {
    if (study || activeWatch()) return 'Build between watches.'
    if (timber.plan) return 'The fence line is already set.'
    if (gold < timberPlans[id].cost) return `Earn ${timberPlans[id].cost-gold} more gold at dawn.`
    if (!fitsPlan(id,terrainProps())) return 'Choose a line with room for the camp and the wall stairs.'
    if (planFootprints[id].some(span=>crossesOrders(span.blocked))) return 'Move residents and their posts clear of this wall line.'
  }
  function buyPlan(id:TimberPlan) {
    const issue = planIssue(id)
    if (issue) return issue
    timber.buildFence(id)
    finishedWork=timber.spans.flatMap(({pivot},i)=>pivot.children.map(root=>({root,courses:[],railPosts:true,delay:i*.065})))
    gold -= timberPlans[id].cost; dirty = true; clearBuildPreview()
  }
  function raiseIssue() {
    if (study || activeWatch()) return 'Build between watches.'
    if (!timber.plan) return 'Choose a low fence line first.'
    if (timber.raised) return 'The palisade is already standing.'
    if (!hasProject('yard')) return 'Build a work yard to prepare structural timber.'
    if (gold<palisadePrice) return `Earn ${palisadePrice-gold} more gold at dawn.`
    if (presentPeople().some(p=>![p.model.position,p.home,p.goal].every(timber.inside))) return 'Bring residents and their posts inside through the track opening.'
    if (timber.spans.some(span=>crossesOrders(span.blocked) || army.intersectsOrder(span.blocked))) return 'Keep residents, soldiers and their orders clear of the fence line.'
  }
  function buyPalisade() {
    const issue = raiseIssue()
    if (issue) return issue
    timber.raise()
    finishedWork=timber.spans.map(({pivot},i)=>({root:pivot.children[0],courses:[.26,1.46,1.96],delay:i*.055}))
    gold -= palisadePrice; dirty = true; clearBuildPreview()
  }
  function gateIssue(id:TimberSpan) {
    if (activeWatch()) return 'Convert between watches.'
    const span = timber.spans.find(span=>span.id===id)
    if (!span || !timber.raised) return 'Raise the bank and palisade first.'
    if (timber.gate) return 'The yard already has a timber gate.'
    if (span.hit!==undefined) return 'Repair this span before converting it.'
    if (gold<gatePrice) return `Earn ${gatePrice-gold} more gold at dawn.`
    const entry = timber.approach(id)?.at(-1)
    if (entry && !groundRoute(entry,cartPost,terrainProps())) return 'The entrance needs a clear way into the yard.'
  }
  function buyGate(id:TimberSpan) {
    const issue = gateIssue(id)
    if (issue) return issue
    timber.convert(id)
    const root=timber.spans.find(span=>span.id===id)!.pivot.children[0]
    finishedWork=[{root,courses:[.26,1.38,2.35],area:{x:0,radius:2.2}}]
    raid.gatePlaced(); gold -= gatePrice; dirty = true; clearBuildPreview()
  }
  function stoneLock(project:Masonry) {
    if (study || activeWatch()) return 'Build between watches.'
    if (!hasProject('mason')) return 'Needs the mason’s yard.'
    if (project==='stonegate' && !timber.gate) return 'Needs a timber gate.'
    if (project==='stonewall' && !timber.raised) return 'Needs the bank and palisade.'
    const price = project==='stonegate' ? stoneGatePrice : stoneSpanPrice
    if (gold<price) return `Earn ${price-gold} more gold at dawn.`
  }
  function stoneIssue(project:Masonry,id:TimberSpan) {
    const lock = stoneLock(project)
    if (lock) return lock
    const span = timber.spans.find(span=>span.id===id)
    if (!span?.deck) return 'Choose one of the existing palisade spans.'
    if (project==='stonegate' && id!==timber.gate) return 'Choose the existing gate.'
    if (project==='stonegate' ? timber.stoneGate : span.stone) return 'This piece is already built in stone.'
    if (span.hit!==undefined) return 'Repair this span before rebuilding it.'
    if (presentPeople().some(p=>p.route.length &&
      (p.deck===span.deck || p.post===span.deck || p.route.some(step=>step.deck===span.deck)))) {
      return 'Wait for residents to finish using these stairs.'
    }
    if (!span.stone && !(id===timber.gate && timber.stoneGate) && crossesOrders(span.stairAccess)) {
      return 'Move residents clear of the new stair.'
    }
    const entry = timber.stoneEntry(id)
    if (!entry || !groundRoute(tentDoor,entry,present())) return 'Leave room to reach the new stair.'
  }
  function buyStone(project:Masonry,id:TimberSpan) {
    const issue = stoneIssue(project,id)
    if (issue) return issue
    const deck = timber.post(id)!.deck
    timber.buildStone(project,id)
    const root=timber.spans.find(span=>span.id===id)!.pivot.children[0]
    finishedWork=[{root,courses:[.26,1.27,2.35],area:project==='stonegate'?{x:0,radius:2.65}:undefined}]
    for (const p of presentPeople()) {
      if (p.deck===deck) p.model.position.y = deck.landing.y
      if (p.post===deck) p.goal.y = deck.landing.y
    }
    gold -= project==='stonegate' ? stoneGatePrice : stoneSpanPrice
    dirty = true; clearBuildPreview()
  }
  function buyRepair(id:TimberSpan) {
    if (activeWatch()) return 'Repair between watches.'
    const span=timber.spans.find(span=>span.id===id)
    if (span?.hit===undefined) return 'That span is sound.'
    const x=span.hit
    if (gold<repairPrice) return 'Earn 1 gold to buy a repair.'
    const passage = timber.gatePassage
    if (id===timber.gate && timber.forcedOpen && passage && crossesOrders(passage)) return 'Clear the opening before restoring the barred leaves.'
    timber.repair(id)
    finishedWork=[{root:span.pivot.children[0],courses:[.34,1.35,1.96],area:{x,radius:1.15}}]
    gold -= repairPrice; dirty = true
  }
  function toggleGate() {
    if (activeWatch()) return 'Set the gate before starting the watch.'
    const full = timber.gatePassage
    if (!full) return 'There is no gate yet.'
    if (timber.spans.some(span=>span.id===timber.gate && span.hit!==undefined)) return 'Repair the gate before moving its leaves.'
    if (timber.open && crossesOrders(full)) return 'Clear the opening before barring the gate.'
    timber.setGateOpen(!timber.open); dirty = true
  }
  function refugeIssue(work:RefugeWork) {
    if (study || activeWatch()) return 'Build between watches.'
    if (work==='ready' ? supplies : refugeStage!=='hold') return work==='ready' ? 'The refuge is fitted out.' : 'The strongpoint has already been converted.'
    const need = graphIssue(work)
    if (need) return need
    if (work==='shell' && !onShelf(hold.position)) return 'The Shell keep needs enough room on the raised shelf.'
    const price = refugeWorks[work].price
    if (gold<price) return `Earn ${price-gold} more gold at dawn.`
  }
  const refugePreviews = new Map<RefugeWork,T.Group>()
  function applyArt(art:CampArt) {
    const replace = (key:string, model:T.Group, keep?:T.Object3D[])=>{
      const asset = art.get(key)
      if (asset) replaceCampArt(model,asset,keep)
    }
    replace('MainTent',shelters.tent); replace('RedTent',redTent)
    replace('Rough',shelters.rough); replace('Hall',shelters.hall)
    replace('Cottage',cottage); replace('Cottage',secondCottage)
    replace('Yard',projects.yard); replace('Stores',stores,stores.sacks); replace('Mason',projects.mason)
    replace('Hold',holdForms.hold); replace('Tower',holdForms.tower); replace('Shell',holdForms.shell)
    replace('Hearth',hearth); replace('TimberLoad',logs); replace('Shelf',rock)
    replace('Watch',watch); replace('Watch',platform)
    replace('Cart',raid.cart,raid.cart.sacks.filter(sack=>sack.parent===raid.cart))

    const ghostKeys:Partial<Record<CampProject,string>> = {cottage:'Cottage',rough:'Rough',hall:'Hall',yard:'Yard',stores:'Stores',lookout:'Watch',mason:'Mason',hold:'Hold'}
    for (const [id,ghost] of ghosts) {
      const key=ghostKeys[id]
      if (!key || !art.has(key)) continue
      const [old,...guides] = ghost.children
      const model = projectGhostModel(id)
      model.visible = old.visible
      ghost.clear().add(model,...guides)
    }
    for (const [id,ghost] of refugePreviews) {
      const key = id==='tower' ? 'Tower' : id==='shell' ? 'Shell' : undefined
      const asset = key && art.get(key)
      if (!asset) continue
      replaceCampArt(ghost,asset)
      ghost.traverse(mesh=>{
        if (mesh instanceof T.Mesh) { mesh.material=ghostMaterial; mesh.castShadow=mesh.receiveShadow=false }
      })
    }
    for (const {id,model} of Object.values(people)) {
      const figure = art.get(id)
      if (!figure) continue
      const [body,left,right] = ['Body','LegL','LegR'].map(part=>figure.children.find(child=>child.name===`${id}__${part}`))
      if (!body || !left || !right) continue
      const legs = [left,right].map((part,i)=>{
        const joint = new T.Group(), leg = part.clone()
        joint.position.y = .64; leg.position.y -= joint.position.y
        joint.rotation.x = model.userData.legs[i].rotation.x
        joint.add(leg)
        return joint
      })
      model.clear().add(body.clone(),...legs)
      model.userData.legs = legs
    }
    timber.useArt(art)
    approaches?.useArt(art)
  }
  function previewRefuge(work:RefugeWork) {
    clearBuildPreview()
    const issue = refugeIssue(work)
    if (issue) return issue
    let ghost = refugePreviews.get(work)
    if (!ghost) {
      ghost = work==='ready' ? protectedSupplies(refugeStage==='shell') : holdForms[work].clone()
      if (work==='shell') ghost.scale.x = .78
      ghost.traverse(mesh=>{
        if (mesh instanceof T.Mesh) { mesh.material=ghostMaterial; mesh.castShadow=mesh.receiveShadow=false }
      })
      hold.add(ghost); refugePreviews.set(work,ghost)
    }
    ghostMaterial.color.setHex(0xa6e7d4)
    refugeGhost = ghost; ghost.visible = true
    if (work!=='ready') holdForms[refugeStage].visible = false
    dirty = true
  }
  function buyRefuge(work:RefugeWork) {
    const issue = refugeIssue(work)
    if (issue) return issue
    clearBuildPreview()
    if (work==='ready') {
      supplies = protectedSupplies(refugeStage==='shell')
      if (reserve) { reserve--; protectedReserve = 1 }
      stores.sacks.forEach((sack,i)=>sack.visible=i<reserve)
      supplies.sack.visible = !!protectedReserve
      hold.add(supplies)
      finishedWork=[{root:supplies,courses:[.09,.55,1.2]}]
    } else {
      holdForms[refugeStage].removeFromParent()
      if (work==='shell') holdForms.shell.scale.x = .78
      refugeStage = work; hold.add(holdForms[work])
      finishedWork=[{root:holdForms[work],courses:[.3,1.84,3.1]}]
    }
    gold -= refugeWorks[work].price; dirty = true
  }
  const occupiedGoal = (id:Camper,spot:T.Vector3) =>
    presentPeople().some(p=>p.id!==id && p.goal.distanceToSquared(spot)<.48)

  function planWalk(id: Camper, goal: T.Vector3, station: string, toDeck?:WalkDeck, start?:Step) {
    const p = people[id], from = start?.at ?? p.model.position, deck = start ? start.deck : p.deck
    const fromDeck = from.y > .001 || deck===refugeDeck ? deck : undefined
    if (!p.model.parent) return false
    if (station !== 'shelter' && occupiedGoal(id,goal)) {
      if (station !== 'home' && station !== 'yard') return false
      // A posted lookout can occupy a home or workshop door while the resident is away.
      const nearby = Array.from({length:8}, (_,i) => v(goal.x + Math.cos(i*Math.PI/4), 0, goal.z + Math.sin(i*Math.PI/4)))
        .find(spot => !occupiedGoal(id,spot) && groundRoute(fromDeck?.entry ?? from,spot,present()))
      if (!nearby) return false
      goal = nearby
    }
    const floor = !!fromDeck && from.y >= fromDeck.landing.y-.001
    const steps:Step[] = []
    const add = (at:T.Vector3,deck?:WalkDeck) => steps.push({at,deck})
    if (toDeck && fromDeck===toDeck) {
      if (floor) { if (toDeck.align) add(toDeck.align(from),toDeck) }
      else {
        add(toDeck.landing,toDeck)
        for (const point of toDeck.walkway) add(point,toDeck)
      }
    } else {
      const viaGround = groundRoute(fromDeck?.entry ?? from,toDeck?.entry ?? goal,present())
      if (!viaGround) return false
      if (fromDeck) {
        if (floor) {
          if (fromDeck.align) add(fromDeck.align(from),fromDeck)
          for (const point of [...fromDeck.walkway].reverse()) add(point,fromDeck)
          add(fromDeck.landing,fromDeck)
        }
        add(fromDeck.foot); add(fromDeck.entry)
      }
      for (const point of viaGround) add(point)
      if (toDeck) {
        add(toDeck.foot); add(toDeck.landing,toDeck)
        for (const point of toDeck.walkway) add(point,toDeck)
      }
    }
    if (toDeck?.align) add(toDeck.align(goal),toDeck)
    if (toDeck) add(goal,toDeck)
    return {steps,post:toDeck,goal,station}
  }
  function startWalk(id:Camper, plan:ReturnType<typeof planWalk>|undefined) {
    if (!plan) return false
    const p = people[id]
    p.route = plan.steps; p.post = plan.post
    p.goal = plan.goal; p.station = plan.station; p.model.visible = true; dirty = true
    return true
  }
  function walk(id:Camper, goal:T.Vector3, station:string, deck?:WalkDeck) {
    return startWalk(id,planWalk(id,goal,station,deck))
  }
  function planOrder(id: Camper, where: Destination, start?:Step) {
    if (where==='watch' && built!=='watch' || where==='yard' && (!hasProject('yard') || role(id)!=='Villager')) return
    const p = people[id], isHome = where === 'home', shelter = isHome && role(id) === 'Villager' && activeWatch()
    const wall = typeof where==='object' && 'kind' in where ? where : undefined
    if (wall) {
      for (const offset of [0,-1,1,-2,2,-3,3,-4,4]) {
        const post=timber.post(wall.id,wall.at,offset)
        if (!post) return
        if (!occupiedGoal(id,post.point)) return planWalk(id,post.point,'wall',post.deck,start)
      }
      return
    }
    const refugeSlot = Object.keys(people).indexOf(id)
    const raised = where==='gate' ? timber.gatePost : where==='lookout' ? lookoutPost
      : where==='watch' ? {deck:studyDeck,point:atWatch} : where==='refuge' && refugeDeck
        ? {deck:refugeDeck,point:hold.localToWorld(v(refugeSlot%2 ? .46 : -.46,0,refugeSlot<2 ? .68 : refugeSlot<4 ? -.28 : -1.17))}
        : undefined
    if ((where==='gate' || where==='watch' || where==='lookout' || where==='refuge') && !raised) return
    const goal = raised?.point ?? (typeof where==='object' && 'x' in where ? v(where.x,0,where.z) : where==='cart' ? cartPost : where==='yard' ? projectDoor('yard',projects.yard) : shelter ? shelterDoor(id) : p.home)
    const station = shelter ? 'shelter' : typeof where==='string' ? where : 'ground'
    return planWalk(id,goal,station,raised?.deck,start)
  }
  const yardCapacity = () => shelterStage==='hall' ? 2 : 1
  const assignedCrew = () => settlers().filter(p=>p.assigned && p.station==='yard')
  const freeYardSlot = (booked:ReturnType<typeof assignedCrew>) =>
    Array.from({length:yardCapacity()},(_,i)=>i).find(i=>!booked.some(worker=>worker.yardSlot===i))
  function yardWalk(id:Camper,slot:number) {
    if (!hasProject('yard') || role(id)!=='Villager') return
    if (slot===0) return planOrder(id,'yard')
    const {doorX,doorZ}=campProjects.yard
    for (const [x,z] of [[-1.28,.16],[1.28,.16],[0,1.35]]) {
      const spot=projects.yard.localToWorld(v(doorX+x,0,doorZ+z))
      const plan=planWalk(id,spot,'yard')
      if (plan) return plan
    }
  }
  function order(id:Camper, where:Destination) {
    const person=people[id]
    if (where==='yard') {
      const booked=assignedCrew()
      const slot=booked.includes(person) ? person.yardSlot : freeYardSlot(booked)
      if (slot===undefined || !startWalk(id,yardWalk(id,slot))) return false
      person.yardSlot=slot
      // An explicit booking replaces the default shift. Send its former worker away from the bench.
      const former=settlers().find(p=>p!==person && !p.assigned && p.station==='yard')
      if (former) {
        if (activeWatch()) walk(former.id,shelterDoor(former.id),'shelter')
        else walk(former.id,former.home,'home')
      }
    } else if (!startWalk(id,planOrder(id,where))) return false
    person.assigned = where!=='home' || !study && person.station==='shelter'
    lastOrdered = person.assigned ? id : undefined
    return true
  }
  function build(choice: CampBuild) {
    if (!study || built || activeWatch()) return false
    built = choice; logs.removeFromParent(); dirty = true
    if (choice === 'cottage') { redTent.removeFromParent(); group.add(cottage, people.Rowan.model) }
    else { group.add(watch); order('Maud','watch') }
    return true
  }
  function restart() {
    construction.clear(); finishedWork=[]
    if (!study) return
    built = undefined; dirty = true
    raid.reset(); selected = lastOrdered = undefined
    group.remove(cottage, watch, people.Rowan.model); group.add(logs, redTent)
    for (const p of Object.values(people)) {
      p.route=[]; p.deck=p.post=undefined; p.goal=p.home; p.assigned=false; p.station='home'; p.model.visible=true; p.model.position.copy(p.home); p.model.rotation.y = .55
      for (const leg of p.model.userData.legs) leg.rotation.x = 0
    }
  }
  const upcomingDawn = () => raid.night+Number(raid.phase==='finished')
  function workIncome(night:number,settling=false):Income {
    const available=(id:Camper)=>restUntil.get(id)!==night
    const booked=assignedCrew()
    const yard=booked.filter(p=>available(p.id) && (!settling || !p.route.length)).map(p=>p.id)
    if (hasProject('yard') && !booked.length) {
      const auto=settlers().find(p=>(p.id==='Nell'||p.id==='Bram') && !p.assigned && available(p.id) && yardWalk(p.id,0))
      if (auto) yard.push(auto.id)
    }
    const cottages=occupiedHouses().filter(id=>people[id].model.parent===group && !people[id].assigned && available(id) && !yard.includes(id))
    const day=settling || raid.phase!=='finished' ? raid.day : raid.nextDay
    return {camp:dawnIncome,yard,cottages,...(day ? {supplies:daySupplies} : {})}
  }
  function setYardTools() {
    if (!hasProject('yard')) return
    const working=settlers().filter(p=>p.station==='yard' && !p.route.length && restUntil.get(p.id)!==upcomingDawn())
    let newWear=false
    for (const [slot,tool] of yardTools.entries()) {
      const person=working.find(p=>p.yardSlot===slot)
      tool.visible=!!person
      if (person) {
        tool.position.copy(person.goal)
        tool.rotation.y=projects.yard.rotation.y+Math.PI
        const {x,z} = person.goal
        const worn = wornWorkSpots.get(slot)
        if (surfaces && (worn?.x!==x || worn.z!==z)) {
          wornWorkSpots.set(slot,{x,z})
          newWear=true
        }
      }
    }
    if (newWear) dressYard()
  }
  function secondYardJob(preferred?:Camper) {
    if (!hasProject('yard') || yardCapacity()!==2) return
    const booked=assignedCrew()
    const expected=workIncome(upcomingDawn())
    const regular=booked.length===0 ? expected.yard[0] : undefined
    const first=regular ? yardWalk(regular,0) || undefined : undefined
    if (booked.length!==1 && !first) return
    const slot=regular ? 1 : freeYardSlot(booked)
    if (slot===undefined) return
    const candidates=settlers().filter(p=>!booked.includes(p) && p.id!==regular &&
      restUntil.get(p.id)!==upcomingDawn() && (!p.assigned || !['shelter','refuge'].includes(p.station)))
    candidates.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred) ||
      Number(a.assigned)-Number(b.assigned) || Number(!!house(a.id))-Number(!!house(b.id)))
    for (const worker of candidates) {
      const walk=yardWalk(worker.id,slot)
      if (!walk || first && first.goal.distanceToSquared(walk.goal)<.48) continue
      const cottage=expected.cottages.find(id=>id===worker.id)
      const post=worker.assigned ? worker.station : undefined
      return {id:worker.id,cottage,post,walk,slot,regular,first}
    }
  }
  function fillSecondYardJob(id:Camper) {
    const job=secondYardJob(id)
    if (!job || job.id!==id) return false
    if (job.regular && job.first) {
      startWalk(job.regular,job.first)
      people[job.regular].yardSlot=0
      people[job.regular].assigned=true
    }
    startWalk(id,job.walk)
    people[id].yardSlot=job.slot
    people[id].assigned=true
    lastOrdered=id
    return true
  }
  function workAtCottage(id:Household) {
    const {home}=people[id]
    const offset=v(.82,0,.33).applyAxisAngle(T.Object3D.DEFAULT_UP,houses[id].rotation.y)
    return walk(id,home.clone().add(offset),'cottage-work') || walk(id,home,'cottage-work')
  }
  function state(id: Camper) {
    const p = people[id]
    const seconds = p.route.reduce((total,step,i)=>total+step.at.distanceTo(p.route[i-1]?.at ?? p.model.position),0)/pace
    return {station:p.station, span:p.post?.span, moving:!!p.route.length, seconds, goal:p.goal, visible:p.model.visible,
      assigned:p.assigned, resting:restUntil.get(id)===upcomingDawn(), house:house(id)?.userData.target?.id,
      shelter:p.station==='shelter' ? shelter(id) : p.station==='refuge' && !p.model.visible ? refugeStage : undefined}
  }
  const musterSite = (hall:MusterHall,atTent=false) =>
    hall==='garrison' && (atTent || !hasProject('garrison')) ? 'guard-tent' : hall
  function recruitIssue(hall:MusterHall,atTent=false) {
    const id=musterSite(hall,atTent)
    if (!hasProject(id)) return `Build the ${campProjects[id].name} first.`
    if (study || activeWatch()) return 'Recruit between watches.'
    const order=army.quote(hall)
    if (!order.count) return 'This roster is full.'
    if (gold<order.price) return `Earn ${order.price-gold} more gold ${raid.day || raid.nextDay ? 'after battle' : 'at dawn'}.`
  }
  function recruit(hall:MusterHall,atTent=false) {
    const issue=recruitIssue(hall,atTent)
    if (issue) return issue
    const id=musterSite(hall,atTent)
    const {price}=army.quote(hall), result=army.recruit(hall,projectDoor(id,projects[id]))
    if (result) return result
    gold-=price; dirty=true
  }
  function nextWatch() {
    if (study || !raid.nextNight()) return false
    arrivals = []; income = undefined; restored = banked = 0; firstSight = undefined
    shelteredLast = []; rattled = []; protectedUsed = outerLost = 0
    dirty = true
    return true
  }
  function beginWatch() {
    if (!raid.begin(study)) return false
    firstSight = undefined
    for (const p of settlers()) if (!p.assigned) walk(p.id,shelterDoor(p.id),'shelter')
    dirty = true
    return true
  }
  function startNightWatch() {
    if (raid.phase==='finished') {
      if (raid.nextDay || !nextWatch()) return false
    }
    return !raid.firstLight && beginWatch()
  }
  const sightGeometry = new T.BufferGeometry(), sightSteps = 48
  const sightPositions = new T.Float32BufferAttribute(new Float32Array((sightSteps+1)*3),3)
  sightGeometry.setAttribute('position',sightPositions)
  sightGeometry.setIndex(Array.from({length:sightSteps},(_,i)=>[0,i+1,(i+1)%sightSteps+1]).flat())
  const sightMesh = new T.Mesh(sightGeometry,new T.MeshBasicMaterial({color:0xa6e7d4,side:T.DoubleSide,opacity:.12,transparent:true,depthWrite:false,toneMapped:false}))
  sightMesh.name='Resident sight range'
  sightMesh.visible=false; sightMesh.frustumCulled=false; sightMesh.renderOrder=1; group.add(sightMesh)
  const sightRays = (at:T.Vector3,deck?:WalkDeck) => [
    ...terrainProps().filter(b=>b.opaque),
    ...timber.obstacles.filter(w=>w.footprint.opaque && (w.id!==deck?.span || !deck || at.y<deck.landing.y-.05)).map(w=>w.footprint),
  ]
  const range = (at:T.Vector3) => 7+2.9*at.y
  const clearSight = (at:T.Vector3,point:T.Vector3,blockers:Footprint[]) => !blockers.some(b=>b.crosses(at,point,-.15))
  function sees(at:T.Vector3,point:T.Vector3,blockers:Footprint[]) {
    return at.distanceToSquared(point)<=range(at)**2 && clearSight(at,point,blockers)
  }
  function drawSight(at:T.Vector3,blockers:Footprint[]) {
    const reach = Math.sqrt(range(at)**2-at.y**2)
    sightPositions.setXYZ(0,at.x,.045,at.z)
    for (let i=0; i<sightSteps; i++) {
      const angle = i/sightSteps*Math.PI*2, dx = Math.cos(angle)*reach, dz = Math.sin(angle)*reach
      const edge = {x:at.x+dx,z:at.z+dz}
      const fraction = blockers.reduce((limit,b)=>Math.min(limit,b.entry(at,edge,-.15) ?? 1),1)
      sightPositions.setXYZ(i+1,at.x+dx*fraction,.045,at.z+dz*fraction)
    }
    sightPositions.needsUpdate = true
  }
  function markSight(id?:Camper,where?:Point|WallOrder|'gate'|'lookout',gatePreview?:TimberSpan) {
    if (authored) return
    const p = id && people[id]
    const raised = gatePreview ? timber.gatePostAt(gatePreview) : where==='gate' ? timber.gatePost : where==='lookout'
      ? lookoutPost : typeof where==='object' && 'kind' in where ? timber.post(where.id,where.at) : undefined
    const ground = typeof where==='object' && 'x' in where ? where : undefined
    const at = raised?.point ?? (ground ? v(ground.x,0,ground.z) : !where ? p?.goal : undefined)
    sightMesh.visible = !!at && (!!gatePreview || !!p && (p.model.visible || !!where)) && !study &&
      (!ground || onTerrace(ground) && !present().some(shape=>shape.crosses(ground,ground,.19)))
    if (!sightMesh.visible || !at) return
    const blockers = sightRays(at,raised?.deck ?? (!where ? p?.post : undefined))
    drawSight(at,blockers)
    const gateSight = gatePreview ?? (where==='gate' ? timber.gate : undefined)
    const marks = gateSight ? timber.approach(gateSight)?.slice(1,3) ?? [] : raid.marks
    return marks.length ? marks.some(marker=>sees(at,marker,blockers)) : undefined
  }
  const sightOrigin = new T.Vector3()
  let sightDeck:WalkDeck|undefined
  function updateSight(p:ReturnType<typeof camper>|undefined,changed:boolean) {
    if (!p?.model.visible) { sightMesh.visible=false; return }
    const position=p.model.position
    if (changed || !sightMesh.visible || !sightOrigin.equals(position) || sightDeck!==p.deck) {
      drawSight(position,sightRays(position,p.deck))
      sightOrigin.copy(position); sightDeck=p.deck
    }
    sightMesh.visible=true
  }
  function observer(point: T.Vector3): Camper | undefined {
    for (const p of Object.values(people)) {
      if (p.model.parent && p.model.visible && sees(p.model.position,point,sightRays(p.model.position,p.deck))) {
        p.model.rotation.y = Math.atan2(point.x-p.model.position.x,point.z-p.model.position.z)
        return p.id
      }
    }
  }
  const staffed = () => presentPeople().find(p=>p.station==='lookout' && !p.route.length)?.id
  const warningOrder = (guard=false):WallOrder | undefined => {
    const id = guard ? raid.guardWarning() : raid.warning
    return id ? {kind:'wall',id,at:raid.target?.at} : undefined
  }
  function nightGuardPost() {
    const warning=warningOrder(true)
    if (!warning || !army.selectedTroops.some(troop=>troop.role==='Guard')) return
    const span=timber.raised?warning.id:undefined
    const sentry=(guard:{at:T.Vector3;deck?:WalkDeck;range:number;travel:number})=>{
      const blockers=sightRays(guard.at,guard.deck)
      return {travel:guard.travel,sees:(point:T.Vector3)=>
        Math.hypot(point.x-guard.at.x,point.z-guard.at.z)<=guard.range && sees(guard.at,point,blockers)}
    }
    const post=army.planGuardPost(span && warning.at ? warning.at : guardGrainPost,span,
      guard=>raid.guardDeadline([sentry(guard)])>0)
    if (post.ordered) return {warning,span,status:post.covering?'covering' as const:'posted' as const,seconds:0}
    if (!post.posts.length) return {warning,span,status:'unreachable' as const,seconds:0}
    const seconds=raid.guardDeadline(post.posts.map(sentry))
    return {warning,span,status:seconds>0?'ready' as const:'late' as const,seconds,send:post.send}
  }
  function orderNightGuards() {
    const post=nightGuardPost()
    if (post?.status!=='ready' || !('send' in post)) return
    const {span,warning}=post
    const soldiers=post.send()
    const resident=selected
    const joined=!!resident && order(resident,span?warning:'cart')
    return {soldiers,span,resident,joined}
  }
  function orderGrainGuards() {
    if (study || activeWatch()) return 0
    const post=army.planGuardPost(guardGrainPost)
    return post.ordered ? 0 : post.send()
  }
  function predictIntercept(id:Camper, where?:Destination, wait=0) {
    if (study || !raid.warning || raid.response) return
    const p = people[id]
    if (!p.model.parent) return
    const at=p.model.position.clone()
    let deck=p.deck, index=0
    if (wait>0 && p.route.length) deck=travel(p.route,0,at,deck,wait*pace).deck
    const plan = where && planOrder(id,where,wait>0?{at,deck}:undefined)
    if (where && !plan || !where && !p.model.visible) return
    const steps = plan ? plan.steps : p.route
    let firstWhileMoving:boolean|undefined
    const forecast = raid.predictSight((point,step,elapsed)=>{
      if (elapsed<=wait) return
      const advance = travel(steps,index,at,deck,Math.min(step,elapsed-wait)*pace)
      index = advance.index; deck = advance.deck
      if (!sees(at,point,sightRays(at,deck))) return
      firstWhileMoving ??= index<steps.length
      return at
    },!raid.firstLight || id==='Maud')
    return forecast && {...forecast, moving:firstWhileMoving, alarmOnly:raid.firstLight && id!=='Maud'}
  }
  function interceptWindow(where:Destination) {
    const now=predictIntercept('Maud',where)
    if (!now?.canTurn) return {latest:0, now}
    // Keep only the first safe window. Passing a later gap in visibility is not a reason to wait.
    const delay=.75
    let safe=0, unsafe=delay
    for (;predictIntercept('Maud',where,unsafe)?.canTurn;unsafe+=delay) safe=unsafe
    for (let i=0;i<3;i++) {
      const mid=(safe+unsafe)/2
      if (predictIntercept('Maud',where,mid)?.canTurn) safe=mid
      else unsafe=mid
    }
    return {latest:safe,now}
  }
  function update(delta: number, onArrival?: () => void) {
    if (dirty) dressYard()
    let changed = construction.update(delta) || dirty; dirty = false
    if (pendingArt.size && !finishedWork.length && !construction.busy) {
      applyArt(pendingArt); pendingArt.clear(); changed = true
    }
    for (const p of Object.values(people)) {
      if (!p.route.length) continue
      const budget = reducedMotion && (raid.phase === 'ready' || raid.phase === 'finished') ? Infinity : delta*pace
      const walk = travel(p.route,0,p.model.position,p.deck,budget)
      p.route.splice(0,walk.index); p.deck = walk.deck; p.stride += walk.stride
      if (walk.facing!==undefined) p.model.rotation.y = walk.facing
      if (!p.route.length) {
        p.model.visible = p.station!=='shelter' && p.station!=='refuge'
        if (p.station==='yard') p.model.rotation.y=projects.yard.rotation.y+Math.PI
        onArrival?.()
      }
      const swing = reducedMotion || !p.route.length ? 0 : Math.sin(p.stride * 4.4) * .63
      const [left,right] = p.model.userData.legs
      left.rotation.x = swing; right.rotation.x = -swing; changed = true
    }
    const armyChanged=army.update(delta,activeWatch())
    if (activeWatch() && army.battle) {
      for (const p of presentPeople()) if (p.post?.span && army.damaged.includes(p.post.span)) {
        if (walk(p.id,p.home,'home')) p.assigned=false
      }
    }
    const before = raid.phase
    const guardSees = (at:T.Vector3,point:T.Vector3,deck?:WalkDeck) => sees(at,point,sightRays(at,deck))
    let guardAt:T.Vector3|undefined
    const active = raid.tick(delta,point=>{
      const guard=army.watchGuard(point,(at,deck)=>guardSees(at,point,deck))
      guardAt=guard?.at
      return guard ?? observer(point)
    },!!staffed(),(id,point)=>!!army.watchGuard(point,(at,deck)=>clearSight(at,point,sightRays(at,deck)),id))
    const challengeChanged=army.watchChallenge(raid.guardChallenge,delta)
    if (armyChanged || challengeChanged) army.draw()
    if (approaches) {
      if (!warned) {
        const trace=raid.warningTrace()
        if (trace) { approaches.showWarning(trace); warned=true }
      } else if (raid.phase!=='approach' || raid.yardExposed || raid.fenceCrossed) {
        approaches.showWarning(undefined); warned=false
      }
    }
    const refugeArrivals = () => presentPeople().filter(p=>p.station==='refuge' && !p.route.length && !p.model.visible).map(p=>p.id)
    if (before==='approach' && raid.phase==='withdraw' && raid.yardExposed && (raid.result==='stolen' || raid.result==='empty')) {
      shelteredLast = refugeArrivals()
      rattled = settlers().filter(p=>!shelteredLast.includes(p.id)).map(p=>p.id)
      for (const id of rattled) restUntil.set(id,raid.night+1)
      if (reserve) {
        reserve--; outerLost = 1
        stores.sacks.forEach((sack,i)=>sack.visible=i<reserve)
      }
    }
    if (raid.response && raid.response!=='Guard' && !firstSight) {
      const p = people[raid.response]
      firstSight = {id:p.id,at:p.model.position.clone(),moving:!!p.route.length}
    }
    if (raid.response==='Guard' && !firstSight && guardAt)
      firstSight = {id:'Guard',at:guardAt.clone(),moving:false}
    if (raid.phase === 'finished' && before !== 'finished') {
      if (timber.plan && !timber.raised && raid.target) lastFenceApproach=raid.target.id
      if (!raid.yardExposed || raid.result!=='stolen' && raid.result!=='empty') shelteredLast = refugeArrivals()
      // Settle before releasing shelter orders so the receipt matches the watch's work.
      if (!study) {
        income=workIncome(raid.night,true)
        if (army.reward) income.defence=army.reward
      }
      for (const p of presentPeople()) if (p.station==='refuge' || !study && p.station==='shelter' && p.assigned) {
        p.assigned = false; walk(p.id,p.home,'home')
      }
      for (const p of settlers()) if (!p.assigned) walk(p.id,p.home,'home')
      if (!study) {
        const workers = settlers().filter(p=>!p.assigned && restUntil.get(p.id)!==raid.night)
        const payment=income!
        const [auto]=payment.yard
        if (auto && !people[auto].assigned && startWalk(auto,yardWalk(auto,0))) people[auto].yardSlot=0
        for (const id of payment.cottages) workAtCottage(id)
        gold += earnings(payment)
        if (hasProject('stores')) {
          const swept = raid.yardExposed && (raid.result==='stolen'||raid.result==='empty')
          if (swept) {
            if (raid.taken && protectedReserve && shelteredLast.length && raid.restoreSack()) { protectedReserve--; protectedUsed = 1; restored = 1 }
          } else {
            if (raid.taken && reserve && raid.restoreSack()) { reserve--; restored = 1 }
            if (supplies && protectedReserve===0 && workers.length) { protectedReserve = 1; banked = 1 }
            else if (reserve<reserveCapacity && workers.length) { reserve++; banked = 1 }
          }
          stores.sacks.forEach((sack,i)=>sack.visible=i<reserve)
          if (supplies) supplies.sack.visible = !!protectedReserve
        }
        for (const id of occupiedHouses()) {
          const person=people[id]
          if (person.model.parent) continue
          const {home}=person
          const nearby = Array.from({length:8}, (_,i)=>v(home.x+Math.cos(i*Math.PI/4),0,home.z+Math.sin(i*Math.PI/4)))
          const spot = [home,...nearby].find(p=>groundRoute(tentDoor,p,present()) &&
            presentPeople().every(other=>other.model.position.distanceToSquared(p)>=.48 && other.goal.distanceToSquared(p)>=.48))
          if (spot) {
            person.model.position.copy(spot); person.goal=spot; group.add(person.model); arrivals.push(id)
            workAtCottage(id)
          }
        }
      }
    }
    setYardTools()
    const p = selected && people[selected]
    if (authored) updateSight(p || undefined,changed || armyChanged)
    const command = orderedResident()
    selectedRing.visible = !!p && p.model.visible; destinationRing.visible = destinationStake.visible = !!command
    if (command) {
      destinationRing.position.copy(command.goal).y += .07
      destinationStake.position.copy(command.goal).y += .44
      destinationAt.copy(command.goal).y += 1.15
    }
    const warning = warningOrder(!!army.selected)
    const warningPost = warning && (timber.warningPoint(warning.id,warning.at) ?? raid.target?.at.clone().setY(meadowY(raid.target.at.x,raid.target.at.z)))
    const warningWall=warning && timber.spans.find(s=>s.id===warning.id && s.deck)
    if (!authored) {
      warningRing.visible = !!warningPost
      warningSpan.visible=!!warningWall && !!warningPost
      warningRing.userData.target=warningRing.visible ? warningTarget : undefined
      warningSpan.userData.target=warningSpan.visible ? warningTarget : undefined
    }
    if (warningWall && warningPost) {
      warningSpan.position.set(warningWall.pivot.position.x,warningPost.y+.16,warningWall.pivot.position.z)
      warningSpan.rotation.y=warningWall.pivot.rotation.y
      warningSpan.scale.set(warningWall.len-.7,1,.16)
    }
    if (warningPost) {
      warningRing.position.copy(warningPost).y += .09
      warningHit.position.copy(warningRing.position)
      warningAt.copy(warningPost).y += 2.55
    }
    if (p) {
      selectedRing.position.copy(p.model.position).y += .055
      const home = shelter(p.id), hiddenHome = p.station==='refuge' ? hold.position : home==='cottage' ? house(p.id)!.position : common.position
      labelAt.copy(p.model.visible ? p.model.position : hiddenHome).y += p.model.visible ? (selected==='Maud' ? 2.55 : 2)
        : p.station==='refuge' ? refugeStage==='tower' ? 5.1 : 3.5 : home==='hall' ? 5.4 : 4.15
    }
    return changed || active || armyChanged
  }
  return {group, labelAt, destinationAt, warningAt, interceptAt, predictIntercept, interceptWindow,
    showWarningCue(actionable:boolean) {
      const warning=warningOrder(!!army.selected)
      warningHit.visible=!!warning && actionable
      warningRing.visible=!!warning
      warningSpan.visible=!!warning && timber.spans.some(span=>span.id===warning.id && span.deck)
      warningRing.material.opacity=actionable ? 1 : .32
    },
    army,recruit,recruitIssue,nightGuardPost,orderNightGuards,orderGrainGuards,
    useArt(art:CampArt) { if (!study) for (const [key,model] of art) pendingArt.set(key,model) },
    coversApproach:()=>people.Maud.assigned && !!predictIntercept('Maud')?.canTurn, build, restart, role, order, state, update, beginWatch, startNightWatch, nextWatch, previewProject, buyProject,
    buildingLock, buildingComplete, projectSites, markSites,
    playConstruction() {
      // Assembly saves the finished materials before replacing them with temporary render copies.
      timber.highlightSpan()
      for (const work of finishedWork) construction.start(work)
      finishedWork=[]
    },
    lockProjectSite(id:CampProject,at:ProjectSite) {
      buildMarks.clear()
      markedSites=[]
      return {...at,yaw:projectFacing(id,at)}
    }, clearBuildPreview, markSight, planIssue, buyPlan, gateIssue, buyGate, buyRepair, toggleGate,
    refugeIssue, previewRefuge, buyRefuge, onShelf,
    shelterAll() {
      return presentPeople().filter(p=>p.station!=='refuge' && order(p.id,'refuge')).map(p=>p.id)
    },
    shelterVillagers() {
      return settlers().filter(p=>p.station!=='refuge' && order(p.id,'refuge')).map(p=>p.id)
    },
    stoneLock, stoneIssue, buyStone, markStone(project:Masonry,id?:TimberSpan) {
      dirty = true
      return timber.previewStone(spanIds.filter(span=>!stoneIssue(project,span)),project,id,!!id && !stoneIssue(project,id))
    },
    lowFenceAt:timber.lowFenceAt,
    highlightSpan(id?:TimberSpan) {
      const span=timber.spans.find(span=>span.id===id)
      timber.highlightSpan(span?.pivot.children.some(construction.hasJob) ? undefined : id)
    },
    raiseIssue,buyPalisade,markRaise() { timber.markRaise(!raiseIssue()) },
    snapSite(at:Point) { return markedSites.find(p=>Math.hypot(at.x-p.x,at.z-p.z)<.64) ?? at },
    markPlans(selected?:TimberPlan) {
      const options = planIds.map(id=>({id,valid:!planIssue(id)})).filter(option=>option.valid || option.id===selected)
      timber.markPlans(options,selected)
    },
    pickPlan(at:Point) { return planIds.find(id=>planFootprints[id].some(span=>span.blocked.crosses(at,at,.55))) },
    markGateSpans(selected?:TimberSpan) { return timber.markSpans(spanIds.filter(id=>!gateIssue(id)),selected) },
    select(id?: Camper) {
      if (!id) { lastOrdered = orderedResident()?.id ?? lastOrdered; selected=undefined }
      else if (people[id].model.parent) selected=id
    }, get selected(){return selected},
    get warningOrder() { return warningOrder() },
    get firstSight() { return firstSight },
    get staffed() { return staffed() },
    get command() { return orderedResident()?.id },
    get residents() { return presentPeople().map(p=>p.id) },
    expectedIncome() { return workIncome(upcomingDawn()) },
    get yardJobs() { return yardCapacity() },
    get assignedYard() { return assignedCrew().map(p=>p.id) },
    secondYardJob(preferred?:Camper) {
      const job=secondYardJob(preferred)
      if (job) return {id:job.id,cottage:job.cottage,post:job.post}
    },
    fillSecondYardJob,
    get account() { return {gold, capacity:3+occupiedHouses().length, cottage:hasProject('cottage'), arrivals:[...arrivals], arrived:arrivals[0], income,
      stores:hasProject('stores'), reserve, restored, banked, lookout:hasProject('lookout')} },
    get completed() { return projectIds.filter(hasProject) },
    get castle() { return !study && !graphIssue('castle') },
    get refuge() {
      return {built:!!refugeDeck, at:hold.position, stage:refugeStage, raised:hold.position.y>0, shelf:shelf.parent===group,
        fitted:!!supplies, reserve:protectedReserve, used:protectedUsed, outerLost, shelteredLast, rattled,
        indoors:presentPeople().filter(p=>p.station==='refuge' && !p.model.visible).map(p=>p.id)}
    },
    get shelterStage() { return shelterStage },
    get yard() { return {lastFenceApproach,plan:timber.plan,raised:timber.raised,gate:timber.gate,open:timber.open,forcedOpen:timber.forcedOpen,stoneGate:timber.stoneGate,
      stone:timber.spans.filter(span=>span.stone).map(span=>span.id), damage:timber.spans.filter(span=>span.hit!==undefined).map(span=>span.id)} },
    get raid() { return raid as Pick<typeof raid, 'night' | 'day' | 'nextDay' | 'phase' | 'result' | 'witness' | 'sacks' | 'taken' | 'contact' | 'warning' |
      'siege' | 'target' | 'seconds' | 'fenceCrossed' | 'firstLight' | 'yardExposed' | 'yardSeconds' | 'yardRisk' | 'forced' | 'progress'> }, get built() { return built }}
}
