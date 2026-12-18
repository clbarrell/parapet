import type {Building,Enemy,Person,Point} from './manor-sim.ts'
import type {WallSegment,wardGraph} from './manor-layers.ts'
import {baseYard} from './manor-extension.ts'

type Graph=ReturnType<typeof wardGraph>
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const active=(p:Person)=>p.job==='guard'&&p.hp>0&&!p.trainingNow&&p.order!=='scout'
export function defendersAt(at:Point,people:Person[]){
  return people.filter(p=>active(p)&&distance(at,p)<4.5).length
}
export function attackingAt(at:Point,enemies:Enemy[]){
  return enemies.filter(e=>e.hp>0&&!e.retreating&&e.obstruction&&distance(e.obstruction,at)<.1&&distance(e,at)<2.95)
}

// Use the same ward graph as residents. Price a detour in walking distance,
// favouring a gate over sound timber and avoiding long fights at stone walls.
export function assaultRoute(graph:Graph,wall:Building,stone:Building|undefined,people:Person[],e:Enemy,avoid?:WallSegment){
  const outer=baseYard(wall)
  return graph.route(e,e.objective,(s,hp)=>{
    const line=s.divider===undefined?outer:wall.dividers![s.divider]
    const gate=s.gate!==undefined
    const fortified=gate&&stone&&distance(stone,s)<.1
    const rate=gate?(fortified ? .24 : .16):
      (line.stoneEdges?.includes(s.edge) ? .86 : .36)*(line.towerEdges?.includes(s.edge)?1.4:1)
    // Only price sentries on the approach the party can see.
    const watched=distance(e,s)<26?Math.min(3,defendersAt(s,people)):0
    const detour=avoid&&distance(s,avoid)<.1?16:0
    return 6+hp*rate+watched*4*Math.min(1,hp/35)+detour
  }).find(s=>!s.broken)
}

// A repelled group can take one exposed prize on the way out. Nobody
// abandons a stalled attack to besiege another closed ward for a cottage.
export function exposedPrize(e:Enemy,graph:Graph,buildings:Building[],people:Person[],enemies:Enemy[]){
  let target:Building|undefined,best=32
  for(const lot of buildings){
    if((lot.kind!=='farm'&&lot.kind!=='cottage')||lot.hp<=55||lot.progress<1)continue
    if(graph.at(lot)!==graph.at(e)||defendersAt(lot,people))continue
    const others=enemies.filter(q=>q.objective===lot&&!q.retreating&&q.hp>0).length
    const score=distance(e,lot)+others*6+(lot.kind==='farm'?0:3)
    if(score<best){best=score;target=lot}
  }
  return target
}
