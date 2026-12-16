import * as T from 'three'
import {footprint,type Building,type Person} from './manor-sim.ts'

type Pair=[number,number]
const size=512
const density=size/64

// A small, repeating brush sheet. Red is clustered grass, green is pebbles
// and blue supplies continuous variation at several independent world scales.
function brushes(random:()=>number){
  const bytes=new Uint8Array(size*size*4)
  const wrap=(v:number)=>v&(size-1)
  const index=(x:number,y:number)=>4*(wrap(y)*size+wrap(x))
  for(let i=0;i<bytes.length;i+=4){
    bytes[i]=bytes[i+1]=128
    bytes[i+2]=random()*256
    bytes[i+3]=255
  }
  function dab(x:number,y:number,w:number,h:number,angle:number,channel:number,value:number){
    const c=Math.cos(angle),s=Math.sin(angle),r=Math.max(w,h)
    for(let v=Math.floor(y-r);v<=y+r;v++)for(let u=Math.floor(x-r);u<=x+r;u++){
      const a=((u-x)*c+(v-y)*s)/w,b=((v-y)*c-(u-x)*s)/h
      if(a*a+b*b>1)continue
      const i=index(u,v)+channel
      bytes[i]=Math.max(0,Math.min(255,bytes[i]+value))
    }
  }
  for(let i=0;i<1900;i++){
    const x=random()*size,y=random()*size,angle=random()*Math.PI
    const tint=random()<.5?1:-1
    dab(x,y,4+random()*10,2+random()*4,angle,0,tint*13)
    for(let k=0;k<7;k++){
      dab(x+random()*14-7,y+random()*12-6,1+random()*3,.55+random()*.7,angle+random()*.65,0,tint*(16+random()*44))
    }
  }
  for(let i=0;i<2400;i++){
    const x=random()*size,y=random()*size,r=.55+random()**3*2.6,a=random()*Math.PI
    dab(x,y,r*1.25,r*.8,a,1,-60)
    dab(x-.25,y-.55,r,r*.64,a,1,40+random()*95)
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.anisotropy=4
  map.needsUpdate=true
  return map
}

// The terrace uses a single small, linear data map for cumulative traffic,
// contact shade and permanent doorsteps. Its rows run south (+z).
export function groundWear(river:(z:number)=>number) {
  const data=new Uint8Array(size*size*4)
  const texture=new T.DataTexture(data,size,size)
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const previous=new Map<string,Pair>()
  let refreshed=-1,regrown=0
  function region(x:number,z:number,w:number,h:number,paint:(i:number,dx:number,dz:number)=>void){
    const left=Math.max(0,Math.floor((x+32-w)*density)),right=Math.min(size,(x+32+w)*density)
    const top=Math.max(0,Math.floor((z+32-h)*density)),bottom=Math.min(size,(z+32+h)*density)
    for(let v=top;v<bottom;v++)for(let u=left;u<right;u++){
      paint((v*size+u)*4,(u+.5)/density-32-x,(v+.5)/density-32-z)
    }
  }
  function sites(lots:Building[],trees:Pair[]){
    for(let i=0;i<data.length;i+=4)data[i+1]=data[i+2]=data[i+3]=0
    function apron(x:number,z:number,w:number,h:number,strength:number){
      region(x,z,w,h,(i,a,b)=>{
        data[i+2]=Math.max(data[i+2],strength*(1-(a/w)**2-(b/h)**2))
      })
    }
    apron(2.45,5,2,1.65,238)
    for(const [x,z] of trees)region(x,z,2,2,(i,a,b)=>{
      const d=Math.hypot(a,b)
      data[i+1]=Math.max(data[i+1],(2-d)*52,(.7-d)*240)
    })
    for(const b of lots){
      if(!b.progress||b.kind==='wall'||b.kind==='gatehouse'||b.kind==='dock')continue
      const {x,z}=b,d=footprint(b.kind)
      const field=b.kind==='farm'
      const w=d.x*(field?1:.88),h=d.z*(field?1:.8)
      region(x,z,w+1,h+1,(i,a,b)=>{
        const dist=Math.hypot(Math.max(0,Math.abs(a)-w),Math.max(0,Math.abs(b)-h))
        data[i+1]=Math.max(data[i+1],195*Math.max(0,1-dist)**2)
        data[i+3]=Math.max(data[i+3],255*(1-dist*2))
        if(!dist)data[i]=0
      })
      if(field)apron(x+d.x,z,1.3,1.55,207)
      else {
        const door=x+(b.kind==='cottage'?-.48:0)
        apron(door,z+h,Math.min(w+.6,2.5),1.42,245)
        apron(door+.24*Math.sin(x),z+h+.64,1.09,.86,192)
      }
    }
    texture.needsUpdate=true
  }
  function wear(people:Person[],time:number){
    if(time-refreshed<.24)return
    refreshed=time
    let dirty=false
    // Thin shortcuts grow back within minutes. Busy paths linger.
    if(time-regrown>=8){
      const erosion=Math.floor((time-regrown)/8)
      regrown+=erosion*8
      for(let i=0;i<data.length;i+=4)if(data[i]){
        data[i]=Math.max(0,data[i]-erosion*(data[i]<88?3:1))
        dirty=true
      }
    }
    for(const p of people){
      const last=previous.get(p.id)
      if(p.sheltered||p.onWall||p.hp<=0){previous.delete(p.id);continue}
      previous.set(p.id,[p.x,p.z])
      if(!last)continue
      const [x,z]=last,dx=p.x-x,dz=p.z-z,distance=Math.hypot(dx,dz)
      if(distance<.02||distance>8)continue
      // A guard walking back and forth all day flattens grass. Shared
      // routes to work and the faster passage of horses expose more soil.
      const patrol=p.job==='guard' && (p.order==='village'||p.order==='fields') && !p.fighting
      const load=patrol?(p.mounted?12:8):p.mounted?52:36
      const steps=Math.ceil(distance/.19),amount=load*distance/steps
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,u=x+dx*t,v=z+dz*t
        if(Math.abs(v)>30||u< -30||u>river(v)-3.5)continue
        region(u,v,.71,.71,(i,a,b)=>{
          const strength=1-(a*a+b*b)/.49
          if(strength<=0||data[i+3]===255)return
          const added=Math.round(amount*strength*strength)
          const limit=patrol?78:255
          if(data[i]<limit)data[i]=Math.min(limit,data[i]+added)
        })
        dirty=true
      }
    }
    if(dirty)texture.needsUpdate=true
  }
  // Save only the traffic channel. Encode empty spans as zero + run length.
  function pack(){
    let bytes=''
    for(let i=0;i<data.length;i+=4){
      if(data[i])bytes+=String.fromCharCode(data[i])
      else {
        let n=1
        while(n<255 && data[i+4]===0){i+=4;n++}
        bytes+=String.fromCharCode(0,n)
      }
    }
    return btoa(bytes)
  }
  function restore(encoded:string,time:number){
    let bytes
    try{bytes=atob(encoded)}catch{return}
    const saved=new Uint8Array(size*size)
    let cursor=0
    for(let i=0;i<bytes.length;i++){
      const value=bytes.charCodeAt(i)
      if(value)saved[cursor++]=value
      else cursor+=bytes.charCodeAt(++i)
    }
    if(cursor!==saved.length)return
    for(let i=0;i<saved.length;i++)data[i*4]=saved[i]
    regrown=time-time%8
    texture.needsUpdate=true
  }
  return {texture,sites,wear,pack,restore}
}

export function groundMaterial(roads:T.Texture,grass:string,traffic:T.Texture,random:()=>number){
  const mat=new T.MeshStandardMaterial({map:roads,color:grass,roughness:1})
  const brush=brushes(random)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.brush={value:brush}
    shader.uniforms.traffic={value:traffic}
    shader.fragmentShader='uniform sampler2D brush, traffic;\n'+shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      vec2 p=(vMapUv-.5)*vec2(224.,-224.);
      vec3 marks=texture2D(brush,p/12.).rgb-.5;
      float fine=texture2D(brush,p/84.).b-.5;
      float clumps=texture2D(brush,p/415.).b-.5;
      float broad=texture2D(brush,p/1830.).b-.5;
      float broken=marks.r*.48+fine*.26+clumps*.17;
      vec2 jitter=vec2(fine,clumps)*.19+marks.rg*.12;
      vec3 mapData=texture2D(map,vMapUv+jitter/224.).rgb;
      vec2 waviness=vec2(sin(p.y*1.8+p.x*.51),cos(p.x*1.27+p.y*.34))*.082;
      vec4 local=texture2D(traffic,(p+jitter*.72+waviness)/64.+.5);
      local*=1.-smoothstep(30.5,31.95,max(abs(p.x),abs(p.y)));
      float worn=max(local.r,local.b)*(1.-local.a);
      float lane=smoothstep(.16,.83,mapData.r+broken);
      float path=smoothstep(.14,.92,worn+broken*.89);
      float shore=smoothstep(.44,.88,mapData.b+broken);
      float dirt=max(lane,max(path,shore));
      float lush=clumps*.18+broad*.38+fine*.085+marks.r*.57;
      vec3 turf=diffuseColor.rgb*(.94+lush);
      turf+=vec3(.042,.014,-.008)*(broad+clumps*.6+marks.r);
      turf*=mix(vec3(1.),vec3(.62,.86,1.09),mapData.b);
      turf*=1.-smoothstep(.015,.39,worn)*.16;
      turf*=mix(vec3(1.),vec3(.92,.94,.83),mapData.r);
      float edge=4.*dirt*(1.-dirt);

      vec3 soil=mix(vec3(.48,.308,.145),vec3(.60,.425,.225),lane);
      soil=mix(soil,vec3(.39,.315,.185),shore);
      soil*=1.+clumps*.14+fine*.17+marks.g*(.78+edge*.6)+broad*.16;
      soil*=1.-mapData.g*.28;
      float gravel=smoothstep(.14,.4,marks.g)*edge;
      diffuseColor.rgb=mix(turf,soil,max(dirt,gravel))*(1.-local.g*.56);
    `)
  }
  return mat
}
