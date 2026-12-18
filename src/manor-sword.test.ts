import {test} from 'node:test'
import {ok,equal} from 'node:assert/strict'
import * as T from 'three'
import {resident} from './architecture.ts'
import {swordDefaults,swordTip,swordContact,sampleSwordTip,swordDrill} from './manor-sword.ts'
import {dummyX,dummyZ,stanceZ} from './manor-yard.ts'
import {personScale} from './manor-scale.ts'

for(const side of [-1,1])test('sword diagnostic follows the visible blade and only recoils on contact, side '+side,()=>{
  const scene=new T.Group(),model=resident('Swordsman',0,true,true)
  model.position.set(side*dummyX,0,stanceZ)
  model.scale.setScalar(personScale)
  model.rotation.y=Math.PI
  const dummies=[-1,1].map(sign=>{
    const pivot=new T.Group()
    pivot.position.set(sign*dummyX,.14,dummyZ)
    return pivot
  })
  const target=dummies[side>0?1:0]
  scene.add(model,...dummies)
  scene.rotation.y=Math.PI/2
  scene.position.set(12,.5,-11)
  const actual=new T.Vector3(),sample=new T.Vector3()
  const {impactTime}=swordDefaults
  for(const beat of [.45,.79,impactTime,impactTime+.1]){
    swordDrill(model,beat,dummies,side)
    scene.updateMatrixWorld()
    const cone=model.userData.rightArm.children.find((child:T.InstancedMesh)=>child.geometry?.type==='ConeGeometry')
    const instance=new T.Matrix4()
    cone.getMatrixAt(0,instance)
    const apex=new T.Vector3(0,.5,0).applyMatrix4(instance).applyMatrix4(cone.matrixWorld)
    swordTip(model,actual)
    sampleSwordTip(model,beat,swordDefaults,sample)
    ok(actual.distanceTo(apex)<1e-6)
    ok(sample.distanceTo(actual)<1e-6)
    if(beat===impactTime)ok(swordContact(actual,target)<0)
  }
  ok(target.rotation.x<0)
  swordDrill(model,impactTime+.1,dummies,side,{...swordDefaults,lunge:0})
  equal(target.rotation.x,0)
  scene.updateMatrixWorld()
  ok(swordContact(swordTip(model,actual),target)>0)
  swordDrill(model,impactTime,dummies,side)
  equal(target.rotation.x,0)
})
