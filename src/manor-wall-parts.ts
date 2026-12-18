import type {Enclosure,Stake} from './manor-enclosure.ts'
import {baseYard} from './manor-extension.ts'
import {legacyGate} from './manor-layers.ts'
import type {Building} from './manor-sim.ts'

// One independent opening per surveyed span, centred on its longest
// uninterrupted run of timber. Short posts beside gates remain supports.
export function edgeGap(plan:Enclosure,edge:number):Stake|undefined{
  if(plan.natural?.includes(edge))return
  const a=plan.points[edge],b=plan.points[(edge+1)%plan.points.length]
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
  const gates=plan.gates.filter(g=>g.edge===edge).map(g=>Math.hypot(g.x-a.x,g.z-a.z)).sort((a,b)=>a-b)
  let start=.3,best=0,mid=0
  for(const end of [...gates.map(t=>t-1.65),length-.3]){
    // Resolve equal runs in world space so reversing a survey keeps the tower in place.
    const tie=Math.abs(end-start-best)<1e-7 && (dx>0||dx===0&&dz>0)
    if(end-start>best+1e-7||tie){best=end-start;mid=(start+end)/2}
    start=end+3.3
  }
  if(best<2.4)return
  return {x:a.x+dx*mid/length,z:a.z+dz*mid/length}
}

// Older saves mounted towers at the breach point. New sites can be at either joint.
export function towerPoint(plan:Enclosure,edge:number):Stake|undefined{
  if(!plan.towerEdges?.includes(edge))return
  return plan.towerSites?.find(site=>site.edge===edge)??edgeGap(plan,edge)
}

export function partHP(wall:Building,index:number|undefined,part:string){
  const owner=index===undefined?wall:wall.dividers?.[index]
  if(!owner)return 100
  const id=Number(part.slice(5))
  if(owner.edgeHP||owner.gateHP)return (part.startsWith('gate-')?owner.gateHP:owner.edgeHP)?.[id]??100
  // Old saves only record damage to the line, applied at the entrance.
  if(!part.startsWith('gate-')||(owner.hp??100)===100)return 100
  if((owner.hp===0||index===undefined)&&wall.dividers?.length&&!legacyGate(wall,index,id))return 100
  return owner.hp??100
}

export function wallParts(wall:Building){
  if(wall.kind!=='wall'||wall.extension||wall.masonry)return []
  return [baseYard(wall),...wall.dividers??[]].flatMap((plan,i)=>{
    const index=i?i-1:undefined
    const describe=(part:string,at:Stake,label:string)=>({index,part,at,hp:partHP(wall,index,part),
      name:(i?'Inner '+i:'Outer')+' '+label})
    const parts=plan.gates.map((g,n)=>describe('gate-'+n,g,'gate '+(n+1)))
    for(let j=0;j<plan.points.length-Number(i>0);j++){
      const at=edgeGap(plan,j)
      if(at)parts.push(describe('edge-'+j,at,'span '+(j+1)))
    }
    return parts
  })
}

export function setPartHP(wall:Building,index:number|undefined,part:string,hp:number){
  const owner=index===undefined?wall:wall.dividers![index]
  const n=Number(part.slice(5))
  const list=part.startsWith('gate-')?(owner.gateHP??=[]):(owner.edgeHP??=[])
  while(list.length<=n)list.push(100)
  list[n]=Math.max(0,Math.min(100,hp))
  owner.hp=Math.min(100,...owner.edgeHP??[],...owner.gateHP??[])
}

// Remap existing damage by physical position when an extension moves
// an old gate into a divider or splits a span at a new corner.
export function remapParts(wall:Building,old:ReturnType<typeof wallParts>){
  delete wall.gateHP
  delete wall.edgeHP
  wall.hp=100
  const parts=wallParts(wall)
  for(const p of old){
    if(p.index!==undefined||p.hp>=100)continue
    const candidates=parts.filter(q=>(q.index===undefined||q.index===wall.dividers!.length-1)&&q.part[0]===p.part[0])
    const dist=(q:typeof p)=>Math.hypot(p.at.x-q.at.x,p.at.z-q.at.z)
    const match=candidates.sort((a,b)=>dist(a)-dist(b))[0]
    if(match)setPartHP(wall,match.index,match.part,Math.min(p.hp,partHP(wall,match.index,match.part)))
  }
}
