import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {manorRadius} from './manor-bounds.ts'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {survey} from './manor-enclosure.ts'
import {geography} from './manor-terrain.ts'

test('the company musters beyond a wide yard and rallies outside its wall on either river layout',()=>{
  for(const water of ['east','west']){
    const s=makeScenario(4,{estate:'woodland',landscape:'bend',water,threat:'bandits',stage:'manor'})
    const m=createManor(s)
    const land=geography(s),flank=-land.side
    const edge=manorRadius-1
    const points=[{x:-10,z:-18},{x:edge,z:-18},{x:edge,z:33},{x:-10,z:33}].map(p=>({...p,x:p.x*flank}))
    const {plan,error}=survey(s,m.buildings,points)
    equal(error,undefined)
    const {x,z}=plan.gates[0]
    m.buildings.push({id:'perimeter',x,z,kind:'wall',enclosure:plan,hp:100,progress:1,repairing:false})
    m.update(m.nextRaid-29)
    equal(m.phase,'warning')
    ok(m.enemies.length)
    for(const e of m.enemies){
      ok(e.exit.x*flank>=manorRadius+10)
      ok(e.approach.x*flank>edge)
    }
    m.update(28)
    for(const e of m.enemies)ok(e.x*flank>edge && e.x*flank<manorRadius+5)
  }
})

test('a southern column stops outside an outlying farm until the bell rings',()=>{
  const m=createManor(makeScenario(1,{estate:'woodland',landscape:'bend',water:'west',threat:'bandits',stage:'manor'}))
  const field=m.buildings.find(b=>b.kind==='farm')!
  Object.assign(field,{x:8,z:45})
  m.update(m.nextRaid-1)
  ok(m.enemies.length)
  for(const e of m.enemies){
    equal(e.objective,field)
    ok(e.exit.z>=manorRadius+10)
    ok(e.z>49 && e.z<manorRadius+5)
  }
})
