import {groundSize} from './manor-surface.ts'
import {routeRadius} from './manor-bounds.ts'
import {landUse} from './manor-landuse.ts'
import * as T from 'three'
import type {Scenario} from './manor-scenario.ts'
import {pavingPoints,type Spur} from './manor-paths.ts'
import {footprint,type Building,type Person} from './manor-sim.ts'

type Pair=[number,number]
const density=8

// A small, repeating brush sheet. Red is clustered grass, green is pebbles
// and blue supplies continuous variation at several independent world scales.
function brushes(random:()=>number,form?:string){
  const size=512
  const bytes=new Uint8Array(size*size*4)
  const wrap=(v:number)=>v&(size-1)
  const index=(x:number,y:number)=>4*(wrap(y)*size+wrap(x))
  for(let i=0;i<bytes.length;i+=4){
    bytes[i]=bytes[i+1]=128
    bytes[i+2]=random()*256
    bytes[i+3]=form?0:255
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
  // Scatter small groups instead of a uniform stipple. The fourth channel
  // shares the same filtering and texture fetch as the grass and stones.
  if(form){
    const forest=form==='forest',hay=form==='crossroads'
    for(let i=0;i<(forest?190:85);i++){
      const x=random()*size,y=random()*size
      for(let j=0;j<9;j++){
        const u=x+(random()-.5)*54,v=y+(random()-.5)*38
        const length=forest?2+random()*2.8:hay?4.4:1.7
        const angle=hay?.45+random()*.48:random()*Math.PI
        dab(u,v,length,forest?1.75:hay?.86:1.37,angle,3,138+random()*117)
      }
    }
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

// The terrace uses a single small, linear data map for cumulative traffic,
// contact shade and permanent doorsteps. Its rows run south (+z).
export function groundWear(river:(z:number)=>number,side=1) {
  const size=routeRadius*2*density
  const data=new Uint8Array(size*size*4)
  const texture=new T.DataTexture(data,size,size)
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  const previous=new Map<string,Pair>()
  let refreshed=-1,regrown=0
  function region(x:number,z:number,w:number,h:number,paint:(i:number,dx:number,dz:number)=>void){
    const left=Math.max(0,Math.floor((x+routeRadius-w)*density)),right=Math.min(size,(x+routeRadius+w)*density)
    const top=Math.max(0,Math.floor((z+routeRadius-h)*density)),bottom=Math.min(size,(z+routeRadius+h)*density)
    for(let v=top;v<bottom;v++)for(let u=left;u<right;u++){
      paint((v*size+u)*4,(u+.5)/density-routeRadius-x,(v+.5)/density-routeRadius-z)
    }
  }
  // Most construction updates leave the grove untouched. Keep its static
  // contact shade separate so removing a building never leaves a dark patch.
  const shade=new Uint8Array(size*size)
  let grove:Pair[]=[]
  function sites(lots:Building[],trees:Pair[],paths:Iterable<Spur>=[]){
    if(trees.length!==grove.length||trees.some(([x,z],i)=>x!==grove[i][0]||z!==grove[i][1])){
      grove=trees.map(([x,z])=>[x,z])
      shade.fill(0)
      for(const [x,z] of trees)region(x,z,2,2,(i,a,b)=>{
        const d=Math.sqrt(a*a+b*b)
        shade[i>>2]=Math.max(shade[i>>2],(2-d)*52,(.7-d)*240)
      })
    }
    for(let i=0;i<data.length;i+=4){
      data[i+1]=shade[i>>2]
      data[i+2]=data[i+3]=0
    }
    // Blue uses the lower half for soil, the upper half for paving. Both
    // survive grass regrowth without a second ground texture or draw call.
    function apron(x:number,z:number,w:number,h:number,strength:number){
      region(x,z,w,h,(i,a,b)=>{
        data[i+2]=Math.max(data[i+2],strength*.5*(1-(a/w)**2-(b/h)**2))
      })
    }
    apron(2.45,5,2,1.65,238)
    for(const b of lots){
      if(!b.progress||b.kind==='wall'||b.kind==='gatehouse'||b.kind==='dock')continue
      const {x,z}=b,d=footprint(b.kind,b.turns)
      const field=b.kind==='farm'
      const sideways=(b.turns??0)%2
      const w=d.x*(field?1:sideways ? .8 : .88),h=d.z*(field?1:sideways ? .88 : .8)
      region(x,z,w+1,h+1,(i,a,b)=>{
        const dx=Math.max(0,Math.abs(a)-w),dz=Math.max(0,Math.abs(b)-h)
        const dist=Math.sqrt(dx*dx+dz*dz)
        data[i+1]=Math.max(data[i+1],195*Math.max(0,1-dist)**2)
        data[i+3]=Math.max(data[i+3],255*(1-dist*2))
        if(!dist)data[i]=0
      })
    }
    // Separate permanent access from the red traffic channel. Pruning
    // a connection never erases the traces of actual journeys.
    for(const path of paths){
      const {points,radius,started}=path
      const intensity=started?147:239
      for(let i=0;i<points.length;i++){
        const a=points[i],b=points[i+1]??a
        const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.18))
        const r=radius*(1+.065*Math.sin(a.x*1.6+a.z*2.7))
        for(let j=0;j<steps;j++){
          apron(a.x+(b.x-a.x)*j/steps,a.z+(b.z-a.z)*j/steps,r,r,intensity)
        }
      }
      const door=points[0]
      if(!path.civic)apron(door.x,door.z,radius*1.7,radius*1.45,intensity)
      if(path.paved){
        const stones=pavingPoints(path)
        for(let i=0;i<stones.length;i++){
          const a=stones[i],b=stones[i+1]??a
          // Taper the last metre into the earth. At a junction the stronger
          // stamp from the adjoining street wins, keeping crossings solid.
          const left=path.civic?Math.hypot(a.x-stones.at(-1)!.x,a.z-stones.at(-1)!.z):2
          const crown=1.25-.38*Math.max(0,1-left/1.4)
          const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.18))
          for(let j=0;j<steps;j++){
            const r=Math.max(radius,i===0&&j===0?1:.8)
            region(a.x+(b.x-a.x)*j/steps,a.z+(b.z-a.z)*j/steps,r,r,(k,x,z)=>{
              const fill=Math.min(1,crown-(x*x+z*z)/(r*r))
              data[k+2]=Math.max(data[k+2],255*fill)
            })
          }
        }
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
      if(!last){previous.set(p.id,[p.x,p.z]);continue}
      const [x,z]=last,dx=p.x-x,dz=p.z-z,distance=Math.hypot(dx,dz)
      last[0]=p.x;last[1]=p.z
      if(distance<.02||distance>8)continue
      // A guard walking back and forth all day flattens grass. Shared
      // routes to work and the faster passage of horses expose more soil.
      const patrol=p.job==='guard' && (p.order==='village'||p.order==='fields') && !p.fighting
      const load=patrol?(p.mounted?12:8):p.mounted?52:36
      const steps=Math.ceil(distance/.19),amount=load*distance/steps
      for(let j=0;j<steps;j++){
        const t=(j+.5)/steps,u=x+dx*t,v=z+dz*t
        if(Math.abs(v)>routeRadius-1||Math.abs(u)>routeRadius-1||side*(river(v)-u)<3.5)continue
        region(u,v,.71,.71,(i,a,b)=>{
          const strength=1-(a*a+b*b)/.49
          if(strength<=0||data[i+3]===255)return
          const added=Math.round(amount*strength*strength)
          const limit=patrol?78:255
          if(added && data[i]<limit){
            data[i]=Math.min(limit,data[i]+added)
            dirty=true
          }
        })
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
    // Old maps used the same texel density on a 64-unit square. Centre
    // the decoded patch so its tracks still meet their original doors.
    const width=cursor===saved.length?size:512
    if(cursor!==width*width)return
    const offset=(size-width)/2
    for(let y=0;y<width;y++)for(let x=0;x<width;x++){
      data[((y+offset)*size+x+offset)*4]=saved[y*width+x]
    }
    regrown=time-time%8
    texture.needsUpdate=true
  }
  return {texture,sites,wear,pack,restore}
}

// Compile just the current landscape. These layers modify the grass before
// the roads and traffic blend, so even a busy forest path stays legible.
const undergrowth:Record<string,string>={
  forest: /* glsl */`
    float roots=smoothstep(.02,.4,local.g);
    float moss=smoothstep(-.17,.28,broad+clumps*.72+roots*.23);
    turf*=mix(vec3(.92,.89,.85),vec3(.48,.77,.63),moss);
    float litter=roots*.49+smoothstep(.08,.34,fine+clumps*.45)*.26;
    turf=mix(turf,vec3(.255,.132,.054)*(1.+marks.r),litter);
    turf=mix(turf,vec3(.65,.31,.072),flecks*(.28+litter));
  `,
  hill: /* glsl */`
    float heath=smoothstep(-.1,.33,clumps+broad*.74+fine*.34);
    turf=mix(turf,vec3(.235,.194,.185)*(1.+lush),heath*.56);
    turf+=vec3(.42,.21,.4)*flecks*heath;
  `,
  bend: /* glsl */`
    float wet=smoothstep(.01,.36,mapData.b+clumps*.15);
    turf*=mix(vec3(.89,.96,.99),vec3(.55,.79,.94),wet);
    turf+=vec3(.53,.46,.18)*flecks*smoothstep(-.1,.24,clumps+wet*.25);
  `,
  valley: /* glsl */`
    float meadow=smoothstep(-.29,.24,broad+clumps*.52+fine*.2);
    turf*=mix(vec3(.56,.91,.92),vec3(.98,1.16,.91),meadow);
    turf+=vec3(.72,.64,.48)*flecks*meadow;
  `,
  crossroads: /* glsl */`
    float straw=smoothstep(-.32,.25,clumps*.7+broad+fine*.32);
    turf=mix(turf,vec3(.59,.415,.126)*(1.+lush),.24+straw*.44);
    turf+=vec3(.35,.29,.12)*flecks*(.3+straw);
  `,
}

export function groundMaterial(roads:T.Texture,grass:string,traffic:T.Texture,random:()=>number,scenario?:Scenario){
  // Fully rough matte soil only needs diffuse lighting and received shadows.
  // At the fixed elevated camera angle, trilinear filtering suffices for
  // the roads and the four layers of the brush texture.
  roads.anisotropy=1
  const mat=new T.MeshLambertMaterial({map:roads,color:grass})
  const form=scenario&&!scenario.original&&!scenario.legacyLand?scenario.landscape:undefined
  const detail=form?undergrowth[form]:''
  const soils=!!landUse(scenario)
  const brush=brushes(random,form)
  mat.customProgramCacheKey=()=> 'manor-ground-'+(form??'original')+Number(soils)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.brush={value:brush}
    shader.uniforms.traffic={value:traffic}
    if(detail){
      // The terrain mesh is in world space. Interpolate elevation and
      // steepness once from its existing vertices, independent of the camera.
      const varying='varying vec2 vRelief;\n'
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvRelief=vec2(position.y,1.-normal.y);')
      shader.fragmentShader=varying+shader.fragmentShader
    }
    if(soils){
      shader.vertexShader='attribute vec2 landUse; varying vec2 vLandUse;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nvLandUse=landUse;')
      shader.fragmentShader='varying vec2 vLandUse;\n'+shader.fragmentShader
    }
    shader.fragmentShader='uniform sampler2D brush, traffic;\n'+shader.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      vec2 p=(vMapUv-.5)*vec2(${groundSize}.,-${groundSize}.);
      vec4 tuft=texture2D(brush,p/12.);
      vec3 marks=tuft.rgb-.5;
      float fine=texture2D(brush,p/84.).b-.5;
      float clumps=texture2D(brush,p/415.).b-.5;
      float broad=texture2D(brush,p/1830.).b-.5;
      float broken=marks.r*.56+fine*.26+clumps*.17;
      vec2 jitter=vec2(fine,clumps)*.19+marks.rg*.12;
      vec3 mapData=texture2D(map,vMapUv+jitter/${groundSize}.).rgb;
      vec2 waviness=vec2(sin(p.y*1.8+p.x*.51),cos(p.x*1.27+p.y*.34))*.082;
      vec4 local=texture2D(traffic,(p+jitter*.72+waviness)/${routeRadius*2}.+.5);
      local*=1.-smoothstep(${routeRadius-1.5},${routeRadius-.05},max(abs(p.x),abs(p.y)));
      float worn=max(local.r,min(1.,local.b*2.))*(1.-local.a);
      float lane=smoothstep(.16,.83,mapData.r+broken);
      float path=smoothstep(.14,.92,worn+broken*.89);
      float shore=smoothstep(.44,.88,mapData.b+broken);
      float dirt=max(lane,max(path,shore));
      float lush=clumps*.18+broad*.38+fine*.068+marks.r*.61;
      vec3 turf=diffuseColor.rgb*(.94+lush);
      turf+=vec3(.042,.014,-.008)*(broad+clumps*.6+marks.r);
      turf*=mix(vec3(1.),vec3(.62,.86,1.09),mapData.b);
      turf*=1.-smoothstep(.015,.39,worn)*.16;
      turf*=mix(vec3(1.),vec3(.92,.94,.83),mapData.r);
      ${detail? /* glsl */`
        float flecks=tuft.a;
        ${detail}
        // Dapple the ground beside tree roots with warmer fallen leaves.
        // Keep packed soil and the centre of a new street unobstructed.
        float canopy=smoothstep(.04,.46,local.g+clumps*.115)*(1.-local.a);
        turf=mix(turf,vec3(.153,.144,.055)*(1.+lush),canopy*.7);
        turf+=vec3(.35,.17,.036)*canopy*flecks;
        ${soils? /* glsl */`
          float fertile=smoothstep(.37,.77,vLandUse.x+broken*.26);
          float vein=smoothstep(.54,.87,vLandUse.y+broken*.34);
          turf*=mix(vec3(1.),vec3(.64,1.06,.82),fertile);
          turf=mix(turf,vec3(.32,.285,.21)*(1.+lush),vein*.39);
        `:''}
        float grade=vRelief.y+broken*.17+clumps*.062;
        float rock=smoothstep(${form==='hill'?'.063,.188':'.115,.32'},grade);
        float rim=smoothstep(.036,.16,grade);
        turf=mix(turf,turf*vec3(.82,.83,.7)+vec3(.084,.054,.016),rim);
        float seam=sin(vRelief.x*3.1+p.x*.43+p.y*.19+fine*.8+broad*2.+clumps*2.)*.5+.5;
        vec3 ledge=mix(vec3(.185,.182,.17),vec3(.30,.267,.21),smoothstep(.03,.93,seam));
        ledge*=1.+marks.g*.7+fine*.24+clumps*.22;
        turf=mix(turf,ledge,rock);
      `:''}
      float edge=4.*dirt*(1.-dirt);

      vec3 soil=mix(vec3(.43,.266,.12),vec3(.61,.428,.232),lane);
      soil=mix(soil,vec3(.34,.277,.169),shore);
      soil*=1.+clumps*.16+fine*.18+marks.g*(.79+edge*.62)+broad*.16;
      // The groove cuts through the dry crown of the road. Darker loam
      // and grit show at the rim and thin patches of grass break the edge.
      float track=smoothstep(.04,.65,mapData.g);
      track*=smoothstep(-.38,.06,broad+clumps*.52+.09);
      soil*=1.-track*(.19+.12*clumps+.08*fine)-edge*(.11+.1*marks.r);
      soil+=vec3(.044,.027,.011)*smoothstep(.17,.39,mapData.g)*(1.-track);
      float gravel=smoothstep(.10,.33,marks.g)*edge;
      vec3 surface=mix(turf,soil,max(dirt,gravel));
      // Stagger warm grey setts. A common origin keeps the joints aligned
      // where neighbours meet, and distant courses blend to a single tone.
      float settScale=max(fwidth(p.x),fwidth(p.y));
      if(local.b>.5){
        vec2 grid=(p+marks.rg*.018+vec2(clumps,fine)*.045)*vec2(2.95,4.16);
        grid.x+=.5*mod(floor(grid.y),2.)+.14*sin(floor(grid.y)*37.3);
        vec2 key=floor(grid);
        float tint=fract(52.982*fract(dot(key,vec2(.06711,.00584))));
        float sand=fract(31.71*fract(dot(key,vec2(.0385,.0971))));
        vec2 tile=fract(grid)-.5;
        vec2 corner=abs(tile)-vec2(.32,.27);
        float joint=length(max(corner,0.))+min(max(corner.x,corner.y),0.)-.146;
        float aa=.035+settScale*.54;
        float mortar=smoothstep(-aa,aa,joint);
        float bevel=smoothstep(-.135,-.035,joint)*(tile.x*.36+tile.y*.49);
        float stone=mix(.89+tint*.31-bevel,.57,mortar);
        float distant=smoothstep(.045,.165,settScale);
        stone=mix(stone,.93,distant);
        // Mix pale limestone and warmer repairs. Cart tracks catch a little
        // dust, and the outer courses break into individual stones in soil.
        vec3 cobble=mix(vec3(.378,.36,.319),vec3(.49,.39,.272),mix(sand,.5,distant));
        cobble*=stone*(1.+fine*.17+clumps*.19+broad*.095);
        float verge=1.-smoothstep(.68,1.,local.b);
        float bed=local.b+((sand-.5)*.39*(1.-distant)+marks.g*.11+broken*.3)*verge;
        cobble=mix(cobble,soil,.14*track+.21*verge);
        surface=mix(surface,cobble,smoothstep(.56,.88,bed)*(1.-local.a));
      }
      diffuseColor.rgb=surface*(1.-local.g*.56);
    `)
  }
  return mat
}
