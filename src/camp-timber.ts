import * as T from 'three'
import { lowRails, wall, wallJoint, wallStairs } from './architecture.ts'
import { footprint } from './camp-ground.ts'
import { distance, inside, wallHeight, type Point } from './model.ts'

export const timberPlans = {
  track: {name:'Track yard', cost:1, left:-14, back:-11.25, right:9, front:8.6, entryX:6.65},
  meadow: {name:'Wide meadow yard', cost:2, left:-15.5, back:-12.25, right:11, front:14.1, entryX:5.6},
} as const
export type TimberPlan = keyof typeof timberPlans
export const spanNames = {west:'River span', track:'Track span', meadow:'Meadow span', back:'Back span'} as const
export type TimberSpan = keyof typeof spanNames
export const spanIds = Object.keys(spanNames) as TimberSpan[]
export const gatePrice = 1
export const repairPrice = 1
export const palisadePrice = 2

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
  const len = distance(a,b), pivot = new T.Group()
  pivot.position.set((a.x+b.x)/2,0,(a.z+b.z)/2)
  pivot.rotation.y = Math.atan2(a.z-b.z,b.x-a.x)
  pivot.userData.target = {kind:'wall',id}
  return {id,a,b,len,pivot,blocked:footprint(pivot,len/2+.09,wallDepth,true),
    hit:undefined as number | undefined, deck:undefined as WalkDeck | undefined}
}

export function timberDraft(plan: TimberPlan) {
  const corners = timberCorners(plan)
  return spanIds.map((id,i)=>spanDraft(id,corners[i],corners[(i+1)%corners.length]))
}

type Span = ReturnType<typeof spanDraft>
export type TimberContact = {id:TimberSpan; along:number; fraction:number; low:boolean}

export function createCampTimber(group:T.Group) {
  const guides = new T.Group()
  group.add(guides)
  const guideGeometry = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const guideMaterial = new T.MeshBasicMaterial({color:0xa6e7d4,toneMapped:false,depthWrite:false})
  const chosenMaterial = new T.MeshBasicMaterial({color:0xffdc92,toneMapped:false,depthWrite:false})
  const blockedMaterial = new T.MeshBasicMaterial({color:0xf29a7d,toneMapped:false,depthWrite:false})
  let plan:TimberPlan | undefined, spans:Span[] = []
  let raised = false, gate:TimberSpan | undefined, open = false
  let obstacles = [] as {id:TimberSpan; footprint:Span['blocked']}[]
  const height = wallHeight('timber'), laneZ = -.24

  const section = (id:TimberSpan) => spans.find(span=>span.id===id)
  const at = (span:Span,x:number,y:number,z:number) => span.pivot.localToWorld(new T.Vector3(x,y,z))
  const along = (span:Span,point:Point) => ((point.x-span.pivot.position.x)*(span.b.x-span.a.x)+(point.z-span.pivot.position.z)*(span.b.z-span.a.z))/span.len
  const lane = (span:Span,x:number) => at(span,T.MathUtils.clamp(x,-span.len/2+.78,span.len/2-.22),height,laneZ)
  function runs(span:Span) {
    const end = span.len/2
    if (!raised && plan && span.id==='track') {
      // Keep the worn track as the entrance until a full gate can be built.
      const middle = timberPlans[plan].entryX-span.pivot.position.x
      return [[-end,middle-1.12],[middle+1.12,end]]
    }
    return span.id===gate && open ? [[-end,-opening],[opening,end]] : [[-end,end]]
  }

  function redraw(span:Span) {
    for (const child of [...span.pivot.children]) {
      child.traverse(object=>{
        if (object instanceof T.InstancedMesh) object.dispose()
        else if (object instanceof T.Mesh) object.geometry.dispose()
      })
      child.removeFromParent()
    }
    if (raised) span.pivot.add(wall(span.len,false,span.id===gate,!open,span.hit))
    for (const [a,b] of runs(span)) {
      const piece = raised ? groundStrip(b-a) : lowRails(b-a)
      piece.position.set((a+b)/2,raised ? .09 : 0,0); span.pivot.add(piece)
    }
  }
  function syncObstacles() {
    obstacles = spans.flatMap(segment=>{
      if (raised && (segment.id !== gate || !open)) return [{id:segment.id,footprint:segment.blocked}]
      return runs(segment).map(([lo,hi])=>({id:segment.id,footprint:footprint(segment.pivot,(hi-lo)/2,raised ? wallDepth : .145,raised,0,(hi+lo)/2)}))
    })
  }

  function buildFence(id:TimberPlan) {
    plan = id; spans = timberDraft(id)
    for (const span of spans) { group.add(span.pivot); redraw(span) }
    syncObstacles()
  }

  function raise() {
    if (!plan) return
    raised = true
    for (const span of spans) {
      setupDeck(span); redraw(span)
      const joint = wallJoint(false,false), corner = span.a
      joint.position.set(corner.x,0,corner.z); group.add(joint)
    }
    syncObstacles()
  }

  function setupDeck(span:Span) {
    const stair = wallStairs(span.len,false,span.id===gate)
    if (!stair) return
    const top = stair.end-.14, join = span.len/2-.22
    const points = {
      span:span.id,
      entry:at(span,stair.start,0,-1.5), foot:at(span,stair.start,0,stair.z), landing:at(span,top,height,stair.z),
      walkway:[at(span,join,height,-.65),lane(span,join)], align:(point:Point)=>lane(span,along(span,point)),
    }
    // Keep the same deck identity if a staffed span converts between watches.
    if (span.deck) Object.assign(span.deck,points); else span.deck = points
  }

  function post(id:TimberSpan, point?:Point) {
    const span = section(id)
    if (!span?.deck) return
    const x = T.MathUtils.clamp(point ? along(span,point) : 0,-span.len/2+.78,span.len/2-.76)
    return {deck:span.deck, point:lane(span,x)}
  }

  function convert(id:TimberSpan) {
    const span = section(id)!
    gate = id; open = false
    setupDeck(span); redraw(span); syncObstacles()
  }

  function setGateOpen(value:boolean) {
    open = value
    redraw(section(gate!)!); syncObstacles()
  }

  function hit({id,along}:TimberContact) {
    const span = section(id)!
    if (span.hit !== undefined) return false
    span.hit = T.MathUtils.clamp(along,-span.len/2+.55,span.len/2-.55)
    redraw(span)
    return true
  }

  function repair(id:TimberSpan) {
    const span = section(id)!
    span.hit = undefined
    redraw(span)
  }

  function barrier(from:Point,to:Point):TimberContact | undefined {
    let first:TimberContact | undefined
    for (const {id,footprint:shape} of obstacles) {
      const fraction = shape.entry(from,to,.09)
      if (fraction === undefined || first && first.fraction <= fraction) continue
      const span = section(id)!, x = from.x+(to.x-from.x)*fraction, z = from.z+(to.z-from.z)*fraction
      first = {id,along:along(span,{x,z}),fraction,low:!raised}
    }
    return first
  }

  function markLine({a,b,len}:Span,height:number,material:T.Material) {
    const mesh = new T.Mesh(guideGeometry,material)
    mesh.position.set((a.x+b.x)/2,height,(a.z+b.z)/2)
    mesh.rotation.y = Math.atan2(a.z-b.z,b.x-a.x)
    mesh.scale.set(len,1,.18); mesh.renderOrder=3; guides.add(mesh)
  }
  function markPlans(options:{id:TimberPlan; valid:boolean}[],selected?:TimberPlan) {
    guides.clear()
    for (const {id,valid} of options) {
      for (const span of timberDraft(id)) markLine(span,id===selected ? .093 : .083,valid ? id===selected ? chosenMaterial : guideMaterial : blockedMaterial)
    }
  }
  function markSpans(ids:TimberSpan[],selected?:TimberSpan) {
    guides.clear()
    for (const id of ids) {
      const span = section(id)
      if (span) markLine(span,2.41,id===selected ? chosenMaterial : guideMaterial)
    }
  }
  function markRaise(valid:boolean) {
    guides.clear()
    for (const span of spans) {
      markLine(span,.11,valid ? chosenMaterial : blockedMaterial)
      markLine(span,wallHeight('timber')+.06,valid ? chosenMaterial : blockedMaterial)
    }
  }

  return {buildFence,raise,convert,hit,repair,barrier,setGateOpen,markPlans,markSpans,markRaise,post,clearGuide:()=>guides.clear(),
    warningPoint(id:TimberSpan) { const span = section(id); return span && (post(id)?.point ?? at(span,0,.67,0)) },
    inside:(at:Point)=>!!plan && inside(timberCorners(plan),at),
    get plan(){return plan}, get raised(){return raised}, get spans(){return spans}, get gate(){return gate},get open(){return open},
    get gatePost() { const span = gate && section(gate); return span?.deck && {deck:span.deck,point:at(span,0,height,-1.05)} },
    get obstacles(){return obstacles}, get gatePassage(){return gate && footprint(section(gate)!.pivot,opening,wallDepth)}}
}
