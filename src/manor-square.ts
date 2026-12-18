import type {Point} from './manor-sim.ts'

// Keep a crossing wide enough for the wagon. A square can take in the
// existing well, which then occupies a corner in place of a stall.
const offset=2.1
export const squareCorners=[-offset,offset].flatMap(z=>[-offset,offset].map(x=>({x,z})))
export function stallFits(site:Point,corner:Point){
  return Math.abs(site.x+corner.x-2.45)>=1.95 || Math.abs(site.z+corner.z-5)>=1.75
}
export function squareStalls(site:Point):Point[]{
  return squareCorners.filter(c=>stallFits(site,c)).map(c=>({x:site.x+c.x,z:site.z+c.z}))
}
