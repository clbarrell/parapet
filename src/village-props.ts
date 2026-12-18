import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Kind = 'wheat'|'logs'|'bucket'|'barrel'
const models=new Map<Kind,T.BufferGeometry>()
const matte=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.94})
const iron=0x45535b

// Bake the small details into a single draw per object, shared between job rounds.
function build(kind:Kind){
  const parts:T.BufferGeometry[]=[]
  function add(shape:T.BufferGeometry,tint:number,x:number,y:number,z:number){
    const g=shape.index?shape.toNonIndexed():shape
    g.deleteAttribute('uv')
    const color=new T.Color(tint)
    const colors=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,color.r,color.g,color.b)
    g.setAttribute('color',colors)
    parts.push(g.translate(x,y,z))
  }
  function drum(r:number,h:number,y:number,color:number,base=r){
    add(new T.CylinderGeometry(r,base,h,14),color,0,y,0)
  }
  if(kind==='wheat'){
    // Flared straw below the binding, with staggered ears above it.
    drum(.109,.34,.17,0xd59638,.22)
    drum(.16,.28,.48,0xe5ad46,.105)
    for(let i=0;i<26;i++){
      const angle=i*2.4
      const r=Math.sqrt(i/26)*.203
      const x=r*Math.cos(angle),z=r*Math.sin(angle),y=.84-r*.59+.047*Math.sin(i*7)
      const stem=new T.Vector3(x,y-.34,z)
      const tilt=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),stem.clone().normalize())
      add(new T.CylinderGeometry(.016,.022,stem.length(),5).applyQuaternion(tilt),0xe7b448,x/2,.34+stem.y/2,z/2)
      add(new T.OctahedronGeometry(1,1).scale(.036,.101,.036).applyQuaternion(tilt),
        [0xffd878,0xf8bd40,0xe49926][i%3],x,y,z)
    }
    for(let i=0;i<3;i++)drum(.135,.029,.31+i*.03,i===1?0x8e3b25:0xc85833)
  }else if(kind==='logs'){
    for(let row=0;row<3;row++)for(let i=0;i<3-row;i++){
      const x=(i-1+row/2)*.224,y=.112+row*.194
      const depth=.51+.04*Math.sin(3*row+i)
      add(new T.CylinderGeometry(.112,.112,depth,10).rotateX(Math.PI/2),
        [0x73452c,0x895235,0x623c29][(i+row)%3],x,y,0)
      for(const side of [-1,1]){
        for(const [r,tint,offset] of [[.092,0xe1b373,.002],[.056,0xc4864b,.005],[.043,0xe5ad69,.008]]){
          add(new T.CylinderGeometry(r,r,.005,10).rotateX(Math.PI/2),tint,x,y,side*(depth/2+offset))
        }
      }
    }
    for(const x of [-.35,.35])add(new T.BoxGeometry(.05,.23,.39),0x92603a,x,.115,0)
  }else{
    const bucket=kind==='bucket',h=bucket?.45:.88,r=bucket?.255:.37
    const base=bucket?.20:r
    drum(r-.02,h-.04,h/2-.02,0x523925,base-.02)
    for(let i=0;i<14;i++){
      const angle=i*Math.PI/7
      const mid=(r+base)/2
      const stave=new T.BoxGeometry(.44*base,h,.042).rotateX(Math.atan((r-base)/h)).rotateY(angle)
      add(stave,[0x946344,0xac784c,0xbb8952,0x875432][i%4],mid*Math.sin(angle),h/2,mid*Math.cos(angle))
    }
    for(const fraction of bucket?[.14,.83]:[.12,.48,.86]){
      drum(base+(r-base)*fraction+.04,.049,h*fraction,iron)
    }
    drum(r-.022,.012,h-.045,0x58b8ca)
    for(const side of [-1,1])add(new T.BoxGeometry(r*.56,.003,.014),0xaff0ee,.08*side,h-.038,.08*side)
    if(bucket){
      add(new T.TorusGeometry(.292,.015,6,16,Math.PI),iron,0,.38,0)
      add(new T.CylinderGeometry(.032,.032,.19,8).rotateZ(Math.PI/2),0x714125,0,.66,0)
    }
  }
  const geometry=mergeGeometries(parts)
  geometry.computeBoundingBox()
  return geometry.translate(0,-geometry.boundingBox!.min.y,0)
}

export function jobProp(kind:Kind):T.Group{
  if(!models.has(kind))models.set(kind,build(kind))
  const group=new T.Group()
  const mesh=new T.Mesh(models.get(kind),matte)
  mesh.receiveShadow=true
  group.add(mesh)
  return group
}
