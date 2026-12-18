import {test} from 'node:test'
import {equal,ok,deepEqual} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {baseYard,surveyExtension} from './manor-extension.ts'
import {edgeGap,partHP} from './manor-wall-parts.ts'
import {wardGraph} from './manor-layers.ts'

const scenario=makeScenario(9182,{stage:'fort',estate:'woodland',landscape:'hill',threat:'quiet'})
const south=[{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]
const north=[{x:-6,z:-16},{x:-6,z:-22},{x:6,z:-22},{x:6,z:-16}]

function fort(){
  const m=createManor(scenario)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  wall.enclosure={...baseYard(wall),stoneEdges:[0,2],towerEdges:[2]}
  const archers=m.people.filter(p=>p.archer)
  for(const p of archers)p.practice.archer=1
  return {m,wall,archers}
}

test('a split stone span keeps both shoulders and the new courtyard divider in stone',()=>{
  const {wall}=fort()
  const {extension,error}=surveyExtension(scenario,[wall],north)
  ok(extension,error)
  deepEqual(extension.divider.stoneEdges,[0])
  equal(extension.outer.stoneEdges?.length,3)
  wall.enclosure!.towerEdges=[0]
  ok(surveyExtension(scenario,[wall],north).error?.includes('tower'))
})

test('a tower stays in place in either survey direction and is staffed again on fallback',()=>{
  const {m,wall,archers}=fort()
  const tower=edgeGap(wall.enclosure!,2)!
  for(const chain of [south,[...south].reverse()]){
    const {extension,error}=surveyExtension(scenario,m.buildings,chain)
    ok(extension,error)
    const {divider,outer}=extension
    deepEqual(divider.towerEdges,[0])
    deepEqual(divider.stoneEdges,[0])
    const at=edgeGap(divider,0)!
    ok(Math.hypot(at.x-tower.x,at.z-tower.z)<1e-5)
    equal(outer.towerEdges?.length??0,0)
  }
  m.order(archers.map(p=>p.id),'shelter')
  m.update(15)
  deepEqual(archers.map(p=>p.wallHeight),[4.6,3.2])
  equal(m.extendWall(south),undefined)
  m.update(110)
  ok(wall.dividers?.length)
  wall.hp=0
  m.update(15)
  deepEqual(archers.map(p=>p.wallHeight),[4.6,3.2])
  ok(Math.hypot(archers[0].x-tower.x,archers[0].z-tower.z)<1)
})

test('a tower on a timber span extends bow range beyond an ordinary wall walk',()=>{
  const {m,wall,archers}=fort()
  wall.enclosure!.stoneEdges=[]
  m.order(archers.map(p=>p.id),'shelter')
  m.update(m.nextRaid-12)
  const [tower,walk]=archers
  equal(tower.wallHeight,4.6)
  equal(walk.wallHeight,1.85)
  const raider=m.enemies[0]
  Object.assign(raider,{x:tower.x,z:tower.z+19})
  const hp=raider.hp
  m.update(.1)
  ok(raider.hp<hp)
  equal(tower.aim,raider)
  equal(walk.aim,undefined)
})

test('masonry and tower reinforcement resist strikes locally without strengthening gates',()=>{
  const {m,wall}=fort()
  m.order(m.people.filter(p=>p.job==='guard').map(p=>p.id),'move',{x:-30,z:-28})
  m.update(m.nextRaid+.5)
  const raider=m.enemies[0]
  function strike(edge:number,gate?:number){
    const span=wardGraph(wall).segments.find(s=>s.edge===edge&&s.gate===gate)!
    Object.assign(raider,{x:span.x,z:span.z,cooldown:0,obstruction:span,checkedGateAt:undefined,assaultSlot:undefined})
    const previous=raider.struckAt
    for(let i=0;i<60&&raider.struckAt===previous;i++)m.update(.05)
    ok(raider.struckAt!==previous)
    return partHP(wall,undefined,gate===undefined?'edge-'+edge:'gate-'+gate)
  }
  const timber=strike(1),stone=strike(0),tower=strike(2),gate=strike(2,0)
  ok(gate<timber && timber<stone && stone<tower && tower<100)
})
