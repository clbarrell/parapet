import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { wall, wallJoint, tower, building, resident, gatePennant, campTent } from './architecture.ts'
import { createLandscape } from './landscape.ts'
import { createFortLife, poseDefender } from './fort-life.ts'
import { clearOfWalls, distance, endpoints, inside, lerp, plotOccupant, plotRadius, positions, resolvePost, samePost, towerHeight, towerYaw, wallFace, wallHeight, type Fort, type Person, type Point, type Post } from './model.ts'
import { campSite, courtyardObstacles, defenderHealth, defenderRange, gateMarketCost, gateMarketIncome, gateMarketPlot, keepPosts, routePosition, wallIntegrity, type DefenderShot, type Raider, type startDefence } from './defence.ts'
import { gapEdges, postInGap, walkingRoute } from './travel.ts'
import type { CampArt } from './camp-art.ts'

export type Target = { kind: 'corner' | 'wall' | 'plot' | 'person'; id: string } | { kind: 'post'; post: Post }
export type Mode = 'plan' | 'build' | 'people'
type Draft = { from: Point[]; to: Point; valid: boolean }
type TrialMarkers = {
  beginDrawing?: () => void
  closeCost?: number
  contacts: Point[]
  fallback: boolean
  damage: ReadonlyMap<string, number>
  damagePoints: ReadonlyMap<string, Point>
  defenderHP: ReadonlyMap<string, number>
  destinations: { post: Post; seconds: number }[]
  canOrder: boolean
  selection?: ReadonlySet<string>
  repairGold?: number
  market?: { affordable: boolean }
  expand?: boolean
}
type Move = { person: Person; post: Post; path: T.CurvePath<T.Vector3>; departure: number; arrival: number }
type Travel = { moves: ReadonlyMap<string, Move>; elapsed: number; civilians: number; phase: 'prep' | 'live' | 'result'; gaps: ReadonlyMap<string, Point>; shelterDrill: boolean }
const gold = 0xecc981, cream = 0xffedbc, teal = 0x8ee5d6

type CampBadge = {at:T.Vector3; element:HTMLElement}
type CampProjection = (at: T.Vector3) => {x:number; y:number; visible:boolean}
type CampScene = { group: T.Group; label?: CampBadge; markers?:CampBadge[]; authored?:boolean; readonly dusk: boolean; readonly firstLight: boolean; update(delta: number): boolean; hud?(project:CampProjection,width:number,height:number):void }

export function createScene(host: HTMLElement, mode: boolean | CampScene = false, commandInput = false) {
  const study = mode === true, camp = typeof mode === 'object' ? mode : undefined
  const authored = !!camp?.authored
  const scene = new T.Scene()
  const background = new T.Color(authored ? 0xaab6a5 : 0xa9b8a3)
  scene.background = background
  scene.fog = new T.Fog(authored ? 0xaebdb0 : 0xb4c8bb, authored ? 70 : 84, 152)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 220)
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  // Filter the sun map when casters move, rather than at every lit pixel every frame.
  renderer.shadowMap.type = T.VSMShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of the fort at Alder Bend')
  host.append(renderer.domElement)

  const dayFill = authored ? 1.38 : 1.58
  const sky = new T.HemisphereLight(authored ? 0xdfebfb : 0xd8e9ff, authored ? 0xc4a67d : 0xbfa58d, dayFill)
  scene.add(sky)
  const firelight = camp && new T.PointLight(0xffa34d, 0, 12, 1.4)
  if (firelight) { firelight.position.set(-.5, 1.15, .65); scene.add(firelight) }
  const dayKey = authored ? 3.1 : 3.05
  const sun = new T.DirectionalLight(authored ? 0xffdfad : 0xffe1b5, dayKey)
  sun.position.set(-27, 28, authored ? 23 : 17)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.blurSamples = 4
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 37, bottom: -37, near: 1, far: 95 })
  sun.shadow.bias = -0.00027
  sun.shadow.normalBias = 0.065
  scene.add(sun)
  const landscape = createLandscape(camp ? 'camp' : commandInput || study ? 'fort' : 'sandbox',authored)
  scene.add(landscape)
  const meadow = landscape.getObjectByName('Bluff-top meadows')!

  const structures = new T.Group(), guides = new T.Group(), previews = new T.Group()
  scene.add(structures, guides, previews)
  if (camp) structures.add(camp.group)
  let tent: T.Group | undefined
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = !!camp?.hud
  controls.enableDamping = true
  controls.dampingFactor = 0.14
  controls.minZoom = 0.68
  controls.maxZoom = 2.12
  controls.minPolarAngle = 0.48
  controls.maxPolarAngle = 0.99
  controls.rotateSpeed = 0.4
  controls.zoomSpeed = 0.6
  controls.mouseButtons = commandInput ? { LEFT: null, MIDDLE: T.MOUSE.ROTATE, RIGHT: null } : { LEFT: T.MOUSE.ROTATE, MIDDLE: camp?.hud ? T.MOUSE.PAN : T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE }
  const pan = new T.Vector2()
  const homeTarget = new T.Vector3(-1.9, 1, 1.7)
  const home = new T.Vector3(38, 46, 53).add(homeTarget)
  controls.target.copy(homeTarget)
  camera.position.copy(home)
  if (camp) {
    controls.target.set(0, 1, 1); camera.position.set(38, 47, 54)
    camera.zoom = host.clientWidth < 680 ? 1.76 : 1.4
  }
  controls.update()
  let cameraGoal: { zoom: number; position?: T.Vector3; target?: T.Vector3 } | undefined
  let manualCamera = false
  const cameraPointers = new Map<number, { x: number; y: number }>()
  renderer.domElement.addEventListener('pointerdown', event => {
    if (!combat) { cameraGoal = undefined; return }
    cameraPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
  })
  renderer.domElement.addEventListener('pointermove', event => {
    const start = cameraPointers.get(event.pointerId)
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 5) {
      cameraGoal = undefined
      manualCamera = true
      cameraPointers.delete(event.pointerId)
    }
  })
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    renderer.domElement.addEventListener(type, event => cameraPointers.delete(event.pointerId))
  }
  renderer.domElement.addEventListener('wheel', event => {
    event.preventDefault()
    event.stopImmediatePropagation()
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 300 : 1)
    zoom(Math.exp(-T.MathUtils.clamp(delta, -160, 160) * 0.00165))
  }, { capture: true, passive: false })

  function resize() {
    const { clientWidth: w, clientHeight: h } = host
    const span = Math.max(31.5, 37 / (w / h))
    Object.assign(camera, { left: -span * w / h / 2, right: span * w / h / 2, top: span / 2, bottom: -span / 2 })
    camera.updateProjectionMatrix()
    // Supersample small canvases. On large desktops, spend the pixels on motion
    // rather than exceeding a 1440×900 buffer; never downscale below CSS size.
    const ratio = Math.min(devicePixelRatio, 1.5, Math.max(1, Math.sqrt((1440 * 900) / (w * h))))
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
    renderer.setSize(w, h)
  }
  new ResizeObserver(resize).observe(host)
  resize()

  const groups = new Map<string, { signature: string; group: T.Group }>()
  const animated = new Map<string, T.Group>()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const arrivals = new Map<T.Group, number>()
  const earth = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1 })
  earth.shadowSide = T.BackSide // The flat dirt decal receives sun shadows but mustn't cast a solid silhouette.
  const flagstone = new T.MeshStandardMaterial({ roughness: 0.94 })
  const courtyard = new T.Group()
  scene.add(courtyard)
  let groundSignature = ''

  function dressCourtyard(fort: Fort) {
    const gates = fort.walls.filter(w => w.gate).map(w => ({ ...lerp(...endpoints(fort, w), 0.5), material: w.material }))
    const built = fort.plots.filter(p => p.kind).map(({ x, z }) => ({ x, z }))
    const signature = JSON.stringify([fort.enclosed, fort.corners.map(({ x, z }) => [x, z]), gates, built])
    if (groundSignature === signature) return
    groundSignature = signature
    for (const child of [...courtyard.children]) release(child)
    const center = { x: -0.6, z: 1.6 }
    const tracks = [...gates, ...built].map(point => [center, point] as const)
    const borders = fort.corners.map((c, i) => [c, fort.corners[(i + 1) % fort.corners.length]] as const)
    const geometry = new T.PlaneGeometry(36, 30, 100, 84).rotateX(-Math.PI / 2)
    const vertices = geometry.attributes.position
    const tones = new Float32Array(vertices.count * 4)
    const dark = new T.Color(0xa77d5b), light = new T.Color(0xd7b990), color = new T.Color()
    const segment = (p: Point, a: Point, b: Point) => {
      const dx = b.x - a.x, dz = b.z - a.z
      const t = T.MathUtils.clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
      return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t))
    }
    for (let i = 0; i < vertices.count; i++) {
      const p = { x: vertices.getX(i), z: vertices.getZ(i) }
      const grain = Math.sin(p.x * 127.1 + p.z * 311.7) * 43758.5453
      const fleck = (grain - Math.floor(grain)) * 0.43 + 0.27 + 0.15 * Math.sin(p.x * 0.67) * Math.cos(p.z * 1.1)
      const insideYard = inside(fort.corners, p)
      const track = Math.min(...tracks.map(([a, b]) => segment(p, a, b)))
      const nearHouse = Math.min(...built.map(b => distance(p, b)))
      const nearEdge = Math.min(...borders.map(([a, b]) => segment(p, a, b)))
      const fade = T.MathUtils.smoothstep(nearEdge, 0.35, 2.5 + fleck)
      const wear = Math.max(1 - T.MathUtils.smoothstep(track, 0.5, 1.9 + fleck), 1 - T.MathUtils.smoothstep(nearHouse, 1.55, 3.2 + fleck))
      const gate = Math.max(0, ...gates.map(g => 1 - T.MathUtils.smoothstep(distance(g, p), 0.4, 1.1)))
      const opacity = Math.max(gate * 0.88, insideYard ? fade * Math.max(wear * .97, (fort.enclosed ? .69 : .34) + fleck * .24) : 0)
      color.copy(dark).lerp(light, 0.2 + fleck * 0.8)
      tones.set([color.r, color.g, color.b, opacity], i * 4)
    }
    // The dirt wash fades out at the palisade; skip its invisible triangles on the bluff.
    const indices = geometry.index!.array, visible: number[] = []
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2]
      if (tones[a * 4 + 3] || tones[b * 4 + 3] || tones[c * 4 + 3]) visible.push(a, b, c)
    }
    geometry.setIndex(visible)
    geometry.setAttribute('color', new T.BufferAttribute(tones, 4))
    const ground = new T.Mesh(geometry, earth)
    ground.position.y = 0.027
    ground.receiveShadow = true
    courtyard.add(ground)

    // The entry paving follows the actual gates. Leave the courtyard open for
    // building and placement; everything here sits below the editor markers.
    const slabs: { x: number; z: number; angle: number; width: number; tone: number }[] = []
    for (const [i, gate] of gates.entries()) {
      const stone = gate.material === 'stone'
      const destination = i === 0 && stone ? built[0] ?? center : center
      const span = distance(gate, destination)
      if (span < 1) continue
      const angle = Math.atan2(gate.x - destination.x, gate.z - destination.z)
      const count = Math.ceil(Math.min(span * (stone ? 1 : 0.62), 15) / 0.36)
      for (let row = 0; row < count; row++) {
        const t = (row * 0.36 - 0.34) / span
        const at = lerp(gate, destination, t)
        const curve = 0.22 * Math.sin(t * Math.PI)
        const columns = stone ? row > 4 ? 5 : 4 : 3
        for (let col = 0; col < columns; col++) {
          const tone = Math.sin((1 + row * 11 + col * 3.7 + i * 43) * 17.17) * 0.5 + 0.5
          if (row > 2 && tone > (stone ? 0.98 : 0.72 - t * 0.46)) continue
          const across = (col - (columns - 1) / 2) * 0.41 + (row % 2 - 0.5) * 0.14 + curve
          const x = at.x + across * Math.cos(angle), z = at.z - across * Math.sin(angle)
          const p = { x, z }
          if ((t > 0.08 && !inside(fort.corners, p)) || built.some(b => distance(b, p) < 2.23) ||
              fort.walls.some(w => !w.gate && segment(p, ...endpoints(fort, w)) < 0.62)) continue
          slabs.push({ x, z, width: 0.35 + tone * 0.044, angle: angle + (tone - 0.5) * 0.17, tone })
        }
      }
    }
    if (slabs.length) {
      const paving = new T.InstancedMesh(new T.BoxGeometry(1, 0.047, 0.31), flagstone, slabs.length)
      const pose = new T.Object3D()
      const shade = new T.Color(0xa18a73), chalk = new T.Color(0xddc8a5)
      slabs.forEach((slab, i) => {
        pose.position.set(slab.x, 0.031 + slab.tone * 0.009, slab.z)
        pose.rotation.y = slab.angle
        pose.scale.x = slab.width
        pose.updateMatrix()
        paving.setMatrixAt(i, pose.matrix)
        paving.setColorAt(i, color.copy(shade).lerp(chalk, slab.tone))
      })
      paving.receiveShadow = true
      courtyard.add(paving)
    }
  }

  type Walk = { path: T.CurvePath<T.Vector3>; goal: T.Vector3; departure: number; arrival: number }
  const walks = new Map<string, Walk>()
  let travelling: Travel | undefined
  let standard: T.Group | undefined, raisedAt = 0, shelterAt = 0
  const townsfolk: { group: T.Group; from: T.Vector3; door: T.Vector3 }[] = []
  let fortLife: ReturnType<typeof createFortLife> | undefined
  let model: Fort, people: Person[] = [], phase: Travel['phase'] | undefined
  type RaiderView = { group: T.Group; impact: T.Mesh; entry: T.Mesh; ground: T.Vector3; motionYaw?: number; impactAt?: number }
  const raiderViews = new Map<Raider, RaiderView>()
  let combat: ReturnType<typeof startDefence> | undefined
  const effects = new Map<string, { shot: DefenderShot; line: T.Line<T.BufferGeometry, T.LineBasicMaterial> }>()
  const raiderGoal = new T.Vector3()
  const groundRay = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0))
  function grounded({ x, z }: Point) {
    groundRay.ray.origin.set(x, 10, z)
    return groundRay.intersectObject(meadow)[0]?.point ?? new T.Vector3(x, 0, z)
  }
  function stride(group: T.Group, swing: number) {
    const legs = group.userData.legs as T.Group[] | undefined
    if (legs) { legs[0].rotation.x = swing; legs[1].rotation.x = -swing }
  }

  function poseWalk(group: T.Group, walk: Walk, time: number, animate: boolean) {
    const t = walk.arrival <= walk.departure ? 1 : T.MathUtils.clamp((time - walk.departure) / (walk.arrival - walk.departure), 0, 1)
    const next = t === 1 || !walk.path.curves.length ? walk.goal : walk.path.getPoint(t)
    const dx = next.x - group.position.x, dz = next.z - group.position.z
    if (dx * dx + dz * dz > 1e-9) group.rotation.y = Math.atan2(dx, dz)
    group.position.copy(next)
    group.rotation.x = 0
    stride(group, t < 1 && animate && !reducedMotion ? .65 * Math.sin((time - walk.departure) * .016) : 0)
    return t < 1
  }

  function syncCombat(fort: Fort, battle?: ReturnType<typeof startDefence>) {
    for (const [state, view] of raiderViews) if (combat !== battle || !battle?.raiders.includes(state)) {
      release(view.group)
      release(view.impact)
      release(view.entry)
      raiderViews.delete(state)
    }
    if (combat !== battle) {
      for (const { line } of effects.values()) { release(line); line.material.dispose() }
      effects.clear()
      if (battle) manualCamera = false
      else controls.minZoom = .68
    }
    combat = battle
    for (const [id, shot] of battle?.shots ?? []) {
      const old = effects.get(id)
      if (old?.shot === shot) continue
      if (old) { release(old.line); old.line.material.dispose() }
      const from = new T.Vector3(shot.from.x, shot.from.y + 1.3, shot.from.z)
      const to = grounded(shot.to).add(new T.Vector3(0, 1.2, 0))
      const start = shot.role === 'Archer' ? from : from.lerp(to, .46)
      const line = new T.Line(new T.BufferGeometry().setFromPoints([start, to]), new T.LineBasicMaterial({ color: teal, depthTest: false, transparent: true }))
      line.renderOrder = 4
      scene.add(line)
      effects.set(id, { shot, line })
    }
    let spawned = false
    for (const [index, state] of (battle?.raiders ?? []).entries()) {
      if (raiderViews.has(state)) continue
      raiderViews.set(state, makeRaider(fort, state, index))
      spawned ||= state.phase !== 'escaped' && state.phase !== 'defeated'
    }
    if (spawned && !manualCamera) frameRaid(fort)
  }

  function makeRaider(fort: Fort, state: Raider, index: number): RaiderView {
    const wall = fort.walls.find(w => w.id === state.approach.wallID)!
    const { route, wallPoint } = state.approach
    const group = resident('Raider', 3 + index, true)
    const burst = new T.Shape()
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6, radius = i % 2 ? .36 : 1
      const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius
      if (i) burst.lineTo(x, y); else burst.moveTo(x, y)
    }
    const burstGeometry = new T.ShapeGeometry(burst)
    const impact = new T.Mesh(burstGeometry, ink(0x613b34, 1, true))
    const flash = new T.Mesh(burstGeometry, ink(0xffbd78, 1, true))
    flash.scale.setScalar(.73)
    flash.renderOrder = 4
    impact.add(flash)
    const contact = lerp(wallPoint, route.at(-1)!, .35)
    impact.position.set(contact.x, wallHeight(wall.material) * .85, contact.z)
    impact.renderOrder = 3
    impact.visible = false
    const start = grounded(route[0])
    const entry = disc(start.x, start.y + .09, start.z, .95, 0xffb38f, scene, undefined, 'diamond')
    const ground = grounded(state.position)
    group.position.copy(ground)
    scene.add(group, impact)
    return { group, impact, entry, ground }
  }

  function frameRaid(fort: Fort) {
    // Leave room for both marches and the fort, and for the HUD above them.
    const right = new T.Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
    const up = new T.Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    const points = fort.corners.flatMap(c => [new T.Vector3(c.x, 0, c.z), new T.Vector3(c.x, 5, c.z)])
    for (const [state, { entry, ground }] of raiderViews) {
      if (state.phase === 'escaped' || state.phase === 'defeated') continue
      points.push(ground.clone().add(new T.Vector3(0, 3, 0)))
      if (state.phase === 'approaching' || state.phase === 'retreating') {
        points.push(entry.position.clone().add(new T.Vector3(0, 3, 0)), ...state.approach.route.map(p => new T.Vector3(p.x, 0, p.z)))
      }
    }
    const xs = points.map(p => p.dot(right)), ys = points.map(p => p.dot(up))
    const [left, rightEdge] = [Math.min(...xs), Math.max(...xs)]
    const [bottom, top] = [Math.min(...ys), Math.max(...ys)]
    const width = camera.right - camera.left, height = camera.top - camera.bottom
    const zoom = Math.min(1, .78 * width / (rightEdge - left), .68 * height / (top - bottom))
    controls.minZoom = Math.min(.68, zoom)
    const target = controls.target.clone().addScaledVector(right, (left + rightEdge) / 2 - controls.target.dot(right))
      .addScaledVector(up, (bottom + top) / 2 - controls.target.dot(up) + .04 * height / zoom)
    cameraGoal = { zoom, position: camera.position.clone().sub(controls.target).add(target), target }
  }

  function sync(fort: Fort, animate: boolean, travel?: Travel) {
    if (model === fort && !travel && !phase) return
    travelling = travel
    dressCourtyard(fort)
    const seen = new Set<string>()
    function piece(key: string, signature: string, target: Target, make: () => T.Group) {
      seen.add(key)
      const old = groups.get(key)
      if (old?.signature === signature) return old.group
      if (old) {
        if (standard?.parent === old.group) standard.removeFromParent()
        arrivals.delete(old.group)
        release(old.group)
      }
      const group = make()
      group.userData.target = target
      groups.set(key, { group, signature })
      structures.add(group)
      if (animate && !reducedMotion && target.kind !== 'person') arrivals.set(group, performance.now())
      return group
    }

    const face = wallFace(fort.corners)
    for (const entry of fort.walls) {
      const [a, b] = endpoints(fort, entry), middle = lerp(a, b, 0.5)
      const span = distance(a, b)
      const gap = travel?.gaps.get(entry.id)
      const opening = gap && !entry.gate ? gapEdges(a, b, gap) : undefined
      const closed = entry.gate && !!travel && fort.enclosed && !gap
      const group = piece(entry.id, `${span}:${entry.material}:${entry.gate}:${closed}:${opening?.join(',')}`, { kind: 'wall', id: entry.id }, () => {
        const stone = entry.material === 'stone'
        if (!opening) return wall(span, stone, entry.gate, closed)
        const remnants = new T.Group()
        for (const [start, end] of [[0, opening[0]], [opening[1], span]]) {
          if (end <= start) continue
          const remnant = wall(end - start, stone, false)
          remnant.position.x = (start + end - span) / 2
          remnants.add(remnant)
        }
        return remnants
      })
      group.position.set(middle.x, 0, middle.z)
      group.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      group.scale.z = face
      if (entry.gate && travel) {
        if (fort.enclosed && !standard) {
          standard = gatePennant()
          standard.position.set(1.2, 2.1, -.55)
          raisedAt = performance.now()
        } else if (!fort.enclosed && standard) { release(standard); standard = undefined }
        if (standard && !standard.parent) group.add(standard)
      }
    }
    for (const [i, c] of fort.corners.entries()) {
      const spans = fort.walls.filter(w => w.from === c.id || w.to === c.id)
      const stone = spans.some(w => w.material === 'stone'), end = spans.length === 1
      const gateFlank = spans.some(w => w.gate)
      const group = piece(c.id, c.tower ? `tower:${c.tower}:${gateFlank}` : `joint:${stone}:${end}`, { kind: 'corner', id: c.id },
        () => c.tower ? tower(c.tower === 'stone', gateFlank) : wallJoint(stone, end))
      group.position.set(c.x, 0, c.z)
      if (c.tower) group.rotation.y = towerYaw(fort.corners, i)
    }
    for (const p of fort.plots) if (p.kind) {
      const group = piece(p.id, `${p.kind}:${p.material}`, { kind: 'plot', id: p.id }, () => building(p.kind!, p.material === 'stone'))
      group.position.set(p.x, 0, p.z)
    }
    const now = performance.now()
    if (travel && !tent) {
      tent = campTent()
      tent.position.set(campSite.x, 0, campSite.z)
      scene.add(tent)
    }
    if (travel && study) {
      fortLife ??= createFortLife(scene, fort.plots.find(p => p.kind === 'hall')!)
      fortLife.sync(travel.civilians, travel.shelterDrill || travel.phase !== 'prep', now, travel.elapsed)
    } else if (travel) {
      const hall = fort.plots.find(p => p.kind === 'hall')!
      while (townsfolk.length > travel.civilians) release(townsfolk.pop()!.group)
      while (townsfolk.length < travel.civilians) {
        const i = townsfolk.length, group = resident('Civilian', i, true)
        const from = new T.Vector3(hall.x + [-3.3, 2.6, -.9, 4][i], .06, hall.z + [4.2, 5.6, 8.1, 8.8][i])
        const door = new T.Vector3(hall.x, .06, hall.z + 1.28)
        townsfolk.push({ group, from, door }); scene.add(group)
      }
      if (travel.phase !== phase) {
        shelterAt = now - travel.elapsed
        townsfolk.forEach(({ group, from, door }, i) => {
          group.visible = travel.phase !== 'live' || !reducedMotion
          group.position.copy(from); stride(group, 0)
          group.rotation.y = travel.phase !== 'live' ? i * 1.7 : Math.atan2(door.x - from.x, door.z - from.z)
        })
      }
    }
    const moves = travel?.phase === 'prep' ? undefined : travel?.moves
    people = moves?.size ? [...fort.people, ...Array.from(moves.values(), m => m.person)] : fort.people
    for (const p of people) {
      // Keep each named defender's appearance independent of placement order.
      const variant = p.id === 'edith' ? 2 : p.id === 'rowan' ? 1 : 0
      const group = piece(p.id, `${p.role}:${Boolean(travel)}`, { kind: 'person', id: p.id }, () => resident(p.role, variant, Boolean(travel), study))
      const present = animated.get(p.id) === group
      animated.set(p.id, group)
      const move = moves?.get(p.id), at = resolvePost(fort, move?.post ?? p.post)!
      const goal = new T.Vector3(at.x, at.y, at.z)
      const walk = walks.get(p.id)
      if (move && travel) {
        if (phase === 'live' && travel.phase === 'live' && walk?.path === move.path &&
            walk.departure === move.departure && walk.arrival === move.arrival) continue
        const ordered = { path: move.path, goal, departure: move.departure, arrival: move.arrival }
        if (poseWalk(group, ordered, travel.elapsed, travel.phase === 'live')) walks.set(p.id, ordered)
        else walks.delete(p.id)
        continue
      }
      if (travel?.phase === 'prep' && phase !== 'result' && !reducedMotion && present) {
        if (phase === 'prep' && walk?.goal.equals(goal)) continue
        if (group.position.distanceToSquared(goal) > .0001) {
          const path = walkingRoute(fort, group.position.clone(), goal, travel.gaps, courtyardObstacles)
          const duration = T.MathUtils.clamp(path.getLength() * 150, 650, 2400)
          walks.set(p.id, { path, goal, departure: now, arrival: now + duration })
          continue
        }
      }
      walks.delete(p.id)
      stride(group, 0)
      if (model && (group.position.x !== at.x || group.position.z !== at.z)) {
        group.rotation.y = Math.atan2(at.x - group.position.x, at.z - group.position.z)
      } else if (!model) group.rotation.y = 0.3 + 1.1 * variant
      group.position.copy(goal)
    }
    for (const [key, { group }] of groups) if (!seen.has(key)) {
      arrivals.delete(group)
      walks.delete(key)
      animated.delete(key)
      groups.delete(key)
      release(group)
    }
    model = fort
    phase = travel?.phase
    renderer.shadowMap.needsUpdate = true
  }

  function release(group: T.Object3D) {
    group.removeFromParent()
    const geometries = new Set<T.BufferGeometry>()
    group.traverse(obj => {
      if (obj instanceof T.InstancedMesh) obj.dispose()
      if ((obj instanceof T.Mesh || obj instanceof T.Line) && !obj.geometry.userData.architectureShared) geometries.add(obj.geometry)
    })
    geometries.forEach(g => g.dispose())
  }

  const rings = new Map<string, T.MeshBasicMaterial>()
  function ink(color: number, opacity = 1, overlay = false) {
    const key = `${color}:${opacity}:${overlay}`
    if (!rings.has(key)) rings.set(key, new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1, side: T.DoubleSide, toneMapped: false, depthTest: !overlay }))
    return rings.get(key)!
  }
  function disc(x: number, y: number, z: number, radius: number, color: number, parent: T.Object3D, target?: Target, style: 'ring' | 'diamond' | 'fill' = 'ring', overlay = false) {
    const mesh = new T.Mesh(
      style === 'fill' ? new T.CircleGeometry(radius, 4) : new T.RingGeometry(radius * 0.78, radius, style === 'diamond' ? 4 : 32),
      ink(color, style === 'fill' ? 0.32 : 1, overlay),
    )
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y, z)
    mesh.userData.target = target
    if (overlay) mesh.renderOrder = 2
    parent.add(mesh)
    return mesh
  }
  function beam(parent: T.Group, a: Point, b: Point, color: number, y = 0.09, width = 0.084) {
    const p = lerp(a, b, 0.5)
    const line = new T.Mesh(new T.PlaneGeometry(distance(a, b), width), ink(color))
    line.rotation.set(-Math.PI / 2, 0, -Math.atan2(b.z - a.z, b.x - a.x))
    line.position.set(p.x, y, p.z)
    parent.add(line)
  }
  function dash(parent: T.Group, a: Point, b: Point, color: number, y = 0.09, width = 0.084) {
    const length = distance(a, b)
    for (let n = 0.25; n < length - 0.25; n += 0.83) beam(parent, lerp(a, b, n / length), lerp(a, b, Math.min(n + 0.5, length) / length), color, y, width)
  }

  type Marker = { at: T.Vector3; target: Target; radius: number; overlay: boolean; shape: T.Mesh }
  let marks: Marker[] = []
  let keepClear: T.Vector3[] = []
  let focusRings: { shape: T.Mesh; follow: T.Vector3 }[] = []
  let plots: { target: Target; x: number; z: number; outline: T.Group; color: number }[] = []
  let badges: { at: T.Vector3; follow?: T.Vector3; element: HTMLElement; size?: { width: number; height: number } }[] = camp ? [...(camp.label ? [camp.label] : []),...(camp.markers ?? [])] : []
  let shelterLabel: HTMLElement | undefined
  let choosingPost = false
  function decorate(fort: Fort, mode: Mode, selected: Target | undefined, labels: HTMLElement, onPerson: (id: string) => void, drawing: boolean, onClose: () => void, trial?: TrialMarkers) {
    choosingPost = !commandInput && mode === 'people' && selected?.kind === 'person'
    for (const child of [...guides.children]) release(child)
    marks = []
    keepClear = []
    focusRings = []
    plots = []
    badges = []
    shelterLabel = undefined
    const focusedAction = labels.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined
    const personButtons = new Map<string, HTMLElement>()
    for (const element of Array.from(labels.children) as HTMLElement[]) {
      if (element.dataset.person) personButtons.set(element.dataset.person, element)
      else element.remove()
    }
    const mark = (shape: T.Mesh, radius: number, target: Target, overlay = false) => marks.push({ at: shape.position, target, radius, overlay, shape })
    function badge(x: number, y: number, z: number, text: string, css: string, click?: (() => void) | string, follow?: T.Vector3, existing?: HTMLElement) {
      const element = existing ?? document.createElement(click ? 'button' : 'span')
      element.className = css
      if (element.textContent !== text) element.textContent = text
      if (typeof click === 'string') element.dataset.action = click
      else if (click) element.addEventListener('click', click)
      if (!existing) labels.append(element)
      const size = css === 'name-tag' || trial ? { width: element.offsetWidth, height: element.offsetHeight } : undefined
      badges.push({ at: new T.Vector3(x, y, z), follow, element, size })
      return element
    }
    function action(at: Point, y: number, text: string, id: string, detail: string, disabled = false) {
      const element = badge(at.x, y, at.z, text, 'trial-world-tag trial-site-action', id) as HTMLButtonElement
      element.disabled = disabled
      element.title = detail
      element.setAttribute('aria-label', `${text}. ${detail}`)
    }
    if (mode === 'plan') {
      if (!fort.enclosed && !drawing) dash(guides, fort.corners.at(-1)!, fort.corners[0], cream)
      for (const [i, c] of fort.corners.entries()) {
        const focused = selected?.kind === 'corner' && selected.id === c.id
        const stoneJoint = fort.walls.some(w => (w.from === c.id || w.to === c.id) && w.material === 'stone')
        const y = c.tower === 'stone' ? 4.41 : c.tower ? drawing ? 5.76 : 3.61 : stoneJoint ? 3.26 : 2.48
        const isEnd = !fort.enclosed && i === fort.corners.length - 1, isStart = !fort.enclosed && i === 0
        if (drawing && !isStart && !isEnd) continue
        const radius = drawing ? 0.78 : focused || isEnd || isStart ? 0.64 : 0.44
        const target = { kind: 'corner', id: c.id } as const
        disc(c.x, y - 0.012, c.z, radius * 0.89, 0x202b26, guides, undefined, 'fill')
        const shape = disc(c.x, y, c.z, radius, focused || drawing && isEnd ? teal : gold, guides, target, 'diamond', drawing)
        mark(shape, 15, target, drawing)
        if (drawing) {
          disc(c.x, 0.13, c.z, 0.98, isEnd ? teal : gold, guides)
          const text = isEnd ? 'Extend from here' : trial?.closeCost !== undefined ? `Close fort · ${trial.closeCost} gold` : 'Close loop here'
          if (!trial || !isEnd) badge(c.x, y, c.z, text, `draft-tag ${isEnd ? 'draft-end' : trial ? 'draft-close trial-finish' : 'draft-close'}`, isStart ? onClose : undefined)
          if (trial && isStart) keepClear.push(shape.position)
        } else if (isEnd && trial?.beginDrawing) {
          badge(c.x, y, c.z, 'Close the fort to keep it safe', 'draft-tag draft-close trial-begin', trial.beginDrawing)
        }
      }
    }
    if (selected?.kind === 'wall') {
      const [a, b] = endpoints(fort, fort.walls.find(w => w.id === selected.id)!)
      const offset = 0.8 / distance(a, b)
      for (const sign of [-1, 1]) {
        const x = (a.z - b.z) * offset * sign, z = (b.x - a.x) * offset * sign
        beam(guides, { x: a.x + x, z: a.z + z }, { x: b.x + x, z: b.z + z }, teal, 0.12, 0.11)
      }
    }
    for (const p of fort.plots) {
      const focused = selected?.kind === 'plot' && selected.id === p.id
      if (trial || (p.kind ? !focused : mode !== 'build')) continue
      const x = p.x, z = p.z, r = plotRadius
      const occupant = !p.kind && plotOccupant(fort, p)
      const color = occupant ? 0xf6a187 : focused ? teal : cream
      const outline = new T.Group()
      guides.add(outline)
      const at = (step: number) => ({ x: x + Math.cos(step * Math.PI / 12) * r, z: z + Math.sin(step * Math.PI / 12) * r })
      for (let i = 0; i < 24; i++) beam(outline, at(i), at(i + 0.66), color, 0.105, 0.105)
      if (!p.kind) {
        disc(x, 0.11, z, 0.57, color, outline, undefined, occupant ? 'ring' : 'diamond')
        if (mode === 'build') plots.push({ target: { kind: 'plot', id: p.id }, x, z, outline, color })
      }
    }
    if (choosingPost && selected?.kind === 'person') {
      const person = people.find(p => p.id === selected.id)
      const posts = [...positions(fort), ...(trial ? keepPosts.map(post => ({ ...resolvePost(fort, post)!, post })) : [])]
      for (const { x, y, z, post } of posts) {
        if (post.kind === 'wall' && postInGap(fort, post, travelling?.gaps.get(post.id))) continue
        const target = { kind: 'post', post } as const
        const occupied = fort.people.some(p => (trial || p.id !== selected.id) && samePost(p.post, post)) ||
          trial?.destinations.some(d => samePost(d.post, post))
        if (trial && occupied) continue
        const elevation = y + 0.41
        const inReach = post.kind === 'yard' ? trial?.fallback : person && trial?.contacts.some(contact => distance({ x, z }, contact) <= defenderRange(person.role))
        const backdrop = disc(x, elevation - 0.012, z, trial ? 0.64 : 0.38, 0x202b26, guides, undefined, 'fill')
        if (trial) backdrop.material = ink(0x202b26, 0.94)
        const shape = disc(x, elevation, z, trial ? 0.58 : 0.48, occupied ? 0xe5bc93 : inReach ? gold : teal, guides, target, occupied ? 'ring' : 'diamond')
        mark(shape, 12, target)
        if (trial) keepClear.push(shape.position)
      }
    }
    if (mode === 'people') for (const p of people) {
      const at = animated.get(p.id)!.position
      const active = trial?.selection?.has(p.id) || selected?.kind === 'person' && selected.id === p.id
      if (active) focusRings.push({ shape: disc(at.x, at.y + 0.07, at.z, commandInput ? .55 : .69, teal, guides), follow: at })
      if (trial) {
        const hp = trial.defenderHP.get(p.id)
        if (trial.canOrder) {
          const health = hp === undefined ? '' : ` · ${hp}/${defenderHealth}`
          const label = badge(0, 2.18, 0, commandInput ? p.role : p.name.split(' ')[0] + (hp !== defenderHealth ? health : ''),
            `name-tag trial-person${commandInput ? ' unnamed-soldier' : ''}`, `person:${p.id}`, at, personButtons.get(p.id))
          personButtons.delete(p.id)
          label.dataset.person = p.id
          label.setAttribute('aria-label', `${commandInput ? p.role : `${p.name}, ${p.role}`}${hp === undefined ? '' : `, ${hp} of ${defenderHealth} HP`}`)
          label.setAttribute('aria-pressed', String(active))
          if (!commandInput) label.title = `${p.name} · ${p.role}${health}`
        }
      } else {
        const label = badge(0, 2.27, 0, p.name, 'name-tag', () => onPerson(p.id), at)
        label.setAttribute('aria-pressed', String(active))
      }
    }
    if (trial) {
      if (study && travelling && (travelling.shelterDrill || travelling.phase === 'live')) {
        const hall = fort.plots.find(p => p.kind === 'hall')!
        shelterLabel = badge(hall.x, 8.45, hall.z, `${travelling.civilians} sheltered`, 'trial-world-tag')
      }
      if (!fort.enclosed && !drawing && tent) badge(tent.position.x, 2.25, tent.position.z, 'Camp', 'trial-world-tag')
      for (const wall of fort.walls) {
        const integrity = trial.damage.get(wall.id) ?? wallIntegrity
        if (integrity >= wallIntegrity || (integrity > 0 && trial.repairGold === undefined)) continue
        const at = trial.damagePoints.get(wall.id) ?? lerp(...endpoints(fort, wall), .5)
        const y = wallHeight(wall.material)
        if (integrity === 0) disc(at.x, 0.35, at.z, 0.86, 0xf6a187, guides)
        if (trial.repairGold !== undefined) action(at, y + 1.25, `Repair · 1 gold${integrity === 0 ? ' · breach' : ` · ${integrity}/${wallIntegrity}`}`,
          `repair:${wall.id}`, `${wall.gate ? 'Gatehouse' : `Wall ${wall.id.slice(1)}`}. ${integrity === 0 ? 'Closes the breach' : 'Restores one integrity'}.`, trial.repairGold < 1)
      }
      if (trial.market) {
        disc(gateMarketPlot.x, .12, gateMarketPlot.z, .64, gold, guides, undefined, 'diamond')
        action(gateMarketPlot, .8, `Market · ${gateMarketCost} gold`, 'market',
          `Build the Gate Market. Earn ${gateMarketIncome} gold after a win if the gate stays intact and unhit.`, !trial.market.affordable)
      }
      const span = fort.walls.at(-1)!
      if (trial.expand && (trial.damage.get(span.id) ?? wallIntegrity) === wallIntegrity) {
        const at = lerp(...endpoints(fort, span), .5), y = wallHeight(span.material) + 1.25
        if (selected?.kind === 'wall' && selected.id === span.id) {
          action(at, y, 'Redraw wall', 'expand', 'Add an outward corner. The cost is shown before you commit.')
        } else badge(at.x, y, at.z, 'Select closing wall', 'trial-world-tag trial-site-action trial-wall-select', 'select-closing-wall')
      }
      for (const { post, seconds } of trial.destinations) {
        if (post.kind === 'wall' && postInGap(fort, post, travelling?.gaps.get(post.id))) continue
        const at = resolvePost(fort, post)!
        disc(at.x, at.y + 0.45, at.z, 0.61, teal, guides)
        if (!commandInput) badge(at.x, at.y + .65, at.z, `${seconds.toFixed(1)}s`, 'trial-world-tag covered')
      }
    }
    for (const element of personButtons.values()) element.remove()
    if (focusedAction && !focusedAction.startsWith('person:')) labels.querySelector<HTMLElement>(`[data-action="${focusedAction}"]:not(:disabled)`)?.focus({ preventScroll: true })
  }

  function showDraft(draft?: Draft) {
    for (const child of [...previews.children]) release(child)
    if (!draft) return
    const color = draft.valid ? teal : 0xf6a187
    for (const from of draft.from) dash(previews, from, draft.to, color, 0.16, 0.16)
    disc(draft.to.x, 0.12, draft.to.z, 0.49, color, previews, undefined, 'diamond')
    disc(draft.to.x, 0.1, draft.to.z, 0.33, color, previews, undefined, 'fill')
  }

  function showPlacement(at: Point & { y: number }, valid: boolean) {
    showDraft()
    const color = valid ? teal : 0xf6a187
    disc(at.x, at.y + 0.075, at.z, 0.73, color, previews)
    disc(at.x, at.y + 0.06, at.z, 0.31, color, previews, undefined, 'fill')
  }

  const lit = new Map<T.MeshStandardMaterial, T.MeshStandardMaterial>()
  let hovered: Target | undefined, hoverColor: number | undefined
  let restoreHover: (() => void)[] = []
  function hover(target?: Target, color = 0xffefc4) {
    const personID = target?.kind === 'person' ? target.id : undefined
    const name = personID ? badges.find(({ element }) => element.dataset.person === personID)?.element : undefined
    if (choosingPost && target?.kind !== 'post' && !name) target = undefined
    if (hovered === target && hoverColor === color) return
    for (const restore of restoreHover) restore()
    restoreHover = []
    hovered = target
    hoverColor = color
    if (!target) return

    if (name) {
      name.classList.add('is-hovered')
      restoreHover.push(() => name.classList.remove('is-hovered'))
    }

    const marker = marks.find(m => m.target === target)
    if (marker) {
      const { shape } = marker, material = shape.material
      shape.material = ink(color, 1, marker.overlay)
      shape.scale.setScalar(1.28)
      restoreHover.push(() => { shape.material = material; shape.scale.setScalar(1) })
    }
    if (target.kind === 'post') return
    const plot = plots.find(p => p.target === target)
    if (plot) {
      for (const child of plot.outline.children) {
        (child as T.Mesh).material = ink(plot.color === 0xf6a187 ? 0xffc3a7 : teal)
      }
      restoreHover.push(() => {
        for (const child of plot.outline.children) (child as T.Mesh).material = ink(plot.color)
      })
    }
    for (const mesh of groups.get(target.id)?.group.children ?? []) {
      if (!(mesh instanceof T.Mesh) || !(mesh.material instanceof T.MeshStandardMaterial)) continue
      const material = mesh.material
      if (!lit.has(material)) {
        const highlight = material.clone()
        highlight.color.multiplyScalar(1.12)
        lit.set(material, highlight)
      }
      mesh.material = lit.get(material)!
      restoreHover.push(() => { mesh.material = material })
    }
  }

  const ray = new T.Raycaster(), groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const postRay = new T.Raycaster()
  function targetObject(object: T.Object3D | null): T.Object3D | null {
    while (object && !object.userData.target) object = object.parent
    return object
  }
  function peopleInBox(left: number, top: number, right: number, bottom: number) {
    const bounds = renderer.domElement.getBoundingClientRect()
    const blocking = structures.children.filter(o => o.userData.target?.kind !== 'person')
    return people.filter(p => [.9, 1.43].some(y => {
      const at = animated.get(p.id)!.position.clone().add(new T.Vector3(0, y, 0)), ndc = at.clone().project(camera)
      const x = bounds.left + (ndc.x + 1) * bounds.width / 2, screenY = bounds.top + (1 - ndc.y) * bounds.height / 2
      if (x < left || x > right || screenY < top || screenY > bottom) return false
      postRay.setFromCamera(new T.Vector2(ndc.x, ndc.y), camera)
      const hit = postRay.intersectObjects(blocking, true)[0]
      return !hit || postRay.ray.direction.dot(at.sub(postRay.ray.origin)) <= hit.distance + .15
    })).map(p => p.id)
  }
  function pointer(x: number, y: number, touch = false, ordering = false, assist?:{fence?:boolean;warning?:boolean}) {
    const { left, top, width, height } = renderer.domElement.getBoundingClientRect()
    const pos = new T.Vector2(x - left, y - top)
    ray.setFromCamera(new T.Vector2(2 * pos.x / width - 1, 1 - 2 * pos.y / height), camera)
    const world = ray.ray.intersectPlane(groundPlane, new T.Vector3())
    if (camp) {
      const visible = camp.group.children.filter(o => o.visible && o.userData.target && !o.userData.pickAssist)
      const hits = (picker:T.Raycaster,objects:T.Object3D[]) => picker.intersectObjects(objects,true).find(({object})=>{
        for (let part:T.Object3D|null=object; part && part!==camp.group; part=part.parent) if (!part.visible) return false
        return true
      })
      let hit = hits(ray,ordering ? visible.filter(o=>o.userData.target.kind!=='person' && !o.userData.construction) : visible)
      let obj = hit && targetObject(hit.object)
      const assistedHit = (kind:'warning'|'fence') => hits(ray,camp.group.children.filter(o=>o.visible && o.userData.pickAssist===kind))
      if (assist?.warning && (!obj || obj.userData.target.kind==='wall')) {
        const cue=assistedHit('warning')
        if (cue && (!hit || cue.distance<hit.distance+.18)) {
          hit=cue; obj=targetObject(cue.object)
        }
      }
      // A touch can reach a nearby resident or stake from open ground, with the same occlusion as a direct hit.
      if (!obj && touch && !ordering) {
        for (const peopleFirst of [true,false]) {
          let nearest = peopleFirst ? 22 : 24
          const candidates=visible.filter(o=>peopleFirst?o.userData.target.kind==='person'&&!o.userData.instanceTargets:o.userData.construction)
          for (const candidate of candidates) {
            const center = candidate.position.clone()
            center.y += peopleFirst ? 1 : .9
            const p = center.clone().project(camera)
            const d = Math.hypot(pos.x - (1+p.x)*width/2, pos.y - (1-p.y)*height/2)
            if (d >= nearest) continue
            postRay.setFromCamera(new T.Vector2(p.x, p.y), camera)
            const obstruction = hits(postRay,visible.filter(o => o !== candidate))
            if (obstruction && obstruction.distance < center.distanceTo(postRay.ray.origin)) continue
            obj = candidate; nearest = d
          }
          if (obj) break
        }
      }
      if (!obj && assist?.fence) {
        hit=assistedHit('fence')
        obj=hit && targetObject(hit.object)
      }
      const target=hit?.instanceId!==undefined && obj?.userData.instanceTargets ? obj.userData.instanceTargets[hit.instanceId] : obj?.userData.target
      return { point: world ? { x: world.x, z: world.z } : undefined, surface:hit?.point, target: target as Target | undefined }
    }
    const point = world ? { x: Math.round(world.x * 2) / 2, z: Math.round(world.z * 2) / 2 } : undefined
    const hit = ray.intersectObjects(ordering ? structures.children.filter(o => o.userData.target?.kind !== 'person') : structures.children, true)[0]
    const obj = hit && targetObject(hit.object)
    const front = obj?.userData.target as Target | undefined
    if (ordering) {
      if (front?.kind === 'wall') return { point: hit.point, target: front }
      if (!front && model && world && (!inside(model.corners, world) || !clearOfWalls(model, world, 1.5))) {
        let best = 8, wall: { point: Point; target: Target } | undefined
        for (const span of model.walls) {
          const [a, b] = endpoints(model, span), y = wallHeight(span.material)
          const [start, end] = [a, b].map(p => {
            const screen = new T.Vector3(p.x, y, p.z).project(camera)
            return new T.Vector2((screen.x + 1) * width / 2, (1 - screen.y) * height / 2)
          })
          const line = end.sub(start)
          const along = T.MathUtils.clamp(pos.clone().sub(start).dot(line) / line.lengthSq(), 0, 1)
          const d = pos.distanceTo(start.addScaledVector(line, along))
          if (d >= best || postInGap(model, { kind: 'wall', id: span.id, along }, travelling?.gaps.get(span.id))) continue
          best = d
          wall = { point: lerp(a, b, along), target: { kind: 'wall', id: span.id } }
        }
        if (wall) return wall
      }
      return { point: world ?? undefined, target: front }
    }
    if (phase && front?.kind === 'person') return { point, target: front }
    if (commandInput && phase) {
      const r = touch ? 13 : 8
      const [id] = peopleInBox(x - r, y - r, x + r, y + r)
      if (id) return { point, target: { kind: 'person', id } as const }
    }
    let best = Infinity, target: Target | undefined
    for (const marker of marks) {
      const projected = marker.at.clone().project(camera)
      const widePost = touch && marker.target.kind === 'post'
      if (widePost && (Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 || Math.abs(projected.z) > 1)) continue
      const d = pos.distanceTo(new T.Vector2((projected.x + 1) * width / 2, (1 - projected.y) * height / 2))
      if (d >= (widePost ? 22 : marker.radius) || d >= best) continue
      if (widePost) {
        // Test visibility at the post instead of the edge of the tap.
        postRay.setFromCamera(new T.Vector2(projected.x, projected.y), camera)
        const obstruction = postRay.intersectObjects(structures.children, true)[0]
        const depth = postRay.ray.direction.dot(marker.at.clone().sub(postRay.ray.origin))
        if (obstruction && obstruction.distance < depth - 0.18) continue
      } else {
        const depth = ray.ray.direction.dot(marker.at.clone().sub(ray.ray.origin))
        const residentAtPost = marker.target.kind === 'post' && front?.kind === 'person' && obj && distance(obj.position, marker.at) < 0.12 && Math.abs(obj.position.y - marker.at.y) < 0.5
        if (hit && hit.distance < depth - 0.18 && !residentAtPost && !marker.overlay) continue
      }
      target = marker.target
      best = d
    }
    const plot = !target && !front && world && plots.find(p => distance(p, world) <= plotRadius + 0.07)
    return { point, target: target ?? front ?? (plot ? plot.target : undefined) }
  }

  const hudPoint = new T.Vector3()
  let last = 0, shadowTime = 0, campShadowDirty = false
  const moon = new T.Color(0x9db8eb), day = sun.color.clone(), nightSky = new T.Color(0x9eb3da), daySky = sky.color.clone()
  const sunriseSky = new T.Color(0xf4dfc6), sunriseSun = new T.Color(0xffbe7a)
  const sunriseHorizon = new T.Color(0xeec39b), sunriseMist = new T.Color(0xe7c6a0)
  const groundSky = sky.groundColor.clone(), nightGround = new T.Color(0x8994af)
  const usualSun = sun.position.clone(), lowSun = new T.Vector3(32,15,21), highMoon = new T.Vector3(16,35,-24)
  const daylight = background.clone(), dayMist = scene.fog.color.clone()
  const darkSky = new T.Color(0x23314d), darkMist = new T.Color(0x344965)
  function drawRaider(state: Raider, view: RaiderView, elapsed: number, delta: number) {
    const { group, impact, entry } = view
    const age = elapsed - (state.struckAt ?? -Infinity)
    const fleeing = state.phase === 'retreating'
    const onRoute = fleeing || state.phase === 'approaching'
    const inside = state.phase === 'entering' || state.phase === 'inside'
    const assaulting = state.phase === 'assaulting'
    const striking = assaulting || state.phase === 'inside'
    const lunge = striking && age >= 0 ? Math.max(0, 1 - age / 730) ** 2 : 0
    const windup = striking && !combat?.finished ? T.MathUtils.clamp(1 - (state.nextStrike - elapsed) / 1150, 0, 1) : 0
    const previous = group.visible
    group.visible = state.phase !== 'escaped'
    entry.visible = onRoute
    impact.visible = age >= 0 && age < 1250
    if (previous !== group.visible) renderer.shadowMap.needsUpdate = true
    const { x, z } = state.position
    if (x !== view.ground.x || z !== view.ground.z) {
      view.motionYaw = Math.atan2(x - view.ground.x, z - view.ground.z)
      view.ground = grounded(state.position)
    }
    const goal = inside ? model.plots.find(p => p.kind === 'hall') ?? state.position
      : onRoute ? routePosition(state.approach, state.progress + (fleeing ? -180 : 180)) : state.approach.wallPoint
    const yaw = inside && view.motionYaw !== undefined ? view.motionYaw : Math.atan2(goal.x - x, goal.z - z)
    if (impact.visible) {
      // The strike that opened the wall stays at the wall; later strikes occur in the yard.
      if (state.phase === 'inside' && view.impactAt !== state.struckAt) {
        impact.position.set(x + .9 * Math.sin(yaw), view.ground.y + 1.6, z + .9 * Math.cos(yaw))
      }
      view.impactAt = state.struckAt
      impact.quaternion.copy(camera.quaternion)
      impact.scale.setScalar(reducedMotion ? 1 : 1.36 - .73 * age / 1250)
    }
    const at = raiderGoal.copy(view.ground)
    const moving = onRoute || inside && group.position.distanceToSquared(at) > .015
    if (!reducedMotion && assaulting) { at.x = x + Math.sin(yaw) * (.62 * lunge - .23 * windup); at.z = z + Math.cos(yaw) * (.62 * lunge - .23 * windup) }
    group.position.lerp(at, reducedMotion ? 1 : 1 - Math.exp(-delta * 24))
    const turn = yaw - group.rotation.y
    const facing = reducedMotion ? yaw : group.rotation.y + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-delta * 19))
    group.rotation.set(reducedMotion ? 0 : fleeing ? .28 : .75 * lunge - .48 * windup, facing, state.phase === 'defeated' ? 1.35 : 0, 'YXZ')
    const axeArm = group.userData.axeArm as T.Group
    axeArm.rotation.x = fleeing ? -1.38 : reducedMotion ? 0 : moving ? -.35 : 1.3 * lunge - .68 * windup
    stride(group, !reducedMotion && moving && !combat?.finished ? Math.sin(elapsed / (fleeing ? 66 : 87)) * .76 : 0)
    return group.visible && (moving || striking || state.phase === 'defeated')
  }

  function draw(time: number) {
    const elapsed = Math.max(0, (time - last) / 1000), delta = Math.min(elapsed, .05)
    last = time
    if (authored && !reducedMotion) landscape.animate(time)
    if (pan.lengthSq()) {
      const forward = controls.target.clone().sub(camera.position).setY(0).normalize()
      const right = forward.clone().cross(T.Object3D.DEFAULT_UP)
      const shift = forward.multiplyScalar(pan.y).addScaledVector(right, pan.x).normalize().multiplyScalar(14 * delta / camera.zoom)
      shift.x = T.MathUtils.clamp(controls.target.x + shift.x, -32, 32) - controls.target.x
      shift.z = T.MathUtils.clamp(controls.target.z + shift.z, -32, 32) - controls.target.z
      controls.target.add(shift)
      camera.position.add(shift)
    }
    if (camp && firelight) {
      // Keep a low-frame-rate watch on time without skipping a sighting between frames.
      for (let remaining = Math.min(elapsed, .25); remaining > 0; remaining -= .05) {
        if (camp.update(Math.min(remaining, .05))) campShadowDirty = true
      }
      const mix = reducedMotion ? 1 : 1 - Math.exp(-delta * 2)
      const dawn = camp.firstLight, lightAt = authored && camp.dusk ? highMoon : dawn ? lowSun : usualSun
      sky.color.lerp(camp.dusk ? nightSky : dawn ? sunriseSky : daySky, mix)
      sun.color.lerp(camp.dusk ? moon : dawn ? sunriseSun : day, mix)
      sky.intensity = T.MathUtils.lerp(sky.intensity, camp.dusk ? authored ? .7 : .61 : dawn ? 1.77 : dayFill, mix)
      sun.intensity = T.MathUtils.lerp(sun.intensity, camp.dusk ? .65 : dawn ? 3.85 : dayKey, mix)
      if (authored) {
        sky.groundColor.lerp(camp.dusk ? nightGround : groundSky,mix)
        background.lerp(camp.dusk ? darkSky : dawn ? sunriseHorizon : daylight,mix)
        scene.fog!.color.lerp(camp.dusk ? darkMist : dawn ? sunriseMist : dayMist,mix)
      }
      if (sun.position.distanceToSquared(lightAt)>.0025) {
        sun.position.lerp(lightAt,mix); campShadowDirty = true
      }
      firelight.intensity = T.MathUtils.lerp(firelight.intensity, camp.dusk ? 12 : 0, mix)
    }
    if (cameraGoal) {
      const t = reducedMotion ? 1 : 1 - Math.exp(-delta * 10)
      camera.zoom = T.MathUtils.lerp(camera.zoom, cameraGoal.zoom, t)
      if (cameraGoal.position) camera.position.lerp(cameraGoal.position, t)
      if (cameraGoal.target) controls.target.lerp(cameraGoal.target, t)
      camera.updateProjectionMatrix()
      if (Math.abs(cameraGoal.zoom - camera.zoom) < 0.002 && (!cameraGoal.position || camera.position.distanceTo(cameraGoal.position) < 0.1)) cameraGoal = undefined
    }
    controls.update()
    if (camp?.hud) camera.updateMatrixWorld()
    if (standard) {
      const t = reducedMotion ? 1 : T.MathUtils.clamp((time - raisedAt) / 850, 0, 1)
      standard.position.y = 2.1 - 2 * (1 - t) ** 2
      standard.rotation.y = reducedMotion ? 0 : .12 * Math.sin(time * .0024)
    }
    let sheltering = false
    if (phase === 'live' && !reducedMotion) townsfolk.forEach(({ group, from, door }, i) => {
      if (!group.visible) return
      const t = T.MathUtils.clamp((time - shelterAt - i * 210) / (1600 + i * 210), 0, 1)
      group.position.lerpVectors(from, door, t)
      // Line up with the door before reaching the bench and porch posts.
      group.position.x = T.MathUtils.lerp(door.x, from.x, (1 - t) ** 2)
      group.rotation.y = Math.atan2(2 * (1 - t) * (door.x - from.x), door.z - from.z)
      stride(group, t > 0 ? .58 * Math.sin((time - shelterAt) * .018 + i) : 0)
      group.visible = t < 1
      if (group.visible) sheltering = true
      else renderer.shadowMap.needsUpdate = true
    })
    const life = fortLife?.draw(time, delta, reducedMotion)
    if (shelterLabel && life) {
      const text = life.outside ? `${life.count - life.outside}/${life.count} sheltered` : `${life.count} sheltered`
      if (shelterLabel.textContent !== text) shelterLabel.textContent = text
    }
    let raiderMoved = false
    if (combat) for (const [state, view] of raiderViews) {
      raiderMoved = drawRaider(state, view, time - combat.started, delta) || raiderMoved
    }
    const walking = walks.size && phase !== 'result'
    if ((campShadowDirty || walking || sheltering || life?.moving || raiderMoved || standard && time - raisedAt < 900) && time - shadowTime > 90) { renderer.shadowMap.needsUpdate = true; shadowTime = time; campShadowDirty = false }
    const walkTime = travelling?.phase === 'live' ? Math.max(travelling.elapsed, combat ? time - combat.started : 0) : time
    if (study) for (const person of people) poseDefender(animated.get(person.id)!, person, time, walks.has(person.id), phase === 'prep', delta, reducedMotion)
    for (const [id, walk] of walks) {
      if (phase !== 'result' && !poseWalk(animated.get(id)!, walk, walkTime, true)) {
        walks.delete(id)
        renderer.shadowMap.needsUpdate = true
      }
    }
    for (const focusRing of focusRings) {
      focusRing.shape.position.copy(focusRing.follow)
      focusRing.shape.position.y += .07
    }
    if (badges.length) {
      camera.updateMatrixWorld()
      const { clientWidth: width, clientHeight: height } = host
      const placed: { left: number; right: number; top: number; bottom: number }[] = []
      for (const mark of keepClear) {
        const p = mark.clone().project(camera), x = (p.x + 1) * width / 2, y = (1 - p.y) * height / 2
        placed.push({ left: x - 7, right: x + 7, top: y - 7, bottom: y + 7 })
      }
      for (const { at, follow, element, size } of badges) {
        const p = at.clone()
        if (follow) p.add(follow)
        p.project(camera)
        element.hidden = Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.94
        const anchor = (p.x + 1) * width / 2
        let x = anchor
        let y = (1 - p.y) * height / 2
        if (size && !element.hidden) {
          const half = size.width / 2, top = y
          // On narrow decks try either shoulder before stacking a name several
          // rows away from its resident. Leave every candidate post clickable.
          let best = Infinity
          for (const side of follow ? [0, -1, 1] : [0]) {
            const cx = T.MathUtils.clamp(anchor + side * (half + 8), half + 4, width - half - 4)
            let cy = top
            for (;;) {
              const hit = placed.find(b => cx - half < b.right + 4 && cx + half > b.left - 4 && cy > b.top - 4 && cy - size.height < b.bottom + 4)
              if (!hit) break
              cy = hit.top - 4
            }
            const cost = (cx - anchor) ** 2 + (cy - top) ** 2
            if (cost < best) { x = cx; y = cy; best = cost }
          }
          if (element.classList.contains('draft-tag')) element.style.setProperty('--tip-offset', `${anchor - x}px`)
          placed.push({ left: x - half, right: x + half, top: y - size.height, bottom: y })
        }
        element.style.left = `${x}px`
        element.style.top = `${y}px`
      }
    }
    if (!study && !reducedMotion) {
      let i = 0
      for (const group of animated.values()) group.rotation.z = 0.038 * Math.sin(time * 0.0028 + i++ * 2.2)
    }
    for (const [id, { shot, line }] of effects) {
      const age = time - combat!.started - shot.time
      line.visible = age >= 0 && age < 330
      line.material.opacity = Math.min(1, (330 - age) / 170)
      const group = animated.get(id)
      if (!group || walks.has(id)) continue
      if (line.visible) group.rotation.y = Math.atan2(shot.to.x - shot.from.x, shot.to.z - shot.from.z)
      group.rotation.x = !reducedMotion && line.visible ? .34 * (1 - age / 330) : 0
    }
    for (const [group, started] of arrivals) {
      const t = Math.min((time - started) / 250, 1)
      group.scale.y = 1 - 0.13 * (1 - t) ** 3
      if (t === 1) { arrivals.delete(group); renderer.shadowMap.needsUpdate = true }
    }
    if (camp?.hud) {
      const {clientWidth:width,clientHeight:height} = host
      camp.hud(at => {
        const point = hudPoint.copy(at).project(camera)
        return {x:(1+point.x)*width/2,y:(1-point.y)*height/2,visible:Math.abs(point.z)<=1}
      },width,height)
    }
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(draw)

  function turn(radians: number) {
    manualCamera = true
    const target = cameraGoal?.target ?? controls.target
    const offset = (cameraGoal?.position ?? camera.position).clone().sub(target)
    offset.applyAxisAngle(T.Object3D.DEFAULT_UP, radians)
    cameraGoal = { ...cameraGoal, zoom: cameraGoal?.zoom ?? camera.zoom, position: offset.add(target) }
  }
  function zoom(factor: number) {
    manualCamera = true
    cameraGoal = { ...cameraGoal, zoom: T.MathUtils.clamp((cameraGoal?.zoom ?? camera.zoom) * factor, controls.minZoom, controls.maxZoom) }
  }

  return {
    canvas: renderer.domElement, sync, syncCombat, decorate, showDraft, showPlacement, hover, pointer, peopleInBox, turn, zoom,
    useArt(art:CampArt) { landscape.useArt(art); campShadowDirty = true },
    screenPoint: (at:T.Vector3) => {
      const point = at.clone().project(camera), bounds = renderer.domElement.getBoundingClientRect()
      return {x:bounds.left+(1+point.x)*bounds.width/2,y:bounds.top+(1-point.y)*bounds.height/2}
    },
    setPan: (x: number, y: number) => { pan.set(x, y); if (x || y) { cameraGoal = undefined; manualCamera = true } },
    setDrawing: (drawing: boolean) => { controls.enableRotate = !drawing },
    focus: (at: Point, zoom = 1.8) => {
      manualCamera = true
      const target = new T.Vector3(at.x, 1.6, at.z)
      cameraGoal = { zoom, target, position: camera.position.clone().sub(controls.target).add(target) }
    },
    saveFrame: () => {
      const target = (cameraGoal?.target ?? controls.target).clone(), zoom = cameraGoal?.zoom ?? camera.zoom
      return () => { cameraGoal = {zoom,target,position:camera.position.clone().sub(controls.target).add(target)} }
    },
    reset: () => { manualCamera = true; cameraGoal = { zoom: 1, position: home, target: homeTarget } },
  }
}
