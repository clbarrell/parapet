import {manorRadius} from './manor-bounds.ts'
import {contains,crossing,hitsWall,roadPreview,wallDistance,type Enclosure,type Stake} from './manor-enclosure.ts'
import {chainDistance} from './manor-extension.ts'
import {footprint,projects,type Manor} from './manor-sim.ts'
import {geography} from './manor-terrain.ts'

type Run={a:Stake,b:Stake,reason?:string}
const distance=(a:Stake,b:Stake)=>Math.hypot(a.x-b.x,a.z-b.z)
const mix=(a:Stake,b:Stake,t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})

// Keep checking past the first failed rule so a long span can show several
// separate obstructions. Only the real survey decides whether to commission.
export function surveyFeedback(sim:Manor,plan:Enclosure,base?:Enclosure,closed=false,error?:string,errorAt?:Stake,joining=false){
  const {points,natural=[]}=plan
  const loop=closed&&!base
  const count=points.length-(loop?0:1)
  const runs:Run[]=[]
  const valid=closed&&!error
  const roads=valid||count<1?{gates:plan.gates,issues:[]}:roadPreview(sim.scenario,points,natural,loop,sim.streets.lines)
  const gates=closed?plan.gates.slice():roads.gates
  if(closed&&!valid)for(const g of roads.gates)if(!gates.some(q=>distance(q,g)<.1))gates.push(g)
  const issues=roads.issues.slice()
  if(!valid)for(let i=0;i<count;i++){
    const a=points[i],b=points[(i+1)%points.length]
    for(let j=i+2;j<count;j++){
      if(loop&&i===0&&j===count-1)continue
      const at=crossing(a,b,points[j],points[(j+1)%points.length])
      if(at)issues.push({at,reason:'Walls cannot cross.'})
    }
  }
  const land=geography(sim.scenario)
  const lots=sim.buildings.filter(b=>b.kind!=='wall'&&b.kind!=='gatehouse')
    .map(b=>({center:b as Stake,size:footprint(b.kind,b.turns),name:b.kind==='hall'?'Hall':b.kind==='store'?'Stores':projects[b.kind].name}))
  lots.push({center:{x:2.45,z:5},size:{x:.75,z:.75},name:'Village well'})
  const wall=base&&sim.buildings.find(b=>b.kind==='wall'&&!b.extension)
  const stone=base&&sim.buildings.find(b=>b.kind==='gatehouse')
  const local=(p:Stake)=>{
    if(!stone)return p
    const c=Math.cos(stone.gateAngle??0),s=Math.sin(stone.gateAngle??0)
    return {x:c*(p.x-stone.x)-s*(p.z-stone.z),z:s*(p.x-stone.x)+c*(p.z-stone.z)}
  }
  if(!valid)for(const g of gates){
    const lot=lots.find(l=>hitsWall({...plan,points:[],gates:[g]},l.center,l.size))
    if(lot)issues.push({at:g,reason:'Gate blocked · '+lot.name})
  }
  // Geometry errors like a crossing or a bad join come from the full survey.
  // Missing buildings inside the loop are objectives, not blocked timbers.
  if(error&&errorAt&&!/enclose|surround/i.test(error)&&!issues.some(i=>distance(i.at,errorAt)<.1)
    &&!lots.some(l=>distance(l.center,errorAt)<.01))issues.push({at:errorAt,reason:error})
  const piece:Enclosure={...plan,points:[],natural:undefined,gates:[]}
  for(let i=0;i<count;i++){
    if(natural.includes(i))continue
    const a=points[i],b=points[(i+1)%points.length]
    if(valid){runs.push({a,b});continue}
    const length=distance(a,b),steps=Math.max(1,Math.ceil(length*3))
    piece.points=[a,b]
    const nearby=lots.filter(l=>hitsWall(piece,l.center,l.size))
    function check(from:Stake,to:Stake){
      const p=mix(from,to,.5)
      if(Math.max(Math.abs(to.x),Math.abs(to.z))>manorRadius)return 'Outside manor land'
      if(length<2.4)return 'Move stakes farther apart'
      const issue=issues.find(q=>distance(q.at,p)<1.1)
      if(issue)return issue.reason
      if(stone){
        piece.points=[local(from),local(to)]
        if(hitsWall(piece,{x:0,z:0},footprint('gatehouse')))return 'Stone gatehouse'
      }
      if(base){
        const clearance=Math.min(1.5,i===0?distance(p,a)*.4:Infinity,(closed||joining)&&i===count-1?distance(p,b)*.4:Infinity)
        if(contains(base.points,p)||wallDistance(base.points,p)<clearance)return 'Extend outside the old wall'
        if(wall?.dividers?.some(d=>chainDistance(d.points,p)<1.6))return 'Inner wall'
      }
      piece.points=[from,to]
      const lot=nearby.find(l=>hitsWall(piece,l.center,l.size))
      if(lot)return lot.name+' · Move the wall clear'
      if(land.hasRiver&&land.side*(land.river(p.z)-p.x)<3.2)return 'Riverbank'
      if(Math.abs(land.height(from.x,from.z)-land.height(to.x,to.z))>1.55*length/steps)return 'Steep slope'
    }
    let from=a,run:Run|undefined
    for(let j=1;j<=steps;j++){
      const to=mix(a,b,j/steps),reason=check(from,to)
      if(run&&run.reason===reason)run.b=to
      else {run={a:from,b:to,reason};runs.push(run)}
      from=to
    }
  }
  const blocked=runs.filter(r=>r.reason)
  const obstructed=(x:number,z:number)=>blocked.some(({a,b})=>{
    const dx=b.x-a.x,dz=b.z-a.z
    const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)))
    return (a.x+t*dx-x)**2+(a.z+t*dz-z)**2<.25
  })
  return {runs,blocked,gates,obstructed}
}
