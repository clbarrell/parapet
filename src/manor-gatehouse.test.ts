import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import * as T from 'three'
import {gatehouse,updateGatehouse} from './manor-world.ts'

test('the gatehouse bars close under attack, break clear at zero, and reset on repair',()=>{
  const gate=gatehouse()
  gate.updateMatrixWorld(true)
  const {scars,debris}=gate.userData.gateWorks
  const ray=new T.Raycaster(new T.Vector3(0,1,3),new T.Vector3(0,0,-1))
  function barred(){
    const visible:T.Mesh[]=[]
    gate.traverseVisible(child=>{if(child instanceof T.Mesh)visible.push(child)})
    return ray.intersectObjects(visible,false).length>0
  }
  equal(barred(),false)
  equal(updateGatehouse(gate,100,true),true)
  ok(barred())
  equal(updateGatehouse(gate,90,true),false)
  equal(updateGatehouse(gate,50,true),true)
  ok(scars.visible&&barred())
  equal(updateGatehouse(gate,0,true),true)
  ok(debris.visible&&!barred())
  equal(updateGatehouse(gate,0,false),false)
  equal(updateGatehouse(gate,100,false),true)
  ok(!scars.visible&&!debris.visible&&!barred())
  equal(gate.scale.y,1)
})
