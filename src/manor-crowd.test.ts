import {test} from 'node:test'
import {equal,deepEqual} from 'node:assert/strict'
import * as T from 'three'
import {createCrowd} from './manor-crowd.ts'

test('crowd combines joint and part transforms, colours and shadows across actors',()=>{
  const scene=new T.Scene(),crowd=createCrowd(scene)
  const geo=new T.BoxGeometry(),mat=new T.MeshStandardMaterial()
  function actor(x:number,color:number,count=1){
    const model=new T.Group()
    model.position.x=x
    const part=new T.InstancedMesh(geo,mat,count)
    part.castShadow=true
    part.position.y=1
    part.setMatrixAt(0,new T.Matrix4().makeTranslation(0,0,3))
    part.setColorAt(0,new T.Color(color))
    model.add(part)
    model.updateMatrixWorld()
    const parts=crowd.register(model)
    equal(part.visible,false)
    return parts
  }
  const a=actor(4,0xff0000),b=actor(9,0x00ff00,128)
  crowd.add(a)
  crowd.add(b)
  crowd.flush()
  equal(scene.children.length,1)
  const mesh=scene.children[0] as T.InstancedMesh
  equal(mesh.count,129)
  equal(mesh.castShadow,true)
  const matrix=new T.Matrix4(),colour=new T.Color()
  mesh.getMatrixAt(1,matrix)
  deepEqual(new T.Vector3().setFromMatrixPosition(matrix).toArray(),[9,1,3])
  mesh.getColorAt(1,colour)
  equal(colour.getHex(),0x00ff00)
  crowd.add(a)
  crowd.flush()
  equal(mesh.count,1)
  crowd.flush()
  equal(mesh.visible,false)
})
