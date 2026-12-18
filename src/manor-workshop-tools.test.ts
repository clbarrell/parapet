import {test} from 'node:test'
import {equal,deepEqual,throws,ok} from 'node:assert/strict'
import * as T from 'three'
import {createTools,modelTuner} from './manor-workshop-tools.ts'
import {bowDefaults} from './manor-archery.ts'
import {swordDefaults} from './manor-sword.ts'

test('settings update an existing rig in place and never change game defaults',()=>{
  const tools=createTools('range'),bow=tools.bow
  tools.set('gripReach',.69)
  tools.set('flight',.27)
  equal(bow.gripReach,.69)
  deepEqual(tools.changed(),{gripReach:.69,flight:.27})
  equal(bowDefaults.gripReach,.82)
  deepEqual(tools.sword,swordDefaults)
  const preset=tools.export()
  tools.reset()
  deepEqual(bow,bowDefaults)
  tools.import(preset)
  equal(bow.gripReach,.69)
  equal(tools.export(),preset)
})

test('reject invalid and wrong-model presets without applying partial changes',()=>{
  const tools=createTools('yard')
  tools.set('lunge',.15)
  const before=tools.export()
  throws(()=>tools.import(createTools('range').export()))
  for(const values of [{lunge:0,width:3},{lunge:0,unknown:2},{lunge:'0'},{lunge:null},[]]){
    throws(()=>tools.import(JSON.stringify({version:1,model:'yard',values})))
  }
  throws(()=>tools.set('lunge',NaN))
  equal(before,tools.export())
})

test('model adjustments are absolute, reversible and isolated from other buildings',()=>{
  const tools=createTools('cottage'),model=new T.Group(),shared=new T.MeshStandardMaterial()
  const part=new T.Mesh(new T.BoxGeometry(),shared)
  model.add(part)
  model.position.set(3,1,5)
  const tune=modelTuner(model,3,5)
  tools.set('height',1.2)
  tools.set('lift',.1)
  tools.set('brightness',.5)
  tune(tools.values)
  tune(tools.values)
  equal(model.scale.y,1.2)
  equal(model.position.y,1.1)
  equal(shared.color.r,1)
  equal(part.material.color.r,.5)
  tools.reset()
  tune(tools.values)
  ok(model.scale.equals(new T.Vector3(1,1,1)))
  equal(model.position.y,1)
  equal(part.material.color.r,1)
})
