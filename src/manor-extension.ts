import type {Street} from './manor-streets.ts'
import {towerPoint} from './manor-wall-parts.ts'
import {manorRadius} from './manor-bounds.ts'
import {contains,hitsWall,survey,traceTerrain,wallDistance,type Enclosure,type Gate,type Stake} from './manor-enclosure.ts'
import {footprint,type Building} from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

export type Extension={outer:Enclosure;addition:Enclosure;divider:Enclosure;salvage:number}
type Result={plan:Enclosure;error?:string;errorAt?:Stake;enclosed:number;extension?:Extension}
const distance=(a:Stake,b:Stake)=>Math.hypot(b.x-a.x,b.z-a.z)
const interpolate=(a:Stake,b:Stake,t:number)=>({x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)})
const area=(p:Stake[])=>p.reduce((sum,a,i)=>{
  const b=p[(i+1)%p.length]
  return sum+a.x*b.z-a.z*b.x
},0)
const empty=(points:Stake[]):Enclosure=>({points,gates:[],timber:0,gold:0,work:0})
export function baseYard(wall:Building):Enclosure{
  return wall.enclosure??{
    points:[{x:-10,z:-16},{x:10,z:-16},{x:10,z:-3},{x:-10,z:-3}],
    gates:[{x:0,z:-3,edge:2,angle:0}],timber:58,gold:12,work:205
  }
}

// The fractional index lets two ties share an existing edge, even when the
// retained arc wraps around point zero.
function project(points:Stake[],p:Stake,closed=false){
  let at=points[0],index=0,d=Infinity
  for(let i=0;i<points.length-(closed?0:1);i++){
    const a=points[i],b=points[(i+1)%points.length]
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
    const q=interpolate(a,b,t)
    const gap=distance(p,q)
    if(gap<d){d=gap;at=q;index=i+t}
  }
  return {at,index:index%points.length,d}
}
export function chainDistance(points:Stake[],p:Stake){return project(points,p).d}
export function hitsChain(plan:Enclosure,center:Stake,halfSize:Stake):boolean{
  // Two points make a degenerate loop with only the span under test.
  for(let i=1;i<plan.points.length;i++){
    if(plan.natural?.includes(i-1))continue
    if(hitsWall({...plan,natural:undefined,points:[plan.points[i-1],plan.points[i]]},center,halfSize))return true
  }
  return false
}

function price(plan:Enclosure,extraGates=0){
  const scale=plan.points.slice(1).reduce((s,p,i)=>s+(plan.natural?.includes(i)?0:distance(plan.points[i],p)),0)/66
  const gates=Math.max(0,plan.gates.length-1)+extraGates
  plan.timber=Math.round(scale*58)+4*gates
  plan.gold=Math.round(scale*12)+2*gates
  plan.work=Math.round(scale*205)+14*gates
}

// Try broad central openings first, then move along the span if a building
// or another retained divider blocks the approach.
function* openings(points:Stake[],winding:number){
  const spans=points.slice(1).map((b,i)=>({a:points[i],b,i,length:distance(points[i],b)}))
  for(const {a,b,i,length} of spans.sort((a,b)=>b.length-a.length)){
    const angle=Math.atan2(winding*(b.z-a.z),winding*(a.x-b.x))
    for(let offset=0;offset<=length/2-1.65;offset+=.5){
      for(const delta of offset?[offset,-offset]:[0]){
        yield {...interpolate(a,b,.5+delta/length),edge:i,angle}
      }
    }
  }
}

export function surveyExtension(scenario:Scenario,buildings:Building[],chain:Stake[],extras:Stake[]=[],streets:Street[]=[]):Result{
  const {points,natural}=traceTerrain(scenario,chain,false)
  const addition=empty(points)
  if(natural.length)addition.natural=natural
  const fail=(error:string,errorAt?:Stake):Result=>({plan:addition,error,errorAt,enclosed:0})
  const wall=buildings.find(b=>b.kind==='wall'&&!b.extension&&!b.masonry)
  if(!wall)return fail('Build a palisade first.')
  if(points.length<3)return fail('Draw out from the wall and return to it.')
  if(points.length-natural.length>32)return fail('Use at most 32 stakes.',points[32])
  if(points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))return fail('Choose land inside the manor.')
  const yard=baseYard(wall),old=yard.points,n=old.length,last=points.length-1
  const dividers=wall.dividers??[]
  const start=project(old,points[0],true),end=project(old,points[last],true)
  for(const tie of [start,end]){
    if(yard.natural?.includes(Math.floor(tie.index))&&tie.index%1>1e-6)return fail('Join a timber wall beside the natural edge.',tie.at)
    if(yard.towerEdges?.includes(Math.floor(tie.index))&&tie.index%1>1e-6&&tie.index%1<1-1e-6)
      return fail('Join at the end of the tower span.',tie.at)
    if(tie.d>1.25)return fail('Join both ends to the outer wall.',tie.at)
    if(yard.gates.some(g=>distance(g,tie.at)<1.7))return fail('Join the wall clear of the gate.',tie.at)
  }
  if(distance(start.at,end.at)<2.4)return fail('Spread the two joins farther apart.',end.at)
  points[0]=start.at
  points[last]=end.at
  const towers:Stake[]=[]
  for(const plan of [yard,...dividers]){
    for(const edge of plan.towerEdges??[]){
      const tower=towerPoint(plan,edge)
      if(!tower)continue
      towers.push(tower)
      // A corner tower can be the joint itself. Only the span meeting
      // that corner may enter its footprint, even on a winding extension.
      const from=distance(tower,start.at)<1e-5?1:0
      const to=distance(tower,end.at)<1e-5?last:last+1
      if(chainDistance(points.slice(from,to),tower)<2)return fail('Leave room around the tower.',tower)
    }
  }
  price(addition)
  const stone=buildings.find(b=>b.kind==='gatehouse')
  if(stone){
    const c=Math.cos(stone.gateAngle??0),s=Math.sin(stone.gateAngle??0)
    const local=points.map(p=>({x:c*(p.x-stone.x)-s*(p.z-stone.z),z:s*(p.x-stone.x)+c*(p.z-stone.z)}))
    if(hitsChain(empty(local),{x:0,z:0},footprint('gatehouse')))return fail('Give the gatehouse towers room.',stone)
  }
  for(let i=1;i<=last;i++){
    const a=points[i-1],b=points[i]
    const tie=i===1?a:i===last?b:undefined
    const joint=tie&&towers.some(t=>distance(t,tie)<1e-5)?tie:undefined
    if(Math.abs(b.x)>manorRadius||Math.abs(b.z)>manorRadius)return fail('Stay on manor land.',b)
    const steps=Math.ceil(distance(a,b)*5)
    for(let k=1;k<=steps;k++){
      if(i===last && k===steps)continue
      const p=interpolate(a,b,k/steps)
      const clearance=Math.min(1.5,i===1?distance(p,a)*.4:Infinity,i===last?distance(p,b)*.4:Infinity)
      if(contains(old,p)||wallDistance(old,p)<clearance)return fail('Extend outside the existing wall.',p)
      // A previous extension may already meet this tower. Taper the
      // clearance at the shared joint just as we do for the outer wall.
      if(dividers.some(d=>{
        const shared=joint&&(distance(d.points[0],joint)<1e-5||distance(d.points[d.points.length-1],joint)<1e-5)
        return chainDistance(d.points,p)<(shared?clearance:1.6)
      }))return fail('Leave space beside the inner wall.',p)
    }
  }

  // Try both paths back along the old perimeter. The larger loop retains
  // the old yard. The shorter enclosure by area is the new ward alone.
  function arc(from:number,to:number){
    const path:Stake[]=[]
    for(let k=Math.floor(from)+1;k<(to>from?to:to+n)-1e-7;k++)path.push(old[k%n])
    return path
  }
  const forward=arc(end.index,start.index),backward=arc(start.index,end.index).reverse()
  const keepForward=Math.abs(area(points.concat(forward)))>Math.abs(area(points.concat(backward)))
  const loop=points.concat(keepForward?forward:backward)
  const divider=empty([start.at,...(keepForward?backward:forward).reverse(),end.at])
  if(traceTerrain(scenario,divider.points,false).natural.length)return fail('Extend from timber. The natural edge must stay on the perimeter.',start.at)
  const winding=Math.sign(area(loop))
  const checked=survey(scenario,buildings,loop,[],streets)
  const outer=checked.plan
  const roadCount=outer.gates.length
  addition.gates=outer.gates.filter(g=>g.edge<last)
  price(addition)
  if(checked.error)return fail(checked.error,checked.errorAt)
  if(old.some(p=>!contains(loop,p)&&wallDistance(loop,p)>1e-6))return fail('Keep the original yard inside the new wall.')

  // Keep exact old openings, including manually placed gates off the road.
  // Their edge numbers change when the starting point or winding changes.
  const inherited:Gate[]=[]
  for(const g of yard.gates){
    const inDivider=chainDistance(divider.points,g)<1e-5
    const path=inDivider?divider.points:loop
    const hit=project(path,g,!inDivider)
    const gate={...g,edge:Math.floor(hit.index)}
    if(!inDivider && gate.edge<last)return fail('Leave the old gate clear.',g)
    if(inDivider)divider.gates.push(gate)
    else inherited.push(gate)
  }
  outer.gates=[...inherited,...addition.gates]
  // Ties can subdivide a stone curtain. Match each inherited piece to its
  // original span in either direction, leaving the new chain in timber.
  function inherit(plan:Enclosure,first:number,count:number){
    for(let i=first;i<count;i++){
      const a=plan.points[i],b=plan.points[(i+1)%plan.points.length]
      const edge=Math.floor(project(old,interpolate(a,b,.5),true).index)
      if(yard.stoneEdges?.includes(edge))(plan.stoneEdges??=[]).push(i)
      if(yard.towerEdges?.includes(edge)){
        const before=towerPoint(yard,edge)
        const site=yard.towerSites?.find(t=>t.edge===edge)
        if(site){
          plan.towerSites??=[]
          plan.towerSites.push({...site,edge:i})
        }
        plan.towerEdges??=[]
        plan.towerEdges.push(i)
        const after=towerPoint(plan,i)
        if(!before || !after || distance(before,after)>1e-5)return fail('Keep the tower span intact.',a)
      }
    }
  }
  if(yard.stoneEdges?.length||yard.towerEdges?.length){
    const conflict=inherit(outer,last,outer.points.length)??inherit(divider,0,divider.points.length-1)
    if(conflict)return conflict
  }
  const nearTower=(g:Gate)=>towers.some(t=>distance(t,g)<3.55)
  const clear=(g:Gate)=>!nearTower(g) && !dividers.some(d=>chainDistance(d.points,g)<1.7) &&
    !buildings.some(b=>b.kind!=='wall'&&b.kind!=='gatehouse'&&hitsWall({...empty([]),gates:[g]},b,footprint(b.kind,b.turns)))
  const cut=!divider.gates.length
  if(cut){
    for(const g of openings(divider.points,winding)){
      if(divider.towerEdges?.includes(g.edge)||wallDistance(loop,g)<1.65||!clear(g))continue
      divider.gates.push(g)
      break
    }
    if(!divider.gates.length)return fail('Leave room for a gate into the new yard.',start.at)
  }
  if(extras.length||!addition.gates.length){
    const newGates:Stake[]=extras.map(p=>project(points,p).at)
    if(!newGates.length){
      for(const g of openings(points,winding)){
        if(natural.includes(g.edge)||!clear(g)||wallDistance(old,g)<1.7)continue
        newGates.push(g)
        break
      }
    }
    if(!newGates.length)return fail('Leave room for a gate in the new wall.')
    const gates=survey(scenario,buildings,loop,newGates,streets)
    if(gates.error)return fail(gates.error,gates.errorAt)
    for(const g of gates.plan.gates.slice(roadCount)){
      if(g.edge>=last)return fail('Place gates on the new wall.',g)
      addition.gates.push(g)
      outer.gates.push(g)
    }
  }
  if(!addition.gates.length)return fail('Leave room for a gate in the new wall.')
  const clash=addition.gates.find(nearTower)
  if(clash)return fail('Keep the gate clear of the tower.',clash)
  price(divider)
  price(addition,cut?1:0)
  const salvage=Math.floor(divider.timber/2)
  const enclosed=buildings.filter(b=>b.kind!=='wall' && b.kind!=='gatehouse' && !contains(old,b) && contains(loop,b)).length
  return {plan:addition,enclosed,extension:{outer,addition,divider,salvage}}
}
