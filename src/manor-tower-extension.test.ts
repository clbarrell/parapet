import {test} from 'node:test'
import {deepEqual,ok,match} from 'node:assert/strict'
import {baseYard,surveyExtension} from './manor-extension.ts'
import {makeScenario} from './manor-scenario.ts'
import type {Building} from './manor-sim.ts'

const scenario=makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'})
const south=[{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]

function fort(){
  const wall:Building={kind:'wall',id:'wall',x:0,z:-9.5,progress:1,hp:100,repairing:false}
  wall.enclosure={...baseYard(wall),towerEdges:[0,2],towerSites:[
    {edge:0,x:-4,z:-16},{edge:2,x:10,z:-3},
  ]}
  return wall
}

test('extensions join a corner tower and remap both tower sites in either direction',()=>{
  const wall=fort()
  for(const chain of [south,[...south].reverse()]){
    const {extension,error}=surveyExtension(scenario,[wall],chain)
    ok(extension,error)
    const {divider,outer}=extension
    deepEqual(divider.towerEdges,[0])
    deepEqual(divider.towerSites,[{edge:0,x:10,z:-3}])
    deepEqual(outer.towerEdges,[4])
    deepEqual(outer.towerSites,[{edge:4,x:-4,z:-16}])
  }
})

test('a corner join cannot split the tower span or put a new gate into its footprint',()=>{
  const wall=fort()
  const split=[{x:6,z:-3},...south.slice(1)]
  match(surveyExtension(scenario,[wall],split).error??'',/tower span/)
  match(surveyExtension(scenario,[wall],south,[{x:10,z:-1}]).error??'',/tower/)
})

test('a second courtyard can join at the corner tower of the first divider',()=>{
  const wall=fort()
  const {extension,error}=surveyExtension(scenario,[wall],south)
  ok(extension,error)
  wall.enclosure=extension.outer
  wall.dividers=[extension.divider]
  const east=[{x:10,z:-3},{x:16,z:-3},{x:16,z:-16},{x:10,z:-16}]
  const next=surveyExtension(scenario,[wall],east)
  ok(next.extension,next.error)
  deepEqual(wall.dividers[0].towerSites,[{edge:0,x:10,z:-3}])
})
