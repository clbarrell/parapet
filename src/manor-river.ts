import * as T from 'three'
import {randomStream} from './manor-scenario.ts'
import {groundSize} from './manor-surface.ts'

// A repeating strip of facets, short ripples and broken foam. Pack them in
// independent channels so the surface and glints can move at different rates.
function current(){
  const paint=document.createElement('canvas')
  const size=paint.width=paint.height=512
  const pen=paint.getContext('2d')!
  const rand=randomStream(67509)
  const path=(points:number[][])=>{
    pen.beginPath()
    for(const p of points)pen.lineTo(p[0],p[1])
    pen.closePath()
    pen.fill()
  }
  pen.fillStyle='#600000'
  pen.fillRect(0,0,size,size)
  // Tile a jittered net. The edge samples repeat to keep the join invisible.
  const cols=9,rows=17
  const knots=Array.from({length:cols*rows},()=>[rand()*.75,rand()*.75])
  function knot(i:number,j:number){
    const [dx,dy]=knots[(i+cols)%cols+(j+rows)%rows*cols]
    return [(i+dx)*size/cols,(j+dy)*size/rows]
  }
  const values=knots.map(()=>[rand(),rand()])
  for(let j=-1;j<rows;j++)for(let i=-1;i<cols;i++){
    const [a,b]=values[(i+cols)%cols+(j+rows)%rows*cols]
    pen.fillStyle='rgb('+Math.floor(255*a)+',0,0)'
    path([knot(i,j),knot(i+1,j),knot(i,j+1)])
    pen.fillStyle='rgb('+Math.floor(255*b)+',0,0)'
    path([knot(i+1,j),knot(i,j+1),knot(i+1,j+1)])
  }
  pen.globalCompositeOperation='lighten'
  for(let i=0;i<170;i++){
    const x=16+rand()*(size-32),y=12+rand()*(size-24)
    const shine=Math.floor(140+rand()*115),foam=i%3!==0
    pen.fillStyle=foam?'rgb(0,0,'+shine+')':'rgb(0,'+shine+',0)'
    const count=1+Math.floor(rand()*4)
    for(let j=0;j<count;j++){
      const u=x+rand()*10-5,v=y+j*3,s=(foam?2:3)+rand()*9
      path([[u-s,v+1],[u-.5*s,v-.54],[u+s,v-1],[u+.24*s,v+1.31]])
    }
  }
  const map=new T.CanvasTexture(paint)
  map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

// A ribbon follows the same banks as the walking surface. Interpolation
// across each strip supplies the distance to the channel, even in a bend.
export function riverRibbon(river:(z:number)=>number){
  const stream=new T.PlaneGeometry(8,groundSize,1,groundSize*2).rotateX(-Math.PI/2)
  const pos=stream.attributes.position
  for(let i=0;i<pos.count;i++)pos.setX(i,river(pos.getZ(i))+pos.getX(i))
  return stream
}

export function riverSurface(river:(z:number)=>number,colour:number,time:{value:number}){
  const deep=new T.Color(colour).lerp(new T.Color(0x185d6f),.56)
  const material=new T.MeshLambertMaterial({color:deep})
  const texture=current()
  material.onBeforeCompile=shader=>{
    shader.uniforms.flowTime=time
    shader.uniforms.currentMap={value:texture}
    shader.vertexShader='varying vec2 channel;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nchannel=vec2((uv.x-.5)*8.,position.z);')
    shader.fragmentShader='varying vec2 channel; uniform sampler2D currentMap; uniform float flowTime;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',/* glsl */`
      vec2 at=channel;
      float bend=sin(at.y*1.73+at.x*.61);
      float drift=flowTime*.042;
      vec2 stream=vec2(at.x/7.+.016*bend,at.y/12.-drift);
      vec3 wake=texture2D(currentMap,stream).rgb;
      vec3 eddy=texture2D(currentMap,vec2(stream.y*.78+drift*.38,at.x*-.164+drift*.08)).rgb;
      float dist=abs(at.x)+.044*bend+.098*(wake.r-.5);
      float wash=smoothstep(.89,2.33,dist+.28*(eddy.r-.5));
      float shallow=smoothstep(1.92,2.45,dist);
      float light=.52*wake.r+.48*eddy.r;
      vec3 pool=mix(diffuseColor.rgb,vec3(.115,.395,.36),wash);
      pool=mix(pool,vec3(.47,.55,.36),shallow*.84);
      pool*=.84+.33*light;
      pool+=vec3(.018,.044,.083)*smoothstep(.36,.76,light);
      float glint=wake.g*smoothstep(.13,.78,eddy.r);
      float line=1.-smoothstep(.012,.089,abs(dist-2.25));
      float lap=wash*eddy.b*.67+line*(.09+wake.r*.49)*smoothstep(.16,.82,eddy.r);
      diffuseColor.rgb=mix(pool,vec3(.82,.98,.9),min(.88,glint*.86+lap));
    `)
  }
  const mesh=new T.Mesh(riverRibbon(river),material)
  mesh.name='River'
  mesh.position.y=-.36
  mesh.receiveShadow=true
  return mesh
}
