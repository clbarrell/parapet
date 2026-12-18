import {wardGraph} from './manor-layers.ts'
import type {Building,Enemy} from './manor-sim.ts'

// An open breach lets raiders enter. They still have to cross it and
// reach the keep's own courtyard before they can threaten its reserve.
export function keepSecure(buildings:Building[],enemies:Enemy[]):boolean{
  const keep=buildings.find(b=>b.kind==='keep'&&b.progress===1&&b.hp>0)
  if(!keep)return false
  for(const enemy of enemies){
    if(enemy.hp<=0||enemy.retreating||Math.hypot(enemy.x-keep.x,enemy.z-keep.z)>6)continue
    const wall=buildings.find(b=>b.kind==='wall'&&b.progress===1&&!b.extension&&!b.masonry)
    if(!wall)return false
    const {at}=wardGraph(wall)
    if(at(enemy)===at(keep))return false
  }
  return true
}
