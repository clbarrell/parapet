import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { wall, wallJoint, tower, building, resident } from './architecture.ts'
import { createLandscape } from './landscape.ts'
import { distance, endpoints, inside, lerp, plotOccupant, plotRadius, positions, resolvePost, towerYaw, wallFace, type Fort, type Point, type Post } from './model.ts'

export type Target = { kind: 'corner' | 'wall' | 'plot' | 'person'; id: string } | { kind: 'post'; post: Post }
export type Mode = 'plan' | 'build' | 'people'
type Draft = { from: Point[]; to: Point; valid: boolean }
const gold = 0xecc981, cream = 0xffedbc, teal = 0x8ee5d6

export function createScene(host: HTMLElement) {
  const scene = new T.Scene()
  scene.background = new T.Color('#a9b8a3')
  scene.fog = new T.FogExp2('#b9c8ae', 0.005)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 220)
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.19
  renderer.domElement.setAttribute('aria-label', 'Interactive 3D view of Crestfall')
  host.append(renderer.domElement)

  scene.add(new T.HemisphereLight(0xfff1d2, 0x929987, 2.25))
  const sun = new T.DirectionalLight(0xffdfb5, 2.75)
  sun.position.set(-21, 35, 22)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 37, bottom: -37, near: 1, far: 95 })
  sun.shadow.bias = -0.00027
  sun.shadow.normalBias = 0.065
  scene.add(sun)
  scene.add(createLandscape())

  const structures = new T.Group(), guides = new T.Group(), previews = new T.Group()
  scene.add(structures, guides, previews)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = 0.14
  controls.minZoom = 0.68
  controls.maxZoom = 2.12
  controls.minPolarAngle = 0.48
  controls.maxPolarAngle = 0.99
  controls.rotateSpeed = 0.4
  controls.zoomSpeed = 0.6
  controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.ROTATE }
  const home = new T.Vector3(-15, 44, 62)
  const homeTarget = new T.Vector3(-1.9, 0.7, 0.6)
  controls.target.copy(homeTarget)
  camera.position.copy(home)
  controls.update()
  let cameraGoal: { zoom: number; position?: T.Vector3; target?: T.Vector3 } | undefined
  renderer.domElement.addEventListener('pointerdown', () => { cameraGoal = undefined })
  renderer.domElement.addEventListener('wheel', event => {
    event.preventDefault()
    event.stopImmediatePropagation()
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 300 : 1)
    zoom(Math.exp(-T.MathUtils.clamp(delta, -160, 160) * 0.00165))
  }, { capture: true, passive: false })

  function resize() {
    const { clientWidth: w, clientHeight: h } = host
    const span = Math.max(38, 43 / (w / h))
    Object.assign(camera, { left: -span * w / h / 2, right: span * w / h / 2, top: span / 2, bottom: -span / 2 })
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  }
  new ResizeObserver(resize).observe(host)
  resize()

  const groups = new Map<string, { signature: string; group: T.Group }>()
  const animated = new Map<string, T.Group>()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const arrivals = new Map<T.Group, number>()
  const earth = new T.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1 })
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
    const geometry = new T.PlaneGeometry(36, 30, 144, 120).rotateX(-Math.PI / 2)
    const vertices = geometry.attributes.position
    const tones = new Float32Array(vertices.count * 4)
    const dark = new T.Color(0xa98259), light = new T.Color(0xc6a97f), color = new T.Color()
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
      const opacity = Math.max(gate * 0.76, insideYard ? fade * Math.max(wear * 0.91, fort.enclosed ? 0.34 + fleck * 0.32 : 0) : 0)
      color.copy(dark).lerp(light, 0.2 + fleck * 0.8)
      tones.set([color.r, color.g, color.b, opacity], i * 4)
    }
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
      const paving = new T.InstancedMesh(new RoundedBoxGeometry(1, 0.047, 0.31, 1, 0.022), flagstone, slabs.length)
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

  let model: Fort
  function sync(fort: Fort, animate: boolean) {
    if (model === fort) return
    dressCourtyard(fort)
    const seen = new Set<string>()
    function piece(key: string, signature: string, target: Target, make: () => T.Group) {
      seen.add(key)
      const old = groups.get(key)
      if (old?.signature === signature) return old.group
      if (old) {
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
      const group = piece(entry.id, `${span}:${entry.material}:${entry.gate}`, { kind: 'wall', id: entry.id }, () => wall(span, entry.material === 'stone', entry.gate))
      group.position.set(middle.x, 0, middle.z)
      group.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
      group.scale.z = face
    }
    for (const [i, c] of fort.corners.entries()) {
      const spans = fort.walls.filter(w => w.from === c.id || w.to === c.id)
      const stone = spans.some(w => w.material === 'stone'), end = spans.length === 1
      const group = piece(c.id, c.tower ? `tower:${c.tower}` : `joint:${stone}:${end}`, { kind: 'corner', id: c.id },
        () => c.tower ? tower(c.tower === 'stone') : wallJoint(stone, end))
      group.position.set(c.x, 0, c.z)
      if (c.tower) group.rotation.y = towerYaw(fort.corners, i)
    }
    for (const p of fort.plots) if (p.kind) {
      const group = piece(p.id, `${p.kind}:${p.material}`, { kind: 'plot', id: p.id }, () => building(p.kind!, p.material === 'stone'))
      group.position.set(p.x, 0, p.z)
    }
    for (const [i, p] of fort.people.entries()) {
      const group = piece(p.id, p.role, { kind: 'person', id: p.id }, () => resident(p.role, i))
      const at = resolvePost(fort, p.post)!
      if (model && (group.position.x !== at.x || group.position.z !== at.z)) {
        group.rotation.y = Math.atan2(at.x - group.position.x, at.z - group.position.z)
      } else if (!model) group.rotation.y = 0.3 + 1.1 * i
      group.position.set(at.x, at.y, at.z)
      animated.set(p.id, group)
    }
    for (const [key, { group }] of groups) if (!seen.has(key)) {
      arrivals.delete(group)
      animated.delete(key)
      groups.delete(key)
      release(group)
    }
    model = fort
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
  function disc(x: number, y: number, z: number, radius: number, color: number, parent: T.Group, target?: Target, style: 'ring' | 'diamond' | 'fill' = 'ring', overlay = false) {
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
  let plots: { target: Target; x: number; z: number; outline: T.Group; color: number }[] = []
  let badges: { at: T.Vector3; element: HTMLElement; size?: { width: number; height: number } }[] = []
  function decorate(fort: Fort, mode: Mode, selected: Target | undefined, labels: HTMLElement, onPerson: (id: string) => void, drawing: boolean, onClose: () => void) {
    for (const child of [...guides.children]) release(child)
    marks = []
    plots = []
    badges = []
    labels.replaceChildren()
    const mark = (shape: T.Mesh, radius: number, target: Target, overlay = false) => marks.push({ at: shape.position, target, radius, overlay, shape })
    function badge(x: number, y: number, z: number, text: string, css: string, click?: () => void) {
      const element = document.createElement(click ? 'button' : 'span')
      element.className = css
      element.textContent = text
      if (click) element.addEventListener('click', click)
      labels.append(element)
      const size = css === 'name-tag' ? { width: element.offsetWidth, height: element.offsetHeight } : undefined
      badges.push({ at: new T.Vector3(x, y, z), element, size })
      return element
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
          badge(c.x, y, c.z, isEnd ? 'Extend from here' : 'Close loop here', `draft-tag ${isEnd ? 'draft-end' : 'draft-close'}`, isStart ? onClose : undefined)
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
      if (p.kind ? !focused : mode !== 'build' && !(mode === 'people' && selected?.kind === 'person')) continue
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
    if (mode === 'people' && selected?.kind === 'person') {
      for (const { x, y, z, post } of positions(fort)) {
        const target = { kind: 'post', post } as const
        const occupied = fort.people.some(p => p.id !== selected.id && p.post.kind === post.kind && p.post.id === post.id && p.post.slot === post.slot)
        const elevation = y + 0.41
        disc(x, elevation - 0.012, z, 0.38, 0x202b26, guides, undefined, 'fill')
        const shape = disc(x, elevation, z, 0.48, occupied ? 0xe5bc93 : teal, guides, target, occupied ? 'ring' : 'diamond')
        mark(shape, 12, target)
      }
    }
    if (mode === 'people') for (const p of fort.people) {
      const at = resolvePost(fort, p.post)!
      const active = selected?.kind === 'person' && selected.id === p.id
      if (active) disc(at.x, at.y + 0.07, at.z, 0.69, teal, guides)
      const element = badge(at.x, at.y + 2.27, at.z, p.name, 'name-tag', () => onPerson(p.id))
      element.setAttribute('aria-pressed', String(active))
    }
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
    if (hovered === target && hoverColor === color) return
    for (const restore of restoreHover) restore()
    restoreHover = []
    hovered = target
    hoverColor = color
    if (!target) return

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
        highlight.emissive.setHex(0x9cf0d6)
        highlight.emissiveIntensity = 0.42
        lit.set(material, highlight)
      }
      mesh.material = lit.get(material)!
      restoreHover.push(() => { mesh.material = material })
    }
  }

  const ray = new T.Raycaster(), groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0)
  function pointer(x: number, y: number) {
    const { left, top, width, height } = renderer.domElement.getBoundingClientRect()
    const pos = new T.Vector2(x - left, y - top)
    ray.setFromCamera(new T.Vector2(2 * pos.x / width - 1, 1 - 2 * pos.y / height), camera)
    const world = ray.ray.intersectPlane(groundPlane, new T.Vector3())
    const point = world ? { x: Math.round(world.x * 2) / 2, z: Math.round(world.z * 2) / 2 } : undefined
    const hit = ray.intersectObjects(structures.children, true)[0]
    let obj: T.Object3D | null | undefined = hit?.object
    while (obj && !obj.userData.target) obj = obj.parent
    const front = obj?.userData.target as Target | undefined
    let best = Infinity, target: Target | undefined
    for (const marker of marks) {
      const projected = marker.at.clone().project(camera)
      const d = pos.distanceTo(new T.Vector2((projected.x + 1) * width / 2, (1 - projected.y) * height / 2))
      if (d >= marker.radius || d >= best) continue
      const depth = ray.ray.direction.dot(marker.at.clone().sub(ray.ray.origin))
      const residentAtPost = marker.target.kind === 'post' && front?.kind === 'person' && obj && distance(obj.position, marker.at) < 0.12 && Math.abs(obj.position.y - marker.at.y) < 0.5
      if (hit && hit.distance < depth - 0.18 && !residentAtPost && !marker.overlay) continue
      target = marker.target
      best = d
    }
    const plot = !target && !front && world && plots.find(p => distance(p, world) <= plotRadius + 0.07)
    return { point, target: target ?? front ?? (plot ? plot.target : undefined) }
  }

  let last = 0
  function draw(time: number) {
    const delta = Math.min((time - last) / 1000, 0.05)
    last = time
    if (cameraGoal) {
      const t = reducedMotion ? 1 : 1 - Math.exp(-delta * 10)
      camera.zoom = T.MathUtils.lerp(camera.zoom, cameraGoal.zoom, t)
      if (cameraGoal.position) camera.position.lerp(cameraGoal.position, t)
      if (cameraGoal.target) controls.target.lerp(cameraGoal.target, t)
      camera.updateProjectionMatrix()
      if (Math.abs(cameraGoal.zoom - camera.zoom) < 0.002 && (!cameraGoal.position || camera.position.distanceTo(cameraGoal.position) < 0.1)) cameraGoal = undefined
    }
    controls.update()
    if (badges.length) {
      camera.updateMatrixWorld()
      const { clientWidth: width, clientHeight: height } = host
      const placed: { left: number; right: number; top: number; bottom: number }[] = []
      for (const { at, element, size } of badges) {
        const p = at.clone().project(camera)
        element.hidden = Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.94
        const x = (p.x + 1) * width / 2
        let y = (1 - p.y) * height / 2
        if (size && !element.hidden) {
          const left = x - size.width / 2, right = x + size.width / 2
          // Keep every resident selectable when several share the same deck.
          let overlap = placed.find(b => left < b.right + 4 && right > b.left - 4 && y > b.top - 4 && y - size.height < b.bottom + 4)
          while (overlap) {
            y = overlap.top - 4
            overlap = placed.find(b => left < b.right + 4 && right > b.left - 4 && y > b.top - 4 && y - size.height < b.bottom + 4)
          }
          placed.push({ left, right, top: y - size.height, bottom: y })
        }
        element.style.left = `${x}px`
        element.style.top = `${y}px`
      }
    }
    if (!reducedMotion) {
      let i = 0
      for (const group of animated.values()) group.rotation.z = 0.038 * Math.sin(time * 0.0028 + i++ * 2.2)
    }
    for (const [group, started] of arrivals) {
      const t = Math.min((time - started) / 250, 1)
      group.scale.y = 1 - 0.13 * (1 - t) ** 3
      if (t === 1) { arrivals.delete(group); renderer.shadowMap.needsUpdate = true }
    }
    renderer.render(scene, camera)
  }
  renderer.setAnimationLoop(draw)

  function turn(radians: number) {
    const target = cameraGoal?.target ?? controls.target
    const offset = (cameraGoal?.position ?? camera.position).clone().sub(target)
    offset.applyAxisAngle(T.Object3D.DEFAULT_UP, radians)
    cameraGoal = { ...cameraGoal, zoom: cameraGoal?.zoom ?? camera.zoom, position: offset.add(target) }
  }
  function zoom(factor: number) {
    cameraGoal = { ...cameraGoal, zoom: T.MathUtils.clamp((cameraGoal?.zoom ?? camera.zoom) * factor, controls.minZoom, controls.maxZoom) }
  }

  return {
    canvas: renderer.domElement, sync, decorate, showDraft, showPlacement, hover, pointer, turn, zoom,
    focus: (at: Point) => {
      const target = new T.Vector3(at.x, 1.6, at.z)
      cameraGoal = { zoom: 1.8, target, position: camera.position.clone().sub(controls.target).add(target) }
    },
    reset: () => { cameraGoal = { zoom: 1, position: home, target: homeTarget } },
  }
}
