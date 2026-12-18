import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {createManor,storeyCost,pavingCost,type Manor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {townDrill} from './manor-drill.ts'

function estate(){
  return createManor(makeScenario(229,{stage:'castle',estate:'woodland',landscape:'crossroads',water:'dry',threat:'quiet',tutorial:false}))
}
function resume(m:Manor){
  const copy=createManor(m.scenario)
  copy.restore(JSON.parse(JSON.stringify(m.snapshot())))
  return copy
}
const homes=(m:Manor)=>m.buildings.filter(b=>b.kind==='cottage')

test('a rotated cottage keeps its door and residents through construction, save and arrival',()=>{
  const m=estate()
  const b=homes(m).find(b=>b.turns)!
  const original=m.household(b).residents.map(p=>[p.id,p.home])
  const beds=m.beds,timber=m.resources.timber
  equal(m.raiseStorey(b.id),undefined)
  equal(m.resources.timber,timber-storeyCost.timber)
  ok(m.raiseStorey(b.id))
  m.update(.3)
  equal(b.upperWork,0)
  m.update(23)
  ok(b.upperWork!>0&&b.upperWork!<1)
  equal(b.progress,1)
  equal(m.beds,beds)
  const saved=resume(m),house=saved.queue[0]
  equal(house.upperWork,b.upperWork)
  saved.update(110)
  equal(saved.beds,beds+2)
  equal(house.upper,true)
  equal(house.upperWork,undefined)
  ok(saved.raiseStorey(b.id))
  const full=resume(saved)
  const household=full.household(full.buildings.find(h=>h.id===b.id)!)
  equal(household.residents.length,5)
  equal(new Set(household.residents.map(p=>JSON.stringify(p.home))).size,5)
  deepEqual(household.residents.slice(0,3).map(p=>[p.id,p.home]),original)
})

test('cancel only refunds the extension and never sells the house or its paving',()=>{
  const m=estate(),[a,b]=homes(m)
  equal(m.raiseStorey(a.id),undefined)
  const stock={...m.resources}
  equal(m.pave(b.id),undefined)
  ok(m.pave(b.id))
  equal(m.raiseStorey(b.id),undefined)
  ok(m.cancel(a.id))
  const copy=resume(m)
  equal(copy.cancel(b.id),undefined)
  deepEqual(copy.resources,{...stock,stone:stock.stone-pavingCost.stone})
  const home=homes(copy)[1]
  equal(home.upperWork,undefined)
  equal(home.paved,true)
  equal(copy.household(home).residents.length,3)
  copy.resources.timber=0
  ok(copy.raiseStorey(home.id))
  equal(copy.queue.length,1)
})

test('repairs and new storeys are separate jobs and a damaged townhouse displaces all five',()=>{
  const m=estate(),[b]=homes(m)
  equal(m.raiseStorey(b.id),undefined)
  m.update(18)
  b.hp=50
  ok(m.repair(b.id))
  m.update(45)
  equal(b.upper,true)
  equal(b.hp,50)
  equal(m.displaced,3)
  equal(m.repair(b.id),undefined)
  m.update(108)
  equal(m.household(b).residents.length,5)
  b.hp=51
  equal(m.displaced,5)
  ok(m.pave(b.id))
  equal(m.repair(b.id),undefined)
  m.update(44)
  equal(m.displaced,0)
  equal(m.household(b).capacity,5)
})

test('the town rehearsal opens on a working street with a chapel, arrivals and thirty quiet minutes',()=>{
  const {sim}=townDrill()
  ok(sim.nextRaid-sim.time>=1860)
  equal(homes(sim).filter(b=>b.upper).length,2)
  ok(sim.queue[0].upperWork!>0)
  ok(sim.buildings.some(b=>b.kind==='chapel'&&b.progress===1))
  let visited=false
  for(let i=0;i<140;i++){
    sim.update(1)
    if(sim.people.some(p=>p.task==='Visiting the chapel'))visited=true
  }
  ok(visited)
  equal(sim.people.length,sim.beds)
})

test('a displaced household can stop an active extension for repairs and recover unused stock',()=>{
  const m=estate(),[b]=homes(m)
  equal(m.raiseStorey(b.id),undefined)
  m.update(20)
  ok(m.cancel(b.id))
  b.hp=48
  const stock=m.resources.timber,remaining=1-b.upperWork!
  equal(m.cancel(b.id),undefined)
  equal(m.resources.timber,stock+Math.floor(remaining*storeyCost.timber))
  equal(m.beds,33)
  equal(m.repair(b.id),undefined)
  m.update(60)
  equal(b.hp,100)
  equal(m.displaced,0)
  equal(m.household(b).residents.length,3)
  equal(b.upper,undefined)
})

test('idle residents visit the chapel nearest their own home',()=>{
  const m=estate()
  const idle=m.people.filter(p=>p.job==='idle')
  for(const [i,p] of idle.slice(0,2).entries()){
    const x=i?21:-22
    m.buildings.push({x,z:30,kind:'chapel',id:'chapel-'+i,progress:1,hp:100,repairing:false})
    p.home={x,z:35}
    p.activity='visiting'
    p.stop=(3-m.people.indexOf(p)%4)
  }
  m.update(.1)
  const [a,b]=idle
  equal(a.task,'Visiting the chapel')
  equal(b.task,'Visiting the chapel')
  ok(a.journey!.goal.x<0&&b.journey!.goal.x>0)
})
