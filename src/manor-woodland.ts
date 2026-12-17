import {routeRadius} from './manor-bounds.ts'
import type {Scenario} from './manor-scenario.ts'
import {geography} from './manor-terrain.ts'
import {manorRoads} from './manor-roads.ts'
import {barriers,rimZ,cliffFrame} from './manor-barriers.ts'

const tau=Math.PI*2
function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// The same seeded sequence defines which trunks obstruct footpaths in
// the simulation and which shapes the renderer draws at those positions.
export function woodlandLayout(variant?:Scenario,includeHorizon=false){
  if(variant?.original)variant=undefined
  const rand=dice(4721^(variant?.seed??0))
  const form=variant?.landscape
  const {river,side:bankSide,hasRiver}=geography(variant)
  const distant:{x:number,z:number,radius:number,tint:number}[]=[]
  type Layer={x:number,y:number,z:number,radius:number,yaw:number}
  const grove:{x:number,z:number,scale:number,broadleaf:boolean,yaw:number,tilt:number,palette:number,layers:Layer[]}[]=[]
  const onApproach=(x:number,z:number)=> (bankSide*x< -21 && z>5 && z<18) || (z>18 && Math.abs(x)<6)
  const pick=<T,>(palette:T[])=>palette[Math.floor(rand()*palette.length)]
  function tree(x:number,z:number,scale:number,evergreen=.38,random=rand) {
    if(onApproach(x,z))return
    const broadleaf=random()>evergreen
    const yaw=random()*tau,tilt=(random()-.5)*.1
    const palette=broadleaf?random():0
    const layers:Layer[]=[]
    for(let i=0;i<(broadleaf?5:3);i++){
      const spread=broadleaf && i<4 ? scale*.74 : 0
      const radius=scale*(broadleaf ? .88+.33*random() : 1.32-i*.24)
      const y=scale*(broadleaf ? i===4?3.31:2.2+random()*.56 : 1.8+i*1.15)
      layers.push({x:x+Math.cos(i*2.4)*spread,y,z:z+Math.sin(i*2.4)*spread,radius,yaw:random()*tau})
    }
    grove.push({x,z,scale,broadleaf,yaw,tilt,palette,layers})
  }
  // Rasterise the actual lanes once. A half-unit verge allows for rounding
  // and for the bends between samples, even on the long approach roads.
  const lanes=new Uint8Array(145*145)
  const index=(x:number,z:number)=>Math.round(x)+72+145*(Math.round(z)+72)
  if(variant)for(const {line,width} of manorRoads(variant)){
    const r=width/2+1.55
    for(let n=0;n<line.length;n+=5){
      const {x,z}=line[n]
      for(let i=Math.ceil(x-r);i<=x+r;i++)for(let j=Math.ceil(z-r);j<=z+r;j++){
        if(Math.abs(i)<=72&&Math.abs(j)<=72&&(x-i)**2+(z-j)**2<r*r)lanes[index(i,j)]=1
      }
    }
  }
  const density=form==='forest'?1.68:form==='crossroads' ? .38 : form==='hill' ? .56 : 1
  for(let i=0;i<1400*density;i++){
    const x=rand()*142-71,z=rand()*140-70
    if(Math.abs(x)<31&&Math.abs(z)<32||Math.abs(x-river(z))<4.4||onApproach(x,z)||lanes[index(x,z)]) continue
    if(Math.cos(x*.23+z*.15)+Math.sin(z*.23)<-.82)continue
    const radius=1+rand()*1.2
    const tint=pick([0x325a3b,0x4d773f,0x48754c])
    // Keep the southern campsite clear without changing the seeded tree sequence.
    if(Math.abs(x)<9 && Math.abs(z-(routeRadius+6))<7)continue
    distant.push({x,z,radius,tint})
  }
  // Trees inside the expanded estate need trunks, canopy cutaways and
  // felling. Keep the original grove stream intact and far trees cheap.
  function finish(){
    const outer=dice(0x7050^(variant?.seed??0))
    for(let i=distant.length-1;i>=0;i--){
      const {x,z,radius}=distant[i]
      if(Math.max(Math.abs(x),Math.abs(z))>routeRadius)continue
      distant.splice(i,1)
      const scale=radius*.59
      if(grove.some(t=>(t.x-x)**2+(t.z-z)**2<(.94*(t.scale+scale))**2))continue
      tree(x,z,scale,form==='hill'?.8:.61,outer)
    }
    if(!includeHorizon)return {grove,distant,rand}
    // Keep a cheap tree line behind the newly accessible countryside.
    for(let i=0;i<2650*density;i++){
      const x=outer()*256-128,z=outer()*256-128
      if(Math.max(Math.abs(x),Math.abs(z))<72||Math.abs(x-river(z))<5)continue
      if(Math.cos(x*.23+z*.15)+Math.sin(z*.23)<-.65)continue
      distant.push({x,z,radius:1.4+outer()*1.4,tint:outer()<.5?0x325a3b:0x48754c})
    }
    return {grove,distant,rand}
  }
  if(!variant){
    // Preserve the original Bramblewick layout and subsequent decoration RNG.
    for(const [cx,cz,count,radius] of [[-22,-18,43,9],[-12,-23,20,5],[5,-25,22,5],[14,-21,15,4],
      [-28,8,21,6],[-28,23,18,5],[17,22,12,5],[30,-3,12,4],[-9,28,8,3]]){
      for(let i=0;i<count*density;i++){
        const a=rand()*tau,r=Math.sqrt(rand())*radius,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r
        if(Math.abs(x-river(z))<3.5||Math.hypot(x+17,z+10)<4||Math.abs(z-.42*x+1.4)<2.1)continue
        tree(x,z,.68+rand()*.78)
      }
    }
    for(const [x,z] of [[-8,4],[-7.9,11.8],[7.6,12.8],[12,.3],[16,3],[7,-13.1],[-5,-12.6],
      [-22,7],[-21,16],[16.1,13.9],[1.5,21.4],[3.6,23.2],[11.4,-18],[-9,17.9]])tree(x,z,.67+rand()*.28)
    return finish()
  }

  // Choose stand centres separately from the shapes of individual trees.
  // Clearing a plot therefore never changes the neighbouring woodland.
  const place=dice(variant.seed^0xbad5eed)
  const offset=(radius:number)=>(place()*2-1)*radius
  function plant(x:number,z:number,scale:number,pine:number){
    if(Math.abs(x)>32||Math.abs(z)>32||lanes[index(x,z)]||onApproach(x,z))return
    if(Math.abs(x-river(z))<3.9||Math.abs(x)<11.8&&z>-18.6&&z<0)return
    if(z>=0&&Math.abs(x)<(z<14?8.5:4.5))return
    // Smaller trees at the clearing's lip keep the street and fields legible.
    if(z>0&&Math.abs(x)<16)scale=Math.min(scale,.86)
    for(const t of grove)if((t.x-x)**2+(t.z-z)**2<(.94*(t.scale+scale))**2)return
    tree(x,z,scale,pine)
  }
  function stand(x:number,z:number,rx:number,rz:number,n:number,pine:number,size=1){
    for(let i=0;i<n;i++){
      const a=place()*tau,r=Math.sqrt(place())
      plant(x+Math.cos(a)*rx*r,z+Math.sin(a)*rz*r,size*(1+offset(.34)),pine)
    }
  }
  const phase=place()*tau
  switch(form){
    case 'forest':
      // A scalloped ring of conifers interrupted by the main approaches.
      for(let i=0;i<28;i++){
        const a=phase+tau*i/28
        const radius=24+Math.sin(5*a+phase)*3+offset(2)
        stand(Math.cos(a)*radius,Math.sin(a)*radius,5.8,6,26,.88,1.13)
      }
      for(const side of [-1,1]){
        stand(side*12,2+offset(3),4,5,21,.64,.84)
        stand(side*14,-9+offset(4),3,8,22,.83,1.06)
        stand(side*10,18+offset(4),4,6,19,.75,.87)
        stand(side*29,offset(10),4,21,62,.95)
      }
      break
    case 'hill':
      // Broken windswept stands on the ridge, with isolated lower copses.
      for(let i=-4;i<=4;i++){
        const x=i*6+offset(2)
        stand(x,-24+Math.cos(phase+x*.2)*4,5,4,15,.83,1.06)
      }
      for(const side of [-1,1]){
        stand(side*18+offset(3),-5,3.8,9,17,.64)
        stand(side*13+offset(5),19+offset(3),4,3,9,.27,.77)
      }
      stand(-26*bankSide,24,5,6,15,.37)
      stand((8+offset(2))*bankSide,24+offset(3),3,5,8,.4,.82)
      break
    case 'crossroads':
      // Small orchard blocks and avenue trees mark the market approaches.
      for(const side of [-1,1]){
        const x=side*(6+offset(1)),z=19+offset(2)
        for(let i=0;i<3;i++)for(let j=0;j<4;j++)
          plant(x+side*i*3.2+offset(.18),z+j*3+offset(.18),.76+offset(.1),0)
        stand(side*19,-21+offset(3),7,5,17,.2)
      }
      for(let x=-30;x<23;x+=4.6)plant((x+offset(.4))*bankSide,4.5+offset(.3),.74,.04)
      break
    case 'bend':
      // Follow both banks, alternating densely wooded reaches with open water.
      if(hasRiver)for(let i=-5;i<=5;i++){
        const z=i*5.5+offset(2)
        const side=Math.cos(phase+i*.86)>0?1:-1
        stand(river(z)+side*5.8,z,3.6,6,22,.05,.91)
        if(i%2===0)stand(river(z)-side*5.1,z,2.5,3.5,8,.12,.83)
      }
      for(let i=0;i<6;i++)stand((-27+i*7)*bankSide,-21+offset(5),6,5,17,.33)
      stand((-10+offset(2))*bankSide,21+offset(4),5,6,22,.09,.83)
      stand((12+offset(2))*bankSide,15+offset(3),4,5,14,.06,.78)
      break
    default:
      // Long wooded shoulders open to a meadow along the valley floor.
      for(const side of [-1,1])for(let i=-5;i<=5;i++){
        const z=i*5.6+offset(2)
        const x=side*(18+4*Math.sin(z*.16+phase)+offset(2))
        stand(x,z,4,6,18,z<0?.72:.28)
        if(side!==bankSide)stand(-28*bankSide,z,4,5,13,.54)
      }
      break
  }
  // Keep the lip exposed without advancing the seed differently elsewhere.
  for(const edge of barriers(variant)){
    const {local,points:rim}=cliffFrame(edge)
    for(let i=grove.length-1;i>=0;i--){
      const {x,z}=local(grove[i].x,grove[i].z)
      const nearestX=Math.max(rim[0].x,Math.min(rim[rim.length-1].x,x))
      if(Math.hypot(x-nearestX,z-rimZ(rim,nearestX))<3.5)grove.splice(i,1)
    }
  }
  return finish()
}

// In a forest clearing, working the timber yard thins the nearby grove.
// Rank by distance to the yard, never by the current set of visible trees:
// adding a cottage shouldn't make felled trees appear somewhere else.
export function felledTrees(trunks:[number,number][],...yards:({x:number,z:number,loads?:number}|undefined)[]){
  const removed=new Set<string>()
  for(const yard of yards){
    if(!yard || !yard.loads)continue
    const count=Math.floor(yard.loads/2)
    if(!count)continue
    // Overlapping camps must not charge two crews for the same tree.
    const candidates=trunks.map(([x,z])=>({x,z,d:Math.hypot(x-yard.x,z-yard.z)}))
      .filter(t=>t.d<19 && (Math.abs(t.x-yard.x)>4.5||Math.abs(t.z-yard.z)>2.9) && !removed.has(t.x+","+t.z))
      .sort((a,b)=>a.d-b.d)
    for(const t of candidates.slice(0,count))removed.add(t.x+","+t.z)
  }
  return removed
}
