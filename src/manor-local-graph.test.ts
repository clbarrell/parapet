import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {wardGraph,protectedWards} from './manor-layers.ts'
import {setPartHP} from './manor-wall-parts.ts'
import {createManor,type Building} from './manor-sim.ts'
import type {Enclosure} from './manor-enclosure.ts'

// North was built before south. Each annex shares only one wall with
// the hall yard and must remain safe when the opposite side is opened.
function estate():Building{
  const cost={timber:1,gold:1,work:1}
  const cross=(z:number,angle:number):Enclosure=>({...cost,
    points:[{x:-10,z},{x:10,z}],gates:[{x:0,z,edge:0,angle}]})
  const enclosure:Enclosure={...cost,
    points:[{x:-10,z:-24},{x:10,z:-24},{x:10,z:-16},{x:10,z:-3},
      {x:10,z:6},{x:-10,z:6},{x:-10,z:-3},{x:-10,z:-16}],
    gates:[{x:0,z:-24,edge:0,angle:Math.PI},{x:0,z:6,edge:4,angle:0}]}
  return {x:0,z:6,kind:'wall',id:'w',progress:1,repairing:false,hp:100,enclosure,
    dividers:[cross(-16,Math.PI),cross(-3,0)]}
}

test('a local gate breach floods only connected wards, including when the hall falls first',()=>{
  const wall=estate()
  const safe=()=>wardGraph(wall).wards.filter(w=>w.secure).map(w=>w.id)
  const graph=wardGraph(wall)
  equal(graph.at({x:0,z:-20}),1)
  equal(graph.at({x:0,z:2}),2)
  deepEqual(safe(),[0,1,2])
  setPartHP(wall,undefined,'gate-0',1)
  equal(wardGraph(wall),graph)
  setPartHP(wall,undefined,'gate-0',0)
  deepEqual(safe(),[0,2])
  equal(protectedWards(wall).length,2)
  const first=wardGraph(wall)
  ok(first.exposed.some(s=>s.divider===0 && s.from===1 && s.to===0))
  ok(first.exposed.every(s=>s.divider!==1))
  setPartHP(wall,0,'gate-0',0)
  deepEqual(safe(),[2])
  const rear=wardGraph(wall).exposed.find(s=>s.divider===1)!
  equal(rear.from,0)
  equal(rear.to,2)
  ok(Math.cos(rear.angle)<-.99)
  setPartHP(wall,undefined,'gate-0',100)
  deepEqual(safe(),[0,1,2])
  setPartHP(wall,undefined,'edge-2',0)
  deepEqual(safe(),[2])
  setPartHP(wall,0,'gate-0',100)
  deepEqual(safe(),[1,2])
})

test('routing takes the local gap then faces the correct divider from the lost courtyard',()=>{
  const wall=estate(),outside={x:0,z:-29},hall={x:0,z:-10}
  const before=wardGraph(wall).route(outside,hall)
  deepEqual(before.map(s=>s.gate),[0,0])
  setPartHP(wall,undefined,'edge-0',0)
  const graph=wardGraph(wall)
  const trip=graph.route(outside,hall)
  equal(trip.length,2)
  ok(trip[0].broken && trip[0].gate===undefined && trip[0].edge===0)
  equal(trip[1].divider,0)
  equal(trip[1].gate,0)
  for(const s of [...trip,...graph.route(hall,outside)]){
    equal(graph.at({x:s.x+Math.sin(s.angle),z:s.z+Math.cos(s.angle)}),s.from)
    equal(graph.at({x:s.x-Math.sin(s.angle),z:s.z-Math.cos(s.angle)}),s.to)
  }
})

test('a long detour or a weakened span changes the preferred crossing, even without a new breach',()=>{
  const wall=estate(),graph=wardGraph(wall)
  const flank={x:14,z:-10},hall={x:0,z:-10}
  equal(graph.route(flank,hall)[0].edge,2)
  const approach={x:0,z:-29},yard={x:0,z:-20}
  equal(graph.route(approach,yard)[0].gate,0)
  setPartHP(wall,undefined,'edge-0',20)
  equal(wardGraph(wall),graph)
  equal(graph.route(approach,yard)[0].gate,undefined)
  setPartHP(wall,undefined,'gate-0',0)
  ok(wardGraph(wall).route(approach,yard)[0].broken)
})

test('companies in opposite wards respond only to a breach on their own side',()=>{
  const m=createManor(),wall=estate()
  m.buildings.push(wall)
  const [hall,north,south]=m.wards
  const [a,b]=m.people.filter(p=>p.job==='guard')
  for(const [guard,ward] of [[a,north],[b,south]] as const){
    equal(m.createCompany(guard.name,[guard.id]),undefined)
    equal(m.defendWard(m.companies.at(-1)!.id,ward.id),undefined)
  }
  m.update(15)
  ok(m.wards[1].guards.includes(a.id))
  ok(m.wards[2].guards.includes(b.id))
  setPartHP(wall,undefined,'gate-0',28)
  equal(m.wards[1].damaged[0].hp,28)
  equal(m.wards[2].damaged.length,0)
  setPartHP(wall,undefined,'gate-0',0)
  m.update(15)
  equal(m.wards[1].fallbackId,hall.id)
  ok(m.wards[0].guards.includes(a.id))
  ok(m.wards[2].guards.includes(b.id))
})
