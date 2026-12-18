import {routeRadius} from './manor-bounds.ts'
import {geography} from './manor-terrain.ts'
import {manorRoads,mainRoadX} from './manor-roads.ts'
import {randomStream,type Scenario} from './manor-scenario.ts'
import type {Point,ProjectKind} from './manor-sim.ts'

// Lots grow from street frontages. The same seeded suggestions remain
// available later for default placement after the inherited lots fill up.
export function villageLayout(s:Scenario){
  const roads=manorRoads(s)
  const {bridgeZ,river,hasRiver,side:bank}=geography(s)
  const random=randomStream(s.seed^0x53ff7421)
  const form=s.landscape
  const jitter=()=>random()-.5
  const hints:Partial<Record<ProjectKind,Point[]>>={}
  function suggest(kind:ProjectKind,x:number,z:number,turns=0){
    ;(hints[kind]??=[]).push({x,z,turns})
  }
  const start=11.9+jitter()
  const south=(i:number)=>{
    const z=start+i*4.8
    const x=mainRoadX(s,z)
    const sign=random()<.5?1:-1
    for(const d of [sign,-sign])suggest('cottage',x+d*(4.6+jitter()),z+jitter(),d>0?3:1)
  }
  const frontage=(road:number,distance:number)=>{
    const {line,width}=roads[road]
    const sample=line[Math.round(distance*6)]
    if(!sample)return
    const sign=random()<.5?1:-1
    for(const d of [sign,-sign]){
      suggest('cottage',sample.x+jitter(),sample.z+d*(width/2+3.2+jitter()),d>0?2:0)
    }
  }
  // Alternate blocks on different branches. A long valley ribbon, a market
  // crossroads, hillside crescents, quay houses or small forest clearings.
  const main=()=>{for(let i=0;i<4;i++)south(i)}
  const block=(road:number,start:number)=>{
    for(let i=0;i<3;i++)frontage(road,start+i*4.85)
  }
  const inland=bank<0?1:2
  const quay=bank<0?2:1
  const landBlock=()=>block(inland,5+jitter())
  const quayBlock=()=>block(quay,6+jitter())
  if(form==='valley'){main();landBlock();quayBlock()}
  if(form==='crossroads'){
    for(let i=0;i<3;i++){
      frontage(inland,5+i*4.8+jitter())
      frontage(quay,6+i*4.8+jitter())
    }
    main()
  }
  if(form==='hill'){frontage(inland,5);frontage(3,5);south(0);block(3,10);landBlock();main();quayBlock()}
  if(form==='forest'){frontage(inland,7);south(1);block(inland,15);quayBlock();main()}
  if(form==='bend'){quayBlock();main();landBlock()}
  suggest('wood',bank*(-16-random()*5),-7-random()*7)
  suggest('wood',-5+jitter()*6,-21)
  const bankSide=random()<.5?1:-1
  for(const side of [bankSide,-bankSide]){
    const z=bridgeZ+side*(6+random()*4)
    if(hasRiver)suggest('dock',river(z)-bank*3,z,bank<0?2:0)
  }
  if(form==='crossroads'||form==='bend')suggest('market',6+jitter(),12.7+jitter())
  suggest('market',-5+jitter(),3+jitter())
  suggest('market',5,12.6)
  suggest('quarry',bank*(-16-random()*5),-24+jitter()*3)
  suggest('mill',bank*(-10+jitter()*4),23)
  // Look for a paddock near the approach before using the upland lots.
  const side=random()<.5?1:-1
  if(form==='bend'||form==='crossroads')suggest('stable',bank*(-8+jitter()),23)
  if(form==='hill'||form==='valley')suggest('stable',bank*(15+jitter()),-9)
  if(form==='forest')suggest('stable',bank*(-19+jitter()),-7)
  suggest('stable',side*(6+2*jitter()),-22+2*jitter())
  suggest('range',-side*(6+2*jitter()),-22+2*jitter())
  suggest('yard',bank*(-15+jitter()),-23)
  // Keep field gates on the inward edge. Vary the first field along the
  // lower road and leave a second strip of farmland inland.
  const farmX=-15-random()*4
  const first=form==='hill'||form==='forest'?1:Math.floor(random()*2)
  for(const i of [first,1-first,2]){
    suggest('farm',bank*(farmX+jitter()),2+i*10.4+jitter(),bank<0?2:0)
    suggest('farm',bank*((bank<0?-24:-24.9)+jitter()),2+i*10.4+jitter(),bank<0?2:0)
  }
  // When the ridge pinches the valley, move the first field
  // downhill towards the village before trying the fixed benchmark lots.
  if(form==='valley'){
    for(const z of [13,23])for(const x of [-15.5,-14,-12,12]){
      suggest('farm',bank*x+jitter(),z+jitter(),bank*x>0?2:0)
    }
  }
  // Row index of road corridors. Keep checks cheap while dragging a plot.
  const rows=new Map<number,{x:number,z:number,r:number}[]>()
  for(const road of roads)for(const p of road.line){
    if(Math.max(Math.abs(p.x),Math.abs(p.z))>routeRadius)continue
    const row=Math.floor(p.z)
    if(!rows.has(row))rows.set(row,[])
    rows.get(row)!.push({x:p.x,z:p.z,r:road.width/2+.2})
  }
  function onRoad(at:Point,size:Point,clearance?:number){
    for(let row=Math.floor(at.z-size.z-2);row<=at.z+size.z+2;row++){
      const line=rows.get(row)
      if(!line)continue
      for(const p of line){
        const r=clearance??p.r
        if(Math.abs(at.x-p.x)<size.x+r && Math.abs(at.z-p.z)<size.z+r)return true
      }
    }
    return false
  }
  return {hints,onRoad}
}
