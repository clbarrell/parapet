import {routeRadius} from './manor-bounds.ts'
import {landUse} from './manor-landuse.ts'
import {barriers,rimZ,cliffFrame} from './manor-barriers.ts'
import * as T from 'three'
import {footprint,type Building} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'
import type {Scenario} from './manor-scenario.ts'

// Half-unit vertices throughout the settlement. Use a coarser apron beyond
// it, including the camps. The same triangles support picking and movement.
export const groundSize=380
const half=routeRadius*2,apron=groundSize/2-routeRadius,outer=50,mid=half+outer,side=mid*2+1
const coordinate=(n:number)=>Math.sign(n)*(Math.min(half,Math.abs(n))*.5+Math.max(0,Math.abs(n)-half)*apron/outer)
const index=(x:number)=>mid+Math.sign(x)*(Math.min(routeRadius,Math.abs(x))*2+Math.max(0,Math.abs(x)-routeRadius)*outer/apron)
export function createSurface(scenario:Scenario|undefined,lots:Building[]){
  const land=geography(scenario)
  const [edge]=barriers(scenario)
  const frame=edge&&cliffFrame(edge)
  const geometry=new T.PlaneGeometry(groundSize,groundSize,side-1,side-1).rotateX(-Math.PI/2)
  const {position,uv}=geometry.attributes
  const drainage=landUse(scenario)
  const natural=new Float32Array(side*side)
  for(let i=0;i<natural.length;i++){
    const x=coordinate(i%side-mid),z=coordinate(Math.floor(i/side)-mid)
    const cut=drainage&&Math.max(Math.abs(x),Math.abs(z))<=routeRadius?drainage(x,z).erosion:0
    natural[i]=land.height(x,z)-cut
    position.setXYZ(i,x,natural[i],z)
    uv.setXY(i,.5+x/groundSize,.5-z/groundSize)
  }
  // Level each occupied plot independently. Blend shoulders into the
  // surrounding ground, with the nearest foundation taking precedence.
  const strength=new Float32Array(natural.length)
  function level(x:number,z:number,w:number,d:number,y:number){
    const margin=3.5
    for(let v=Math.floor(index(z-d-margin));v<=Math.ceil(index(z+d+margin));v++){
      for(let u=Math.floor(index(x-w-margin));u<=Math.ceil(index(x+w+margin));u++){
        const i=v*side+u
        const distance=Math.max(Math.abs(position.getX(i)-x)-w,Math.abs(position.getZ(i)-z)-d)
        const weight=1-T.MathUtils.smoothstep(distance,.22,margin)
        if(weight<=strength[i]||natural[i]<0)continue
        // A plot may terrace the plateau, but its blended shoulder must
        // never fill the cliff face or turn its lip into a traversable ramp.
        if(frame){
          const {points,local}=frame,p=local(position.getX(i),position.getZ(i))
          if(p.x>=points[0].x && p.x<=points.at(-1)!.x){
            const delta=p.z-rimZ(points,p.x)
            if(delta<.45&&delta> -2)continue
          }
        }
        strength[i]=weight
        position.setY(i,natural[i]+(y-natural[i])*weight)
      }
    }
  }
  let key:string|undefined
  function fit(plots:Building[]){
    const next=plots.map(b=>b.id).join('/')
    if(key===next)return
    key=next
    strength.fill(0)
    for(let i=0;i<natural.length;i++)position.setY(i,natural[i])
    if(scenario&&!scenario.original&&!scenario.legacyLand){
      level(0,-9.5,10.35,6.85,land.height(0,-9.5))
      level(2.45,5,.83,.83,land.height(2.45,5))
      for(const b of plots){
        if(['hall','wall','gatehouse'].includes(b.kind)||b.kind==='keep'&&b.x===0&&b.z===-10)continue
        const d=footprint(b.kind,b.turns)
        level(b.x,b.z,d.x,d.z,b.kind==='dock'?0:land.height(b.x,b.z))
      }
      // Feather abrupt seams between adjoining cut-and-fill terraces. Keep
      // pads, bridge landings, and the actual waterline pinned in place.
      for(let pass=0;pass<8;pass++){
        for(let i=side;i<natural.length-side;i++){
          if(!strength[i]||strength[i]===1||natural[i]<.03)continue
          const adjacent=position.getY(i-1)+position.getY(i+1)+position.getY(i-side)+position.getY(i+side)
          position.setY(i,(position.getY(i)*2+adjacent)/6)
        }
      }
    }
    position.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  fit(lots)
  function height(x:number,z:number){
    if(Math.abs(x)>=groundSize/2||Math.abs(z)>=groundSize/2)return land.height(x,z)
    const a=index(x),b=index(z),i=Math.floor(a)+side*Math.floor(b)
    const u=a%1,v=b%1
    const right=position.getY(i+1),below=position.getY(i+side)
    if(u+v<=1)return (1-u-v)*position.getY(i)+u*right+v*below
    return (u+v-1)*position.getY(i+side+1)+(1-u)*below+(1-v)*right
  }
  return {...land,geometry,height,fit}
}
