import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {connections} from './manor-paths.ts'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {geography} from './manor-terrain.ts'

const lane=Array.from({length:169},(_,i)=>({x:0,z:i/4-12}))
const bank=()=>27
const cottage={kind:'cottage',x:9,z:14,progress:1} as const

test('nearby entrances share a path and waiting lots leave no tracks',()=>{
  const next={...cottage,x:14}
  const queued={...cottage,z:23,progress:0}
  const paths=connections([cottage,next,queued],lane,[],bank)
  equal(paths.size,2)
  const main=paths.get(cottage)!.points
  const join=paths.get(next)!.points.at(-1)!
  equal(main.at(-1)!.x,0)
  ok(join.x>5 && main.some(p=>Math.hypot(p.x-join.x,p.z-join.z)<.2))
  queued.progress=.3
  const work=connections([cottage,next,queued],lane,[],bank).get(queued)!
  ok(work.started)
  queued.progress=1
  const complete=connections([cottage,next,queued],lane,[],bank).get(queued)!
  equal(complete.started,false)
  deepEqual(complete.points,work.points)
})

test('turning a farm rotates its gate and a pier connects from the land side',()=>{
  const farm={...cottage,kind:'farm' as const,turns:1}
  const dock={...cottage,kind:'dock' as const,x:24}
  const paths=connections([farm,dock],lane,[],bank)
  const gate=paths.get(farm)!.points[0]
  equal(gate.x,farm.x)
  ok(gate.z<farm.z-4)
  ok(paths.get(dock)!.points[0].x<dock.x-2.5)
})

test('a new entrance goes around a tree instead of crossing the trunk',()=>{
  const tree:[number,number]=[5,16]
  const path=connections([cottage],lane,[tree],bank).get(cottage)!.points
  ok(path.every(p=>Math.hypot(p.x-tree[0],p.z-tree[1])>.6))
  equal(path.at(-1)!.x,0)
})

test('tight rows beside the stable retain paths to the lane',()=>{
  for(const seed of [4,63]){
    const s=makeScenario(seed,{stage:seed===4?'castle':'stronghold',estate:seed===4?'quarry':'fallen'})
    const plots=createManor(s).buildings
    const {river,side}=geography(s)
    const paths=connections(plots,lane,[],river,s.layout,side)
    for(const b of plots)if(b.kind!=='wall' && b.kind!=='gatehouse')ok(paths.has(b),b.id)
  }
})
