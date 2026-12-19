import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {neighbourhoodDrill} from './manor-neighbourhood-drill.ts'

test('Agnes delivers the next load sooner when the market lane turns at the gate',()=>{
  const winding=neighbourhoodDrill(false),shortcut=neighbourhoodDrill(true)
  equal(winding.residentId,shortcut.residentId)
  deepEqual(winding.sim.resources,shortcut.sim.resources)
  deepEqual(winding.sim.people.map(p=>p.id),shortcut.sim.people.map(p=>p.id))

  function walk({sim,residentId}:typeof winding){
    equal(sim.phase,'peace')
    ok(sim.nextRaid-sim.time>1800)
    const trader=sim.people.find(p=>p.id===residentId)!
    const square=sim.buildings.find(b=>b.kind==='square')!
    equal(square.progress,1)
    equal(trader.name,'Agnes')
    equal(trader.assignment,square.id)
    equal(trader.deliveries,1)
    equal(trader.cargoKind,'goods')
    const previous=trader.lastDelivery!.seconds
    const elapsed=trader.trip!.seconds
    const start=sim.time
    let south=trader.z
    while(trader.activity==='carrying'&&sim.time-start<25){
      sim.update(.1)
      south=Math.max(south,trader.z)
    }
    equal(trader.activity,'unloading')
    const seconds=sim.time-start
    const walk=trader.lastDelivery!
    equal(walk.previous,previous)
    ok(Math.abs(walk.seconds-elapsed-seconds)<1e-6)
    sim.update(2)
    equal(trader.deliveries,2)
    return {seconds,south,walk}
  }
  const around=walk(winding),along=walk(shortcut)
  ok(around.south>7&&along.south<3)
  equal(around.walk.previous,along.walk.previous)
  ok(around.walk.seconds-along.walk.seconds>3)
  ok(around.seconds-along.seconds>3)
})
