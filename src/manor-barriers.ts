import {needsRiver,randomStream,type Scenario} from './manor-scenario.ts'
import type {Stake} from './manor-enclosure.ts'

const rims=new WeakMap<Scenario,Stake[][]>()

// Water and cliffs must agree about which flank is free. Advance the
// same stream twice even if the player explicitly chose a river side.
export function waterway(scenario?:Scenario){
  const modern=scenario&&!scenario.original&&!scenario.legacyLand
  const form=modern?scenario.landscape:undefined
  const salt=form==='hill'?13:form==='forest'?29:form==='crossroads'?41:form==='bend'?53:0
  const water=randomStream((scenario?.seed??0)^0x519aa^Math.imul(salt,0x9e3779b9))
  const dryChance=form==='hill'?.78:form==='crossroads'?.62:form==='forest'?.48:.23
  const dry=water()<dryChance,west=water()>.5
  const fixed=!modern||scenario.legacyRiver
  const hasRiver=fixed||needsRiver(scenario.estate,scenario.landscape)||
    (scenario.water?scenario.water!=='dry':!dry)
  const side:1|-1=hasRiver&&!fixed&&(scenario.water?scenario.water==='west':west)?-1:1
  return {fixed,hasRiver,side,water}
}

// Use coordinates along the cliff and outward, always negative on the
// escarpment. In this frame every lip can use the same height profile.
export function cliffSide(rim:Stake[]){
  if(Math.abs(rim[0].x-rim.at(-1)!.x)>10)return 'north'
  return rim[0].x<0?'west':'east'
}

export function cliffFrame(rim:Stake[]){
  const side=cliffSide(rim)
  const turn=side==='west'?1:side==='east'?-1:0
  const local=(x:number,z:number)=>turn?{x:turn*z,z:turn*x}:{x,z}
  return {turn,local,points:turn?rim.map(p=>local(p.x,p.z)):rim}
}

export function cliffSamples(rim:Stake[]){
  const {local,points}=cliffFrame(rim)
  const samples:Stake[]=[]
  for(let x=points[0].x;x<=points.at(-1)!.x;x+=.5){
    const z=rimZ(points,x)
    for(let i=Math.round((z-1.65)*2);i<=Math.round((z+.25)*2);i++)samples.push(local(x,i/2))
  }
  return samples
}

export function barriers(scenario?:Scenario):Stake[][]{
  if(!scenario||scenario.original||scenario.legacyLand||scenario.legacyRelief||
    !['hill','valley'].includes(scenario.landscape))return []
  const cached=rims.get(scenario)
  if(cached)return cached
  const random=randomStream(scenario.seed^(scenario.landscape==='hill'?0x416aabd:0x5cdf63))
  const rim=[-11.5,-7,-2.5,2.5,7,11.5].map((x,i)=>({
    x:i===0||i===5?x:x+.5*(Math.floor(random()*3)-1),
    z:-27-.5*Math.floor(random()*4),
  }))
  const draw=randomStream(scenario.seed^0xd078)
  const which=draw()
  if(!scenario.legacyBanks&&which>.36){
    const {hasRiver,side}=waterway(scenario)
    const turn=hasRiver?side:which<.68?1:-1
    const depth=2+.5*Math.floor(draw()*6)
    const offset=14.5+.5*Math.floor(draw()*5)
    for(const p of rim){
      const {x,z}=p
      p.x=turn*(z+depth)
      p.z=turn*x-offset
    }
  }
  rims.set(scenario,[rim])
  return [rim]
}

export function rimZ(rim:Stake[],x:number){
  if(x<=rim[0].x)return rim[0].z
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],b=rim[i]
    if(x<=b.x)return a.z+(x-a.x)/(b.x-a.x)*(b.z-a.z)
  }
  return rim[rim.length-1].z
}

// Footprint overlap with the lip and the short band of steep rock below it.
// Clip each segment to the site's width before comparing elevations in plan.
export function hitsCliff(scenario:Scenario,at:Stake,half:Stake){
  for(const world of barriers(scenario)){
    const {turn,points:rim,local}=cliffFrame(world)
    const p=local(at.x,at.z),w=turn?half.z:half.x,d=turn?half.x:half.z
    for(let i=1;i<rim.length;i++){
      const a=rim[i-1],b=rim[i]
      const lo=Math.max(a.x,p.x-w-.4),hi=Math.min(b.x,p.x+w+.4)
      if(lo>hi)continue
      const left=rimZ(rim,lo),right=rimZ(rim,hi)
      if(p.z-d<=Math.max(left,right)+.55 && p.z+d>=Math.min(left,right)-1.8)return true
    }
  }
  return false
}
