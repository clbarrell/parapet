import * as T from 'three'
import { provisionCart, resident } from './architecture.ts'
import type { createCampArmy } from './camp-army.ts'
import type { Camper } from './camp-site.ts'
import { spanIds, type TimberContact, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import { meadowY } from './landscape.ts'
import type { Point } from './model.ts'

export type WatchResult = Camper | 'stolen' | 'empty' | 'damaged' | 'blocked'
export const exposedWatch = 10

export function createCampWatch(group: T.Group, track: T.CatmullRomCurve3, reducedMotion: boolean, timber: {
  barrier(from:Point,to:Point):TimberContact | undefined; hit(contact:TimberContact):boolean
  readonly plan:TimberPlan | undefined; readonly gate:TimberSpan | undefined; readonly raised:boolean; readonly open:boolean
  approach(id:TimberSpan,fromMeadow?:boolean):T.Vector3[] | undefined
  pressure(id:TimberSpan):{damaged:boolean;stone:boolean}|undefined
  vulnerableGate():boolean; forceGate(contact:TimberContact):boolean
}, toCart:(from:T.Vector3)=>T.Vector3[] | undefined, army:ReturnType<typeof createCampArmy>,
siegeDue:(night:number,regularDaylight:boolean)=>boolean) {
  const cart = provisionCart(), stowed = cart.sacks.map(s => s.position.clone())
  cart.position.set(2.95, 0, -2.6); cart.rotation.y = -.36; group.add(cart)
  const visitor = resident('Prowler', 3, true)
  visitor.name = 'Prowler'; visitor.scale.setScalar(1.24)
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
  const band = new T.Group()
  band.name = 'Three dawn raiders'
  const raiders = [0,1,2].map(i=>{
    const model = resident('Raider',i,true)
    model.scale.setScalar(i===0 ? 1.31 : 1.22); band.add(model); return model
  })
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
  let night = 1, route:T.Curve<T.Vector3> = path
  const regularDaylight = (watch:number) => watch>=8 && (watch-8)%5===0
  const isSiege = (watch:number) => siegeDue(watch,regularDaylight(watch))
  const isFirstLight = (watch:number) => regularDaylight(watch) && !army.campaignStarted || isSiege(watch)
  let gateWatch = 0, speed = 1.65, lookoutStaffed = false
  let target: {id:TimberSpan; at:T.Vector3; distance:number} | undefined
  let phase: 'ready' | 'approach' | 'withdraw' | 'finished' = 'ready'
  let result: WatchResult | undefined, witness: Camper | undefined, distance = 0, opacity = 0, spottedFor = 0
  let stolen:T.Group[] = []
  let obstacle: (TimberContact & {distance:number}) | undefined, contactFor = 0
  let contact: TimberContact | undefined
  let fenceCrossed: (TimberContact & {distance:number}) | undefined
  let response: Camper | undefined
  let retreatFrom = 0
  let entryDistance:number|undefined, yardExposed = false, forced = false

  const exposed = () => cart.sacks.filter(s=>s.parent===cart)
  function restoreSack() {
    const i = cart.sacks.findIndex(s=>!s.parent)
    if (i<0) return false
    const sack = cart.sacks[i]
    dress(sack,false); cart.add(sack); sack.position.copy(stowed[i])
    return true
  }

  function reset() {
    army.reset(); night = 1; route = path; phase = 'ready'; result = undefined
    visitor.removeFromParent(); band.removeFromParent(); prints.removeFromParent(); stolen = []; witness = undefined
    contact = fenceCrossed = target = response = undefined
    cart.sacks.forEach((s,i) => { dress(s,false); cart.add(s); s.position.copy(stowed[i]) })
  }
  const hasTrackOpening = () => !timber.raised && !!timber.plan
  function nextNight() {
    if (phase !== 'finished') return false
    army.clearBattle(); night++; route = meadow; phase = 'ready'; result = undefined; witness = undefined; stolen = []
    contact = fenceCrossed = target = response = undefined
    entryDistance = undefined; yardExposed = forced = false
    if (!timber.gate && !isFirstLight(night) && !hasTrackOpening() && !timber.pressure('meadow')?.stone) group.add(prints)
    else prints.removeFromParent()
    return true
  }
  function gatePlaced() {
    gateWatch = night+Number(phase==='finished')
    prints.removeFromParent()
  }
  function routeThrough(lane:TimberSpan,fromMeadow=false) {
    const points=timber.approach(lane,fromMeadow)
    if (!points) return
    const crossing=points.at(-2)!, exit=points.at(-1)!
    const inside=toCart(exit)
    if (!inside) return
    const approach = new T.CurvePath<T.Vector3>()
    const steps = [...points,...inside]
    let distance=0, atCrossing=0
    for (let i=1;i<steps.length;i++) {
      const from=steps[i-1], to=steps[i]
      const barrier=timber.barrier(from,to)
      // A bank can stop the token at its destination; an intervening span cannot be skipped.
      if (barrier && (barrier.id!==lane || (timber.open && lane===timber.gate) || (!timber.raised && lane==='track'))) return
      const leg=new T.LineCurve3(from,to)
      approach.add(leg); distance+=leg.getLength()
      if (to===crossing) atCrossing=distance
    }
    return {approach, target:{id:lane,at:crossing,distance:atCrossing}}
  }
  function selectRoute() {
    route=night===1 ? path : meadow
    const gate=timber.gate
    const daylight=isFirstLight(night)
    const enter = (lane:TimberSpan,fromMeadow=false) => {
      const chosen=routeThrough(lane,fromMeadow)
      if (!chosen) return false
      route=chosen.approach; target=chosen.target
      if (lane===gate) entryDistance=target.distance
      return true
    }
    if (!timber.raised) {
      if (hasTrackOpening()) enter('track',night%2===0) || enter('track')
      return
    }
    // A legal open passage takes precedence. A new or vulnerable gate draws the next approach.
    if (gate && (timber.open || night===gateWatch || night>=exposedWatch && timber.vulnerableGate()) && enter(gate)) return
    const preferred=gate ? spanIds[(spanIds.indexOf(gate)+Math.max(0,night-gateWatch))%spanIds.length]
      : daylight ? 'track' : 'meadow'
    const choices=spanIds.flatMap(lane=>{
      const candidate=routeThrough(lane)
      if (!candidate) return []
      const condition=timber.pressure(lane)
      const score=candidate.approach.getLength()*.05+(lane===preferred?0:4)+(condition?.stone?5.2:0)-(condition?.damaged?3:0)
      return [{...candidate,score}]
    }).sort((a,b)=>a.score-b.score)
    const chosen=choices[0]
    if (!chosen || !gate && !daylight && chosen.target.id==='meadow') return
    route=chosen.approach; target=chosen.target
    if (target.id===gate) entryDistance=target.distance
  }

  function begin(replay = false) {
    if (phase === 'finished' && replay) reset()
    if (phase !== 'ready') return false
    phase = 'approach'; retreatFrom = distance = opacity = spottedFor = 0; witness = undefined; stolen = []
    obstacle = undefined; contact = fenceCrossed = target = response = entryDistance = undefined
    contactFor = 0; lookoutStaffed = false; yardExposed = forced = false
    if (isSiege(night)) {
      army.begin(night)
      const front=army.battle!.fronts[0]
      target={id:front.id,at:front.at,distance:0}
      prints.removeFromParent()
      return true
    }
    selectRoute()
    const daylight = isFirstLight(night)
    speed = daylight ? 1.18 : target ? 1.35 : 1.65
    const length = route.getLength(), stepCount = Math.ceil(length/.22)
    for (let i=1; i<=stepCount; i++) {
      const hit = timber.barrier(route.getPointAt((i-1)/stepCount),route.getPointAt(i/stepCount))
      if (hit) {
        const d = length*(i-1+hit.fraction)/stepCount
        obstacle = {...hit,distance:d}; target = {id:hit.id,at:route.getPointAt(d/length),distance:d}
        break
      }
    }
    if (!daylight) target ??= {id:night===1?'track':'meadow',at:route.getPointAt(.74),distance:length*.74}
    if (daylight) {
      target ??= {id:'meadow',at:route.getPointAt(.58),distance:length*.58}
      raiders.forEach(r=>r.visible=false); group.add(band)
    } else { visitor.visible = false; group.add(visitor) }
    return true
  }
  function attackWindow(daylight:boolean) {
    if (obstacle?.low) return 2.5
    return (daylight ? 5 : timber.gate ? 4.75 : 2.5)+(obstacle?.stone ? 3 : 0)
  }
  function yardPace(length:number) {
    return entryDistance===undefined ? speed : Math.min(speed,Math.max(.1,(length-entryDistance)/10))
  }
  function approachPoint(out:T.Vector3, progress:number, length:number) {
    out.copy(route.getPointAt(progress/length))
    const lift = fenceCrossed && progress>fenceCrossed.distance && progress<fenceCrossed.distance+1.6
      ? .69*Math.sin(Math.PI*(progress-fenceCrossed.distance)/1.6) : 0
    out.y = meadowY(out.x,out.z)+lift
    return lift
  }
  function predictSight(sight:(point:T.Vector3,step:number,time:number)=>T.Vector3|undefined, canDriveOff:boolean) {
    if (!warning() || response) return
    const daylight = isFirstLight(night), length = route.getLength(), stop = obstacle?.distance ?? length
    const secondsToStop = (stop-distance)/speed
    const remaining = secondsToStop+(obstacle && !obstacle.low ? attackWindow(daylight)-contactFor : 0)
    const point = new T.Vector3(), step = .05
    let first:{at:T.Vector3;seconds:number;afterContact:boolean} | undefined, seenFor = 0
    for (let elapsed=step; elapsed<=remaining+.00001; elapsed+=step) {
      approachPoint(point,Math.min(stop,distance+elapsed*speed),length)
      const at = sight(point,step,elapsed)
      if (at) first ??= {at:at.clone(),seconds:elapsed,afterContact:!!obstacle && elapsed>=secondsToStop}
      if (!canDriveOff) { if (first) return {...first,canTurn:false}; continue }
      if (daylight ? at : first) seenFor += step
      else seenFor = 0
      if (seenFor>=1.25) return first && {...first,canTurn:true}
    }
    return first && {...first,canTurn:!daylight && !obstacle}
  }
  function tick(dt: number, sees: (p: T.Vector3, archerOnly?:boolean) => Camper | undefined, staffed:boolean) {
    if (phase !== 'approach' && phase !== 'withdraw') return false
    const battle=army.battle
    if (battle) {
      yardExposed=battle.exposed
      if (battle.result && phase==='approach') {
        if (battle.result==='breached') {
          stolen=exposed().slice(-2)
          result=stolen.length?'stolen':'empty'
        } else result='blocked'
        phase='withdraw'
      }
      if (army.finished) {
        stolen.forEach(sack=>sack.removeFromParent())
        phase='finished'
      }
      return true
    }
    const length = route.getLength(), stop = obstacle?.distance ?? length
    const daylight = isFirstLight(night), advancing = phase==='approach'
    const pace = yardExposed ? yardPace(length) : speed
    const advance = advancing ? Math.max(0,dt-(stop-distance)/pace) : 0
    distance = T.MathUtils.clamp(distance + dt * (advancing ? pace : -3),0,stop)
    if (advancing && night>=exposedWatch && entryDistance!==undefined && timber.open && distance>entryDistance+.15) yardExposed = true
    const lift = approachPoint(actual,distance,length)
    const lookout = sees(actual)
    witness ??= lookout
    const rally = daylight ? lookout==='Maud' ? lookout : sees(actual,true) : witness
    function pose(model:T.Group,progress:number,stride:number) {
      const dir = route.getTangentAt(progress/length)
      model.rotation.y = Math.atan2(dir.x,dir.z) + (advancing ? 0 : Math.PI)
      const swing = reducedMotion ? 0 : Math.sin(progress * 4.8+stride) * .66
      const [l,r] = model.userData.legs; l.rotation.x = swing; r.rotation.x = -swing
      return dir
    }
    if (daylight) {
      raiders.forEach((model,i)=>{
        const progress = Math.max(0,distance-i*.98)
        model.visible = distance>i*.98
        model.position.copy(route.getPointAt(progress/length))
        const dir = pose(model,progress,i), side = i===0 ? 0 : i===1 ? -.64 : .64
        const width = target && !obstacle && Math.abs(progress-target.distance)<1.7 ? .32 : 1
        const shoulder={x:model.position.x+dir.z*side*width,z:model.position.z-dir.x*side*width}
        if (!timber.barrier(model.position,shoulder)) {
          model.position.x=shoulder.x
          model.position.z=shoulder.z
        }
        model.position.y = meadowY(model.position.x,model.position.z)+lift
      })
    } else if (lookout) {
      // Fade the last seen pose when sight breaks instead of exposing the retreat.
      visitor.position.copy(actual); pose(visitor,distance,0)
    }
    opacity = reducedMotion ? Number(!!lookout) : T.MathUtils.clamp(opacity + dt*(lookout ? 2.5 : -1.8),0,1)
    visitor.visible = opacity > 0
    if (advancing) {
      if (rally) { response ??= rally; spottedFor += dt }
      else if (daylight) spottedFor = 0
      if (obstacle && distance === stop) { contact = obstacle; contactFor += advance }
      const delay = attackWindow(daylight)
      const repelled = spottedFor >= 1.25
      if (obstacle?.low && contactFor>=delay && !repelled) {
        fenceCrossed = obstacle; obstacle = contact = undefined; contactFor = 0
      } else if (!repelled && contact && contactFor>=delay && night>=exposedWatch && entryDistance!==undefined && timber.forceGate(contact)) {
        forced = true; obstacle = contact = undefined; contactFor = 0
      } else if (repelled || distance === length || contactFor >= delay) {
        if (contact && !repelled) result = timber.hit(contact) ? 'damaged' : 'blocked'
        else if (repelled || !daylight && witness) result = daylight ? 'Maud' : witness
        else {
          stolen = exposed().slice(daylight ? -2 : -1)
          result = stolen.length ? 'stolen' : 'empty'
        }
        retreatFrom = distance
        phase = 'withdraw'
      }
    } else {
      stolen.forEach((sack,i)=>{
        if (sack.parent!==cart || !daylight && !lookout) return
        dress(sack,!daylight); (daylight ? raiders[i+1] : visitor).add(sack); sack.position.set(-.24,.74,-.26)
      })
      if (!distance) {
        stolen.forEach(sack=>sack.removeFromParent()); visitor.removeFromParent(); band.removeFromParent(); phase = 'finished'
      }
    }
    for (const m of fades.values()) m.opacity = opacity
    seenMark.material.opacity = .84*opacity
    lookoutStaffed = staffed
    return true
  }
  function crossesApproach(blocked: (from: Point, to: Point) => boolean) {
    return approaches.some(line => line.some((p, i) => i > 0 && blocked(line[i - 1], p)))
  }
  function warning() {
    if (army.battle) return
    const daylight = isFirstLight(night)
    const leadTime = daylight || timber.gate ? lookoutStaffed ? 22 : 17 : lookoutStaffed ? 13 : 8
    const signsAt = lookoutStaffed ? .8 : daylight || timber.gate ? 3.9 : 3.5
    if (phase!=='approach' || !target || fenceCrossed || yardExposed || witness && !daylight) return
    if (night===1 ? distance>=1.35 : distance>=Math.max(signsAt,target.distance-speed*leadTime)) return target.id
  }
  cart.userData.target = {kind:'plot',id:'cart'}
  return {cart, begin, tick, reset, nextNight, gatePlaced, restoreSack, crossesApproach, predictSight,
    warningTrace() {
      if (!target || !warning()) return
      const end = target.distance-1.9, length = route.getLength(), daylight = isFirstLight(night)
      if (end<=.5) return
      const spread = daylight ? 16.8 : 11.4
      const first = Math.max(0,end-spread), count = Math.max(2,Math.min(9,Math.ceil((end-first)/1.28)))
      const points = Array.from({length:count},(_,i)=>{
        const spacing = i===0 || i===count-1 ? i : i+.18*Math.sin(i*9.3)
        return route.getPointAt((first+(end-first)*spacing/(count-1))/length)
      })
      return {points,daylight}
    },
    get progress() {
      if (phase==='ready') return 0
      if (phase==='finished') return 1
      if (phase==='withdraw') return .66+.34*(1-distance/Math.max(.001,retreatFrom))
      return .66*distance/route.getLength()
    },
    get firstLight() { return !!army.battle || isFirstLight(night) }, get nextFirstLight() { return isFirstLight(night+1) },
    get siege() { return !!army.battle || phase==='ready' && isSiege(night) }, get nextSiege() { return isSiege(night+1) },
    get taken() { return stolen.length }, get target() { return target },
    get approachAt() { return isFirstLight(night) && warning() ? actual : undefined },
    get seconds() { return target ? Math.max(0,Math.ceil((target.distance-distance)/speed)) : 0 },
    get marks() {
      if (night>1 && target && (phase==='approach' || phase==='withdraw')) {
        const center = target.distance, length = route.getLength()
        return [1.5,2.5,4,5].map(m=>route.getPointAt(Math.max(0,center-m)/length))
      }
      return night===1 || hasTrackOpening() ? trailMarks
        : timber.gate || isFirstLight(night) ? [] : bootMarks
    },
    get contact() { return contact }, get fenceCrossed() { return fenceCrossed?.id },
    get warning() { return warning() }, get response() { return response },
    get yardExposed() { return yardExposed }, get forced() { return forced },
    get yardRisk() { return night>=exposedWatch && entryDistance!==undefined && timber.vulnerableGate() && !!warning() },
    get yardSeconds() { return yardExposed && phase==='approach' ? Math.ceil((route.getLength()-distance)/yardPace(route.getLength())) : 0 },
    get night() { return night }, get phase() { return phase }, get result() { return result },
    get witness() { return witness }, get sacks() { return exposed().length }}
}
