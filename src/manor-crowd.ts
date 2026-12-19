import * as T from 'three'

// Keep the articulated joints for posing, but issue one draw per shared
// primitive across the whole crowd, including in the shadow pass.
export function createCrowd(scene:T.Scene){
  type Batch={mesh:T.InstancedMesh; parts:T.InstancedMesh[]; count:number}
  const batches=new Map<string,Batch>()
  const local=new T.Matrix4(),world=new T.Matrix4()
  function make(part:T.InstancedMesh,capacity:number){
    const mesh=new T.InstancedMesh(part.geometry,part.material,capacity)
    mesh.castShadow=part.castShadow
    mesh.receiveShadow=part.receiveShadow
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  function register(model:T.Group){
    const parts:{part:T.InstancedMesh;batch:Batch}[]=[]
    model.traverse(part=>{
      if(!(part instanceof T.InstancedMesh)||!part.instanceColor||Array.isArray(part.material))return
      const key=[part.geometry.id,part.material.uuid,part.castShadow,part.receiveShadow].join('/')
      let batch=batches.get(key)
      if(!batch){
        batch={mesh:make(part,128),parts:[],count:0}
        batches.set(key,batch)
      }
      part.visible=false
      parts.push({part,batch})
    })
    return parts
  }
  function add(parts:ReturnType<typeof register>){
    for(const {part,batch} of parts){
      batch.parts.push(part)
      batch.count+=part.count
    }
  }
  function flush(){
    for(const batch of batches.values()){
      const {count,parts}=batch
      if(count>batch.mesh.instanceMatrix.count){
        scene.remove(batch.mesh)
        batch.mesh.dispose()
        batch.mesh=make(parts[0],T.MathUtils.ceilPowerOfTwo(count))
      }
      const mesh=batch.mesh
      mesh.visible=count>0
      mesh.count=count
      if(!count)continue
      let i=0
      for(const part of parts){
        // Articulated props reserve spare slots, e.g. the arrow vanishes
        // from the bow on release. Only living instances fit the batch.
        const colors=part.instanceColor!.array
        const used=part.count*3
        mesh.instanceColor!.array.set(used===colors.length?colors:colors.subarray(0,used),i*3)
        for(let n=0;n<part.count;n++){
          part.getMatrixAt(n,local)
          mesh.setMatrixAt(i++,world.multiplyMatrices(part.matrixWorld,local))
        }
      }
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
      parts.length=batch.count=0
    }
  }
  return {register,add,flush}
}
