import {routeRadius} from './manor-bounds.ts'
import {randomStream,type Scenario} from './manor-scenario.ts'
import {geography} from './manor-terrain.ts'

const radius=routeRadius+8, side=2*radius+1
const cell=(x:number,z:number)=>(z+radius)*side+x+radius
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
const neighbours=[1,-1,side,-side,side+1,side-1,-side+1,-side-1]
const cache=new WeakMap<Scenario,ReturnType<typeof survey>>()

// A single rain pass over natural ground, before any foundations are graded.
// The eight-cell apron catches water coming down from the surrounding hills.
function survey(s:Scenario){
  const land=geography(s)
  const rng=randomStream(s.seed^0x4cf3188),theta=rng()*Math.PI
  const u=Math.cos(theta),v=Math.sin(theta),phase=rng()*6.28
  const grid=()=>new Float32Array(side*side)
  const height=grid(),rain=grid(),cut=grid(),soil=grid(),stone=grid()
  const order:number[]=[]
  for(let z=-radius;z<=radius;z++)for(let x=-radius;x<=radius;x++){
    const i=cell(x,z)
    height[i]=land.height(x,z)
    if(height[i]>0){
      order.push(i)
      rain[i]=1
    }
  }
  // Route water down the steepest fall, accumulating runoff at confluences.
  // Local minima retain moisture. Water reaching the river leaves the grid.
  order.sort((a,b)=>height[b]-height[a])
  for(const i of order){
    const x=i%side-radius,z=Math.floor(i/side)-radius
    if(Math.abs(x)===radius||Math.abs(z)===radius)continue
    let sink=i,grade=0
    for(let k=0;k<8;k++){
      const j=i+neighbours[k]
      const slope=(height[i]-height[j])*(k<4?1:Math.SQRT1_2)
      if(slope>grade){grade=slope;sink=j}
    }
    if(sink!==i&&height[sink]>0)rain[sink]+=rain[i]
    // Higher exposure on rock faces and along a folding seam of bedrock.
    const ridge=Math.abs(Math.sin((u*x+v*z)*.19+phase+Math.sin((v*x-u*z)*.22)*.72))
    const seam=1-ridge*ridge
    const relief=Math.hypot(height[i+1]-height[i-1],height[i+side]-height[i-side])*.5
    stone[i]=clamp(.08+.77*seam*seam+.52*relief)
    const bank=clamp(1-(Math.abs(x-land.river(z))-2.75)/11)
    const drainage=clamp(Math.log(rain[i])/3.8)
    // Concentrated flows scour shallow runnels on sloping ground. Fade
    // them into banks, flat valley floors and the hard rock of cliffs.
    cut[i]=Math.min(.2,height[i]*.35)*drainage**2*clamp(grade*6)*clamp(2-grade*2)
    const deposition=drainage*(1-clamp(grade*1.6))
    soil[i]=clamp(.43+bank*.47+deposition*.58-.48*relief-.18*stone[i])
  }
  // Spread soil moisture into the cells beside each runnel.
  for(let pass=0;pass<3;pass++){
    const prior=soil.slice()
    for(let i=side+1;i<soil.length-side-1;i++){
      if(height[i]<=0)continue
      soil[i]=(2*prior[i]+prior[i-1]+prior[i+1]+prior[i-side]+prior[i+side])/6
    }
  }
  function sample(x:number,z:number){
    const i=cell(Math.round(x),Math.round(z))
    const u=Math.floor(x),v=Math.floor(z),k=cell(u,v)
    const dx=x-u,dz=z-v
    const erosion=(1-dz)*((1-dx)*cut[k]+dx*cut[k+1])+dz*((1-dx)*cut[k+side]+dx*cut[k+side+1])
    return {soil:soil[i],stone:stone[i],erosion}
  }
  return sample
}

export function landUse(s?:Scenario){
  if(!s||s.original||s.legacyLand||s.legacyRelief)return
  let sample=cache.get(s)
  if(!sample){sample=survey(s);cache.set(s,sample)}
  return sample
}

// Price the entire footprint. A field benefits from a broad floodplain,
// while a quarry can exploit a concentrated seam beneath part of the site.
export function siteYield(s:Scenario,kind:'farm'|'quarry',at:{x:number;z:number},size:{x:number;z:number}){
  const sample=landUse(s)
  if(!sample)return 1
  let total=0
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const {soil,stone}=sample(at.x+i*.4*size.x,at.z+j*.4*size.z)
    total+=kind==='farm'?soil:stone
  }
  const quality=total/25
  const rate=kind==='farm'? 1+.23*quality : .85+.51*quality
  return Math.round(rate*100)/100
}
