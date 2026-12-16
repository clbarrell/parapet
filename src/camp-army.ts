import * as T from 'three'
import { groundRoute, onTerrace, type Footprint } from './camp-ground.ts'
import { spanIds, type createCampTimber, type TimberSpan, type WalkDeck } from './camp-timber.ts'
import { bluffClearance, meadowY } from './landscape.ts'
import type { Point } from './model.ts'

export const muster = {
  garrison:{role:'Guard',plural:'Guards',count:1,price:1,capacity:4},
  barracks:{role:'Infantry',plural:'Infantry',count:4,price:3,capacity:16},
  range:{role:'Archer',plural:'Archers',count:6,price:4,capacity:18},
  stable:{role:'Knight',plural:'Knights',count:6,price:5,capacity:12},
} as const
export type MusterHall = keyof typeof muster
export const musterHalls = Object.keys(muster) as MusterHall[]
export const tentGuardCapacity = 2
export const reinforcing = [8,14,24,40,64,100] as const
const victoryGold = [3,5,7,10,14,20]
const siegeLanes:TimberSpan[][] = [
  ['meadow'], ['track','meadow'], ['meadow','west'], ['back','track'], ['meadow','track','west'], ['meadow','track','back'],
]
const stats = {
  Guard:{health:8,range:4.4,damage:2,cooldown:.65,speed:4.6},
  Infantry:{health:10,range:4.5,damage:2.8,cooldown:.75,speed:4.7},
  Archer:{health:6,range:12,damage:1.8,cooldown:.9,speed:4.8},
  Knight:{health:14,range:4.6,damage:3.9,cooldown:.85,speed:6.4},
}
type Role = keyof typeof stats
type Timber = ReturnType<typeof createCampTimber>
type CombatPose = {swingAt?:number; hitAt?:number; fallAt?:number}
type FieldGate = {id:TimberSpan; at:T.Vector3; entry:T.Vector3; outside:T.Vector3; axis:T.Vector3; wing:T.Vector3; bias:number}
type Troop = CombatPose & {
  id:string; squad:string; role:Role; hall:MusterHall; hp:number; at:T.Vector3; home:T.Vector3; yaw:number; stride:number
  path:T.Vector3[]; deck?:WalkDeck; post?:TimberSpan; order?:TimberSpan; groundPost?:boolean; cooldown:number
  nightPost?:TimberSpan|'grain'
  field?:T.Vector3; transit?:FieldGate; wait?:number; stepped?:boolean; orderedFor?:number
}
type Posting = {person:Troop; path:T.Vector3[]; span?:TimberSpan; deck?:WalkDeck}
type Sentry = {at:T.Vector3; deck?:WalkDeck; range:number; travel:number}
export type WatchingGuard = {id:string; at:T.Vector3}
export type GuardChallenge = {guard:WatchingGuard; toward:T.Vector3; reach:number; beam:number}
const lanternRange = 20
const troopDestination = (person:Troop):TimberSpan|'grain'|'ground'|'field'|undefined =>
  person.field ? 'field' : person.order ?? person.nightPost ?? (person.groundPost?'ground':undefined)
type Engine = 'ram'|'thrower'
type Enemy = CombatPose & {
  hp:number; at:T.Vector3; yaw:number; stride:number; path:T.Vector3[]; engine?:Engine
  contact:boolean; stopped:boolean; cooldown:number
  fleeing?:boolean; departed?:boolean; stepped?:boolean; file?:T.Vector3; escape?:T.Vector3[]
}
type Front = {
  id:TimberSpan; at:T.Vector3; entry:T.Vector3; units:Enemy[]; hp:number; maxHP:number; breached:boolean;
  captured:boolean; initial:number; trace:T.Vector3[]
  field?:{deployed:number; lost:number; stopped:number; clash:boolean; withdrawn:boolean; routed:boolean}
  spread?:boolean
}
type Battle = {
  stage:number; fronts:Front[]; count:number; engines:number; lost:number; elapsed:number; end:number
  result?:'held'|'breached'; exposed:boolean;
}
const v = (x:number,y:number,z:number) => new T.Vector3(x,y,z)
const ground = (x:number,z:number) => v(x,0,z)
const flatDistance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z)
const face = (person:Troop|Enemy,point:T.Vector3) => { person.yaw=Math.atan2(point.x-person.at.x,point.z-person.at.z) }
const sideOf = (gate:FieldGate,point:T.Vector3) => (point.x-gate.at.x)*gate.axis.x+(point.z-gate.at.z)*gate.axis.z
const groundAt = (point:T.Vector3) => point.clone().setY(meadowY(point.x,point.z))
const tickRate = .1
const cart = ground(5.55,-3.72)
const colors = {Guard:0x24675d,Infantry:0x328f87,Archer:0x547750,Knight:0x386aa2,enemy:0xad5137}
type Figure = {role:Role|'enemy'; at:T.Vector3; yaw:number; stride:number; mounted?:boolean; engine?:Engine; pick?:string; selected?:boolean; ordered?:number; challenge?:GuardChallenge;
  swing?:number; recoil?:number; fall?:number}

function miniatures(group:T.Group) {
  const material = new T.MeshStandardMaterial({roughness:.8})
  const make = (geometry:T.BufferGeometry, capacity:number):T.InstancedMesh => {
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.castShadow=mesh.receiveShadow=true; mesh.frustumCulled=false; mesh.count=0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(mesh)
    return mesh
  }
  const blocks=make(new T.BoxGeometry(1,1,1),1750)
  const heads=make(new T.SphereGeometry(.5,8,5),180)
  const helms=make(new T.CylinderGeometry(.35,.5,1,8),180)
  const shields=make(new T.CylinderGeometry(.5,.47,1,7),175)
  const inks=make(new T.RingGeometry(.36,.55,4).rotateX(-Math.PI/2),50)
  inks.material=new T.MeshBasicMaterial({color:0xa7ffdd,toneMapped:false,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3})
  inks.castShadow=inks.receiveShadow=false
  inks.raycast=()=>{}
  const picks=make(new T.BoxGeometry(.72,1.66,.74).translate(0,.8,0),50)
  picks.material=new T.MeshBasicMaterial({visible:false})
  picks.castShadow=picks.receiveShadow=false
  picks.userData.target={kind:'person',id:'garrison'}
  const targets:{kind:'person';id:string}[]=[]
  picks.userData.instanceTargets=targets
  const lantern=new T.Group()
  lantern.name='Guard lantern'; lantern.visible=false
  group.add(lantern)
  const iron=new T.MeshStandardMaterial({color:0x423129,roughness:.8})
  const amber=new T.MeshStandardMaterial({color:0xffb650,emissive:0xff9833,roughness:.7})
  function lanternPart(x:number,y:number,z:number,w:number,h:number,d:number,material:T.Material) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material)
    mesh.position.set(x,y,z); lantern.add(mesh)
  }
  lanternPart(0,-.24,0,.29,.36,.29,amber)
  for (const y of [-.42,-.055]) lanternPart(0,y,0,.36,.075,.36,iron)
  for (const x of [-.15,.15]) for (const z of [-.15,.15]) lanternPart(x,-.24,z,.045,.37,.045,iron)
  lanternPart(0,-.008,0,.14,.1,.07,iron)
  const light=new T.PointLight(0xffae63,0,6.8,1.55)
  light.position.y=-.2; lantern.add(light)
  const beam=new T.SpotLight(0xffbf89,0,lanternRange+8,.28,.74,1)
  beam.position.copy(light.position); lantern.add(beam); group.add(beam.target)
  const pose=new T.Object3D(), base=new T.Object3D(), matrix=new T.Matrix4(), color=new T.Color()
  const batch=[blocks,heads,helms,shields,inks,picks]
  function part(mesh:T.InstancedMesh,tint:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,rz=0) {
    pose.position.set(x,y,z); pose.scale.set(w,h,d); pose.rotation.set(rx,0,rz)
    pose.updateMatrix()
    const i=mesh.count++
    mesh.setMatrixAt(i,matrix.multiplyMatrices(base.matrix,pose.matrix))
    mesh.setColorAt(i,color.setHex(tint))
  }
  return (figures:Figure[])=>{
    targets.length=0
    lantern.visible=false
    for (const mesh of batch) mesh.count=0
    for (const f of figures) {
      const swing=f.swing??0, recoil=f.recoil??0, fall=f.fall??0
      const drive=.26*swing-.18*recoil
      base.position.copy(f.at); base.position.x+=Math.sin(f.yaw)*drive; base.position.z+=Math.cos(f.yaw)*drive
      base.rotation.set(.35*swing-.35*recoil,f.yaw,1.48*fall,'YXZ')
      base.scale.setScalar(1-.27*fall**4); base.updateMatrix()
      if (f.engine) {
        const ram=f.engine==='ram'
        for (const x of [-.66,.66]) for (const z of [-.68,.68]) {
          part(shields,0x68472d,x,.34,z,.69,.22,.69,0,Math.PI/2)
          part(blocks,0x96653e,x,.87,z,.14,1.55,.14)
        }
        part(blocks,0x603b2b,0,.52,0,1.38,.2,1.8)
        if (ram) {
          part(blocks,0x9b6f48,0,1.58,0,1.64,.25,1.99)
          part(blocks,0x665144,0,.97,.23+.46*swing,.36,.35,2.16)
          part(blocks,0x685d56,0,.97,1.36+.46*swing,.41,.38,.27)
        } else {
          for (const x of [-.54,.54]) part(blocks,0x9d7250,x,1.16,0,.16,1.43,.17,-.5)
          part(blocks,0xc09565,0,1.58,.18,.21,.2,2.67,-.27-.73*swing)
          part(blocks,0x473835,0,1.58,-1.12,.68,.52,.49)
        }
        continue
      }
      const cloth=colors[f.role], helmet=f.role==='enemy'?0x544543:0x58676b
      const gait=Math.sin(f.stride*5.2)*.64, lift=f.mounted?.69:0
      if (f.mounted) {
        part(blocks,0x674a37,0,.75,0,.6,.49,1.38)
        part(blocks,0x77553e,0,1.00,.56,.37,.66,.37,.30)
        part(blocks,0x75533c,0,1.29,.79,.35,.28,.56,.30)
        part(blocks,0x4f372c,0,1.32,.55,.21,.46,.16,-.22)
        part(blocks,0x54362c,0,.62,-.78,.14,.64,.18,.52)
        part(blocks,0x658eb0,0,.79,-.14,.64,.32,.66)
        for (const x of [-.17,.17]) for (const z of [-.44,.43])
          part(blocks,0x5b4131,x,.34,z,.15,.50,.15,gait*Math.sign(x*z)*.55)
      }
      for (const x of [-.13,.13]) {
        part(blocks,0x483932,x,.31+lift,0,.17,.51,.19,gait*Math.sign(x))
        if (f.challenge===undefined || x<0) {
          const arm=x>0?swing:recoil*.5
          part(blocks,cloth,x*1.95,.91+lift+.12*arm,.04+(f.challenge?.reach??0)*.12+arm*.26,.15,.37,.17,.31-gait*Math.sign(x)*.34-arm*1.5)
        }
      }
      part(blocks,cloth,0,.83+lift,0,.44,.60,.32)
      part(blocks,0xa4895d,0,.69+lift,.01,.46,.08,.34)
      part(heads,0xc6a181,0,1.20+lift,.02,.31,.34,.29)
      part(helms,helmet,0,1.36+lift,0,.36,.20,.34)
      if (f.role==='Archer') {
        for (const sign of [-1,1])
          part(blocks,0xc3a36b,.34,1.02+sign*.23+lift,.22,.067,.51,.065,0,-sign*.43)
        part(blocks,0x8a7355,.24,1.03+lift,.22,.025,.72,.024)
      } else {
        const reach=f.challenge?.reach
        part(shields,f.role==='enemy'?0xbb7849:0xa4c7c1,-.31,.89+lift+(reach??0)*.15+recoil*.22,.21+(reach??0)*.2,.44,.11,.48,Math.PI/2-recoil*.5)
        if (reach===undefined) {
          const shaft=f.role==='Guard'||f.role==='Infantry'
          part(blocks,shaft?0xcdb486:0xd8ddd1,.34+.2*swing,.98+lift+.21*swing,.15+.42*swing,.055,
            f.role==='Knight'?1.24:.9,.061,1.36*swing,-.28-.55*swing)
        }
        else {
          const y=.91+.67*reach, z=.17+.48*reach
          const dy=y-1.07, length=Math.hypot(dy,z)
          part(blocks,cloth,.27,(y+1.07)/2,z/2,.17,length+.09,.18,Math.atan2(z,dy))
          part(blocks,0xc6a181,.27,y,z,.17,.18,.16)
          lantern.visible=true
          lantern.position.set(.27,y,z+.08).applyMatrix4(base.matrix)
          lantern.rotation.y=f.yaw
          amber.emissiveIntensity=.2+2.4*reach
          light.intensity=5+37*reach
          beam.target.position.copy(f.challenge!.toward).y+=.62
          beam.intensity=f.challenge!.beam*3.8*lantern.position.distanceTo(beam.target.position)
        }
      }
      if (f.selected || f.ordered) {
        const ringScale=1.14+(f.ordered??0)*.53
        part(inks,0xffffff,0,.075,0,ringScale,1,ringScale)
      }
      if (f.pick) {
        targets.push({kind:'person',id:f.pick})
        part(picks,0xffffff,0,0,0,1,1+lift*.5,1)
      }
    }
    for (const mesh of batch) {
      mesh.instanceMatrix.needsUpdate=true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate=true
    }
    picks.computeBoundingSphere()
  }
}

export function createCampArmy(scene:T.Group,timber:Timber,reduced:boolean,obstacles:()=>Footprint[],occupied:()=>T.Vector3[],
  maud:()=>{at:T.Vector3;span?:TimberSpan}|undefined, guardCapacity=()=>muster.garrison.capacity as number) {
  const group=new T.Group()
  group.name='Bramblewick garrison and siege formations'
  scene.add(group)
  const redraw=miniatures(group)
  const pickMesh=group.children.find(o=>o.userData.instanceTargets)!
  pickMesh.removeFromParent()
  const ringGeometry=new T.RingGeometry(.62,.87,36).rotateX(-Math.PI/2)
  const lineGeometry=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const threatMaterial=new T.MeshBasicMaterial({color:0xffa561,toneMapped:false,transparent:true,opacity:.8,depthWrite:false,side:T.DoubleSide})
  const holdMaterial=new T.MeshBasicMaterial({color:0xadecbb,toneMapped:false,transparent:true,opacity:.83,depthWrite:false,side:T.DoubleSide})
  const fireBuffer=new T.Float32BufferAttribute(new Float32Array(64*6),3)
  const fire=new T.LineSegments(new T.BufferGeometry().setAttribute('position',fireBuffer),
    new T.LineBasicMaterial({color:0xffdc97,toneMapped:false,transparent:true,opacity:.85}))
  fire.frustumCulled=false; group.add(fire)
  const shots:{from:T.Vector3;to:T.Vector3;remaining:number;duration:number;arc:number}[]=[]
  const troops:Troop[]=[]
  const chosen=new Set<string>()
  let current:Battle|undefined, victories=0, serial=0, serialTroop=0, fraction=0, dirty=true, maudArrow=0
  let challenge: GuardChallenge|undefined
  const previousSiege = new Set<TimberSpan>()
  const alive = () => troops.filter(p=>p.hp>0)
  const selected = () => alive().filter(p=>chosen.has(p.squad))
  const count = (hall:MusterHall) => alive().filter(p=>p.hall===hall).length
  const stage = () => Math.min(victories,reinforcing.length-1)

  function quote(hall:MusterHall) {
    const spec=muster[hall], capacity=hall==='garrison'?guardCapacity():spec.capacity
    const available=Math.max(0,Math.min(capacity-count(hall),spec.count))
    return {...spec,capacity,count:available,price:Math.ceil(spec.price*available/spec.count)}
  }
  function recruit(hall:MusterHall,door:T.Vector3) {
    const order=quote(hall)
    if (!order.count) return 'This roster is full.'
    const near = [...alive().map(p=>p.at),...occupied()]
    const props=obstacles()
    const slots:T.Vector3[]=[]
    const open=(point:T.Vector3)=>onTerrace(point) && timber.inside(point) && !props.some(p=>p.crosses(point,point,.28))
      && [...near,...slots].every(p=>p.distanceToSquared(point)>.62)
    for (let i=0;i<10 && slots.length<order.count;i++) {
      const radial=.7+i*.62
      for (let j=0;j<Math.ceil(radial*8) && slots.length<order.count;j++) {
        const a=j/Math.ceil(radial*8)*Math.PI*2, candidate=ground(door.x+Math.sin(a)*radial,door.z+Math.cos(a)*radial)
        if (open(candidate) && groundRoute(door,candidate,props)) slots.push(candidate)
      }
    }
    if (slots.length<order.count) return 'Clear the muster ground beside the building.'
    const squad=String(++serial)
    for (const at of slots) {
      troops.push({id:'soldier-'+(++serialTroop),squad,role:order.role,hall,hp:stats[order.role].health,
        at,home:at.clone(),yaw:.45,stride:0,path:[],cooldown:0})
    }
    chosen.clear(); chosen.add(squad); dirty=true
  }

  function choose(id?:string,add=false) {
    if (!add) chosen.clear()
    const troop=id && alive().find(p=>p.id===id || p.squad===id)
    if (troop) {
      if (add && chosen.has(troop.squad)) chosen.delete(troop.squad)
      else chosen.add(troop.squad)
    }
    dirty=true
    return !!troop
  }
  function selectAll() {
    alive().forEach(p=>chosen.add(p.squad)); dirty=true
  }
  function pathTo(troop:Troop,point:T.Vector3,deck?:WalkDeck,known?:Map<WalkDeck,T.Vector3[]>) {
    const same=troop.deck && troop.deck===deck
    if (same && troop.at.y>deck!.landing.y-.15) return [point]
    const on=troop.deck && troop.at.y>.06 ? troop.deck : undefined
    const gate=troop.transit
    const returning=gate && sideOf(gate,troop.at)>-1.1
    const from=returning ? gate.entry : on ? on.entry : troop.at.clone().setY(0)
    const to=deck?.entry ?? point
    const path=on && deck && known?.get(on) || groundRoute(from,to,obstacles())
    if (!path) return
    if (on && deck) known?.set(on,path)
    const down=returning ? [...(sideOf(gate,troop.at)>1.5?[gate.outside]:[]),gate.at,gate.entry]
      : on ? [...(troop.at.y>on.landing.y-.06?[...on.walkway].reverse().concat(on.landing):[]),on.foot,on.entry] : []
    const up=deck ? [deck.foot,deck.landing,...deck.walkway,point] : []
    return [...down,...path,...up]
  }
  function wallPosts(company:Troop[],id:TimberSpan,at?:Point):Posting[] {
    const section=timber.spans.find(s=>s.id===id)
    const front=current?.fronts.find(f=>f.id===id)
    const post=timber.post(id,at)
    if (!post || front?.breached) {
      return front ? groundPosts(company,front.entry.clone().lerp(cart,.33)) : []
    }
    const {a,b,len}=section!
    const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len
    const free=alive().filter(p=>!company.includes(p) && (p.order===id || p.post===id))
    const held=occupied().filter(p=>p.y>1)
    const spacing=.78, center=post.point
    const cells=Array.from({length:Math.floor(len/spacing)},(_,i)=> {
      const sign=i%2 ? -1 : 1, distance=Math.ceil(i/2)*spacing*sign
      const point={x:center.x+dx*distance,z:center.z+dz*distance}
      return timber.post(id,point)!.point
    })
    // Command across the full deck when the selected group is larger than the clicked frontage.
    for (let d=.65;d<len-.6;d+=spacing) cells.push(timber.post(id,{x:a.x+dx*d,z:a.z+dz*d})!.point)
    const taken:T.Vector3[]=[]
    const cache=new Map<WalkDeck,T.Vector3[]>()
    company.sort((a,b)=>flatDistance(a.at,center)-flatDistance(b.at,center))
    const posts:Posting[]=[]
    for (const person of company) {
      const slot=cells.find(point=>!taken.some(p=>p.distanceToSquared(point)<spacing**2-.001) &&
        !held.some(p=>p.distanceToSquared(point)<.47) &&
        !free.some(p=>(p.path.at(-1)??p.at).distanceToSquared(point)<.55))
      if (!slot) break
      const path=pathTo(person,slot,post.deck,cache)
      if (!path) continue
      taken.push(slot); posts.push({person,path,span:id,deck:post.deck})
    }
    return posts
  }
  function groundPosts(company:Troop[],at:Point) {
    const props=obstacles(), taken:T.Vector3[]=[], posts:Posting[]=[]
    const slots=Array.from({length:81},(_,i)=>ground(at.x+(i%9-4)*.84,at.z+(Math.floor(i/9)-4)*.84))
      .sort((a,b)=>flatDistance(a,at)-flatDistance(b,at))
      .filter(p=>onTerrace(p) && timber.inside(p) && !props.some(o=>o.crosses(p,p,.23)))
    for (const person of company) {
      for (const point of slots) {
        if (taken.includes(point) || alive().some(p=>!company.includes(p) && (p.path.at(-1)??p.at).distanceToSquared(point)<.5)) continue
        const path=pathTo(person,point)
        if (!path) continue
        taken.push(point); posts.push({person,path})
        break
      }
    }
    return posts
  }
  function send(posts:Posting[],nightPost?:Troop['nightPost']) {
    for (const {person,path,span,deck} of posts) {
      person.path=path; person.order=span; person.post=undefined; person.groundPost=!span; person.nightPost=nightPost
      person.field=undefined; person.wait=0
      if (deck && (!person.deck || person.at.y<.06)) person.deck=deck
    }
    dirty ||= !!posts.length
    return posts.length
  }
  function fieldGate() {
    const id=timber.gate
    const route=id && timber.approach(id)
    if (!id || !route) return
    const at=route.at(-2)!, entry=route.at(-1)!
    const axis=at.clone().sub(entry).normalize(), wing=v(axis.z,0,-axis.x)
    const bias=T.MathUtils.clamp(route.at(-4)!.clone().sub(at).dot(wing)*1.18,-7.3,7.3)
    return {id,at,entry,axis,wing,bias,outside:at.clone().addScaledVector(axis,2.05)}
  }
  function fieldCompany(allMelee=false) {
    const available=alive().filter(p=>p.role!=='Guard' && !p.field)
    if (allMelee) return available.filter(p=>p.role!=='Archer')
    const picked=available.filter(p=>chosen.has(p.squad))
    if (picked.some(p=>p.role!=='Archer') || picked.length && alive().some(p=>p.field && p.role!=='Archer')) return picked
    const free=available.filter(p=>!p.order && !p.post)
    return free.some(p=>p.role!=='Archer') ? free : []
  }
  function fieldOffer(allMelee=false) {
    const gate=fieldGate()
    if (!gate || current?.result || !(current?.fronts??frontPlans()).some(f=>f.id===gate.id)) return
    const company=fieldCompany(allMelee)
    if (company.length) return {at:gate.entry,id:gate.id,count:company.length,
      focus:gate.at.clone().addScaledVector(gate.axis,-2.65).addScaledVector(gate.wing,gate.bias*.81),
      infantry:company.filter(p=>p.role==='Infantry').length,
      knights:company.filter(p=>p.role==='Knight').length,
      archers:company.filter(p=>p.role==='Archer').length}
  }
  function fieldArmy(allMelee=false) {
    if (!fieldOffer(allMelee)) return 0
    const gate=fieldGate()!, taken=alive().flatMap(p=>p.field ? [p.field] : [])
    const slots=Array.from({length:7*17},(_,i)=>{
      const lateral=(i%17-8)*1.06, depth=2.65+Math.floor(i/17)*1.06
      const shift=gate.bias*T.MathUtils.smoothstep(depth,1.5,4.77)
      return {lateral,depth,at:gate.at.clone().addScaledVector(gate.axis,depth).addScaledVector(gate.wing,lateral+shift)}
    }).filter(({at})=>bluffClearance(at.x,at.z)>1.75 && !timber.inside(at))
    const orders=fieldCompany(allMelee).flatMap(person=>{
      const path=person.transit && sideOf(gate,person.at)>.9 ? [] : pathTo(person,gate.entry)
      return path ? [{person,path}] : []
    })
    let lastCross=-1
    const travel=({person,path}:typeof orders[number])=>path.reduce((sum,to,i)=>sum+to.distanceTo(path[i-1]??person.at),0)/stats[person.role].speed
    orders.sort((a,b)=>travel(a)-travel(b))
    let added=0
    for (const order of orders) {
      const {person,path}=order
      const score=({lateral,depth}:typeof slots[number])=>{
        const flank=Math.abs(lateral)
        return person.role==='Archer' ? 3*Math.abs(depth-2.65)+flank*.34
          : person.role==='Knight' ? 2*Math.abs(depth-4.77)+Math.abs(flank-4.1)
          : 2.2*Math.abs(depth-5.83)+flank*.63
      }
      const slot=slots.filter(({at})=>taken.every(p=>flatDistance(p,at)>.98)).sort((a,b)=>score(a)-score(b))[0]
      if (!slot) continue
      taken.push(slot.at)
      const alreadyOut=person.transit && sideOf(gate,person.at)>.9
      person.field=slot.at; person.transit=gate
      person.orderedFor=1.35
      person.order=person.post=person.nightPost=undefined; person.groundPost=false
      const flank=added%2 ? .37 : -.37
      const portal=gate.at.clone().addScaledVector(gate.wing,flank)
      const outside=gate.outside.clone().addScaledVector(gate.wing,flank)
      person.path=alreadyOut ? [slot.at] : [...path,portal,outside,slot.at]
      const first=person.path.find(point=>flatDistance(point,person.at)>.15)
      if (first) face(person,first)
      if (!alreadyOut) {
        const eta=travel(order)
        const crossing=Math.max(lastCross+.32,eta)
        person.wait=crossing-eta; lastCross=crossing
      }
      added++
    }
    const front=current?.fronts.find(front=>front.id===gate.id)
    if (added && front) spreadFieldFront(front,gate)
    dirty ||= added>0
    return added
  }
  function planGuardPost(at:Point,span?:TimberSpan,securesApproach?:(guard:Sentry)=>boolean) {
    const target=span ?? 'grain'
    const company=selected().filter(p=>p.role==='Guard')
    const covering=company.filter(p=>(p.groundPost || p.post) && !p.path.length &&
      securesApproach?.({at:p.at,deck:p.deck,range:stats.Guard.range,travel:0}))
    const unposted=company.filter(p=>p.nightPost!==target && !covering.includes(p))
    if (!unposted.length) return {ordered:true as const,covering:covering.length===company.length}
    const posts=span?wallPosts(unposted,span,at):groundPosts(unposted,at)
    return {ordered:false as const, posts:posts.map(({person,path,deck})=>({
      at:path.at(-1) ?? person.at,deck,range:stats.Guard.range,
      travel:path.reduce((total,point,i)=>total+point.distanceTo(path[i-1]??person.at),0)/stats.Guard.speed,
    })), send:()=>send(posts,target)}
  }

  function march(person:Troop|Enemy,budget:number) {
    const from=person.at
    while (person.path.length && budget>0) {
      const to=person.path[0], distance=from.distanceTo(to)
      if (distance>.001) person.yaw=Math.atan2(to.x-from.x,to.z-from.z)
      person.stride+=Math.min(distance,budget)
      if (distance>budget) { from.lerp(to,budget/distance); break }
      from.copy(to); budget-=distance; person.path.shift()
    }
  }
  function armyPath(id:TimberSpan) {
    return timber.approach(id) ?? [ground(19,20),ground(7,12),ground(5,7),ground(3,5)]
  }
  function frontPlans(rank=stage()) {
    const preferred=siegeLanes[rank]
    const score=(id:TimberSpan)=>{
      const pressure=timber.pressure(id)
      const preference=preferred.indexOf(id)
      return (preference<0?0:4-preference*1.3)
        + (pressure?.damaged ? 6 : 0) - (pressure?.stone ? 3.5 : 0)
        + (id===timber.gate ? timber.open?14:pressure?.stone?3.2:5.4 : 0)
        - (rank>0 && previousSiege.has(id) ? 4.25 : 0)
    }
    const lanes=timber.plan ? [...spanIds].sort((a,b)=>score(b)-score(a)).slice(0,preferred.length) : ['track'] as TimberSpan[]
    const count=reinforcing[rank], engines=rank<3 ? 0 : rank-2
    let remaining=count
    return lanes.map((id,i)=>{
      const first=i===0, lead=lanes.length===2?.6:.48
      const troops=first && lanes.length>1 ? Math.ceil(count*lead) : Math.round(remaining/(lanes.length-i))
      remaining-=troops
      const route=armyPath(id), at=route.at(-2)!, entry=route.at(-1)!
      return {id,at,entry,initial:troops,engines:first?Math.ceil(engines/2):i===1?Math.floor(engines/2):0}
    })
  }
  function addGuides(fronts:Front[]) {
    for (const f of fronts) {
      const mark=new T.Group()
      const point=timber.warningPoint(f.id,f.at) ?? f.at
      mark.position.copy(point)
      mark.name='Clickable siege warning '+f.id
      mark.userData.target={kind:'plot',id:'siege-'+f.id}
      const ring=new T.Mesh(ringGeometry,threatMaterial)
      ring.position.y=.085; ring.renderOrder=5
      mark.add(ring)
      const span=timber.spans.find(s=>s.id===f.id)
      if (span?.deck) {
        const line=new T.Mesh(lineGeometry,threatMaterial)
        line.rotation.y=span.pivot.rotation.y
        line.position.set(span.pivot.position.x-point.x,.21,span.pivot.position.z-point.z)
        line.scale.set(span.len-.9,1,.18); line.renderOrder=4
        mark.add(line)
      }
      scene.add(mark)
    }
  }
  function clearGuides() {
    for (const child of [...scene.children]) if (child.userData.target?.id?.startsWith('siege-')) child.removeFromParent()
  }

  function begin() {
    fraction=0
    const rank=stage(), forecast=frontPlans()
    previousSiege.clear()
    for (const front of forecast) previousSiege.add(front.id)
    maudArrow=0
    const fronts = forecast.map(({id,at,entry,initial,engines},i):Front=>{
      const route=armyPath(id)
      const axis=at.clone().sub(entry).normalize(), wing=v(axis.z,0,-axis.x)
      const section=timber.spans.find(s=>s.id===id)
      const material=section?.stone || id===timber.gate && timber.stoneGate
      const hp=timber.raised && section?.breach===undefined && !(timber.open && timber.gate===id) ? (material?126:83)*(section?.hit===undefined?1:.63)+rank*7 : 0
      const width=rank<2?4:7
      const units = Array.from({length:initial+engines},(_,j):Enemy=>{
        const engine=j>=initial ? (j-initial+i===0?'ram':'thrower') : undefined
        const lateral=engine ? (j-initial-.5)*2.25 : (j%width-(width-1)/2)*.92
        const rear=engine ? 3+j-initial : Math.floor(j/width)*.78
        const pace=engine ? 1.3 : 1.75
        const first=route[0].clone().lerp(route[1],.32).addScaledVector(wing,lateral*.76)
        first.addScaledVector(axis,rear)
        const stop=at.clone().addScaledVector(wing,lateral).addScaledVector(axis,engine==='thrower'?7.4:1.5+rear*.33)
        const approach=[...route.slice(1,-2).map(point=>point.clone().addScaledVector(wing,lateral*.67)),stop]
        return {hp:engine?engine==='ram'?29:19:4.6+rank*.38,at:first,yaw:0,stride:0,path:approach,
          engine,contact:false,stopped:false,cooldown:rear/pace}
      })
      return {id,at,entry,units,hp,maxHP:hp,breached:hp===0,captured:false,initial,
        trace:route}
    })
    current={stage:rank,fronts,count:reinforcing[rank],engines:forecast.reduce((n,f)=>n+f.engines,0),lost:0,elapsed:0,end:0,exposed:false}
    const gate=alive().find(p=>p.field)?.transit
    const field=gate && fronts.find(f=>f.id===gate.id)
    if (field) spreadFieldFront(field,gate!,true)
    clearGuides(); addGuides(fronts); dirty=true
  }

  function spreadFieldFront(front:Front,gate:FieldGate,initial=false) {
    if (front.spread) return
    front.spread=true
    const company=front.units.filter(e=>!e.engine && !e.contact && e.hp>0 && sideOf(gate,e.at)>5.3)
    const width=Math.min(10,Math.max(4,Math.ceil(company.length/4)))
    const half=(width-1)*.53
    // Follow the dry shoulder of the approach, giving each rank its own file before it turns toward the wall.
    function row(depth:number) {
      const center=gate.at.clone().addScaledVector(gate.axis,depth).addScaledVector(gate.wing,gate.bias)
      if (gate.id!=='track') return center
      const bank=center.clone().addScaledVector(gate.wing,-half)
      const clearance=bluffClearance(bank.x,bank.z)
      return center.addScaledVector(gate.wing,Math.max(0,3.5-clearance))
    }
    const lanes=Array.from({length:width*9},(_,i)=>{
      const column=i%width, rank=Math.floor(i/width), lateral=(column-(width-1)/2)*1.06
      return [12.1+rank*.85,9.65+rank*.68,6.85+rank*.48,3.45+rank*.25]
        .map(depth=>row(depth).addScaledVector(gate.wing,lateral))
    }).filter(path=>path.every(p=>bluffClearance(p.x,p.z)>1.35))
    for (const enemy of company) {
      const lane=lanes.shift()
      if (!lane) break
      const stop=enemy.path.at(-1)
      enemy.file=lane.at(-1)!
      enemy.escape=lane.slice().reverse()
      if (initial) enemy.at.copy(lane.shift()!)
      const marchIn=initial ? lane : lane.filter(p=>sideOf(gate,p)<sideOf(gate,enemy.at)-.45)
      enemy.path=[...marchIn,...(stop?[stop]:[])]
      if (enemy.path[0]) face(enemy,enemy.path[0])
    }
  }

  function wound(target:Troop|Enemy,damage:number,battle:Battle) {
    target.hp-=damage
    target.hitAt=battle.elapsed
    if (target.hp>0) return false
    target.fallAt=battle.elapsed
    if ('role' in target) battle.lost++
    return true
  }
  function arrow(from:T.Vector3,to:T.Vector3,remaining=.32) {
    shots.push({from:groundAt(from).setY((from.y || meadowY(from.x,from.z))+1.2),
      to:groundAt(to).add(v(0,.83,0)),remaining,duration:remaining,arc:.85})
  }
  function returnField(company:Troop[]) {
    const orders=company.flatMap(person=>{
      const path=pathTo(person,person.home)
      return path ? [{person,path}] : []
    })
    send(orders)
    orders.sort((a,b)=>a.person.at.distanceTo(a.person.transit!.at)-b.person.at.distanceTo(b.person.transit!.at))
    orders.forEach(({person},i)=>{ person.groundPost=false; person.wait=i*.2 })
  }
  function flight(front:Front,enemy:Enemy) {
    const axis=front.at.clone().sub(front.entry).normalize(), wing=v(axis.z,0,-axis.x)
    const files=enemy.escape?.filter(p=>p.clone().sub(enemy.at).dot(axis)>.45)
    if (files?.length) return files
    const offset=T.MathUtils.clamp(enemy.at.clone().sub(front.at).dot(wing)*.46,-3.8,3.8)
    const route=front.trace.slice(0,-2).filter(p=>p.clone().sub(enemy.at).dot(axis)>.45)
      .reverse().map(p=>{
        const lane=p.clone().addScaledVector(wing,offset)
        return bluffClearance(lane.x,lane.z)>1.15 ? lane : p
      })
    return route.length ? route : [enemy.at.clone().addScaledVector(wing,offset || 1.3)]
  }
  function fieldFight(front:Front,battle:Battle,defenders:Troop[]) {
    const company=defenders.filter(p=>p.field && p.transit?.id===front.id)
    if (!company.length) return
    const field=front.field ??= {deployed:0,lost:0,stopped:0,clash:false,withdrawn:false,routed:false}
    field.deployed=Math.max(field.deployed,company.filter(p=>p.role!=='Archer').length+field.lost)
    const gate=company[0].transit!
    const line=company.filter(p=>p.hp>0 && p.role!=='Archer' && sideOf(gate,p.at)>1.5)
    const ranks=front.units.filter(e=>e.hp>0 && !e.departed && !e.stopped)
    const retreaters=ranks.filter(e=>!e.engine)
    if (field.clash && !field.routed && line.length>=3 && retreaters.length>0 && retreaters.length<=Math.ceil(front.initial*.28)) {
      field.routed=true
      for (const enemy of retreaters) {
        enemy.fleeing=true
        enemy.path=flight(front,enemy)
      }
    }
    const lateral=(at:T.Vector3)=>(at.x-gate.at.x)*gate.wing.x+(at.z-gate.at.z)*gate.wing.z
    const pressure=new Map<Troop|Enemy,number>()
    function nearest<U extends Troop|Enemy>(from:T.Vector3,others:U[],range:number,slot?:T.Vector3) {
      let chosen:U|undefined
      let best=Infinity
      for (const other of others) {
        if (other.hp<=0 || sideOf(gate,other.at)<.91) continue
        const distance=flatDistance(from,other.at)
        if (distance>range) continue
        const across=slot ? Math.abs(lateral(slot)-lateral(other.at)) : 0
        if (across>3.3 && distance>1.65) continue
        const occupied=slot ? pressure.get(other)??0 : 0
        if (occupied>=2 && distance>1.68) continue
        const score=distance+across*.26+occupied*.79
        if (score<best) { chosen=other; best=score }
      }
      if (chosen && slot) pressure.set(chosen,(pressure.get(chosen)??0)+1)
      return chosen
    }
    function advance(person:Troop|Enemy,toward:T.Vector3,touch:number,allies:(Troop|Enemy)[],speed:number) {
      const distance=flatDistance(person.at,toward)
      if (distance<=touch) return true
      const step=Math.min(speed*tickRate,distance-touch)
      const direct=person.at.clone().lerp(toward,step/distance)
      const cross=v((toward.z-person.at.z)/distance,0,(person.at.x-toward.x)/distance)
      const next=[direct,direct.clone().addScaledVector(cross,step*.9),direct.clone().addScaledVector(cross,-step*.9)]
        .find(p=>sideOf(gate,p)>=1.01 && bluffClearance(p.x,p.z)>=1.23 &&
          allies.every(ally=>ally===person || ally.hp<=0 || flatDistance(ally.at,p)>=.63))
      if (!next) return false
      person.at.copy(next); person.stride+=step; person.stepped=true
      return distance-step<=touch+.02
    }
    const enemies=ranks.filter(e=>!e.fleeing)
    const outside=company.filter(p=>sideOf(gate,p.at)>1.45)
    for (const soldier of outside) {
      if (sideOf(gate,soldier.at)<1.5) continue
      const spec=stats[soldier.role], ranged=soldier.role==='Archer'
      if (ranged ? soldier.path.length>0 : soldier.path.length>1) continue
      const forming=soldier.path.length>0 && flatDistance(soldier.at,soldier.field!)>1.8
      const target=nearest(soldier.at,enemies,ranged ? spec.range : forming ? 1.8 : 4.55,ranged?undefined:soldier.field)
      if (!target) {
        if (!soldier.path.length && flatDistance(soldier.at,soldier.field!)>.5)
          advance(soldier,soldier.field!,.32,company,2)
        continue
      }
      face(soldier,target.at)
      if (!ranged) {
        soldier.path=[]
        if (!advance(soldier,target.at,soldier.role==='Knight'?1.51:1.24,company,soldier.role==='Knight'?2.9:2.1)) continue
        field.clash=true
      }
      if (soldier.cooldown>.0001) continue
      soldier.cooldown=spec.cooldown; soldier.swingAt=battle.elapsed
      if (wound(target,spec.damage,battle) && !target.engine) field.stopped++
      if (ranged) arrow(soldier.at,target.at)
    }
    const engaged=new Set<Enemy>()
    for (const enemy of enemies) {
      if (enemy.hp<=0 || enemy.engine || sideOf(gate,enemy.at)<.91) continue
      const forming=enemy.file && Math.abs(lateral(enemy.at)-lateral(enemy.file))>1.35
      const target=nearest(enemy.at,outside,forming?1.7:enemy.file?3.2:2.65,enemy.file)
      if (!target) continue
      face(enemy,target.at)
      engaged.add(enemy)
      if (!advance(enemy,target.at,target.role==='Knight'?1.56:1.24,enemies,1.78)) continue
      field.clash=true
      enemy.cooldown-=tickRate
      if (enemy.cooldown>.0001) continue
      enemy.cooldown=.88; enemy.swingAt=battle.elapsed
      if (wound(target,1.45,battle) && target.role!=='Archer') field.lost++
    }
    const remaining=company.filter(p=>p.hp>0 && p.role!=='Archer').length
    if (!field.withdrawn && field.lost>0 && remaining<=Math.max(1,Math.floor(field.deployed*.23)) && retreaters.length>remaining*2+2) {
      field.withdrawn=true
      returnField(company.filter(p=>p.hp>0))
    }
    return engaged
  }

  function fight(battle:Battle) {
    battle.elapsed+=tickRate
    const defenders=alive()
    const targets=battle.fronts.flatMap(front=>front.units.filter(enemy=>enemy.hp>0 && !enemy.stopped && !enemy.fleeing).map(enemy=>({enemy,front})))
    for (const soldier of defenders) {
      soldier.stepped=false
      soldier.cooldown-=tickRate
      if (soldier.field || soldier.cooldown>.0001 || soldier.path.length) continue
      const statsForRole=stats[soldier.role]
      let target:Enemy|undefined
      let nearest=statsForRole.range
      for (const {enemy,front} of targets) {
        if (enemy.hp<=0 || soldier.post!==front.id && !front.breached) continue
        if (!soldier.post && enemy.at.distanceToSquared(front.entry)>.9 && !timber.inside(enemy.at)) continue
        const distance=flatDistance(enemy.at,soldier.at)
        if (distance>nearest) continue
        nearest=distance; target=enemy
      }
      if (!target) continue
      soldier.cooldown=statsForRole.cooldown
      face(soldier,target.at)
      soldier.swingAt=battle.elapsed
      wound(target,statsForRole.damage,battle)
      if (soldier.role==='Archer') arrow(soldier.at,target.at)
    }
    const archer=maud()
    maudArrow-=tickRate
    if (archer?.span && maudArrow<=0) {
      const aim=targets.find(({enemy,front})=>enemy.hp>0 && front.id===archer.span && flatDistance(archer.at,enemy.at)<11)
      if (aim) {
        maudArrow=1.25
        wound(aim.enemy,battle.stage===0 ? 4.6 : 1.5,battle)
        arrow(archer.at,aim.enemy.at)
      }
    }
    for (const front of battle.fronts) {
      for (const enemy of front.units) enemy.stepped=false
      const engaged=fieldFight(front,battle,defenders)
      for (const enemy of front.units) {
        if (enemy.hp<=0 || enemy.stopped || enemy.departed) continue
        if (enemy.fleeing) {
          march(enemy,3.45*tickRate)
          enemy.departed=!enemy.path.length
          continue
        }
        if (engaged?.has(enemy)) continue
        if (enemy.path.length) {
          march(enemy,(enemy.engine?1.3:1.75)*tickRate)
          if (enemy.path.length) continue
          if (enemy.contact && front.breached && !enemy.engine) {
            enemy.stopped=true; front.captured=true
            continue
          }
        }
        if (!enemy.contact || front.breached && !enemy.engine) {
          enemy.contact=true
          if (front.breached && !enemy.engine) {
            const to=front.entry.clone().addScaledVector(v(Math.cos(enemy.yaw),0,-Math.sin(enemy.yaw)),Math.sin(enemy.stride)*.38)
            const path=groundRoute(front.entry,cart,obstacles().filter(p=>!timber.obstacles.some(o=>o.footprint===p)))
            enemy.path=[to,...(path??[cart])]
            battle.exposed=true
            continue
          }
        }
        enemy.cooldown-=tickRate
        if (enemy.cooldown>.0001) continue
        enemy.cooldown=enemy.engine?1.45:.9
        if (front.breached) {
          const target=defenders.find(p=>p.hp>0 && flatDistance(p.at,enemy.at)<2.4)
          if (target) {
            enemy.swingAt=battle.elapsed
            wound(target,enemy.engine?2:1.3,battle)
          }
          continue
        }
        const power=enemy.engine ? enemy.engine==='ram'?7.8:5.2 : .98
        enemy.swingAt=battle.elapsed
        front.hp=Math.max(0,front.hp-power)
        if (enemy.engine==='thrower') shots.push({from:groundAt(enemy.at).add(v(0,1.1,0)),
          to:front.at.clone().add(v(0,1.5,0)),remaining:.42,duration:.42,arc:2.15})
        const target=defenders.find(p=>p.hp>0 && p.post===front.id && flatDistance(p.at,enemy.at)<2.4)
        if (target && enemy.engine!=='thrower') {
          wound(target,enemy.engine?.55:.24,battle)
        }
        if (!front.hp) {
          front.breached=true
          timber.breach(front.id)
          for (const person of defenders.filter(p=>p.hp>0 && (p.post===front.id || p.order===front.id))) {
            person.path=pathTo(person,person.home)??[]
            person.post=person.order=person.nightPost=undefined
          }
        }
      }
    }
    const holding = battle.fronts.every(front=>front.units.every(enemy=>enemy.hp<=0 || enemy.departed || enemy.engine && front.breached))
    if (holding || battle.fronts.some(front=>front.captured) || battle.elapsed>76) {
      battle.result=holding ? 'held':'breached'
      battle.end=battle.elapsed+(battle.fronts.some(front=>front.field)?4:2.6)
      if (holding) victories++
      for (const troop of alive()) troop.hp=stats[troop.role].health
      returnField(alive().filter(person=>person.field))
      for (const front of battle.fronts) for (const enemy of front.units) if (enemy.hp>0 && !enemy.departed) {
        enemy.path=[...front.trace].reverse().slice(2).map(p=>p.clone())
        enemy.stopped=false
      }
    }
  }

  function marchTroops(dt:number,fighting:boolean) {
    for (const person of alive()) {
      person.orderedFor=Math.max(0,(person.orderedFor??0)-dt)
      if (!person.path.length) continue
      const wait=Math.min(person.wait??0,dt)
      person.wait=(person.wait??0)-wait
      const speed=person.role==='Knight' && person.at.y>.01?4.6:stats[person.role].speed
      march(person,reduced && !fighting && !person.transit ? Infinity:(dt-wait)*speed)
      if (!person.path.length) {
        person.post=person.order
        person.deck=person.post ? timber.post(person.post)?.deck : undefined
        if (!person.field) person.transit=undefined
        else face(person,person.at.clone().add(person.transit!.axis))
      }
    }
    timber.showSally(alive().some(p=>p.transit && p.path.length && Math.abs(sideOf(p.transit,p.at))<2.45
      && Math.abs(p.at.clone().sub(p.transit.at).dot(p.transit.wing))<1.55))
  }
  function update(dt:number,watching=false) {
    const fighting=current && (!current.result || current.elapsed<current.end)
    if (!fighting && !dirty && !troops.some(p=>p.hp>0 && (p.path.length || p.orderedFor))) return false
    if (!fighting) marchTroops(dt,watching)
    if (current) {
      if (fighting) fraction+=dt
      while (fraction+1e-8>=tickRate && (!current.result || current.elapsed<current.end)) {
        fraction-=tickRate
        marchTroops(tickRate,true)
        for (const shot of shots) shot.remaining-=tickRate
        for (let i=shots.length-1;i>=0;i--) if (shots[i].remaining<=0) shots.splice(i,1)
        if (current.result) {
          current.elapsed+=tickRate
          for (const front of current.fronts) for (const enemy of front.units) if (enemy.hp>0 && !enemy.departed) march(enemy,3*tickRate)
        } else fight(current)
      }
      for (const mark of scene.children) {
        const id=mark.userData.target?.id?.startsWith('siege-') && mark.userData.target.id.slice(6)
        const front=id && current.fronts.find(f=>f.id===id)
        if (!front) continue
        const defender=alive().some(p=>p.post===id && flatDistance(p.at,front.at)<stats[p.role].range)
        for (const child of mark.children) (child as T.Mesh).material=defender ? holdMaterial : threatMaterial
        mark.visible=!current.result
      }
    }
    dirty=false
    return true
  }
  function draw() {
    const time=(current?.elapsed??0)+Math.max(0,fraction)
    const pulse=(at:number|undefined,length:number)=>at===undefined || reduced ? 0
      : Math.sin(Math.PI*T.MathUtils.clamp((time-at)/length,0,1))
    const pose=(f:CombatPose)=>({swing:pulse(f.swingAt,.43),recoil:pulse(f.hitAt,.3),
      fall:f.fallAt===undefined ? 0 : reduced ? .99:T.MathUtils.smoothstep(time-f.fallAt,0,.45)})
    const fallen=(f:CombatPose)=>!!current && !reduced && f.fallAt!==undefined && time-f.fallAt<1.52
    const figures:Figure[]=troops.filter(p=>p.hp>0 || fallen(p)).map(p=>({role:p.role,at:p.at.y ? p.at : groundAt(p.at),
      yaw:p.yaw,stride:!reduced && (p.path.length && !p.wait || p.stepped)?p.stride:0,
      mounted:p.role==='Knight' && p.at.y<.08,pick:p.hp>0?p.id:undefined,selected:p.hp>0 && chosen.has(p.squad),
      ordered:p.hp>0 && p.orderedFor ? (reduced ? .6 : T.MathUtils.smoothstep(p.orderedFor,0,.5)) : undefined,
      challenge:challenge?.guard.id===p.id?challenge:undefined,...pose(p)}))
    for (const front of current && (!current.result || current.elapsed<current.end) ? current.fronts : []) for (const enemy of front.units) {
      if (enemy.departed || enemy.hp<=0 && !fallen(enemy)) continue
      figures.push({role:'enemy',at:groundAt(enemy.at),yaw:enemy.yaw,stride:!reduced && (enemy.path.length || enemy.stepped)?enemy.stride:0,
        engine:enemy.engine,...pose(enemy)})
    }
    if (troops.some(p=>p.hp>0)) {
      if (!pickMesh.parent) scene.add(pickMesh)
    } else pickMesh.removeFromParent()
    redraw(figures)
    fire.geometry.setDrawRange(0,Math.min(64,shots.length)*2)
    const streak=new T.Vector3()
    shots.slice(-64).forEach(({from,to,duration,remaining,arc},i)=>{
      const head=T.MathUtils.clamp(1-(remaining-fraction)/duration+.09,.1,1), tail=Math.max(0,head-.23)
      for (const [j,t] of [tail,head].entries()) {
        streak.lerpVectors(from,to,t); streak.y+=Math.sin(t*Math.PI)*arc
        fireBuffer.setXYZ(i*2+j,streak.x,streak.y,streak.z)
      }
    })
    fireBuffer.needsUpdate=true
  }
  function watchChallenge(cue:GuardChallenge|undefined,dt:number) {
    const previous=challenge
    challenge=undefined
    const guard=cue && troops.find(p=>p.id===cue.guard.id && p.hp>0 && !p.path.length && (p.groundPost || p.post))
    if (cue && guard) {
      const yaw=Math.atan2(cue.toward.x-guard.at.x,cue.toward.z-guard.at.z)
      const turn=yaw-guard.yaw
      guard.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(reduced?1:1-Math.exp(-10*dt))
      challenge=cue
    }
    return !!(previous || challenge)
  }
  function clearBattle() {
    current=undefined; challenge=undefined; shots.length=0; clearGuides(); dirty=true
    for (const troop of troops) troop.swingAt=troop.hitAt=troop.fallAt=undefined
  }
  function reset() {
    clearBattle()
    timber.showSally(false)
    troops.length=0; chosen.clear(); previousSiege.clear()
    victories=serial=serialTroop=0
  }
  return {count,quote,recruit,choose,selectAll,planGuardPost,begin,update,draw,watchChallenge,reset,clearBattle,fieldOffer,fieldArmy,
    order:(id:TimberSpan,at?:Point)=>send(wallPosts(chosen.size?selected():alive().filter(p=>!p.field),id,at)),
    moveGround:(at:Point)=>send(groundPosts(selected(),at)),
    watchGuard(point:T.Vector3, canSee:(from:T.Vector3,deck?:WalkDeck)=>boolean, lanternGuard?:string):WatchingGuard|undefined {
      const guard=alive().find(p=>p.role==='Guard' && (p.groundPost || p.post) && !p.path.length &&
        (!lanternGuard || p.id===lanternGuard) &&
        flatDistance(point,p.at)<=(lanternGuard?lanternRange:stats.Guard.range) && canSee(p.at,p.deck))
      if (guard) return {id:guard.id,at:guard.at}
    },
    intersectsOrder(draft:Footprint) {
      return alive().some(p=>draft.crosses(p.home,p.home,.36) ||
        [p.at,...p.path].some((at,i,route)=>{
          const from=route[i-1]??at
          return Math.min(at.y,from.y)<.3 && draft.crosses(from,at,.36)
        }))
    },
    secondsToContact(front:Front) {
      const approaching=front.units.filter(e=>e.hp>0 && !e.engine && !e.fleeing && !e.departed)
      if (!approaching.length || approaching.some(e=>e.contact)) return 0
      return Math.ceil(Math.min(...approaching.map(e=>e.path.reduce((d,p,i)=>d+p.distanceTo(e.path[i-1]??e.at),0)))/1.75)
    },
    get forecast() { return {count:reinforcing[stage()],fronts:frontPlans()} },

    get battle() { return current },
    get challenging() { return !!challenge },
    get soldiers() { return alive().length },
    get selected() { return selected().length },
    get selectedTroops() { return selected().map(p=>({role:p.role,at:p.at.y?p.at:groundAt(p.at),
      moving:!!p.path.length,destination:troopDestination(p)})) },
    get squads() {
      return [...new Set(alive().map(p=>p.squad))].map(id=>{
        const members=alive().filter(p=>p.squad===id)
        const destination=troopDestination(members[0])
        return {id,name:muster[members[0].hall].plural,count:members.length,selected:chosen.has(id),
          post:members.every(p=>p.post===members[0].post)?members[0].post:undefined,moving:members.some(p=>p.path.length),destination}
      })
    },
    get fielded() { return alive().filter(p=>p.field).length },
    get finished() { return !!current?.result && current.elapsed>=current.end },
    get reward() { return current?.result==='held'? victoryGold[current.stage]:0 },
    get enemyRemaining() { return current?.fronts.reduce((sum,f)=>sum+f.units.filter(e=>e.hp>0 && !e.engine && !e.departed).length,0)??0 },
    get engineRemaining() { return current?.fronts.reduce((sum,f)=>sum+f.units.filter(e=>e.hp>0 && e.engine && !e.departed).length,0)??0 },
    get damaged() { return current?.fronts.filter(f=>f.breached).map(f=>f.id)??[] },
  }
}
