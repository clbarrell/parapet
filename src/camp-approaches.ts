import * as T from 'three'
import type { CampArt } from './camp-art.ts'
import { bluffClearance, meadowY } from './landscape.ts'

export function createCampApproaches(track:T.CatmullRomCurve3) {
  const group = new T.Group(), paths = new T.Group()
  group.name='Camp approaches'
  group.add(paths)
  const earth = new T.MeshStandardMaterial({vertexColors:true,transparent:true,depthWrite:false,roughness:1,
    emissive:0xb89a70,emissiveIntensity:.023})
  earth.shadowSide=T.BackSide
  const grit = new T.MeshStandardMaterial({roughness:.95})
  grit.shadowSide=T.BackSide
  const chipping = new T.DodecahedronGeometry(1,0).scale(.095,.023,.077)
  const roadColor = new T.Color(0xbda77e), rutColor = new T.Color(0x846c51), shade = new T.Color()
  const dustColor = new T.Color(0xc7ad85)
  const pose = new T.Object3D()
  let previous = '', waystone:T.Group|undefined, stonePose:T.Object3D|undefined

  function makeRoad(points:T.Vector3[], formal:boolean, fadeIn:boolean, fadeOut=true) {
    if (points.length<2) return
    const road = new T.CatmullRomCurve3(points)
    const width = formal ? 1.04 : .81
    const length = road.getLength(), rows = Math.max(8,Math.ceil(length/.32)), columns = 10
    const ground = new T.PlaneGeometry(2,1,columns,rows).rotateX(-Math.PI/2)
    const vertices = ground.getAttribute('position'), pigment = new Float32Array(vertices.count*4)
    const center = new T.Vector3(), tangent = new T.Vector3()
    for (let row=0;row<=rows;row++) {
      const t = row/rows
      road.getPointAt(t,center); road.getTangentAt(t,tangent)
      const fade = (fadeIn ? T.MathUtils.smoothstep(t*length,0,2) : 1)*(fadeOut ? T.MathUtils.smoothstep((1-t)*length,0,3.8) : 1)
      for (let col=0;col<=columns;col++) {
        const i=row*(columns+1)+col, across=col/columns*2-1
        const grain = Math.sin(row*.8+col*1.5)*.12 + Math.cos(row*1.69-col*.9)*.09
        const offset = across*width*(1+grain*.48)+Math.sin(row*.23)*.082
        const x=center.x+tangent.z*offset, z=center.z-tangent.x*offset
        vertices.setXYZ(i,x,meadowY(x,z)+.029,z)
        const edge = fade*(1-T.MathUtils.smoothstep(Math.abs(across),.47+grain,1))*T.MathUtils.smoothstep(bluffClearance(x,z),.06,.42)
        const rut = Math.exp(-115*(Math.abs(across)-.42)**2)
        shade.copy(roadColor).lerp(rutColor,rut*.53+grain*.6+.14)
        pigment.set([shade.r,shade.g,shade.b,edge*(formal ? .84 : .73)],i*4)
      }
    }
    ground.computeVertexNormals()
    ground.setAttribute('color',new T.BufferAttribute(pigment,4))
    const terrain = new T.Mesh(ground,earth)
    terrain.name=formal ? 'Road into built gate' : fadeOut ? 'Worn camp track' : 'Road from hearth to gate'
    terrain.receiveShadow=true
    paths.add(terrain)

    const pebbles = new T.InstancedMesh(chipping,grit,Math.floor(length*3))
    for (let i=0;i<pebbles.count;i++) {
      const t = .04+.9*(i+.5)/pebbles.count, r=.5+.5*Math.sin(i*16.73)
      road.getPointAt(t,center); road.getTangentAt(t,tangent)
      const edge = width*(.7+r*.27)*(i%2 ? 1 : -1)
      const x = center.x+tangent.z*edge,z=center.z-tangent.x*edge
      pose.position.set(x,meadowY(x,z)+.032,z)
      pose.rotation.set(0,.817*i,0)
      pose.scale.setScalar(bluffClearance(x,z)>.18 ? .48+r*(formal ? 1 : .65) : 0)
      pose.updateMatrix()
      pebbles.setMatrixAt(i,pose.matrix)
      pebbles.setColorAt(i,shade.copy(rutColor).lerp(dustColor,.36+.55*r))
    }
    pebbles.receiveShadow=true; pebbles.computeBoundingSphere(); paths.add(pebbles)
    return road
  }

  const sole = new T.Shape([[-.53,-.91],[.38,-.94],[.54,-.46],[.64,.26],[.53,.77],[.10,1],[-.39,.88],[-.63,.53],[-.57,-.09]]
    .map(([x,y])=>new T.Vector2(x,y)))
  const soleGeometry = new T.ShapeGeometry(sole).rotateX(-Math.PI/2)
  const print = new T.MeshBasicMaterial({color:0x633b29,transparent:true,opacity:.8,depthWrite:false})
  const gritGeometry = new T.CircleGeometry(1,12).rotateX(-Math.PI/2)
  const dustAlpha = new Float32Array(gritGeometry.getAttribute('position').count*4)
  dustAlpha.fill(1); for (let i=7;i<dustAlpha.length;i+=4) dustAlpha[i]=0
  gritGeometry.setAttribute('color',new T.BufferAttribute(dustAlpha,4))
  const dust = new T.MeshBasicMaterial({color:0xc99264,vertexColors:true,transparent:true,opacity:.5,depthWrite:false})
  const dustMarks = new T.InstancedMesh(gritGeometry,dust,9), footprints = new T.InstancedMesh(soleGeometry,print,18)
  footprints.name='Boot marks from watch warning'
  dustMarks.visible=footprints.visible=false
  dustMarks.renderOrder=1; footprints.renderOrder=2
  group.add(dustMarks,footprints)

  return {group,
    updateRoad(front:number|undefined, opening:T.Vector3[]|undefined, gate:boolean, interior:T.Vector3[]) {
      const key = JSON.stringify([front,opening,gate,interior])
      if (previous===key) return
      previous=key
      for (const child of [...paths.children]) {
        if (child instanceof T.InstancedMesh) child.dispose()
        else if (child instanceof T.Mesh) child.geometry.dispose()
      }
      paths.clear(); stonePose=undefined
      const original = track.getSpacedPoints(23).filter(p=>front===undefined || p.z<front-(opening && !gate ? .72 : 2.3))
      if (front===undefined) original.push(new T.Vector3(6.6,0,18.4),new T.Vector3(10.8,0,24.6))
      const exterior = opening?.slice(0,-1).reverse()
      if (gate && exterior) {
        if (interior.length) makeRoad([...interior,exterior[0]],false,true,false)
      } else {
        if (exterior) original.push(...exterior)
        makeRoad(original,false,true)
      }
      const road = gate && exterior && makeRoad(exterior,true,false)
      if (!road) return
      const t = Math.min(.48,5.2/road.getLength()), at = road.getPointAt(t), tangent = road.getTangentAt(t)
      at.addScaledVector(new T.Vector3(tangent.z,0,-tangent.x),1.52)
      if (bluffClearance(at.x,at.z)<.48) return
      stonePose=new T.Object3D(); stonePose.position.copy(at); stonePose.position.y=meadowY(at.x,at.z)
      stonePose.rotation.y=Math.atan2(tangent.x,tangent.z)+.52
      stonePose.scale.setScalar(.91)
      if (waystone) stonePose.add(waystone.clone())
      paths.add(stonePose)
    },
    useArt(art:CampArt) {
      const stone=art.get('Waystone')
      if (!stone) return
      waystone=stone
      if (stonePose) stonePose.clear().add(stone.clone())
    },
    showWarning(trace:{points:T.Vector3[];daylight:boolean}|undefined) {
      if (!trace) {
        dustMarks.visible=footprints.visible=false
        return
      }
      print.color.setHex(trace.daylight ? 0x674234 : 0xceaa80)
      print.opacity=trace.daylight ? .83 : .45
      dust.color.setHex(trace.daylight ? 0xce9872 : 0xbb865b)
      dust.opacity=trace.daylight ? .6 : .45
      const right = new T.Vector3(), dir = new T.Vector3()
      for (const [i,at] of trace.points.entries()) {
        dir.subVectors(trace.points[Math.min(i+1,trace.points.length-1)],trace.points[Math.max(i-1,0)]).normalize()
        right.set(dir.z,0,-dir.x)
        const yaw = Math.atan2(dir.x,dir.z)
        const jitter = Math.sin(i*31.3)
        pose.position.copy(at).addScaledVector(right,jitter*.18)
        pose.position.y=meadowY(pose.position.x,pose.position.z)+.04
        pose.rotation.set(0,yaw+.23*jitter,0); pose.scale.set(.58+.13*jitter,1,.77-.14*jitter); pose.updateMatrix()
        dustMarks.setMatrixAt(i,pose.matrix)
        for (const s of [-1,1]) {
          pose.position.copy(at).addScaledVector(dir,s*(.18+.048*jitter)).addScaledVector(right,s*.22+jitter*.17)
          pose.position.y=meadowY(pose.position.x,pose.position.z)+.052
          pose.rotation.set(0,yaw+s*.16,0); pose.scale.set(.21,1,.24); pose.updateMatrix()
          footprints.setMatrixAt(i*2+Number(s>0),pose.matrix)
        }
      }
      dustMarks.count=trace.points.length; footprints.count=trace.points.length*2
      for (const marks of [dustMarks,footprints]) {
        marks.visible=true; marks.instanceMatrix.needsUpdate=true; marks.computeBoundingSphere()
      }
    },
  }
}
