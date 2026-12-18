import * as T from 'three'

const board = new T.BoxGeometry()
const leaf = new T.OctahedronGeometry(1)
const matte = new T.MeshLambertMaterial()

export function flowerBed(){
  const model = new T.Group()
  const pose = new T.Object3D()
  const color = new T.Color()
  function batch(geometry:T.BufferGeometry, capacity:number){
    const mesh = new T.InstancedMesh(geometry,matte,capacity)
    mesh.count = 0
    mesh.receiveShadow = true
    model.add(mesh)
    function add(tint:number,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,tilt=0){
      pose.position.set(x,y,z)
      pose.rotation.set(0,yaw,tilt,'YXZ')
      pose.scale.set(w,h,d)
      pose.updateMatrix()
      mesh.setColorAt(mesh.count,color.setHex(tint))
      mesh.setMatrixAt(mesh.count++,pose.matrix)
    }
    return {mesh,add}
  }

  const {add:box} = batch(board,10)
  box(0x583824,0,.07,0,.74,.14,.46)
  for(const sign of [-1,1]){
    box(0xa5724e,0,.085,sign*.245,.82,.17,.04)
    box(0x895a3e,sign*.39,.085,0,.04,.17,.45)
  }
  const plants = batch(leaf,20)
  const flowers = batch(leaf,35)
  const colours = [0xff7586,0xffdc48,0xfff6dc,0xf65635,0xab8bff]
  for(const [i,tint] of colours.entries()){
    const x = (i-2)*.14, z = i%2 ? -.105 : .105
    const top = (i%2 ? .48 : .37)+Math.sin(i)*.035
    box(0x53762d,x,(top+.14)/2,z,.018,top-.14,.018)
    for(let n=0;n<4;n++){
      const angle = n*Math.PI/2+i
      plants.add(n%2?0x709937:0x548036,x+.056*Math.cos(angle),.21+n*.018,z-.056*Math.sin(angle),.095,.028,.048,angle,.58)
    }
    for(let n=0;n<6;n++){
      const angle = n*Math.PI/3+i
      flowers.add(tint,x+.048*Math.cos(angle),top,z-.048*Math.sin(angle),.052,.027,.037,angle,.28)
    }
    flowers.add(0xffa72b,x,top+.018,z,.04,.033,.04)
  }
  flowers.mesh.visible = false
  return {model,bloom(watered:boolean){flowers.mesh.visible=watered}}
}
