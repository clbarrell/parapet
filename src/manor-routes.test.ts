import {test} from 'node:test'
import {deepEqual,equal,notEqual,ok} from 'node:assert/strict'
import {createRoutes} from './manor-routes.ts'
import {mountingSpot,horsePost} from './manor-riding.ts'
import {createManor,footprint,localPoint,type Building,type Point} from './manor-sim.ts'
import {makeScenario,originalScenario} from './manor-scenario.ts'

function samples(from:Point,path:Point[]){
  const points:Point[]=[]
  for(const p of path){
    const n=Math.ceil(Math.hypot(from.x-p.x,from.z-p.z)*12)
    for(let i=1;i<=n;i++){
      points.push({x:from.x+(p.x-from.x)*i/n,z:from.z+(p.z-from.z)*i/n})
    }
    from=p
  }
  return points
}

test('walkers prefer the worn lane and branch paths to a parallel shortcut',()=>{
  const from={x:3,z:4},to={x:3,z:24}
  const path=createRoutes(originalScenario,[])(from,to)
  deepEqual(path.at(-1),to)
  ok(samples(from,path).filter(p=>Math.abs(p.x)<1).length>100)
})

test('all four rotated stalls are reachable without opening a shortcut through the stable',()=>{
  for(let turns=0;turns<4;turns++){
    const b:Building={x:11,z:0,kind:'stable',turns,progress:1,hp:100,id:'stable',repairing:false}
    const route=createRoutes(originalScenario,[b])
    const from=localPoint(b,0,4)
    for(let i=0;i<4;i++){
      const at=mountingSpot(b,i),post=horsePost(b,i)
      deepEqual(route(from,at).at(-1),at)
      ok(route.rideable(post.x,post.z))
    }
    ok(!route.clear(b.x,b.z))
    const before=localPoint(b,-5,1.4),after=localPoint(b,5,1.4)
    const walk=samples(before,route(before,after))
    ok(walk.length>0)
    for(let i=0;i<4;i++){
      const horse=horsePost(b,i)
      ok(walk.every(p=>Math.hypot(p.x-horse.x,p.z-horse.z)>.7))
    }
  }
})

test('field deliveries cross the completed yard only through its opening',()=>{
  for(const seed of [1,5,35,100,40293]){
    const m=createManor(makeScenario(seed,{stage:'fort'}))
    const route=createRoutes(m.scenario,m.buildings)
    const to={x:6,z:-6}
    for(const farm of m.buildings.filter(b=>b.kind==='farm')){
      const from=localPoint(farm,4.95,0)
      const path=route(from,to)
      deepEqual(path.at(-1),to)
      const points=samples(from,path)
      ok(points.some(p=>Math.abs(p.z+3)<.1&&Math.abs(p.x)<2))
      for(const p of points){
        for(const b of m.buildings.filter(b=>b.kind==='farm'||b.kind==='cottage')){
          const d=footprint(b.kind,b.turns)
          ok(Math.abs(p.x-b.x)>d.x-.3||Math.abs(p.z-b.z)>d.z-.3,b.id+' at '+p.x+','+p.z)
        }
      }
    }
  }
})

test('new and cancelled sites invalidate cached trips and rotating a field changes the detour',()=>{
  const from={x:-25,z:8},to={x:-5,z:8}
  const lots:Building[]=[]
  const route=createRoutes(originalScenario,lots)
  const before=route(from,to),initial=route.version()
  const farm:Building={x:-16,z:8,kind:'farm',progress:0,hp:100,id:'farm',repairing:false}
  lots.push(farm)
  notEqual(route.version(),initial)
  deepEqual(route(from,to),before)
  for(const turns of [0,1]){
    farm.turns=turns
    farm.progress=.1
    const work=route.version()
    const detour=route(from,to)
    const d=footprint('farm',turns)
    ok(samples(from,detour).every(p=>Math.abs(p.x-farm.x)>d.x||Math.abs(p.z-farm.z)>d.z))
    farm.progress=1
    notEqual(route.version(),work)
    const copy=createRoutes(originalScenario,structuredClone(lots))
    equal(copy.version(),route.version())
    deepEqual(copy(from,to),route(from,to))
  }
  lots.pop()
  deepEqual(route(from,to),before)
})

test('a worker reaches the station in a rotated training yard through the gap at the front',()=>{
  for(let turns=0;turns<4;turns++){
    const b:Building={x:13,z:18,kind:'yard',turns,progress:1,hp:100,id:'yard',repairing:false}
    const from={x:0,z:8},to=localPoint(b,.65,1.15)
    const path=createRoutes(originalScenario,[b])(from,to)
    const gate=localPoint(b,0,2.8)
    ok(samples(from,path).some(p=>Math.hypot(p.x-gate.x,p.z-gate.z)<.94))
    deepEqual(path.at(-1),to)
  }
})
