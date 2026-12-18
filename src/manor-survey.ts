import {surveyFeedback} from './manor-survey-feedback.ts'
import {banks,bankYard} from './manor-bank.ts'
import {baseYard,surveyExtension,type Extension} from './manor-extension.ts'
import {barriers} from './manor-barriers.ts'
import {terrainClosure,cliffYard,contains,survey,traceTerrain,type Stake,type Enclosure} from './manor-enclosure.ts'
import type {Manor} from './manor-sim.ts'

type Draft={points:Stake[];extras:Stake[];closed:boolean}
const empty=():Draft=>({points:[],extras:[],closed:false})
const distance=(a:Stake,b:Stake)=>Math.hypot(a.x-b.x,a.z-b.z)
export function nearestSpan(points:Stake[],p:Stake,closed=true){
  let best={edge:-1,at:p,distance:Infinity}
  for(const [edge,a] of points.entries()){
    if(!closed && edge===points.length-1)break
    const b=points[(edge+1)%points.length],dx=b.x-a.x,dz=b.z-a.z
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)))
    const at={x:a.x+t*dx,z:a.z+t*dz}
    const d=distance(p,at)
    if(d<best.distance)best={edge,at,distance:d}
  }
  return best
}

// The survey is a transaction. Only confirm hands the live simulation a plan.
export function createSurvey(sim:Manor){
  const cliffs=barriers(sim.scenario),water=banks(sim.scenario)
  const rims=[...cliffs,...water]
  let riverPreset:Stake[]|undefined|null
  function riverYard(){
    if(riverPreset===undefined)riverPreset=base||!water.length?null:bankYard(sim.scenario,sim.buildings)??null
    return riverPreset
  }
  function sameRim(a:Stake,b:Stake){
    return rims.some(line=>nearestSpan(line,a,false).distance<.02&&nearestSpan(line,b,false).distance<.02)
  }
  function bankAt(p:Stake){
    return water.some(line=>nearestSpan(line,p,false).distance<.02)
  }
  let preset:Stake[]|undefined|null
  function cliffPreset(){
    if(preset===undefined)preset=base||!cliffs.length?null:cliffYard(sim.scenario,sim.buildings)??null
    return preset
  }
  function rimAt(p:Stake,range=1.2){
    for(const rim of rims){
      const hit=nearestSpan(rim,p,false)
      if(hit.distance<=range)return rim.find(q=>distance(q,hit.at)<(range<1?range:water.includes(rim)?.65:1.61))??hit.at
    }
  }
  let draft=empty(),gates=false,revision=0
  const history:Draft[]=[]
  let base:Enclosure|undefined
  let result:ReturnType<typeof survey> & {extension?:Extension}=survey(sim.scenario,sim.buildings,[])
  let residents=0
  let cached:ReturnType<typeof surveyFeedback>|undefined
  let live:{at:Stake,feedback:ReturnType<typeof surveyFeedback>}|undefined
  function feedback(cursor?:Stake){
    if(!cursor){
      if(!cached){
        const {plan,error,errorAt}=result
        const line=draft.closed?plan:{...plan,...traceTerrain(sim.scenario,draft.points,false)}
        cached=surveyFeedback(sim,line,base,draft.closed,error,errorAt)
      }
      return cached
    }
    if(live&&distance(cursor,live.at)<.001)return live.feedback
    const join=base&&nearestSpan(base.points,cursor).distance<.01
    const chain=[...draft.points,cursor]
    const line={...result.plan,...traceTerrain(sim.scenario,chain,false)}
    // Taper clearance at an intended join even before the click.
    const preview=surveyFeedback(sim,line,base,false,undefined,undefined,join)
    live={at:cursor,feedback:preview}
    return preview
  }
  function refresh(){
    revision++
    cached=live=undefined
    result=base && draft.closed ? surveyExtension(sim.scenario,sim.buildings,draft.points,draft.extras):
      survey(sim.scenario,sim.buildings,base?[]:draft.points,draft.extras)
    if(base && !draft.closed)Object.assign(result.plan,traceTerrain(sim.scenario,draft.points,false))
    residents=0
    for(const b of sim.buildings){
      if(b.kind==='cottage'&&contains(result.extension?.outer.points??result.plan.points,b)&&(!base||!contains(base.points,b)))residents+=sim.household(b).residents.length
    }
  }
  function remember(){history.push(structuredClone(draft))}
  function reset(extend=false){
    const wall=extend&&sim.buildings.find(b=>b.kind==='wall'&&!b.extension)
    base=wall?baseYard(wall):undefined
    riverPreset=preset=undefined
    draft=empty()
    history.length=0
    gates=false
    refresh()
  }
  function undo(){
    const prior=history.pop()
    if(!prior)return
    gates=false
    draft=prior
    refresh()
  }
  function yard(){
    remember()
    draft={points:[{x:-10,z:-16},{x:10,z:-16},{x:10,z:-3},{x:-10,z:-3}],extras:[],closed:true}
    gates=false
    refresh()
  }
  function applyPreset(points:Stake[]|null|undefined){
    if(!points||base)return
    remember()
    draft={points:structuredClone(points),extras:[],closed:true}
    gates=false
    refresh()
  }
  function snap(p:Stake,index=-1,free=false){
    if(free)return {x:p.x,z:p.z}
    const rim=rimAt(p)
    if(rim)return rim
    const others=draft.points.filter((_,i)=>i!==index)
    function align(key:'x'|'z'){
      let delta=.65,answer=Math.round(p[key]*4)/4
      for(const other of others){
        const d=Math.abs(other[key]-p[key])
        if(d<delta){answer=other[key];delta=d}
      }
      return answer
    }
    return {x:align('x'),z:align('z')}
  }
  function move(index:number,p:Stake,first:boolean,free=false){
    if(index<0||index>=draft.points.length)return
    if(first)remember()
    draft.points[index]=base&&(index===0||draft.closed&&index===draft.points.length-1)
      ?nearestSpan(base.points,p).at:snap(p,index,free)
    refresh()
  }
  function close(){
    if(base||draft.closed||draft.points.length<3)return
    remember()
    draft.closed=true
    refresh()
  }
  function click(p:Stake,corner:number,free=false){
    const {points,closed,extras}=draft
    if(base&&!closed){
      const hit=nearestSpan(base.points,p)
      if(hit.distance<1.25){
        if(base.natural?.includes(hit.edge))return 'Join the timber wall, away from the blue edge.'
        const end=base.points.find(q=>distance(hit.at,q)<.85)??hit.at
        if(points.length===1)return 'Add a corner outside the wall first.'
        if(points.length && distance(points[0],end)<1.6)return 'Join a different point on the old wall.'
        remember()
        draft.closed=points.length>0
        points.push({...end})
        refresh()
        return
      }
      if(!points.length)return 'Start on the highlighted wall.'
      if(contains(base.points,p))return 'Place the new corners outside the yard.'
    }
    if(!closed&&corner===0&&points.length>=3){close();return}
    if(corner!==-1)return 'Drag a stake to move it.'
    if(!closed){
      if(points.length>=32)return 'Close the circuit at the first stake.'
      remember()
      points.push(snap(p,-1,free))
      if(!base&&points.length>=3&&terrainClosure(sim.scenario,points))draft.closed=true
    }else{
      const planHit=nearestSpan(result.plan.points,p,!base)
      if(planHit.distance<=1.45&&result.plan.natural?.includes(planHit.edge))return 'The terrain already protects this side.'
      const hit=nearestSpan(points,p,!base&&!result.plan.natural?.includes(result.plan.points.length-1))
      if(hit.distance>1.45)return gates?'Choose a point on the wall.':'Click a wall to add a corner, or drag a stake.'
      if(gates){
        const index=extras.findIndex(q=>distance(nearestSpan(points,q,!base).at,hit.at)<1.5)
        if(index>=0){remember();extras.splice(index,1)}
        else{
          const check=(base?surveyExtension:survey)(sim.scenario,sim.buildings,points,[...extras,hit.at])
          if(check.error)return check.error
          remember()
          extras.push(hit.at)
        }
      }else{
        if(points.length>=32)return 'Use at most 32 corners.'
        remember()
        points.splice(hit.edge+1,0,hit.at)
      }
    }
    refresh()
  }
  function lock(){
    if(!draft.closed)return 'Close the circuit first.'
    if(result.error)return result.error
    if(base)return sim.extensionLock(result.plan)
    return sim.lock('wall',{food:0,stone:0,timber:result.plan.timber,gold:result.plan.gold})
  }
  function confirm(){
    refresh()
    return lock()??(base?sim.extendWall:sim.buildEnclosure)(draft.points,draft.extras)
  }
  // Pull an entire stretch, keeping both joints on the original line.
  function pull(edge:number,p:Stake,first:boolean){
    if(!base||base.natural?.includes(edge))return
    const a=base.points[edge],b=base.points[(edge+1)%base.points.length]
    const length=distance(a,b)
    const x=(b.z-a.z)/length,z=(a.x-b.x)/length
    const d=(p.x-a.x)*x+(p.z-a.z)*z
    const outward=(q:Stake)=>({x:q.x+d*x,z:q.z+d*z})
    if(first)remember()
    draft={points:[a,outward(a),outward(b),b],extras:[],closed:true}
    refresh()
  }
  function suggest(edge:number){
    if(!base||base.natural?.includes(edge))return
    const a=base.points[edge],b=base.points[(edge+1)%base.points.length]
    const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2}
    const normal={x:(b.z-a.z)/distance(a,b),z:(a.x-b.x)/distance(a,b)}
    const sign=contains(base.points,{x:mid.x+.25*normal.x,z:mid.z+.25*normal.z})?-1:1
    // Look for a usable preview even on crowded inherited estates. Give
    // precedence to a full span, then try setbacks and flared corners.
    const along=(t:number,d=0)=>({x:a.x+(b.x-a.x)*t+normal.x*sign*d,z:a.z+(b.z-a.z)*t+normal.z*sign*d})
    const layouts=[[0,1],[.2,.8],[0,.6],[.4,1],[0,.4],[.6,1],[.35,.65],[.15,.55],[.45,.85]]
    for(const [start,end] of layouts){
      for(const depth of [7,10,13,5,16,4,20,3]){
        const points=[along(start),along(start,depth),along(end,depth),along(end)]
        if(surveyExtension(sim.scenario,sim.buildings,points).error)continue
        remember()
        draft={points,extras:[],closed:true}
        refresh()
        return
      }
    }
    return 'No clear rectangle here. Click the wall and draw around obstacles.'
  }
  return {feedback,rims,bankAt,sameRim,rimAt,cliffPlan:()=>applyPreset(cliffPreset()),riverPlan:()=>applyPreset(riverYard()),
    get hasRiverPlan(){return !!riverYard()},get hasCliffPlan(){return !!cliffPreset()},reset,undo,yard,close,click,move,snap,confirm,lock,pull,suggest,
    get base(){return base},
    toggleGates(){if(draft.closed)gates=!gates},
    get canUndo(){return history.length>0},get gates(){return gates},get revision(){return revision},
    get draft(){return draft},get result(){return result},get residents(){return residents}}
}
export type Survey=ReturnType<typeof createSurvey>
