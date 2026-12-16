import {CatmullRomCurve3,Vector3} from 'three'
import {randomStream,type Scenario} from './manor-scenario.ts'
import {geography} from './manor-terrain.ts'

type Road={width:number,line:Vector3[]}
const roadsByScenario=new WeakMap<Scenario,Road[]>()

// One set of world-space samples for the painted roads and pedestrian routes.
export function manorRoads(variant?:Scenario){
  if(variant?.original)variant=undefined
  const cached=variant && roadsByScenario.get(variant)
  if(cached)return cached
  const form=variant?.landscape
  const roads:Road[]=[]
  const track=(width:number,points:[number,number][])=>{
    const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
    const line=curve.getSpacedPoints(Math.ceil(curve.getLength()*6))
    roads.push({width,line})
  }
  if(variant?.legacyLand){
    const bend=(variant.layout-1.5)*.23
    track(form==='crossroads'?3:2.4,[[0,-9],[0,-3],[bend,3],[-bend,10],[bend,19],[0,29],[-2,43],[0,54],[-24,112]])
    track(form==='crossroads'?2.8:1.9,[[0,8],[7,8.5],[15,8],[20,6],[23,6],[30,6],[40,7],[54,3],[110,-14]])
    const west=form==='crossroads'||form==='valley'
    track(west?2.6:1.45,[[0,8],[-6,8.4],[-12,8],[-21,8.3],[-31,10],[-44,13],[-56,11],[-93,18]])
    track(1.55,[[0,1.6],[-8,.1],[-11,-1],[-14,-5],[-16,-9],[-20,-11],[-28,-13],[-37,-20],[-64,-37]])
    track(1.25,[[0,-5.6],[4,-5.3],[6,-6.8]])
    track(1.25,[[.7,-1],[8,-.3],[12,-4],[14,-10],[18,-16],[17,-25],[15,-45]])
    roadsByScenario.set(variant,roads)
  }else if(variant){
    const {hasRiver,side,river,bridgeZ:z}=geography(variant)
    // Lay out the village with the camp on the left, then reflect all its
    // lanes together. The hall courtyard itself always faces the same way.
    type Stops=[number,number][]
    const orient=(points:Stops):Stops=>points.map(([x,v])=>[x*side,v])
    const x=side*river(z)
    const random=randomStream(variant.seed^0x62347a33)
    const sway=random()*2-1
    // From the green, a riverside lane follows the bank, the hill road
    // winds down in an S, and the valley road follows a single long axis.
    const south:Stops=form==='bend'&&hasRiver?
      [14,21,28].map(v=>[Math.min(10,side*river(v)-10)+sway,v]):
      form==='hill'?[[-6+sway,14],[-5+sway*3,21],[2+sway*3,29]]:
      form==='valley'?[[sway*3,15],[sway*6,23],[sway*9,31]]:
      form==='forest'?[[sway*5,14],[sway*3-3,20],[sway*5-5,29]]:
      [[sway,16],[sway*2,27]]
    track(form==='crossroads'?3.35:2.4,orient([[0,-9],[0,-3],[0,3],[0,8],...south,[sway*3,43],[0,54],[-24,112]]))
    const pass=form==='valley'?z:9+sway*4
    const farLane:Stops=hasRiver?
      [[0,8],[(x-5)*.48,8+(z-8)*.42],[x-5,z],[x,z],[x+5,z],[x+18,z+3*sway],[67,6],[110,-14]]:
      [[0,8],[8,8+sway],[17,pass],[30,pass+1.5*sway],[45,6-sway*5],[63,4],[110,-14]]
    const approach:Stops=form==='hill'?[[-7,6],[-16,2+sway*2],[-25,4]]:
      form==='forest'?[[-8,12+sway*2],[-15,10+sway*3],[-24,15]]:
      form==='valley'?[[-8,7],[-16,6+sway],[-25,3+sway*2]]:
      [[-7,8+sway],[-16,8+sway*2],[-25,8+sway*2]]
    // Keep the public ordering stable for world decoration and navigation.
    for(const direction of [1,-1]){
      if(direction===side)track(form==='crossroads'?3:2.05,orient(farLane))
      else track(form==='crossroads'?3:1.6,orient([[0,8],...approach,[-41,12],[-56,11],[-93,18]]))
    }
    if(form==='forest')track(1.4,orient([approach[1],[-16,3],[-15,-6],[-21,-13],[-28,-19],[-60,-34]]))
    if(form==='hill')track(1.55,orient([south[1],[-14,18],[-22,14+sway*3],[-35,15],[-49,12]]))
    if(form==='crossroads')track(2.3,orient([approach[1],[-16,0],[-16,-11],[-23,-21],[-31,-41],[-56,-61]]))
    track(1.25,[[0,-5.6],[4,-5.3],[6,-6.8]])
    roadsByScenario.set(variant,roads)
  }else{
    track(2.5,[[0,-9],[0,-3],[.4,3],[-.3,9],[.2,17],[-1.6,26],[2,36],[-2,52],[-14,67],[-24,112]])
    track(1.9,[[0,8],[7,8.5],[14,8.9],[20,8],[23,6],[30,6],[38,8],[47,5],[60,-8],[112,-20]])
    track(1.6,[[0,1.6],[-8,.1],[-10,-1],[-14,-5],[-16,-9],[-20,-11],[-28,-13],[-37,-20],[-64,-37]])
    track(1.25,[[-9,.25],[-10,7],[-9.7,11],[-12,18],[-11.6,25],[-3,31]])
    track(1.3,[[0,-5.6],[4,-5.3],[6,-6.8]])
    track(1.3,[[.7,-1],[8,-.3],[12,-4],[14,-10],[18,-16],[17,-25],[15,-45]])
  }
  return roads
}

// The cart moves at a given latitude, interpolating along the same samples
// that define the painted lane and the building setbacks.
export function mainRoadX(variant:Scenario,z:number){
  if(variant.original||variant.legacyLand)return 0
  const {line}=manorRoads(variant)[0]
  let lo=0,hi=line.length-1
  while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(line[mid].z<z)lo=mid
    else hi=mid
  }
  const a=line[lo],b=line[hi]
  return a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z)
}
