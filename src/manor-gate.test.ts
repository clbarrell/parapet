import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {Vector3} from 'three'
import {palisade} from './manor-palisade.ts'
import {disposePalisade} from './manor-survey-view.ts'
import {baseYard} from './manor-extension.ts'

test('both gate leaves pivot inwards at fixed hinges and disappear at a breach',()=>{
  const plan=baseYard({id:'wall',kind:'wall',x:0,z:-3,hp:100,progress:1,repairing:false})
  const gate=plan.gates[0]
  gate.angle=.41
  const model=palisade(plan,()=>0)
  const door=model.getObjectByName('timber-gate')!
  const leaves=door.children.filter(c=>c.type==='Group')
  equal(leaves.length,2)
  for(const [i,leaf] of leaves.entries()){
    const sign=i?1:-1
    const hinge=new Vector3(gate.x+sign*1.49*Math.cos(gate.angle),0,gate.z-sign*1.49*Math.sin(gate.angle))
    ok(leaf.localToWorld(hinge.clone()).distanceTo(hinge)<1e-5)
    const tip=leaf.localToWorld(new Vector3(gate.x,0,gate.z))
    ok((tip.z-gate.z)*Math.cos(gate.angle)+(tip.x-gate.x)*Math.sin(gate.angle)<-1.48)
  }
  equal(door.userData.swing(false,.14),true)
  const partlyOpen=leaves[0].rotation.y
  equal(door.userData.swing(false,0),false)
  equal(leaves[0].rotation.y,partlyOpen)
  equal(door.userData.swing(false,1),true)
  equal(door.userData.swing(false,1),false)
  for(const leaf of leaves)ok(Math.abs(leaf.rotation.y)<1e-5)
  disposePalisade(model)
  const broken=palisade(plan,()=>0,false,true,false,undefined,[{part:'gate-0',at:gate}])
  equal(broken.getObjectByName('timber-gate'),undefined)
  disposePalisade(broken)
})
