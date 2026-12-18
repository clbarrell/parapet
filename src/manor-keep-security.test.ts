import {test} from 'node:test'
import {equal} from 'node:assert/strict'
import {keepSecure} from './manor-keep-security.ts'
import {createManor,type Building,type Enemy} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {setPartHP} from './manor-wall-parts.ts'

const keep:Building={id:'keep',x:0,z:-8,kind:'keep',progress:1,hp:100,repairing:false}
function raider(z:number):Enemy{
  const exit={x:0,z:40}
  return {id:'raider',x:0,z,hp:100,fighting:false,cooldown:0,retreating:false,
    loot:0,objective:keep,exit,approach:exit,cargo:{food:0,timber:0,stone:0,gold:0}}
}

test('a remote keep protects its reserve until active raiders close in',()=>{
  equal(keepSecure([],[]),false)
  equal(keepSecure([{...keep,progress:.9}],[]),false)
  equal(keepSecure([{...keep,hp:0}],[]),false)
  equal(keepSecure([keep],[raider(5),{...raider(-4),hp:0},{...raider(-4),retreating:true}]),true)
  equal(keepSecure([keep],[raider(5),raider(-4)]),false)
})

test('raiders must enter the inner ward even after the door is broken',()=>{
  const m=createManor(makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'}))
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(110)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const buildings=[keep,wall]
  const enemy=raider(-2.5)
  setPartHP(wall,undefined,'gate-0',0)
  equal(keepSecure(buildings,[enemy]),true)
  setPartHP(wall,0,'gate-0',0)
  equal(keepSecure(buildings,[enemy]),true)
  enemy.z=-4
  equal(keepSecure(buildings,[enemy]),false)
})
