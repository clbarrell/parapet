import {test} from 'node:test'
import {deepEqual,ok,notDeepEqual} from 'node:assert/strict'
import {patrolPosts} from './manor-patrol.ts'
import {createManor,footprint,localPoint,type Building} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'

test('field watch checks the rotated entrance and corners from outside the fence',()=>{
  for(let turns=0;turns<4;turns++){
    const farm:Building={x:-16,z:12,kind:'farm',progress:1,turns,id:'field',hp:100,repairing:false}
    const posts=patrolPosts({order:'fields',mounted:false},0,[farm])
    const d=footprint('farm',turns)
    deepEqual(posts[0],localPoint(farm,4.4+.65,0))
    ok(posts.length>=4)
    for(const post of posts)ok(Math.abs(post.x-farm.x)>d.x+.6 || Math.abs(post.z-farm.z)>d.z+.6)
  }
})

test('patrol starts are staggered and both beats avoid built and reserved farm plots',()=>{
  for(let seed=1;seed<=20;seed++){
    const m=createManor(makeScenario(seed,{stage:'fort'}))
    for(const order of ['fields','village'] as const)for(const mounted of [true,false]){
      const p={order,mounted}
      const posts=patrolPosts(p,0,m.buildings)
      ok(posts.length>=2)
      notDeepEqual(posts[0],patrolPosts(p,1,m.buildings)[0])
      for(const b of m.buildings.filter(b=>b.kind==='farm')){
        const d=footprint(b.kind,b.turns)
        for(const post of posts)ok(Math.abs(post.x-b.x)>d.x+.59 || Math.abs(post.z-b.z)>d.z+.59)
      }
    }
  }
})

test('a full village watch spreads out and leaves room at the gate',()=>{
  const {buildings}=createManor()
  const starts=Array.from({length:9},(_,slot)=>patrolPosts({order:'village',mounted:false},slot,buildings)[0])
  for(const [i,p] of starts.entries()){
    ok(p.z>-.6)
    ok(starts.slice(0,i).every(q=>Math.hypot(q.x-p.x,q.z-p.z)>1))
  }
})
