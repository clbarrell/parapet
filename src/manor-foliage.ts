import * as T from 'three'

// A few shared silhouettes for the whole estate. Colour here is a light
// multiplier on each tree's seasonal palette, baked into its facets.
type Vertex=[number,number,number,number]
const turn=Math.PI*2
function facets(){
  const points:number[]=[],tints:number[]=[]
  function face(a:Vertex,b:Vertex,c:Vertex,tone=1,tint?:[number,number,number]){
    for(const [x,y,z,light] of [a,b,c]){
      points.push(x,y,z)
      const value=light*tone
      if(tint)tints.push(value*tint[0],value*tint[1],value*tint[2])
      else tints.push(value*(.89+.11*light),value,value*(1.08-.08*light))
    }
  }
  function geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    g.computeVertexNormals()
    return g
  }
  return {face,geometry}
}

function ring(n:number,angle:number,shape:(i:number)=>[number,number,number],x=0,z=0){
  return Array.from({length:n},(_,i):Vertex=>{
    const a=angle+i*turn/n,[r,y,tone]=shape(i)
    return [x+r*Math.sin(a),y,z+r*Math.cos(a),tone]
  })
}

// The bark flares at the roots and splits into three tapered limbs. Each
// limb ends inside the lower crown, leaving gaps between neighbouring trees.
function trunk(){
  const {face,geometry}=facets()
  const root=ring(8,0,i=>[i%2?.19:.43,-.17,.48])
  const base=ring(8,.05,i=>[i%2?.14:.18,.47,.92])
  const fork=ring(8,.16,()=>[.116,1.63,.75],.053)
  const tip:Vertex=[-.12,2.64,.08,.45]
  for(let i=0;i<root.length;i++){
    const j=(i+1)%root.length
    face(base[i],root[i],root[j])
    face(base[i],root[j],base[j])
    face(fork[i],base[i],base[j],i%2?.93:1.1)
    face(fork[i],base[j],fork[j])
    face(tip,fork[i],fork[j])
  }
  for(let i=0;i<3;i++){
    const a=i*turn/3+.4,bottom=1.18+i*.17
    const end:Vertex=[.88*Math.sin(a),bottom+.89,.88*Math.cos(a),.54]
    const start=ring(4,a,j=>[.127,bottom+(j===0?-.13:j===2?.13:0),.91])
    for(let j=0;j<4;j++)face(end,start[j],start[(j+1)%4])
  }
  return geometry()
}

function crown(){
  const {face,geometry}=facets()
  const top:Vertex=[.14,.94,-.2,1.21],base:Vertex=[-.21,-.91,.06,.43]
  const rim=ring(7,.15,i=>[.76+.1*Math.sin(i*14),.57+.1*Math.cos(i*2.5),1.04+.11*Math.cos(i)])
  const edge=ring(7,-.27,i=>[.96+.14*Math.cos(i*3),-.14+.24*Math.cos(5*i),.74+.22*Math.cos(i)])
  for(let i=0;i<edge.length;i++){
    const j=(i+1)%edge.length
    face(top,rim[i],rim[j],i%3===0?1.13:.98)
    face(rim[i],edge[i],edge[j])
    face(rim[i],edge[j],rim[j],i%2===0?1.07:.92)
    face(base,edge[j],edge[i])
  }
  // A smaller fan of leaves breaks up the outer contour and catches light.
  const sprig=ring(5,.25,i=>[.45+.1*Math.sin(i*2),.2+.14*Math.cos(i),.88],.67,.34)
  const bud:Vertex=[.61,.72,.36,1.22],joint:Vertex=[.52,-.35,.24,.73]
  for(let i=0;i<5;i++){
    face(bud,sprig[i],sprig[(i+1)%5],1.13)
    face(joint,sprig[(i+1)%5],sprig[i])
  }
  return geometry()
}

function bough(){
  const {face,geometry}=facets()
  const tip:Vertex=[-.045,.54,.08,1.04]
  // Alternating tips and notches give each bough a drooping cut edge.
  // The three courses share one mesh, spun to different bearings.
  const skirt=ring(12,.21,i=>i%2?[.72,-.32+.03*Math.sin(i),.81]:[.98+.12*Math.cos(i*2.1),-.5+.04*Math.sin(i),1.24])
  const collar=ring(12,.24,i=>[i%2?.29:.44,.037+.044*Math.cos(i*1.7),i%2?.53:.86])
  for(let i=0;i<skirt.length;i++){
    const j=(i+1)%skirt.length
    face(tip,collar[i],collar[j])
    face(collar[i],skirt[i],skirt[j],i%2?.85:1.08)
    face(collar[i],skirt[j],collar[j],i%2?.95:1.13)
  }
  return geometry()
}

// The woods just outside the survey boundary surround the raider camps.
// Keep trunks and three distinct whorls here. Out on the distant horizon
// two overlapping fans are enough. Each tree is a single instance.
function skylineFir(fringe:boolean){
  const {face,geometry}=facets()
  if(fringe){
    const root=ring(5,0,()=>[.149,-.21,.67])
    for(let i=0;i<root.length;i++)face([-.05,1.56,0,1],root[i],root[(i+1)%root.length],1,[2.64,.52,.4])
  }
  const tiers=fringe?3:2
  for(let tier=0;tier<tiers;tier++){
    const y=fringe?.29+tier*.64:-.31+1.12*tier
    const tip:Vertex=[-.086*tier,y+(fringe?1.49:2.09),.05,1.+tier*.57]
    const edge=ring(fringe?10:8,.42*tier,i=>[
      (i%2?.68:1)*(1-tier*.19),
      y+(i%2?.36:0)+.075*Math.sin(i*2.5),
      (i%2?.46:1.1)*(.72+tier*.27),
    ])
    for(let i=0;i<edge.length;i++)face(tip,edge[i],edge[(i+1)%edge.length],i%2?.85:1.08)
  }
  return geometry()
}

export const forestShapes={trunk:trunk(),bough:bough(),crown:crown(),skylineFir:skylineFir(false),fringeFir:skylineFir(true)}

export function canopyMaterial(time:{value:number}){
  const canopy=new T.MeshLambertMaterial({vertexColors:true})
  canopy.onBeforeCompile=shader=>{
    shader.uniforms.breezeTime=time
    shader.vertexShader='attribute float cutaway,flex; uniform float breezeTime; varying float fade;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',/* glsl */`
      #include <begin_vertex>
      fade=cutaway;
      if(flex>0.){
        vec3 site=instanceMatrix[3].xyz;
        float wave=sin(dot(site.xz,vec2(.26,.18))-breezeTime*1.52);
        float gust=sin(dot(site.xz,vec2(.07,-.18))-breezeTime*.63);
        float lean=(.024*wave+.016*gust)*flex*(.7+.44*position.y);
        // Project the shared wind back into this bough's local frame.
        transformed.xz+=vec2(instanceMatrix[0].x,instanceMatrix[2].x)*lean;
      }`)
    shader.fragmentShader='varying float fade;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if(fade>0.0 && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))<fade)discard;`)
  }
  return canopy
}

// Single-sided triangles would disappear when the player turns the camera.
// Fold the blades outwards, then light their reverse in the same material.
function grass(){
  const {face,geometry}=facets()
  for(let i=0;i<6;i++){
    const a=turn*i/6,s=Math.sin(a),c=Math.cos(a)
    const reach=i%2?.73:.48,height=i%2?.54:.81
    const l:Vertex=[s*.1-c*.18,-.21,c*.1+s*.18,.35]
    const r:Vertex=[s*.1+c*.18,-.21,c*.1-s*.18,.35]
    face(l,[s*reach,height,c*reach,1.37],r,i%2?.93:1.1)
  }
  face([-.11,-.18,0,.36],[0,1.05,0,1.15],[.11,-.18,0,.36])
  return geometry()
}

function daisy(){
  const {face,geometry}=facets()
  const centre:Vertex=[0,1,0,.91]
  const edge=ring(10,0,i=>[i%2?.26:.52,i%2?1:1.11,1.24])
  for(let i=0;i<edge.length;i++)face(centre,edge[i],edge[(i+1)%10])
  return geometry()
}

export const meadowShapes={grass:grass(),daisy:daisy()}
export function meadowMaterial(time:{value:number},wear:T.Texture,extent:number){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.uniforms.breezeTime=time
    shader.uniforms.wearMap={value:wear}
    shader.vertexShader='uniform float breezeTime; uniform sampler2D wearMap;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',/* glsl */`
      #include <begin_vertex>
      vec2 at=instanceMatrix[3].xz;
      // Ground wear stores compacted paths, paved routes and foundations.
      // Lower flowers as walkers establish a shortcut, then let them regrow.
      vec4 marks=texture2D(wearMap,at/${2*extent}.+.5);
      float height=1.-smoothstep(.14,.42,max(marks.r,max(marks.b,marks.a)));
      float wind=sin(dot(at,vec2(.26,.18))-breezeTime*1.52)+.52*sin(dot(at,vec2(.07,-.18))-breezeTime*.63);
      transformed.xz+=vec2(instanceMatrix[0].x,instanceMatrix[2].x)*wind*position.y*.57;
      transformed*=height;
      `)
  }
  return material
}
