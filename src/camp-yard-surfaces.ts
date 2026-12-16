import * as T from 'three'
import { bluffClearance, meadowY } from './landscape.ts'
import { inside, type Point } from './model.ts'

type Entry = {at:T.Vector3; inside:T.Vector3; stone:boolean}
type Layout = {paths:Point[][]; doors:Point[]; corners:Point[]; buildings:Point[][]; work:Point[]; raised:boolean; stone:number; entry?:Entry}

export function createYardSurfaces() {
  const group = new T.Group()
  group.name = 'Bramblewick worn yard'
  const earth = new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false})
  const sett = new T.MeshStandardMaterial({roughness:.94})
  const vegetation = new T.MeshLambertMaterial({side:T.DoubleSide})
  earth.shadowSide = sett.shadowSide = T.BackSide
  const block = new T.BoxGeometry(1,.035,.27)
  const grass = new T.BufferGeometry()
  const blades:number[] = []
  for (let i=0;i<5;i++) {
    const angle=i*2.39996, x=Math.cos(angle), z=Math.sin(angle)
    blades.push(x*.17-z*.13,0,z*.17+x*.13,x*.17+z*.13,0,z*.17-x*.13,x*.73,.54+i*.10,z*.73)
  }
  grass.setAttribute('position',new T.Float32BufferAttribute(blades,3))
  grass.computeVertexNormals()
  let signature = ''

  return {group,update(layout:Layout) {
    const key = JSON.stringify(layout)
    if (key===signature) return
    signature = key
    for (const child of [...group.children]) {
      if (child instanceof T.InstancedMesh) child.dispose()
      else if (child instanceof T.Mesh) child.geometry.dispose()
      child.removeFromParent()
    }
    const {paths,doors,corners,buildings,work,raised,stone,entry} = layout
    const routes = paths.flatMap(path=>path.slice(1).map((to,i)=>({from:path[i],to})))
    if (entry) {
      const outward = entry.at.clone().sub(entry.inside).normalize()
      routes.push({from:entry.inside,to:entry.at.clone().addScaledVector(outward,2.8)})
    }
    const distance = (x:number,z:number,from:Point,to:Point) => {
      const dx=to.x-from.x,dz=to.z-from.z
      const t=T.MathUtils.clamp(((x-from.x)*dx+(z-from.z)*dz)/Math.max(.01,dx*dx+dz*dz),0,1)
      return Math.hypot(x-from.x-dx*t,z-from.z-dz*t)
    }
    const edges = corners.map((from,i)=>({from,to:corners[(i+1)%corners.length]}))
    const track = (x:number,z:number) => routes.reduce((d,{from,to})=>Math.min(d,distance(x,z,from,to)),Infinity)
    const step = (x:number,z:number) => doors.reduce((d,door)=>Math.min(d,Math.hypot(x-door.x,z-door.z)),Infinity)
    const swept = (x:number,z:number) => work.reduce((d,at)=>Math.min(d,Math.hypot(x-at.x,z-at.z)),Infinity)
    const boundary = (x:number,z:number) => inside(corners,{x,z})
      ? edges.reduce((d,{from,to})=>Math.min(d,distance(x,z,from,to)),Infinity) : 0
    const compact = new T.PlaneGeometry(41,36,78,68).rotateX(-Math.PI/2).translate(-1,0,1)
    const vertices = compact.getAttribute('position')
    const pigment = new Float32Array(vertices.count*4)
    const shade = new T.Color(), clay = new T.Color(stone ? 0xa98758 : 0x987d51), sand = new T.Color(stone ? 0xd9bb85 : 0xc9ac78)
    for (let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i),z=vertices.getZ(i)
      const grain=.5+.23*Math.sin(x*1.08+Math.cos(z*.62)*2.7)+.17*Math.cos(z*2.6+x*1.6)
      vertices.setY(i,meadowY(x,z)+.016)
      const routeWear = (1-T.MathUtils.smoothstep(track(x,z),.16,.82+grain*.47))*(raised ? .61+stone*.034 : .32)
      const doorWear = (1-T.MathUtils.smoothstep(step(x,z),.15,1.28+grain*.45))*(raised ? .60 : .35)
      const workWear = (1-T.MathUtils.smoothstep(swept(x,z),.46,2.34+grain*.47))*.81
      const yardWear = T.MathUtils.smoothstep(boundary(x,z),.38,2.48)
        * (raised ? (.075+stone*.016)*(.18+grain*.82) : 0)
      const opacity = T.MathUtils.smoothstep(bluffClearance(x,z),.15,.48)
        * Math.min(.85,Math.max(routeWear,doorWear,workWear)+yardWear)
      shade.copy(clay).lerp(sand,.33+grain*.66)
      pigment.set([shade.r,shade.g,shade.b,opacity],i*4)
    }
    const indices = compact.index!.array, colored:number[] = []
    for (let i=0;i<indices.length;i+=3) {
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if (pigment[a*4+3] || pigment[b*4+3] || pigment[c*4+3]) colored.push(a,b,c)
    }
    compact.setIndex(colored)
    compact.setAttribute('color',new T.BufferAttribute(pigment,4))
    const yard = new T.Mesh(compact,earth)
    yard.receiveShadow=true
    group.add(yard)

    const verge = new T.InstancedMesh(grass,vegetation,540)
    const pose = new T.Object3D(), dry = new T.Color(0xa6a15b), straw = new T.Color(0xc4b376), fresh = new T.Color(0x718c47)
    let count=0
    for (let i=0;i<540;i++) {
      const x=Math.sin(i*63.726)*18.25, z=Math.sin(i*42.373)*15.25
      const grain=.5+.5*Math.sin(z*.46+x*.94)
      const edge = boundary(x,z)
      const footway=track(x,z)
      if (bluffClearance(x,z)<.61 || footway<1.06 || step(x,z)<1.35 || swept(x,z)<2.05) continue
      if (buildings.some(polygon=>inside(polygon,{x,z}))) continue
      if (grain<.64 && (raised ? edge<.58 || edge>2.2 : Math.hypot(x,z)<10)) continue
      if (entry && edge < .68 && footway < 2.4) continue
      const scale=.095+(.20+.064*Math.sin(i*30.102))*grain
      pose.position.set(x,meadowY(x,z)-.009,z)
      pose.rotation.y=i*2.39996
      pose.scale.set(scale*(.9+.45*grain),scale*.88,scale)
      pose.updateMatrix()
      verge.setMatrixAt(count,pose.matrix)
      verge.setColorAt(count++,shade.copy(fresh).lerp(i%5 ? dry : straw,grain*.72))
    }
    if (count) {
      verge.count=count
      verge.computeBoundingSphere()
      verge.receiveShadow=true
      group.add(verge)
    } else verge.dispose()

    if (!entry?.stone) return
    const toward = entry.at.clone().sub(entry.inside).normalize()
    const across = new T.Vector3(toward.z,0,-toward.x)
    const stones:{at:T.Vector3;width:number;yaw:number;tone:number}[] = []
    const angle = Math.atan2(toward.x,toward.z)
    for (let row=-11;row<=12;row++) for (let column=-2;column<=2;column++) {
      const grain=.5+.5*Math.sin(row*129.1+column*111.7)
      if (Math.abs(row)>4 && grain < Math.abs(row)*.036+Math.abs(column)*.07) continue
      const at = entry.at.clone().addScaledVector(toward,row*.258).addScaledVector(across,column*.27+(row%2)*.079)
      at.y = meadowY(at.x,at.z)+.034
      stones.push({at,width:.235+grain*.025,yaw:angle+(grain-.5)*.14,tone:grain})
    }
    const paving = new T.InstancedMesh(block,sett,stones.length)
    pose.scale.set(1,1,1)
    const brown = new T.Color(0xa28b73), beige = new T.Color(0xd5bf99)
    stones.forEach(({at,width,yaw,tone},i)=>{
      pose.position.copy(at); pose.rotation.y=yaw; pose.scale.x=width; pose.updateMatrix()
      paving.setMatrixAt(i,pose.matrix); paving.setColorAt(i,shade.copy(brown).lerp(beige,tone))
    })
    paving.receiveShadow=true
    paving.computeBoundingSphere()
    group.add(paving)
  }}
}
