import {test} from 'node:test'
import {deepEqual,equal,notEqual,ok} from 'node:assert/strict'
import {groundWear} from './manor-ground.ts'
import {connections,entrance,pavedStreets,pavingPoints} from './manor-paths.ts'
import {createRoutes} from './manor-routes.ts'
import {originalScenario} from './manor-scenario.ts'
import {localPoint,type Building} from './manor-sim.ts'

const bank=()=>27
const road=Array.from({length:150},(_,i)=>({x:0,z:i/4}))
const cottage:Building={kind:'cottage',id:'home',x:8,z:17,progress:1,hp:100,repairing:false}

test('cobbles start at a turned doorway and stop after eight units or the next lane',()=>{
  for(const turns of [0,1,2,3]){
    const house={...cottage,x:15,paved:true,turns}
    const path=connections([house],road,[],bank).get(house)!
    const stones=pavingPoints(path)
    deepEqual(stones[0],entrance(house,3)![0])
    let length=0
    for(const [i,p] of stones.entries())if(i)length+=Math.hypot(p.x-stones[i-1].x,p.z-stones[i-1].z)
    ok(Math.abs(length-8)<.001)
    ok(stones.length<path.points.length)
  }
  const neighbour={...cottage,x:13,paved:true}
  const path=connections([cottage,neighbour],road,[],bank).get(neighbour)!
  deepEqual(pavingPoints(path),path.points)
  ok(path.points.at(-1)!.x>4)
})

test('paving is permanent ground detail, independent of foot traffic and re-routed on site changes',()=>{
  const ground=groundWear(bank)
  const house={...cottage,paved:true}
  const saved=ground.pack()
  function lay(){
    ground.sites([house],[],connections([house],road,[],bank).values())
    const {data}=ground.texture.image
    const stones=[]
    for(let i=2;i<data.length;i+=4)if(data[i]>127)stones.push(i)
    return stones
  }
  const old=lay()
  ok(old.length>100)
  house.turns=2
  const fresh=lay()
  ok(fresh.length>100&&!fresh.some(i=>old.includes(i)))
  equal(ground.pack(),saved)
  house.paved=false
  equal(lay().length,0)
})

test('villagers prefer a newly paved branch over the parallel grass shortcut',()=>{
  const house={...cottage}
  const route=createRoutes(originalScenario,[house])
  const from={x:5,z:18},to={x:0,z:18}
  const before=route.version()
  ok(route(from,to).every(p=>p.z===18))
  house.paved=true
  notEqual(route.version(),before)
  const viaStones=route(from,to)
  ok(viaStones.some(p=>p.z>=19.5))
  deepEqual(createRoutes(originalScenario,[structuredClone(house)])(from,to),viaStones)
  house.paved=false
  equal(route.version(),before)
  ok(route(from,to).every(p=>p.z===18))
})

test('the chapel path meets its rotated door and skirts the nave',()=>{
  for(const turns of [0,1,2,3]){
    const chapel={...cottage,kind:'chapel' as const,turns}
    const path=connections([chapel],road,[],bank).get(chapel)!
    deepEqual(path.points[0],localPoint(chapel,0,2.48))
    const approach=localPoint(chapel,0,3.4)
    const route=createRoutes(originalScenario,[chapel])
    deepEqual(route({x:0,z:17},approach).at(-1),approach)
    ok(!route.clear(chapel.x,chapel.z))
  }
})

test('adjoining cobbles follow the street bend seen on hover, leaving long stretches of dirt',()=>{
  const road=[{width:3,line:[{x:1,z:0},{x:2,z:2},{x:5,z:3},{x:11,z:4},{x:20,z:6}]}]
  const spur=(i:number,paved=true)=>({radius:.6,started:false,paved,points:[{x:road[0].line[i].x,z:1},road[0].line[i]]})
  const next=spur(0,false)
  const spurs=[next,spur(2),spur(3),spur(4)]
  const preview=pavedStreets(spurs,road,next)
  equal(preview.length,1)
  deepEqual(preview[0].points,road[0].line.slice(0,3))
  next.paved=true
  const built=pavedStreets(spurs,road)
  equal(built.length,2)
  deepEqual(built[0],preview[0])
  deepEqual(built[1].points,road[0].line.slice(2,4))
})
