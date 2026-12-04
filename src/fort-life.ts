// Opt-in motion study. These stations and poses are scenery, not game state.
import { Group, MathUtils, Object3D, Quaternion, Vector3 } from 'three'
import { campBench, resident, workProps } from './architecture.ts'
import { gateRoad, type Person, type Point } from './model.ts'

const stations = [
  { job: 'split', x: 4.5, z: 3.9, yaw: .68, beat: 3.7, dock: [.37, .73, .61], restX: 1.18 },
  { job: 'wash', x: 1.95, z: 5.5, yaw: .97, beat: 5.2, dock: [.27, .71, .69], restX: 0 },
  { job: 'stack', x: 8.3, z: 3.5, yaw: -.5, beat: 4.6, dock: [.32, .56, 1], restX: 0 },
  { job: 'sweep', x: -1.7, z: 6.55, yaw: 1.25, beat: 6.1, dock: [.56, .09, .95], restX: 1.01 },
] as const
export const campSeat = { x: 1, z: 5 }
const campYaw = 1.16

const ease = MathUtils.smoothstep
const hill = (t: number, start: number, peak: number, end: number) => ease(t, start, peak) * (1 - ease(t, peak, end))

function joints(group: Group) {
  return group.userData as { head: Group; leftArm: Group; rightArm: Group; grip: Object3D }
}

export function poseDefender(group: Group, person: Person, time: number, moving: boolean, resting: boolean, delta: number, reduced: boolean) {
  const { head, leftArm, rightArm } = joints(group)
  const { legs, figure } = group.userData as { legs: Group[]; figure: Group }
  const post = person.post
  const yard = post.kind === 'yard'
  const seated = resting && !moving && yard && post.point.x === campSeat.x && post.point.z === campSeat.z
  figure.position.y = MathUtils.lerp(figure.position.y, seated ? -.22 : 0, reduced ? 1 : 1 - Math.exp(-delta * 22))
  if (!moving) for (const leg of legs) leg.rotation.x = seated ? -.87 : 0
  const t = (time / 1000 + (person.id === 'edith' ? 3.7 : person.id === 'rowan' ? 0 : 6.2)) % 11.2
  const glance = reduced ? 0 : hill(t, 1.2, 2.7, 4.3) - .65 * hill(t, 6, 7.6, 9.3)
  figure.rotation.z = resting && !moving && yard ? -.13 - .05 * glance : 0
  head.rotation.set(resting && !moving && yard ? .14 : 0, resting && !moving ? glance * (yard ? .78 : .63) : 0, 0)
  // Keep the watcher's pike planted; the camp silhouette drops its equipment away from its chest.
  rightArm.rotation.set(resting && yard && !moving ? (person.role === 'Swordsman' ? 2.17 : .62) : 0, 0, 0)
  leftArm.rotation.set(resting && yard && !moving ? -.42 - .08 * glance : 0, 0, resting && yard && !moving ? .23 : 0)
  if (!resting || moving) return
  const road = gateRoad[3]
  const yaw = yard ? campYaw : Math.atan2(road.x - group.position.x, road.z - group.position.z)
  const angle = yaw - group.rotation.y
  group.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (reduced ? 1 : 1 - Math.exp(-delta * 12))
}

export function createFortLife(scene: Object3D, hall: Point) {
  const door = new Vector3(hall.x, .06, hall.z + 1.28)
  const bench = campBench()
  bench.position.set(campSeat.x - .16 * Math.sin(campYaw), .01, campSeat.z - .16 * Math.cos(campYaw))
  bench.rotation.y = campYaw
  scene.add(bench)
  const yAxis = new Vector3(0, 1, 0), heldPosition = new Vector3(), heldRotation = new Quaternion(), localRest = new Quaternion()
  const workers = stations.map(({ job, x, z, yaw, beat, dock, restX }, i) => {
    const { station, tool } = workProps(job)
    const from = new Vector3(hall.x + x, .06, hall.z + z)
    station.position.copy(from)
    station.rotation.y = yaw
    const group = resident('Civilian', i, true, true)
    scene.add(station, tool, group)
    return {
      group, station, tool, from, yaw, beat, job, progress: 0, time: i * 1.39, inward: false,
      dock: new Vector3(...dock).applyAxisAngle(yAxis, yaw).add(from),
      dockRotation: new Quaternion().setFromAxisAngle(yAxis, yaw).multiply(localRest.setFromAxisAngle(new Vector3(1, 0, 0), restX)),
    }
  })
  let shelter = false, changedAt = 0, count = workers.length

  return {
    sync(nextCount: number, nextShelter: boolean, now: number, elapsed: number) {
      count = nextCount
      if (nextShelter !== shelter) { shelter = nextShelter; changedAt = now - elapsed }
    },
    draw(time: number, delta: number, reduced: boolean) {
      let outside = 0, moving = false
      for (const [i, worker] of workers.entries()) {
        const { group, station, tool, from, yaw, beat, job, dock, dockRotation } = worker
        station.visible = tool.visible = i < count
        if (i >= count) { group.visible = false; continue }
        const target = shelter ? 1 : 0
        const stagger = (shelter ? i : workers.length - 1 - i) * 265
        if (reduced) worker.progress = target
        else if (time >= changedAt + stagger && worker.progress !== target) {
          const step = delta / (2.65 + from.distanceTo(door) * .16)
          worker.progress = shelter ? Math.min(1, worker.progress + step) : Math.max(0, worker.progress - step)
          worker.inward = shelter
          moving = true
        }
        const p = worker.progress
        group.visible = p < 1
        if (group.visible) outside++
        if (p === 0 && !reduced) { worker.time += delta; moving = true }
        const walk = MathUtils.clamp((p - .22) / .78, 0, 1)
        const putDown = ease(p, 0, .19)
        const active = 1 - putDown
        const phase = worker.time % beat / beat
        const { head, leftArm, rightArm, grip } = joints(group)
        const legs = group.userData.legs as Group[]
        const swing = reduced ? 0 : .54 * Math.sin(walk * from.distanceTo(door) * 7) * ease(walk, 0, .08) * (1 - ease(walk, .94, 1))
        legs[0].rotation.x = swing
        legs[1].rotation.x = -swing

        let right = 0, left = 0, bend = 0, sweep = 0
        if (job === 'split') {
          // Slow lift, quick strike, then time to set the next piece.
          const lift = hill(phase, .12, .43, .51)
          right = 1.07 - 2.62 * lift
          left = -.32 * lift
          bend = .16 - .22 * lift
        } else if (job === 'wash') {
          const scrub = hill(phase, .05, .2, .62) * Math.sin(phase * Math.PI * 12)
          const wring = hill(phase, .64, .77, .94)
          bend = .29 - .19 * wring
          right = -.35 + .37 * scrub - .99 * wring
          left = -.56 - .37 * scrub - .65 * wring
        } else if (job === 'stack') {
          bend = .08 + .48 * (hill(phase, .05, .21, .37) + hill(phase, .53, .71, .88))
          sweep = -.48 * hill(phase, .24, .51, .78)
          right = -.47 + .39 * Math.sin(phase * Math.PI * 2)
          left = -.44
        } else {
          sweep = .61 * hill(phase, .04, .19, .29) - .56 * hill(phase, .32, .47, .62)
          bend = .15 + .09 * Math.abs(sweep)
          right = -.13
          left = -.5
        }

        const facing = Math.atan2(-2 * (1 - walk) * (from.x - door.x), door.z - from.z) + (worker.inward ? 0 : Math.PI)
        const turn = ease(p, .17, .31)
        const angle = facing - yaw
        group.position.set(MathUtils.lerp(door.x, from.x, (1 - walk) ** 2), .06, MathUtils.lerp(from.z, door.z, walk))
        group.rotation.set(bend * active + .23 * Math.sin(Math.PI * putDown), yaw + Math.atan2(Math.sin(angle), Math.cos(angle)) * turn + sweep * active, 0, 'YXZ')
        head.rotation.set(.21 * active, -.13 * sweep, 0)
        rightArm.rotation.set(right * active - swing * .42, sweep * .3 * active, 0)
        leftArm.rotation.set(left * active + swing * .42, 0, 0)
        grip.getWorldPosition(heldPosition)
        grip.getWorldQuaternion(heldRotation)
        tool.position.copy(heldPosition).lerp(dock, putDown)
        tool.quaternion.copy(heldRotation).slerp(dockRotation, putDown)
      }
      return { outside, moving, count }
    },
  }
}
