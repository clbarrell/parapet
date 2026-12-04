import * as T from 'three'
import { wall, wallJoint, wallStairs } from './architecture.ts'
import { footprint } from './camp-ground.ts'
import { distance, inside, wallHeight, type Point } from './model.ts'

export const timberPlans = {
  track: {name:'Track yard', cost:3, left:-14, back:-11.25, right:9, front:8.6},
  meadow: {name:'Wide meadow yard', cost:4, left:-15.5, back:-12.25, right:11, front:14.1},
} as const
export type TimberPlan = keyof typeof timberPlans
export const spanNames = {west:'River span', track:'Track span', meadow:'Meadow span', back:'Back span'} as const
export type TimberSpan = keyof typeof spanNames
export const spanIds = Object.keys(spanNames) as TimberSpan[]
export const gatePrice = 1
export const repairPrice = 1

export function timberCorners(id: TimberPlan): Point[] {
  const {left,back,right,front} = timberPlans[id]
  return [{x:left,z:back},{x:left,z:front},{x:right,z:front},{x:right,z:back}]
}

const wallDepth = .69
const opening = .86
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
  return {id,a,b,len,pivot,blocked:footprint(pivot,len/2+.09,wallDepth,true), hit:undefined as number | undefined}
}

export function timberDraft(plan: TimberPlan) {
  const corners = timberCorners(plan)
  return spanIds.map((id,i)=>spanDraft(id,corners[i],corners[(i+1)%corners.length]))
}

type Span = ReturnType<typeof spanDraft>
export type TimberContact = {id:TimberSpan; along:number; fraction:number}

export function createCampTimber(group:T.Group) {
  const guides = new T.Group()
  group.add(guides)
  const guideGeometry = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const guideMaterial = new T.MeshBasicMaterial({color:0xa6e7d4,toneMapped:false,depthWrite:false})
  const chosenMaterial = new T.MeshBasicMaterial({color:0xffdc92,toneMapped:false,depthWrite:false})
  const blockedMaterial = new T.MeshBasicMaterial({color:0xf29a7d,toneMapped:false,depthWrite:false})
  let plan:TimberPlan | undefined, spans:Span[] = []
  let gate:TimberSpan | undefined, open = false
  let obstacles = [] as {id:TimberSpan; footprint:Span['blocked']}[]
  let access: {foot:T.Vector3; landing:T.Vector3; post:T.Vector3} | undefined

  const section = (id:TimberSpan) => spans.find(span=>span.id===id)
  const gaps = (span:Span) => span.id === gate && open
    ? [[-span.len/2,-opening],[opening,span.len/2]] : [[-span.len/2,span.len/2]]

  function redraw(span:Span) {
    for (const child of [...span.pivot.children]) {
      child.traverse(object=>{
        if (object instanceof T.InstancedMesh) object.dispose()
        else if (object instanceof T.Mesh) object.geometry.dispose()
      })
      child.removeFromParent()
    }
    span.pivot.add(wall(span.len,false,span.id===gate,!open,span.hit))
    for (const [a,b] of gaps(span)) {
      const bank = groundStrip(b-a)
      bank.position.set((a+b)/2,.09,0); span.pivot.add(bank)
    }
    obstacles = spans.flatMap(segment=>{
      if (segment.id !== gate || !open) return [{id:segment.id,footprint:segment.blocked}]
      return gaps(segment).map(([lo,hi])=>({id:segment.id,footprint:footprint(segment.pivot,(hi-lo)/2,wallDepth,true,0,(hi+lo)/2)}))
    })
  }

  function build(id:TimberPlan) {
    plan = id; spans = timberDraft(id)
    for (const span of spans) { group.add(span.pivot); redraw(span) }
    for (const at of timberCorners(id)) {
      const joint = wallJoint(false,false)
      joint.position.set(at.x,0,at.z); group.add(joint)
    }
  }

  function convert(id:TimberSpan) {
    const span = section(id)!, stair = wallStairs(span.len,false,true)!
    gate = id; open = false
    const height = wallHeight('timber')
    const world = (x:number,y:number,z:number) => span.pivot.localToWorld(new T.Vector3(x,y,z))
    access = {foot:world(stair.start,0,stair.z), landing:world(stair.end-.14,height,stair.z), post:world(0,height,-1.05)}
    redraw(span)
  }

  function setGateOpen(value:boolean) {
    open = value
    redraw(section(gate!)!)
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
      const along = ((x-span.pivot.position.x)*(span.b.x-span.a.x)+(z-span.pivot.position.z)*(span.b.z-span.a.z))/span.len
      first = {id,along,fraction}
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

  return {build,convert,hit,repair,barrier,setGateOpen,markPlans,markSpans,clearGuide:()=>guides.clear(),
    inside:(at:Point)=>!!plan && inside(timberCorners(plan),at),
    get plan(){return plan}, get spans(){return spans}, get gate(){return gate},get open(){return open}, get access(){return access},
    get obstacles(){return obstacles}, get gatePassage(){return gate && footprint(section(gate)!.pivot,opening,wallDepth)}}
}
