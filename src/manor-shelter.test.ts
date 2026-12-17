import {test} from 'node:test'
import {equal,deepEqual,ok} from 'node:assert/strict'
import {createManor} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'

const start=(stage:string)=>createManor(makeScenario(9182,{stage,estate:'woodland',landscape:'hill',threat:'quiet'}))

test('a recall through both yards survives a save and leaves a household roll after the raid',()=>{
  const m=start('fort')
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(110)
  m.recall()
  m.update(1)
  ok(m.sheltered<21)
  const resumed=start('fort')
  resumed.restore(JSON.parse(JSON.stringify(m.snapshot())))
  for(const game of [m,resumed]){
    game.update(30)
    equal(game.sheltered,21)
    const yards=game.refuges.filter(r=>r.kind==='courtyard')
    equal(yards.length,2)
    ok(yards.every(r=>r.arrived>0&&r.arrived<=r.capacity))
    const spots=new Set<string>()
    for(const p of game.people){
      if(!p.refugeSpot)continue
      ok(Math.hypot(p.x-p.refugeSpot.x,p.z-p.refugeSpot.z)<=.75)
      spots.add(JSON.stringify(p.refugeSpot))
    }
    equal(spots.size,yards[0].arrived+yards[1].arrived)
  }
  deepEqual(resumed.people.map(p=>p.refuge),m.people.map(p=>p.refuge))
  resumed.update(resumed.nextRaid-resumed.time+165)
  equal(resumed.recalled,false)
  ok(resumed.people.every(p=>!p.sheltered&&!p.refuge&&!p.refugeSpot))
  equal(resumed.aftermath?.refuges.flatMap(r=>r.residents).length,21)
  deepEqual(resumed.aftermath?.exposed,[])
})

test('a full hall leaves people outside and reassigns places when hiring',()=>{
  const m=start('village')
  m.update(25)
  m.recall()
  m.update(30)
  equal(m.sheltered,18)
  equal(m.waitingForShelter,2)
  m.hireGuard()
  m.update(20)
  equal(m.sheltered,18)
  equal(m.waitingForShelter,1)
  m.recall()
  equal(m.sheltered,0)
  equal(m.waitingForShelter,0)
})

test('losing the palisade sends courtyard residents back to available indoor places',()=>{
  const m=start('fort')
  m.update(25)
  m.recall()
  m.update(30)
  equal(m.sheltered,21)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  wall.hp=0
  m.update(30)
  equal(m.sheltered,18)
  equal(m.waitingForShelter,3)
  ok(m.people.every(p=>!p.refugeSpot))
  wall.hp=100
  m.update(30)
  equal(m.sheltered,21)
})

test('residents leave space to pass between the store and keep',()=>{
  for(const seed of [14,48,56]){
    const m=createManor(makeScenario(seed,{stage:'castle',threat:'quiet'}))
    m.update(25)
    m.recall()
    m.update(30)
    equal(m.sheltered,m.people.filter(p=>p.job!=='guard').length,'seed '+seed)
  }
})

test('only residents of the lost ward run back, filling the inner yard before the hall',()=>{
  const m=start('fort')
  equal(m.extendWall([{x:10,z:-3},{x:10,z:7},{x:-10,z:7},{x:-10,z:-3}]),undefined)
  m.update(110)
  m.recall()
  m.update(30)
  const wall=m.buildings.find(b=>b.kind==='wall')!
  const staying=m.people.filter(p=>p.refuge==='yard-0')
  const fleeing=m.people.filter(p=>p.refuge==='yard-1')
  ok(staying.length&&fleeing.length)
  wall.hp=0
  m.update(.1)
  ok(staying.every(p=>p.sheltered&&p.refuge==='yard-0'))
  ok(fleeing.every(p=>!p.sheltered&&p.refuge!=='yard-1'))
  ok(fleeing.some(p=>p.refuge==='yard-0'))
  m.update(30)
  equal(m.sheltered,21)
  const court=m.refuges.find(r=>r.id==='yard-0')!
  equal(court.arrived,court.capacity)
  wall.dividers![0].hp=0
  m.update(30)
  equal(m.refuges.length,1)
  equal(m.sheltered,18)
  equal(m.waitingForShelter,3)
})
