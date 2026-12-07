import * as T from 'three'
import { meadowY } from './landscape.ts'
import { inside, type Point } from './model.ts'

type Entry = {at:T.Vector3; inside:T.Vector3; stone:boolean}
type Layout = {paths:Point[][]; doors:Point[]; corners:Point[]; raised:boolean; stone:number; entry?:Entry}

export function createYardSurfaces() {
  const group = new T.Group()
  group.name = 'Alder Bend worn yard'
  const earth = new T.MeshLambertMaterial({vertexColors:true,transparent:true,depthWrite:false})
  const sett = new T.MeshStandardMaterial({roughness:.94})
  earth.shadowSide = sett.shadowSide = T.BackSide
  const block = new T.BoxGeometry(1,.035,.27)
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
    const {paths,doors,corners,raised,stone,entry} = layout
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
    const compact = new T.PlaneGeometry(41,36,78,68).rotateX(-Math.PI/2).translate(-1,0,1)
    const vertices = compact.getAttribute('position')
    const pigment = new Float32Array(vertices.count*4)
    const shade = new T.Color(), clay = new T.Color(stone ? 0x9e805a : 0x9a804f), sand = new T.Color(stone ? 0xcbb48c : 0xbca370)
    for (let i=0;i<vertices.count;i++) {
      const x=vertices.getX(i),z=vertices.getZ(i)
      const grain=.5+.23*Math.sin(x*1.08+Math.cos(z*.62)*2.7)+.17*Math.cos(z*2.6+x*1.6)
      vertices.setY(i,meadowY(x,z)+.016)
      const track = routes.reduce((d,{from,to})=>Math.min(d,distance(x,z,from,to)),Infinity)
      const doorstep = doors.reduce((d,door)=>Math.min(d,Math.hypot(x-door.x,z-door.z)),Infinity)
      const routeWear = (1-T.MathUtils.smoothstep(track,.18,.97+grain*.49))*(raised ? .57 : .23)
      const doorWear = (1-T.MathUtils.smoothstep(doorstep,.14,1.55+grain*.36))*(raised ? .56 : .26)
      const boundary = inside(corners,{x,z}) ? edges.reduce((d,{from,to})=>Math.min(d,distance(x,z,from,to)),Infinity) : 0
      const yardWear = T.MathUtils.smoothstep(boundary,.45,2.85) * (raised ? (.13+stone*.06)*(.46+grain*.74) : 0)
      const opacity = Math.min(.79,Math.max(routeWear,doorWear,yardWear)+yardWear*.42)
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
    const pose = new T.Object3D(), brown = new T.Color(0xa28b73), beige = new T.Color(0xd5bf99)
    stones.forEach(({at,width,yaw,tone},i)=>{
      pose.position.copy(at); pose.rotation.y=yaw; pose.scale.x=width; pose.updateMatrix()
      paving.setMatrixAt(i,pose.matrix); paving.setColorAt(i,shade.copy(brown).lerp(beige,tone))
    })
    paving.receiveShadow=true
    paving.computeBoundingSphere()
    group.add(paving)
  }}
}
