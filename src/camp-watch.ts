import * as T from 'three'
import { provisionCart, resident } from './architecture.ts'
import type { createCampArmy, GuardChallenge, WatchingGuard } from './camp-army.ts'
import type { Camper } from './camp-site.ts'
import { spanIds, type TimberContact, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import { meadowY } from './landscape.ts'
import type { Point } from './model.ts'

export type WatchObserver = Camper | 'Guard'
export type WatchResult = WatchObserver | 'stolen' | 'empty' | 'damaged' | 'blocked'
const exposedWatch = 6
const turnTime = 1.25
const recoilTime = .85
const recoilStep = .38
const lowerTime = .55

export function createCampWatch(group: T.Group, track: T.CatmullRomCurve3, reducedMotion: boolean, timber: {
  barrier(from:Point,to:Point):TimberContact | undefined; hit(contact:TimberContact):boolean
  readonly plan:TimberPlan | undefined; readonly gate:TimberSpan | undefined; readonly raised:boolean; readonly open:boolean
  approach(id:TimberSpan,fromMeadow?:boolean):T.Vector3[] | undefined
  pressure(id:TimberSpan):{damaged:boolean;stone:boolean}|undefined
  vulnerableGate():boolean; canForceGate(contact:TimberContact):boolean; forceGate(contact:TimberContact):boolean
}, toCart:(from:T.Vector3)=>T.Vector3[] | undefined, army:ReturnType<typeof createCampArmy>,
armyDue:(nextEncounter:number)=>boolean) {
  const cart = provisionCart(), stowed = cart.sacks.map(s => s.position.clone())
  cart.position.set(2.95, 0, -2.6); cart.rotation.y = -.36; group.add(cart)
  const visitor = resident('Prowler', 3, true, true)
  visitor.name = 'Prowler'; visitor.scale.setScalar(1.24)
  const {figure,legs:[leftLeg,rightLeg],leftArm,rightArm}=visitor.userData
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
  let day = 0
  const nextDay = () => day || armyDue(night+1) ? night+1 : 0
  let gateWatch = 0, speed = 1.65, lookoutStaffed = false
  let target: {id:TimberSpan; at:T.Vector3; distance:number} | undefined
  let phase: 'ready' | 'approach' | 'withdraw' | 'finished' = 'ready'
  let result: WatchResult | undefined, witness: WatchObserver | undefined, distance = 0, opacity = 0, spottedFor = 0
  let stolen:T.Group[] = []
  let obstacle: (TimberContact & {distance:number}) | undefined, contactFor = 0
  let contact: TimberContact | undefined
  let fenceCrossed: (TimberContact & {distance:number}) | undefined
  let response: WatchObserver | undefined
  let retreatFrom = 0
  let encounter: {guard:WatchingGuard; toward:T.Vector3; elapsed:number; lowerFor:number; escapeEnd?:number} | undefined
  let entryDistance:number|undefined, yardExposed = false, forced = false, signsRaised = false

  const exposed = () => cart.sacks.filter(s=>s.parent===cart)
  function restoreSack() {
    const i = cart.sacks.findIndex(s=>!s.parent)
    if (i<0) return false
    const sack = cart.sacks[i]
    dress(sack,false); cart.add(sack); sack.position.copy(stowed[i])
    return true
  }

  function reset() {
    army.reset(); night = 1; day = 0; route = path; phase = 'ready'; result = undefined
    visitor.removeFromParent(); prints.removeFromParent(); stolen = []; witness = undefined
    contact = fenceCrossed = target = response = encounter = undefined
    cart.sacks.forEach((s,i) => { dress(s,false); cart.add(s); s.position.copy(stowed[i]) })
  }
  const hasTrackOpening = () => !timber.raised && !!timber.plan
  function nextNight() {
    if (phase !== 'finished') return false
    day = nextDay()
    army.clearBattle(); night++; route = meadow; phase = 'ready'; result = undefined; witness = undefined; stolen = []
    contact = fenceCrossed = target = response = encounter = undefined
    entryDistance = undefined; yardExposed = forced = false
    if (!day && !timber.gate && !hasTrackOpening() && !timber.pressure('meadow')?.stone) group.add(prints)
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
    const preferred=gate ? spanIds[(spanIds.indexOf(gate)+Math.max(0,night-gateWatch))%spanIds.length] : 'meadow'
    const choices=spanIds.flatMap(lane=>{
      const candidate=routeThrough(lane)
      if (!candidate) return []
      const condition=timber.pressure(lane)
      const score=candidate.approach.getLength()*.05+(lane===preferred?0:4)+(condition?.stone?5.2:0)-(condition?.damaged?3:0)
      return [{...candidate,score}]
    }).sort((a,b)=>a.score-b.score)
    const chosen=choices[0]
    if (!chosen || !gate && chosen.target.id==='meadow') return
    route=chosen.approach; target=chosen.target
    if (target.id===gate) entryDistance=target.distance
  }

  function begin(replay = false) {
    if (phase === 'finished' && replay) reset()
    if (phase !== 'ready') return false
    phase = 'approach'; retreatFrom = distance = opacity = spottedFor = 0; witness = undefined; stolen = []
    obstacle = undefined; contact = fenceCrossed = target = response = entryDistance = encounter = undefined
    contactFor = 0; lookoutStaffed = false; yardExposed = forced = signsRaised = false
    if (day) {
      army.begin()
      const front=army.battle!.fronts[0]
      target={id:front.id,at:front.at,distance:0}
      prints.removeFromParent()
      return true
    }
    selectRoute()
    speed = target ? 1.35 : 1.65
    const length = route.getLength(), stepCount = Math.ceil(length/.22)
    for (let i=1; i<=stepCount; i++) {
      const hit = timber.barrier(route.getPointAt((i-1)/stepCount),route.getPointAt(i/stepCount))
      if (hit) {
        const d = length*(i-1+hit.fraction)/stepCount
        obstacle = {...hit,distance:d}; target = {id:hit.id,at:route.getPointAt(d/length),distance:d}
        break
      }
    }
    target ??= {id:night===1?'track':'meadow',at:route.getPointAt(.74),distance:length*.74}
    visitor.visible = false; group.add(visitor)
    return true
  }
  function attackWindow() {
    if (obstacle?.low) return 2.5
    return (timber.gate ? 4.75 : 2.5)+(obstacle?.stone ? 3 : 0)
  }
  function yardPace(length:number) {
    return entryDistance===undefined ? speed : Math.min(speed,Math.max(.1,(length-entryDistance)/10))
  }
  function approachPoint(out:T.Vector3, progress:number, length:number, crossed=fenceCrossed) {
    out.copy(route.getPointAt(progress/length))
    const lift = crossed && progress>crossed.distance && progress<crossed.distance+1.6
      ? .69*Math.sin(Math.PI*(progress-crossed.distance)/1.6) : 0
    out.y = meadowY(out.x,out.z)+lift
    return lift
  }
  function predictSight(sight:(point:T.Vector3,step:number,time:number)=>T.Vector3|undefined, canDriveOff:boolean) {
    if (!warning() || response) return
    const length = route.getLength(), stop = obstacle?.distance ?? length
    const secondsToStop = (stop-distance)/speed
    const remaining = secondsToStop+(obstacle && !obstacle.low ? attackWindow()-contactFor : 0)
    const point = new T.Vector3(), step = .05
    let first:{at:T.Vector3;seconds:number;afterContact:boolean} | undefined, seenFor = 0
    for (let elapsed=step; elapsed<=remaining+.00001; elapsed+=step) {
      approachPoint(point,Math.min(stop,distance+elapsed*speed),length)
      const at = sight(point,step,elapsed)
      if (at) first ??= {at:at.clone(),seconds:elapsed,afterContact:!!obstacle && elapsed>=secondsToStop}
      if (!canDriveOff) { if (first) return {...first,canTurn:false}; continue }
      if (first) seenFor += step
      if (seenFor>=turnTime) return first && {...first,canTurn:true}
    }
    return first && {...first,canTurn:!obstacle}
  }
  const paceAt = (exposed:boolean,length:number) => exposed ? yardPace(length) : speed
  const enteringYard = (progress:number,open:boolean) =>
    night>=exposedWatch && entryDistance!==undefined && open && progress>entryDistance+.15
  const canForce = (barrier:TimberContact) =>
    night>=exposedWatch && entryDistance!==undefined && timber.canForceGate(barrier)
  function guardDeadline(posts:{travel:number;sees:(point:T.Vector3)=>boolean}[]) {
    if (!guardWarning() || !posts.length) return 0
    // Follow the unopposed approach until the grain or an unpassable wall, including time at barriers.
    const length=route.getLength(), point=new T.Vector3(), step=.05
    let progress=distance, barrier=obstacle, contact=contactFor, crossed=fenceCrossed, exposed=yardExposed
    const delay=attackWindow(), deadlines:number[]=[]
    let open=timber.open, elapsed=0
    for (;;) {
      elapsed+=step
      const stop=barrier?.distance ?? length, pace=paceAt(exposed,length)
      contact+=Math.max(0,step-(stop-progress)/pace)
      progress=Math.min(stop,progress+step*pace)
      exposed ||= enteringYard(progress,open)
      approachPoint(point,progress,length,crossed)
      let latest=0
      for (const guard of posts) if (elapsed>guard.travel && guard.sees(point))
        latest=Math.max(latest,elapsed-guard.travel)
      deadlines.push(latest)
      if (progress===length) break
      if (!barrier || contact<delay) continue
      if (barrier.low) crossed=barrier
      else if (canForce(barrier)) open=true
      else {
        deadlines.length=Math.max(0,deadlines.length-Math.ceil(turnTime/step))
        break
      }
      barrier=undefined; contact=0
    }
    return Math.max(0,Math.max(0,...deadlines)-step)
  }
  function tick(dt:number, sees:(point:T.Vector3)=>Camper|WatchingGuard|undefined, staffed:boolean,
    lanternSight:(id:string,point:T.Vector3)=>boolean) {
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
    const advancing = phase==='approach'
    const pace = paceAt(yardExposed,length)
    const advance = advancing ? Math.max(0,dt-(stop-distance)/pace) : 0
    const escapeEnd = encounter?.escapeEnd
    const turnDuration = escapeEnd!==undefined && !reducedMotion ? recoilTime : 0
    const previousTurn = encounter?.elapsed??0
    const previousRun = Math.max(0,previousTurn-turnDuration)
    if (!advancing && encounter) encounter.elapsed+=dt
    const time = encounter?.elapsed??0
    const runTime = Math.max(0,time-turnDuration)
    const backstep = recoilStep*(T.MathUtils.smoothstep(time,0,.27)-T.MathUtils.smoothstep(previousTurn,0,.27))
    const retreat = turnDuration ? 3*(runTime-previousRun)+backstep : 3*dt
    distance = T.MathUtils.clamp(distance + (advancing ? dt*pace : -retreat),0,stop)
    if (advancing && enteringYard(distance,timber.open)) yardExposed = true
    approachPoint(actual,distance,length)
    const sight = sees(actual)
    const guard = typeof sight==='object' ? sight : undefined
    const lookout = typeof sight==='object' ? 'Guard' : sight
    if (night===1 && advancing && !witness && guard)
      encounter={guard,toward:actual.clone(),elapsed:0,lowerFor:0}
    witness ??= lookout
    const fadeAtExit = escapeEnd===undefined ? 1 : reducedMotion ? Number(distance>escapeEnd)
      : T.MathUtils.smoothstep(distance,escapeEnd,escapeEnd+2.4)
    const lit = !!encounter && !encounter.lowerFor && fadeAtExit>0 &&
      (guard?.id===encounter.guard.id || lanternSight(encounter.guard.id,actual))
    if (encounter) {
      if (lit) encounter.toward.copy(actual)
      else encounter.lowerFor+=dt
    }
    // Extended lamplight only reveals the flight. The normal sighting still decides the watch.
    const seen = !!lookout || lit && escapeEnd!==undefined
    if (seen) {
      // Fade the last seen pose when sight breaks instead of exposing the retreat.
      visitor.position.copy(actual)
      const dir = route.getTangentAt(distance/length)
      const pivot = turnDuration ? T.MathUtils.smoothstep(time,.24,turnDuration) : Number(!advancing)
      const recoil = turnDuration ? T.MathUtils.smoothstep(time,0,.25)*(1-T.MathUtils.smoothstep(time,.3,.74)) : 0
      const run = turnDuration ? T.MathUtils.smoothstep(runTime,0,.2) : 0
      visitor.rotation.y = Math.atan2(dir.x,dir.z) + Math.PI*pivot
      const swing = reducedMotion ? 0 : turnDuration ? run*Math.sin((retreatFrom-distance-recoilStep)*5.2)*.95 : Math.sin(distance*4.8)*.66
      leftLeg.rotation.x = swing+.28*recoil
      rightLeg.rotation.x = -swing-.54*recoil
      leftArm.rotation.x = -.95*recoil-.68*swing*run
      rightArm.rotation.x = -1.12*recoil+.72*swing*run
      figure.rotation.x = -.4*recoil+.24*run
      figure.position.y = -.13*recoil + Math.abs(swing)*run*.065
    }
    opacity = reducedMotion ? Number(seen) : T.MathUtils.clamp(opacity + dt*(seen ? 2.5 : -1.8),0,lookout ? 1 : fadeAtExit)
    visitor.visible = opacity > 0
    if (advancing) {
      if (witness) { response ??= witness; spottedFor += dt }
      if (obstacle && distance === stop) { contact = obstacle; contactFor += advance }
      const delay = attackWindow()
      const repelled = spottedFor >= turnTime
      if (obstacle?.low && contactFor>=delay && !repelled) {
        fenceCrossed = obstacle; obstacle = contact = undefined; contactFor = 0
      } else if (!repelled && contact && contactFor>=delay && canForce(contact) && timber.forceGate(contact)) {
        forced = true; obstacle = contact = undefined; contactFor = 0
      } else if (repelled || distance === length || contactFor >= delay) {
        if (contact && !repelled) result = timber.hit(contact) ? 'damaged' : 'blocked'
        else if (witness) result = witness
        else {
          stolen = exposed().slice(-1)
          result = stolen.length ? 'stolen' : 'empty'
        }
        retreatFrom = distance
        if (encounter && result==='Guard' && lit) {
          const beyondOpening = target?.id==='track' && hasTrackOpening() ? target.distance-5 : distance
          encounter.escapeEnd=Math.max(0,Math.min(distance-18,beyondOpening))
        }
        phase = 'withdraw'
      }
    } else {
      stolen.forEach(sack=>{
        if (sack.parent!==cart || !lookout) return
        dress(sack,true); visitor.add(sack); sack.position.set(-.24,.74,-.26)
      })
      if (!distance) {
        stolen.forEach(sack=>sack.removeFromParent()); visitor.removeFromParent(); phase = 'finished'
      }
    }
    for (const m of fades.values()) m.opacity = opacity
    seenMark.material.opacity = encounter ? 0 : .84*opacity
    lookoutStaffed = staffed
    signsRaised ||= !!warning()
    return true
  }
  function crossesApproach(blocked: (from: Point, to: Point) => boolean) {
    return approaches.some(line => line.some((p, i) => i > 0 && blocked(line[i - 1], p)))
  }
  function warning() {
    if (army.battle) return
    const leadTime = timber.gate ? lookoutStaffed ? 22 : 17 : lookoutStaffed ? 13 : 8
    const signsAt = lookoutStaffed ? .8 : timber.gate ? 3.9 : 3.5
    if (phase!=='approach' || !target || fenceCrossed || yardExposed || witness) return
    if (night===1 ? distance>=1.35 : distance>=Math.max(signsAt,target.distance-speed*leadTime)) return target.id
  }
  function guardWarning() {
    return phase==='approach' && !witness && (signsRaised || warning()) ? target?.id : undefined
  }
  cart.userData.target = {kind:'plot',id:'cart'}
  return {cart, begin, tick, reset, nextNight, gatePlaced, restoreSack, crossesApproach, predictSight, guardWarning, guardDeadline,
    get guardChallenge():GuardChallenge|undefined {
      if (!encounter || (phase!=='approach' && phase!=='withdraw') || encounter.lowerFor>=(reducedMotion ? .001 : lowerTime)) return
      const lower = 1-T.MathUtils.smoothstep(encounter.lowerFor,0,lowerTime)
      const reach = reducedMotion ? 1 : T.MathUtils.smoothstep(spottedFor,.08,.68)*lower
      const beam = encounter.escapeEnd===undefined ? 0 : T.MathUtils.smoothstep(retreatFrom-distance,.8,3.2)
        * T.MathUtils.smoothstep(distance,encounter.escapeEnd,encounter.escapeEnd+2.4)*lower
      return {guard:encounter.guard,toward:encounter.toward,reach,beam}
    },
    warningTrace() {
      if (!target || !warning()) return
      const end = target.distance-1.9, length = route.getLength()
      if (end<=.5) return
      const first = Math.max(0,end-11.4), count = Math.max(2,Math.min(9,Math.ceil((end-first)/1.28)))
      const points = Array.from({length:count},(_,i)=>{
        const spacing = i===0 || i===count-1 ? i : i+.18*Math.sin(i*9.3)
        return route.getPointAt((first+(end-first)*spacing/(count-1))/length)
      })
      return points
    },
    get progress() {
      if (phase==='ready') return 0
      if (phase==='finished') return 1
      if (phase==='withdraw') return .66+.34*(1-distance/Math.max(.001,retreatFrom))
      return .66*distance/route.getLength()
    },
    get day() { return day }, get nextDay() { return nextDay() },
    get firstLight() { return !!day }, get siege() { return !!day },
    get taken() { return stolen.length }, get target() { return target },
    get seconds() { return target ? Math.max(0,Math.ceil((target.distance-distance)/speed)) : 0 },
    get marks() {
      if (day) return []
      if (night>1 && target && (phase==='approach' || phase==='withdraw')) {
        const center = target.distance, length = route.getLength()
        return [1.5,2.5,4,5].map(m=>route.getPointAt(Math.max(0,center-m)/length))
      }
      return night===1 || hasTrackOpening() ? trailMarks
        : timber.gate ? [] : bootMarks
    },
    get contact() { return contact }, get fenceCrossed() { return fenceCrossed?.id },
    get warning() { return warning() }, get response() { return response },
    get yardExposed() { return yardExposed }, get forced() { return forced },
    get yardRisk() { return night>=exposedWatch && entryDistance!==undefined && timber.vulnerableGate() && !!warning() },
    get yardSeconds() { return yardExposed && phase==='approach' ? Math.ceil((route.getLength()-distance)/yardPace(route.getLength())) : 0 },
    get night() { return night }, get phase() { return phase }, get result() { return result },
    get witness() { return witness }, get sacks() { return exposed().length }}
}
