import * as T from 'three'

// A single small linear texture. The longer axis follows the timber grain.
// Shorter pieces pick up patches of weathering without a procedural shader
// on every pixel. Mipmaps blend the marks away at village distance.
function grain(){
  const n=128,pixels=new Uint8Array(n*n*2)
  let seed=932
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rows=Float32Array.from({length:n},random)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*Math.PI/64
    const v=y+Math.sin(u+Math.sin(y*.14726))*1.24+Math.sin(u*3+y*.19635)*.63
    const band=rows[Math.floor(v)&127]
    const patina=12*Math.sin(u*3+Math.sin(y*.24544))*Math.cos(y*.098175+Math.sin(u))
    // RG stores long wood fibres and isotropic, pitted limewash separately.
    pixels[2*(y*n+x)]=Math.min(255,186+36*band+29*random()+patina)
    pixels[2*(y*n+x)+1]=Math.min(255,193+51*random()+patina)
  }
  const map=new T.DataTexture(pixels,n,n,T.RGFormat)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.needsUpdate=true
  return map
}
const wash=grain()
// Sample only the channel for the material. Retain the same colour
// response on the workshop's cloned material and on clipped building sites.
class Carved extends T.MeshStandardMaterial {
  constructor(){super({roughness:.91,vertexColors:true,map:wash,side:T.DoubleSide,shadowSide:T.BackSide})}
  override onBeforeCompile(shader:T.WebGLProgramParametersWithUniforms){
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
      `vec2 marks=texture2D(map,vMapUv).rg;
       diffuseColor.rgb*=mix(marks.r,marks.g,step(64.,vMapUv.x))*1.162;`)
  }
}
const finish=new Carved()

// Bake skylight at construction time. Rasterise the upper silhouette on a
// fine local grid, then sample the eight surrounding horizons outside the
// surface. This gives cool shade under projecting floors, rafters and sills
// without a screen-space pass or a lookup texture per house.
function shade(g:T.BufferGeometry){
  g.computeBoundingBox()
  const {min,max}=g.boundingBox!,step=9,pad=9
  const width=Math.ceil((max.x-min.x)*step)+2*pad+1
  const depth=Math.ceil((max.z-min.z)*step)+2*pad+1
  const heights=new Float32Array(width*depth)
  const {position,normal,color}=g.attributes
  const points=g.index!.array
  const xs=new Float32Array(position.count),zs=new Float32Array(position.count)
  for(let i=0;i<position.count;i++){
    xs[i]=(position.getX(i)-min.x)*step+pad
    zs[i]=(position.getZ(i)-min.z)*step+pad
  }
  for(let i=0;i<points.length;i+=3){
    const a=points[i],b=points[i+1],c=points[i+2]
    const x=xs[a],z=zs[a],bx=xs[b]-x,bz=zs[b]-z,cx=xs[c]-x,cz=zs[c]-z
    const det=bx*cz-bz*cx
    if(Math.abs(det)<.025)continue
    const y=position.getY(a),by=position.getY(b)-y,cy=position.getY(c)-y
    const left=Math.ceil(Math.min(x,xs[b],xs[c])),right=Math.max(x,xs[b],xs[c])
    const near=Math.ceil(Math.min(z,zs[b],zs[c])),far=Math.max(z,zs[b],zs[c])
    for(let r=near;r<=far;r++)for(let j=left;j<=right;j++){
      const u=((j-x)*cz-(r-z)*cx)/det,v=((r-z)*bx-(j-x)*bz)/det
      if(u<0||v<0||u+v>1)continue
      const pixel=r*width+j
      heights[pixel]=Math.max(heights[pixel],y+u*by+v*cy)
    }
  }
  const directions=[-1,1,width,-width,width+1,width-1,1-width,-1-width]
  for(let i=0;i<position.count;i++){
    const x=Math.round(xs[i]+normal.getX(i)*2.2),z=Math.round(zs[i]+normal.getZ(i)*2.2)
    const p=z*width+x,y=position.getY(i),start=y+.07+Math.max(0,normal.getY(i))*.13
    let horizon=0
    for(const d of directions){
      horizon+=Math.min(1,Math.max(0,(heights[p+d*2]-start)*1.98,(heights[p+d*5]-start)*.86))
    }
    const shadow=.048*horizon+Math.max(0,1-y*1.48)*.22
    color.setXYZ(i,color.getX(i)*(1-shadow),color.getY(i)*(1-.96*shadow),color.getZ(i)*(1-.79*shadow))
  }
}

// Flatten the stationary parts of each lot into one indexed draw, preserving
// the root transform and the original pivot hierarchy for anything animated.
export function finishBuilding(model:T.Group){
  const pieces:T.InstancedMesh[]=[]
  let vertices=0,indices=0
  function collect(obj:T.Object3D){
    if(!obj.visible||obj.userData.articulated||obj.name==='sails'||obj.name==='Flue')return
    if(obj instanceof T.InstancedMesh){
      const g=obj.geometry
      if(g.userData.flag||!obj.instanceColor||!(obj.material instanceof T.MeshStandardMaterial))return
      pieces.push(obj)
      vertices+=g.attributes.position.count*obj.count
      indices+=(g.index?.count??g.attributes.position.count)*obj.count
    }
    for(const child of obj.children)collect(child)
  }
  collect(model)
  if(!pieces.length)return
  const data=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(vertices*3),3)
  const normals=new T.BufferAttribute(new Float32Array(vertices*3),3)
  const tints=new T.BufferAttribute(new Float32Array(vertices*3),3)
  const uv=new T.BufferAttribute(new Float32Array(vertices*2),2)
  const faces=new T.BufferAttribute(vertices>65535?new Uint32Array(indices):new Uint16Array(indices),1)
  const matrix=new T.Matrix4(),local=new T.Matrix4(),n=new T.Matrix3(),p=new T.Vector3(),v=new T.Vector3(),c=new T.Color(),size=new T.Vector3()
  model.updateMatrixWorld(true)
  const inverse=model.matrixWorld.clone().invert()
  let start=0,index=0
  for(const part of pieces){
    const g=part.geometry,a=g.attributes
    local.multiplyMatrices(inverse,part.matrixWorld)
    for(let i=0;i<part.count;i++){
      part.getMatrixAt(i,matrix)
      matrix.premultiply(local)
      n.getNormalMatrix(matrix)
      part.getColorAt(i,c)
      size.setFromMatrixScale(matrix)
      const vertical=size.y>Math.max(size.x,size.z)
      const alongZ=size.z>Math.max(size.x,size.y)
      const wood=c.r>1.8*c.g&&c.g>1.65*c.b&&c.r<.58&&Math.min(size.x,size.z)<.95
      for(let j=0;j<a.position.count;j++){
        const k=start+j
        v.fromBufferAttribute(a.position,j)
        p.copy(v).applyMatrix4(matrix)
        pos.setXYZ(k,p.x,p.y,p.z)
        const u=vertical?v.y*size.y:alongZ?v.z*size.z:v.x*size.x
        const across=vertical?v.z*size.z+v.x*size.x:v.y*size.y+(alongZ?v.x*size.x:v.z*size.z)
        uv.setXY(k,(wood?0:128)+u*(wood?.28:.49)+(i%31)*.41,across*(wood?1:.49)+(i%29)*.17)
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(n)
        normals.setXYZ(k,v.x,v.y,v.z)
        if(a.color)tints.setXYZ(k,c.r*a.color.getX(j),c.g*a.color.getY(j),c.b*a.color.getZ(j))
        else tints.setXYZ(k,c.r,c.g,c.b)
      }
      if(g.index)for(const id of g.index.array)faces.setX(index++,start+id)
      else for(let j=0;j<a.position.count;j++)faces.setX(index++,start+j)
      start+=a.position.count
    }
    part.removeFromParent()
    part.dispose()
  }
  data.setAttribute('position',pos).setAttribute('color',tints).setAttribute('normal',normals).setAttribute('uv',uv).setIndex(faces)
  shade(data)
  const mesh=new T.Mesh(data,finish)
  mesh.name='Masonry and timber'
  mesh.castShadow=mesh.receiveShadow=true
  model.add(mesh)
  model.userData.shell=mesh
}

// Blacken broken patches and leave the shell upright. Recompute from the
// original tints for the current repair state, including after a reload.
export function weatherBuilding(model:T.Group,hp:number){
  const mesh:T.Mesh|undefined=model.userData.shell
  if(!mesh)return
  const state=mesh.userData
  const damage=Math.ceil((100-hp)*.25)
  if((state.damage??0)===damage)return
  state.damage=damage
  if(model.userData.crop)model.userData.crop.scale.y=1-damage*.032
  const {position,color}=mesh.geometry.attributes
  const fresh:Float32Array=state.fresh??=color.array.slice()
  if(!damage){
    color.array.set(fresh)
    delete state.fresh
  }else{
    const key=model.position.x*1.1+model.position.z*.72
    for(let i=0;i<color.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      const marks=Math.sin(x*2.9+y*.81+key)+Math.cos(z*3.65-x+y*1.6)+.48*Math.sin(y*11-z*14)
      const char=T.MathUtils.clamp(damage*.04*(1.25+marks*.65),0,1)
      color.setXYZ(i,fresh[i*3]*(1-.88*char),fresh[i*3+1]*(1-.9*char),fresh[i*3+2]*(1-.83*char))
    }
  }
  color.needsUpdate=true
}
