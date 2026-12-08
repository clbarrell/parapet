import * as T from 'three'

export type ConstructionWork = {
  root:T.Object3D
  courses:readonly number[]
  railPosts?:boolean
  area?:{x:number;radius:number}
  delay?:number
}

const hiddenMaterials = [T.FrontSide,T.BackSide,T.DoubleSide].map(side=>new T.MeshBasicMaterial({visible:false,side}))
const hidden = (source:T.Material|T.Material[]) => Array.isArray(source)
  ? source.map(material=>hiddenMaterials[material.side]) : hiddenMaterials[source.side]
const starts = [0,.13,.34,.54]
const travel = [0,.75,1.15,1.45]
const settlingTime = .34

export function createConstruction(scene:T.Group, reducedMotion:boolean) {
  const jobs = new Map<T.Object3D,{
    group:T.Group; layers:T.Group[]; delay:number; elapsed:number
    meshes:{mesh:T.Mesh;material:T.Material|T.Material[]}[]
  }>()

  function finish(root:T.Object3D) {
    const job=jobs.get(root)
    if (!job) return
    for (const {mesh,material} of job.meshes) mesh.material=material
    job.group.traverse(object=>{ if (object instanceof T.InstancedMesh) object.dispose() })
    job.group.removeFromParent()
    jobs.delete(root)
  }

  function start(work:ConstructionWork) {
    const {root,courses,railPosts,area,delay=0}=work
    root.updateWorldMatrix(true,true)
    if (reducedMotion) return
    finish(root)
    const inverse=root.matrixWorld.clone().invert()
    const group=new T.Group()
    group.name='Construction assembly'
    group.matrix.copy(scene.matrixWorld).invert().multiply(root.matrixWorld)
    group.matrixAutoUpdate=false
    const layers=starts.map((_,i)=>{
      const layer=new T.Group()
      layer.name=['Footing','Frame','Upper work','Roof and cap'][i]
      group.add(layer)
      return layer
    })
    const meshes:{mesh:T.Mesh;material:T.Material|T.Material[]}[]=[]
    const local=new T.Matrix4(), pose=new T.Matrix4(), box=new T.Box3(), center=new T.Vector3(), color=new T.Color()
    root.traverseVisible(object=>{
      if (!(object instanceof T.Mesh)) return
      const {geometry,material}=object
      // Scripted smoke returns with the finished roof.
      if (material instanceof T.ShaderMaterial) {
        meshes.push({mesh:object,material})
        object.material=hidden(material)
        return
      }
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      if (!geometry.boundingBox) return
      local.multiplyMatrices(inverse,object.matrixWorld)
      const instanced=object instanceof T.InstancedMesh
      const count=instanced ? object.count : 1
      const buckets=layers.map(()=>[] as number[])
      for (let i=0;i<count;i++) {
        pose.identity()
        if (instanced) object.getMatrixAt(i,pose)
        pose.premultiply(local)
        box.copy(geometry.boundingBox).applyMatrix4(pose).getCenter(center)
        const inArea=!area || Math.abs(center.x-area.x)<=area.radius && box.max.x-box.min.x<=area.radius*2
        const layer=!inArea ? 0 : railPosts ? box.max.y-box.min.y>.53 ? 1 : center.y<.5 ? 2 : 3
          : courses.filter(cut=>center.y>=cut).length
        buckets[layer].push(i)
      }
      if (buckets[0].length===count) return
      meshes.push({mesh:object,material})
      // The fully built geometry stays pickable while the render copies settle.
      object.material=hidden(material)
      for (const [layer,indices] of buckets.entries()) {
        if (!indices.length) continue
        let piece:T.Mesh
        if (instanced) {
          const batch=new T.InstancedMesh(geometry,material,indices.length)
          indices.forEach((index,i)=>{
            object.getMatrixAt(index,pose)
            batch.setMatrixAt(i,pose)
            if (object.instanceColor) { object.getColorAt(index,color); batch.setColorAt(i,color) }
          })
          batch.computeBoundingSphere()
          piece=batch
        } else piece=new T.Mesh(geometry,material)
        piece.matrix.copy(local)
        piece.matrixAutoUpdate=false
        piece.castShadow=object.castShadow
        piece.receiveShadow=object.receiveShadow
        piece.renderOrder=object.renderOrder
        layers[layer].add(piece)
      }
    })
    if (!meshes.length) return
    scene.add(group)
    jobs.set(root,{group,layers,delay,elapsed:0,meshes})
    poseLayers(root)
  }

  function poseLayers(root:T.Object3D) {
    const job=jobs.get(root)!
    let visible=true
    let parent:T.Object3D|null=root
    for (;parent && parent!==scene;parent=parent.parent) visible &&= parent.visible
    if (!parent || job.elapsed>=job.delay+starts[3]+settlingTime) { finish(root); return }
    job.group.visible=visible
    for (const [i,layer] of job.layers.entries()) {
      if (!i) continue
      const time=job.elapsed-job.delay-starts[i]
      layer.visible=time>=0
      const t=T.MathUtils.clamp(time/settlingTime,0,1)
      layer.position.y=travel[i]*(1-t)**3
    }
  }

  return { start, hasJob:(root:T.Object3D)=>jobs.has(root), get busy(){return jobs.size>0},
    update(delta:number) {
      const moving=jobs.size>0
      for (const [root,job] of jobs) {
        job.elapsed+=delta
        poseLayers(root)
      }
      return moving
    },
    clear() { for (const root of jobs.keys()) finish(root) },
  }
}
