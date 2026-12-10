import * as T from 'three'
import { lowRails, wall, wallJoint, wallStairs } from './architecture.ts'
import { footprint } from './camp-ground.ts'
import { meadowY } from './landscape.ts'
import { distance, inside, wallHeight, type Point } from './model.ts'
import type { CampArt } from './camp-art.ts'

export const timberPlans = {
  track: {name:'Track yard', cost:1, left:-14, back:-11.25, right:9, front:8.6, entryX:6.65},
  meadow: {name:'Wide meadow yard', cost:2, left:-15.5, back:-12.25, right:11, front:14.1, entryX:5.6},
} as const
export type TimberPlan = keyof typeof timberPlans
export const spanNames = {west:'River span', track:'Track span', meadow:'Meadow span', back:'Back span'} as const
export type TimberSpan = keyof typeof spanNames
export const spanIds = Object.keys(spanNames) as TimberSpan[]
export const gatePrice = 4
export const repairPrice = 1
export const palisadePrice = 7
export const stoneGatePrice = 15
export const stoneSpanPrice = 11
export type Masonry = 'stonegate'|'stonewall'

export function timberCorners(id: TimberPlan): Point[] {
  const {left,back,right,front} = timberPlans[id]
  return [{x:left,z:back},{x:left,z:front},{x:right,z:front},{x:right,z:back}]
}

const wallDepth = .69
const opening = .86
export type WalkDeck = {
  span?:TimberSpan; entry:T.Vector3; foot:T.Vector3; landing:T.Vector3;
  walkway:T.Vector3[]; align?:(point:Point)=>T.Vector3;
}
const bankMaterial = new T.MeshStandardMaterial({color:0x8d7753,roughness:1})
function groundStrip(len:number) {
  const geometry = new T.BoxGeometry(len,.24,1.66)
  const points = geometry.getAttribute('position')
  for (let i=0; i<points.count; i++) if (points.getY(i) > 0) points.setZ(i,points.getZ(i)*.66)
  geometry.computeVertexNormals()
  const bank = new T.Mesh(geometry,bankMaterial)
  bank.castShadow = bank.receiveShadow = true
  return bank
}

function spanDraft(id: TimberSpan, a:Point, b:Point) {
  const len = distance(a,b), pivot = new T.Group(), picker = new T.Group()
  pivot.position.set((a.x+b.x)/2,0,(a.z+b.z)/2)
  pivot.rotation.y = Math.atan2(a.z-b.z,b.x-a.x)
  pivot.userData.target = {kind:'wall',id}
  picker.position.copy(pivot.position); picker.rotation.copy(pivot.rotation)
  picker.userData.pickAssist='fence'
  const stair = wallStairs(len,true,false)!
  const stairAccess = footprint(pivot,(stair.end-stair.start)/2+.12,.47,false,-1.22,(stair.start+stair.end)/2)
  return {id,a,b,len,pivot,picker,blocked:footprint(pivot,len/2+.09,wallDepth,true),stairAccess,
    stone:false, hit:undefined as number | undefined, breach:undefined as number|undefined, deck:undefined as WalkDeck | undefined}
}

export function timberDraft(plan: TimberPlan) {
  const corners = timberCorners(plan)
  return spanIds.map((id,i)=>spanDraft(id,corners[i],corners[(i+1)%corners.length]))
}

type Span = ReturnType<typeof spanDraft>
export type TimberContact = {id:TimberSpan; along:number; fraction:number; low:boolean; stone:boolean}

export function createCampTimber(group:T.Group) {
  const guides = new T.Group()
  group.add(guides)
  const guideGeometry = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const guideMaterial = new T.MeshBasicMaterial({color:0xa6e7d4,toneMapped:false,depthWrite:false})
  const chosenMaterial = new T.MeshBasicMaterial({color:0xffdc92,toneMapped:false,depthWrite:false})
  const blockedMaterial = new T.MeshBasicMaterial({color:0xf29a7d,toneMapped:false,depthWrite:false})
  const previewMaterial = new T.MeshBasicMaterial({color:0xc4e9cf,transparent:true,opacity:.65,depthWrite:false})
  const pickGeometry = new T.BoxGeometry(1,1,1)
  const pickMaterial = new T.MeshBasicMaterial({visible:false})
  const originalMaterials = new WeakMap<T.Mesh,T.MeshStandardMaterial>()
  const warmMaterials = new WeakMap<T.MeshStandardMaterial,T.MeshStandardMaterial>()
  const warmColor = new T.Color().setRGB(1.23,1.12,.96)
  let highlighted:Span|undefined
  let plan:TimberPlan | undefined, spans:Span[] = []
  let raised = false, gate:TimberSpan | undefined, open = false, stoneGate = false, forcedOpen = false
  let sallyOpen = false
  const gateOpen = () => open || forcedOpen
  let masonryGhost:T.Group | undefined
  let masonryPreview:Parameters<typeof previewStone> | undefined
  let timberFront:T.Group | undefined, stoneFront:T.Group | undefined
  let timberCorner:T.Group | undefined, stoneCorner:T.Group | undefined
  const joints = new Map<TimberSpan,T.Group>()
  let obstacles = [] as {id:TimberSpan; footprint:Span['blocked']}[]
  const timberHeight = wallHeight('timber'), stoneHeight = wallHeight('stone'), laneZ = -.24

  const section = (id:TimberSpan) => spans.find(span=>span.id===id)
  const at = (span:Span,x:number,y:number,z:number) => span.pivot.localToWorld(new T.Vector3(x,y,z))
  const along = (span:Span,point:Point) => ((point.x-span.pivot.position.x)*(span.b.x-span.a.x)+(point.z-span.pivot.position.z)*(span.b.z-span.a.z))/span.len
  const high = (span:Span) => span.stone || span.id===gate && stoneGate
  const height = (span:Span) => high(span) ? stoneHeight : timberHeight
  const lane = (span:Span,x:number) => at(span,T.MathUtils.clamp(x,-span.len/2+.78,span.len/2-.22),height(span),laneZ)
  function fenceRuns(span:Span,id:TimberPlan) {
    const end = span.len/2
    if (span.id!=='track') return [[-end,end]]
    const middle = timberPlans[id].entryX-span.pivot.position.x
    return [[-end,middle-1.12],[middle+1.12,end]]
  }
  function runs(span:Span,showSally=false) {
    const end = span.len/2
    if (!raised && plan) return fenceRuns(span,plan)
    if (span.id===gate && (gateOpen() || showSally && sallyOpen)) return [[-end,-opening],[opening,end]]
    if (span.breach!==undefined) return [[-end,span.breach-1.04],[span.breach+1.04,end]]
    return [[-end,end]]
  }

  function release(child:T.Object3D) {
    const geometries = new Set<T.BufferGeometry>()
    child.traverse(object=>{
      if (object instanceof T.InstancedMesh) object.dispose()
      if (object instanceof T.Mesh && !object.geometry.userData.architectureShared) geometries.add(object.geometry)
    })
    geometries.forEach(geometry=>geometry.dispose())
    child.removeFromParent()
  }
  function redraw(span:Span) {
    for (const child of [...span.pivot.children]) release(child)
    span.picker.clear()
    if (raised) span.pivot.add(wall(span.len,span.stone,span.id===gate,!(gateOpen() || sallyOpen),span.hit,stoneGate,
      span.id===gate ? (stoneGate ? stoneFront : timberFront)?.clone() : undefined,span.breach))
    for (const [a,b] of runs(span,true)) {
      const jamb = span.id==='track' && !raised ? a===-span.len/2 ? 'right' : 'left' : undefined
      const piece = raised ? groundStrip(b-a) : lowRails(b-a,jamb)
      piece.position.set((a+b)/2,raised ? .09 : 0,0); span.pivot.add(piece)
      const top=raised ? height(span)+.92 : 1.3
      const hit=new T.Mesh(pickGeometry,pickMaterial)
      hit.position.set((a+b)/2,top/2,0)
      hit.scale.set(b-a+.16,top,raised?1.68:.94)
      hit.userData.target=span.pivot.userData.target
      span.picker.add(hit)
    }
    if (span===highlighted) tintSpan(span,true)
  }
  function syncObstacles() {
    obstacles = spans.flatMap(segment=>{
      if (raised && segment.breach===undefined && (segment.id !== gate || !gateOpen())) return [{id:segment.id,footprint:segment.blocked}]
      return runs(segment).map(([lo,hi])=>({id:segment.id,footprint:footprint(segment.pivot,(hi-lo)/2,raised ? wallDepth : .145,raised,0,(hi+lo)/2)}))
    })
  }

  function buildFence(id:TimberPlan) {
    plan = id; spans = timberDraft(id)
    for (const span of spans) { group.add(span.pivot,span.picker); redraw(span) }
    syncObstacles()
  }

  function raise() {
    if (!plan) return
    raised = true
    for (const span of spans) { setupDeck(span); redraw(span); drawJoint(span) }
    syncObstacles()
  }

  function setupDeck(span:Span) {
    const stair = wallStairs(span.len,high(span),span.id===gate)
    if (!stair) return
    const top = stair.end-.14, join = span.len/2-.22
    const points = {
      span:span.id,
      entry:at(span,stair.start,0,-1.5), foot:at(span,stair.start,0,stair.z), landing:at(span,top,height(span),stair.z),
      walkway:[at(span,join,height(span),-.65),lane(span,join)], align:(point:Point)=>lane(span,along(span,point)),
    }
    // Keep the same deck identity if a staffed span converts between watches.
    if (span.deck) Object.assign(span.deck,points); else span.deck = points
  }

  function post(id:TimberSpan, point?:Point, offset=0) {
    const span = section(id)
    if (!span?.deck) return
    const first=-span.len/2+.78, last=span.len/2-.76
    const center=T.MathUtils.clamp(point ? along(span,point) : 0,first,last)
    const x=T.MathUtils.clamp(center+offset,first,last)
    return {deck:span.deck, point:lane(span,x)}
  }

  function gatePostAt(id:TimberSpan) {
    const span = section(id)
    return span?.deck && {deck:span.deck,point:at(span,0,height(span),-1.05)}
  }

  function drawJoint(span:Span) {
    const previous = spans[(spans.indexOf(span)+spans.length-1)%spans.length], old = joints.get(span.id)
    if (old) release(old)
    const stone = span.stone || previous.stone
    const joint = wallJoint(stone,false)
    // The cap must clear the lower landing where different deck heights meet.
    joint.scale.y = Math.min(height(span),height(previous))/(stone ? stoneHeight : timberHeight)
    joint.position.set(span.a.x,0,span.a.z); group.add(joint); joints.set(span.id,joint)
    const model = (span.stone && previous.stone ? stoneCorner : timberCorner)?.clone()
    if (model) {
      const angles = [span.pivot.rotation.y,previous.pivot.rotation.y]
      const x = Math.sin(angles[0])+Math.sin(angles[1]), z = Math.cos(angles[0])+Math.cos(angles[1])
      const distance = span.stone && previous.stone ? .90 : .71
      model.position.set(span.a.x+distance*x,0,span.a.z+distance*z)
      model.rotation.y = Math.atan2(x,z)
      joint.add(model)
      model.position.sub(joint.position)
      model.scale.y /= joint.scale.y
    }
  }

  function stoneEntry(id:TimberSpan) {
    const span = section(id)
    const stair = span && wallStairs(span.len,true,span.id===gate)
    return span && stair && at(span,stair.start,0,-1.5)
  }

  function buildStone(project:Masonry,id:TimberSpan) {
    const span = section(id)!
    if (project==='stonegate') stoneGate = true
    else span.stone = true
    setupDeck(span); redraw(span); drawJoint(span)
    drawJoint(spans[(spans.indexOf(span)+1)%spans.length])
  }

  function approach(id:TimberSpan,fromMeadow=false) {
    const span = section(id)
    if (!span) return
    const gap=!raised && id==='track' && plan ? timberPlans[plan].entryX-span.pivot.position.x : 0
    // The river side has a narrow strip of ground between the fence and the bluff lip.
    const way = id==='west' ? [[18.3-span.pivot.position.z,-8.5],[14.85-span.pivot.position.z,1.55],[span.len*.31,1.55],[0,1.55]]
      : id==='back' ? [[-span.len/2-6.5,6.4],[-9,4],[0,2.1]]
      : id==='track' && fromMeadow ? [[span.len/2+11,3.8],[span.len/2+3.5,3.8],[gap+4,2.1],[gap,2.1]]
        : [[16.5,15],[6,9],[gap,2.1]]
    return [...way.map(([x,z])=>at(span,x,0,z)),at(span,gap,0,0),at(span,gap,0,-1.62)]
  }

  function convert(id:TimberSpan) {
    const span = section(id)!
    sallyOpen = false
    gate = id; open = false
    setupDeck(span); redraw(span); syncObstacles()
  }

  function setGateOpen(value:boolean) {
    open = value
    redraw(section(gate!)!); syncObstacles()
  }
  function showSally(value:boolean) {
    if (sallyOpen===value) return
    sallyOpen=value
    const span=gate && section(gate)
    if (span && !gateOpen()) redraw(span)
  }

  function hit({id,along}:TimberContact) {
    const span = section(id)!
    if (span.hit !== undefined) return false
    span.hit = T.MathUtils.clamp(along,-span.len/2+.55,span.len/2-.55)
    redraw(span)
    return true
  }

  function breach(id:TimberSpan) {
    const span=section(id)
    if (!span) return
    span.hit=span.breach=0
    if (id===gate) forcedOpen=true
    redraw(span); syncObstacles()
  }

  function repair(id:TimberSpan) {
    const span = section(id)!
    span.breach = span.hit = undefined
    if (id===gate) forcedOpen = false
    redraw(span); syncObstacles()
  }

  function vulnerableGate() {
    return !!gate && (gateOpen() || section(gate)?.hit!==undefined)
  }
  const canForceGate = (contact:TimberContact) =>
    contact.id===gate && Math.abs(contact.along)<=1.1 && !gateOpen() && vulnerableGate()
  function forceGate(contact:TimberContact) {
    if (!canForceGate(contact)) return false
    forcedOpen = true
    redraw(section(contact.id)!); syncObstacles()
    return true
  }

  function barrier(from:Point,to:Point):TimberContact | undefined {
    let first:TimberContact | undefined
    for (const {id,footprint:shape} of obstacles) {
      const fraction = shape.entry(from,to,.09)
      if (fraction === undefined || first && first.fraction <= fraction) continue
      const span = section(id)!, x = from.x+(to.x-from.x)*fraction, z = from.z+(to.z-from.z)*fraction
      const face = along(span,{x,z})
      first = {id,along:face,fraction,low:!raised,stone:id===gate && Math.abs(face)<1.1 ? stoneGate : span.stone}
    }
    return first
  }

  function markLine({a,b}:Span,height:number,material:T.Material) {
    const mesh = new T.Mesh(guideGeometry,material)
    mesh.position.set((a.x+b.x)/2,height,(a.z+b.z)/2)
    mesh.rotation.y = Math.atan2(a.z-b.z,b.x-a.x)
    mesh.scale.set(distance(a,b),1,.18); mesh.renderOrder=3; guides.add(mesh)
  }
  function markPlans(options:{id:TimberPlan; valid:boolean}[],selected?:TimberPlan) {
    guides.clear()
    for (const {id,valid} of options) {
      for (const span of timberDraft(id)) for (const [lo,hi] of fenceRuns(span,id)) {
        markLine({...span,a:at(span,lo,0,0),b:at(span,hi,0,0)},id===selected ? .093 : .083,valid ? id===selected ? chosenMaterial : guideMaterial : blockedMaterial)
      }
    }
  }
  function markSpans(ids:TimberSpan[],selected?:TimberSpan) {
    guides.clear()
    for (const id of ids) {
      const span = section(id)
      if (span && !selected) markLine(span,height(span)+.56,guideMaterial)
    }
    const span = selected && section(selected)
    if (!span) return
    for (const x of [-opening,opening]) {
      const edge = new T.Mesh(guideGeometry,chosenMaterial)
      edge.position.copy(at(span,x,.045,0))
      edge.rotation.y = span.pivot.rotation.y
      edge.scale.set(.12,1,2.85); edge.renderOrder=3; guides.add(edge)
    }
    for (const face of [.94,-1.45]) {
      for (const x of [-opening,opening]) {
        const upright = new T.Mesh(gateJambGeometry,chosenMaterial)
        upright.position.copy(at(span,x,1.38,face)); guides.add(upright)
      }
      const lintel = new T.Mesh(gateLintelGeometry,chosenMaterial)
      lintel.position.copy(at(span,0,2.75,face)); lintel.rotation.y = span.pivot.rotation.y; guides.add(lintel)
    }
    for (let i=0;i<6;i++) {
      const print = new T.Mesh(gatePrintGeometry,chosenMaterial)
      const point = span.id==='west' ? at(span,.3+i*.41,0,i%2 ? 1.69 : 1.32) : at(span,i%2 ? .2 : -.2,0,2.15+i*.4)
      point.y = meadowY(point.x,point.z)+.16
      // Mark only the approach immediately outside the proposed gate.
      print.position.copy(point); print.rotation.y = span.pivot.rotation.y; print.renderOrder = 3; guides.add(print)
    }
    return at(span,0,0,0)
  }
  function lowFenceAt(point:Point) {
    if (!raised) return obstacles.find(section=>section.footprint.crosses(point,point,.44))?.id
  }
  function tintSpan(span:Span,enabled:boolean) {
    span.pivot.traverse(part=>{
      if (!(part instanceof T.Mesh) || !(part.material instanceof T.MeshStandardMaterial) || part.material===bankMaterial) return
      const original=originalMaterials.get(part) ?? part.material
      if (!enabled) { part.material=original; return }
      let warm=warmMaterials.get(original)
      if (!warm) {
        warm=original.clone()
        warm.color.multiply(warmColor)
        warm.emissive.set(0xd58d47)
        warm.emissiveIntensity=.16
        warmMaterials.set(original,warm)
      }
      originalMaterials.set(part,original)
      part.material=warm
    })
  }
  function highlightSpan(id?:TimberSpan) {
    const span=id ? section(id) : undefined
    if (highlighted===span) return
    if (highlighted) tintSpan(highlighted,false)
    highlighted=span
    if (span) tintSpan(span,true)
  }

  function markRaise(valid:boolean) {
    guides.clear()
    for (const span of spans) {
      markLine(span,.11,valid ? chosenMaterial : blockedMaterial)
      markLine(span,wallHeight('timber')+.06,valid ? chosenMaterial : blockedMaterial)
    }
  }

  function clearGuide() {
    guides.clear()
    masonryPreview = undefined
    if (masonryGhost) { release(masonryGhost); masonryGhost = undefined }
    for (const span of spans) span.pivot.visible = span.picker.visible = true
  }

  function previewStone(ids:TimberSpan[],project:Masonry,selected?:TimberSpan,valid=true) {
    clearGuide()
    masonryPreview = [ids,project,selected,valid]
    for (const span of spans) {
      if (project==='stonewall' && (selected ? span.id===selected : ids.includes(span.id))) {
        markLine(span,stoneHeight+.68,selected ? valid ? chosenMaterial : blockedMaterial : guideMaterial)
      }
    }
    const span = selected && section(selected)
    if (!span) return
    const midpoint = at(span,0,0,0)
    if (valid) {
      const stoneGatePreview = project==='stonegate' || stoneGate
      masonryGhost = wall(project==='stonegate' ? 4.2 : span.len,project==='stonewall' || span.stone,span.id===gate,!gateOpen(),span.hit,stoneGatePreview,
        span.id===gate ? (stoneGatePreview ? stoneFront : timberFront)?.clone() : undefined)
      masonryGhost.position.copy(midpoint); masonryGhost.rotation.y = span.pivot.rotation.y
      masonryGhost.traverse(o=>{ if (o instanceof T.Mesh) { o.material = previewMaterial; o.castShadow = o.receiveShadow = false } })
      if (project==='stonewall') span.pivot.visible = span.picker.visible = false
      group.add(masonryGhost)
    }
    return midpoint
  }

  const gateJambGeometry = new T.BoxGeometry(.13,2.8,.13)
  const gateLintelGeometry = new T.BoxGeometry(2*opening+.13,.13,.13)
  const gatePrintGeometry = new T.BoxGeometry(.23,.045,.37)
  return {buildFence,raise,convert,hit,breach,repair,barrier,setGateOpen,showSally,vulnerableGate,canForceGate,forceGate,markPlans,markSpans,markRaise,post,gatePostAt,approach,clearGuide,lowFenceAt,highlightSpan,
    buildStone,previewStone,stoneEntry,
    useArt(art:CampArt) {
      const timber = art.get('GateTimber'), stone = art.get('GateStone')
      timberFront = timber ?? timberFront; stoneFront = stone ?? stoneFront
      if (timber || stone) {
        const span = gate && section(gate)
        if (span) redraw(span)
        if (masonryPreview) previewStone(...masonryPreview)
      }
      const newTimber = art.get('CornerTimber'), newStone = art.get('CornerStone')
      if (newTimber || newStone) {
        timberCorner = newTimber ?? timberCorner; stoneCorner = newStone ?? stoneCorner
        if (raised) spans.forEach(drawJoint)
      }
    },
    pressure(id:TimberSpan) {
      const span=section(id)
      return span ? {damaged:span.hit!==undefined,stone:high(span)} : undefined
    },
    warningPoint(id:TimberSpan,point?:Point) {
      const span = section(id)
      return span && (post(id,point)?.point ?? at(span,point ? along(span,point) : 0,.67,0))
    },
    inside:(at:Point)=>!!plan && inside(timberCorners(plan),at),
    get plan(){return plan}, get raised(){return raised}, get spans(){return spans}, get gate(){return gate},get open(){return gateOpen()},get forcedOpen(){return forcedOpen},get stoneGate(){return stoneGate},
    get gatePost() { return gate && gatePostAt(gate) },
    get obstacles(){return obstacles}, get gatePassage(){return gate && footprint(section(gate)!.pivot,opening,wallDepth)}}
}
