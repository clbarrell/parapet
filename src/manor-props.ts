import * as T from 'three'

const up=new T.Vector3(0,1,0)
export const tau = Math.PI * 2

export function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export const cube = new T.BoxGeometry()
export const foliage = new T.DodecahedronGeometry(1)
export const rock = new T.IcosahedronGeometry(1)
export const fir = new T.ConeGeometry(1, 1, 8)
export const pole = new T.CylinderGeometry(.42, .5, 1, 7)
export const matte = new T.MeshStandardMaterial({roughness: .98, flatShading: true})

// Group the small, stationary details by shape so a wood costs as few draws as a tree.
export class Scenery {
  private sets = new Map<T.BufferGeometry, {matrix:T.Matrix4; color:number}[]>()
  private pose = new T.Object3D()

  add(shape:T.BufferGeometry, color:number, x:number, y:number, z:number, w:number, h:number, d:number,
      yaw=0, tilt=0, pitch=0) {
    const poses = this.sets.get(shape) ?? []
    this.pose.position.set(x,y,z)
    this.pose.scale.set(w,h,d)
    this.pose.rotation.set(pitch,yaw,tilt,'YXZ')
    this.pose.updateMatrix()
    poses.push({matrix:this.pose.matrix.clone(),color})
    this.sets.set(shape,poses)
  }

  beam(color:number,a:[number,number,number],b:[number,number,number],width:number,depth=width){
    const axis=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const length=axis.length()
    this.pose.rotation.order='YXZ'
    this.pose.quaternion.setFromUnitVectors(up,axis.normalize())
    const r=this.pose.rotation
    this.add(cube,color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,length,depth,r.y,r.z,r.x)
  }

  finish(parent:T.Object3D, shadows=true) {
    const color = new T.Color()
    for(const [shape,poses] of this.sets) {
      const mesh = new T.InstancedMesh(shape, matte, poses.length)
      poses.forEach(({matrix,color:hex},i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,color.setHex(hex))
      })
      mesh.castShadow = shadows
      mesh.receiveShadow = true
      parent.add(mesh)
    }
  }
}

// Sew the trim and lozenge into the same folds as the blue cloth. The hoist
// is on local x=0, which is also the zero displacement edge of the wind rig.
function makeStandard(){
  const points:number[]=[],colors:number[]=[]
  const tint=new T.Color()
  const gold=0xffc34c
  function strip(x:number,y:number,top:number,bottom:number,nextTop:number,nextBottom:number,color:number){
    tint.setHex(color)
    for(const [u,v] of [[x,top],[x,bottom],[y,nextTop],[y,nextTop],[x,bottom],[y,nextBottom]]){
      points.push(u,v+.035*Math.sin(u*7),.049*Math.sin(u*8))
      colors.push(tint.r,tint.g,tint.b)
    }
  }
  const cut=[0,.12,.27,.5,.73,.86,1.03]
  for(let i=0;i<cut.length-1;i++){
    const x=cut[i],y=cut[i+1],blue=i%2?0x21518a:0x255790
    const a=Math.max(0,.23-Math.abs(.5-x)),b=Math.max(0,.23-Math.abs(.5-y))
    strip(x,y,.5,a+.035,.5,b+.035,blue)
    if(a||b)strip(x,y,.035+a,.035-a,.035+b,.035-b,gold)
    strip(x,y,.035-a,-.335,.035-b,-.335,blue)
    strip(x,y,-.335,-.407,-.335,-.407,gold)
    strip(x,y,-.407,-.5,-.407,-.5,blue)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  g.userData.flag=g.userData.standard=true
  return g
}
export const standard=makeStandard()
