import {surveyFeedback} from './manor-survey-feedback.ts'
import {banks,bankYard} from './manor-bank.ts'
import {baseYard,hitsChain,surveyExtension,type Extension} from './manor-extension.ts'
import {barriers} from './manor-barriers.ts'
import {terrainClosure,cliffYard,contains,survey,traceTerrain,type Stake,type Enclosure} from './manor-enclosure.ts'
import {footprint,type Manor} from './manor-sim.ts'

// An original wall edge and the corresponding span in the editable outline.
// Freehand surveys don't need this mapping. Only the stakes reach the sim.
type Side={edge:number;start:number;end:number}
type Draft={points:Stake[];extras:Stake[];closed:boolean;sides?:Side[];suggested?:boolean}
const empty=():Draft=>({points:[],extras:[],closed:false})
const distance=(a:Stake,b:Stake)=>Math.hypot(a.x-b.x,a.z-b.z)
const offset=(p:Stake,n:Stake,d:number)=>({x:p.x+n.x*d,z:p.z+n.z*d})
const midpoint=(p:Stake,q:Stake)=>({x:(p.x+q.x)/2,z:(p.z+q.z)/2})
function joint(a:Stake,b:Stake,c:Stake,d:Stake){
  const x=b.x-a.x,z=b.z-a.z,u=d.x-c.x,v=d.z-c.z
  const det=x*v-z*u
  // Step between nearly parallel runs to avoid a spike beyond the corner.
  if(Math.abs(det)<=.14*Math.hypot(x,z)*Math.hypot(u,v))return
  const t=((c.x-a.x)*v-(c.z-a.z)*u)/det
  const point={x:a.x+x*t,z:a.z+z*t}
  if(distance(point,b)<=3*distance(b,c)+.01)return point
}

// Replace the returns to the old corner with a single mitred joint. Always
// walk in the order of the old perimeter, even when the player goes backwards.
function joinSides(left:Draft,right:Draft):Draft{
  const i=left.sides!.at(-1)!.end-1,j=right.sides![0].start
  const a=left.points[i],b=left.points[i+1],c=right.points[j],d=right.points[j+1]
  const at=joint(a,b,c,d)
  const bend=at?[at]:distance(b,c)<2.4?[midpoint(b,c)]:[b,c]
  const points=[...left.points.slice(0,i+1),...bend,...right.points.slice(j+1)]
  const shift=i+bend.length-j
  const sides=[...left.sides!,...right.sides!.map(s=>({...s,start:s.start+shift,end:s.end+shift}))]
  return {points,sides,extras:[...left.extras,...right.extras],closed:true}
}

// An inserted bend can put the midpoint in empty space. Keep the resize
// handle on the nearest piece of this particular side.
function anchor(points:Stake[],side:Side){
  const mid=midpoint(points[side.start],points[side.end])
  return side.end===side.start+1?mid:nearestSpan(points.slice(side.start,side.end+1),mid,false).at
}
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
    result=base && draft.closed ? surveyExtension(sim.scenario,sim.buildings,draft.points,draft.extras,sim.streets.lines):
      survey(sim.scenario,sim.buildings,base?[]:draft.points,draft.extras,sim.streets.lines)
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
    draft.suggested=false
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
          const check=(base?surveyExtension:survey)(sim.scenario,sim.buildings,points,[...extras,hit.at],sim.streets.lines)
          if(check.error)return check.error
          remember()
          extras.push(hit.at)
        }
      }else{
        if(points.length>=32)return 'Use at most 32 corners.'
        remember()
        draft.suggested=false
        const shifted=(i:number)=>i>hit.edge?i+1:i
        draft.sides=draft.sides?.map(s=>({...s,start:shifted(s.start),end:shifted(s.end)}))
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
  // There must be a continuous arc of old wall to keep as the divider.
  // Leave at least one old side on the outside. Natural edges stay put.
  function action(edge:number,source:Draft){
    if(!base||gates||base.natural?.includes(edge))return
    const n=base.points.length
    if(!Number.isInteger(edge)||edge<0||edge>=n||distance(base.points[edge],base.points[(edge+1)%n])<2.4)return
    if(!source.points.length)return 'first'
    const sides=source.sides
    if(!sides)return
    if(sides.some(s=>s.edge===edge))return 'adjust'
    if(sides.length>=n-1||source.points.length>=32)return
    if((edge+1)%n===sides[0].edge)return 'before'
    if((sides.at(-1)!.edge+1)%n===edge)return 'after'
  }
  function handles(){
    return base?.points.flatMap((a,edge)=>{
      const mode=action(edge,draft)
      if(!mode)return []
      const side=draft.sides?.find(s=>s.edge===edge)
      const start=side?draft.points[side.start]:a
      const end=side?draft.points[side.end]:base!.points[(edge+1)%base!.points.length]
      return [{edge,mode,start,end,mid:side?anchor(draft.points,side):midpoint(start,end)}]
    })??[]
  }
  function axis(edge:number){
    const points=base!.points,a=points[edge],b=points[(edge+1)%points.length]
    const l=distance(a,b),tangent={x:(b.x-a.x)/l,z:(b.z-a.z)/l}
    const n={x:tangent.z,z:-tangent.x}
    const normal=contains(points,offset(midpoint(a,b),n,.25))?{x:-n.x,z:-n.z}:n
    const depth=(p:Stake)=>(p.x-a.x)*normal.x+(p.z-a.z)*normal.z
    return {a,l,tangent,normal,depth}
  }
  function stretch(edge:number,d:number,start=0,end=1):Draft{
    const {a,l,tangent,normal}=axis(edge)
    const p=offset(a,tangent,l*start),q=offset(a,tangent,l*end)
    return {points:[p,offset(p,normal,d),offset(q,normal,d),q],sides:[{edge,start:1,end:2}],extras:[],closed:true}
  }
  function change(source:Draft,edge:number,d:number,mode:NonNullable<ReturnType<typeof action>>):Draft{
    if(mode==='first')return stretch(edge,d)
    if(mode==='before')return joinSides(stretch(edge,d),source)
    if(mode==='after')return joinSides(source,stretch(edge,d))
    const side=source.sides!.find(s=>s.edge===edge)!
    const {start,end}=side
    const {normal,depth}=axis(edge)
    const points=source.points.slice()
    const delta=d-depth(anchor(points,side))
    const translate=(p:Stake)=>offset(p,normal,delta)
    // Slide both corners along the neighbouring runs without moving their
    // other ends. Manual gates on this stretch travel with it.
    for(let i=start;i<=end;i++)points[i]=translate(points[i])
    points[start]=joint(points[start-1],source.points[start],points[start],points[start+1])??points[start]
    points[end]=joint(points[end+1],source.points[end],points[end],points[end-1])??points[end]
    const extras=source.extras.map(p=>{
      const index=nearestSpan(source.points,p,false).edge
      return index>=start&&index<end?translate(p):p
    })
    return {...source,points,extras,suggested:false}
  }
  function pull(edge:number,p:Stake,first:boolean){
    // Every pointer move uses the same starting shape. Undo removes the
    // whole gesture, including a newly added side, in one step.
    const source=first?draft:history.at(-1)
    if(!source)return
    const mode=action(edge,source)
    if(!mode)return
    if(first)remember()
    draft=change(source,edge,Math.max(2.5,axis(edge).depth(p)),mode)
    refresh()
  }
  // Give a crowded return more room. Either widen the whole yard on that
  // end, or step back in after passing the first row of houses.
  function widen(plan:Draft,start:boolean,stepped:boolean,depth:number){
    const {points,sides}=plan
    const i=start?0:-1
    const {tangent,l,normal}=axis(sides!.at(i)!.edge)
    const tie=points.at(i)!
    const elbow=offset(tie,tangent,(start?-1:1)*Math.max(3,l*.4))
    const reach=stepped?Math.round(depth*.6):depth
    const extra=[elbow,offset(elbow,normal,reach)]
    if(stepped)extra.push(offset(tie,normal,reach))
    const replace=stepped?0:1
    points.splice(start?1:points.length-1-replace,replace,...(start?extra:extra.reverse()))
    if(start)for(const side of sides!){
      side.start+=extra.length-replace
      side.end+=extra.length-replace
    }
  }
  function suggest(edge:number){
    const mode=action(edge,draft)
    if(!mode)return
    // Most alternatives in a crowded town run straight into a building.
    // Skip them before tracing terrain and finding road gates.
    const lots=sim.buildings.filter(b=>b.kind!=='wall'&&b.kind!=='gatehouse')
      .map(b=>({b,size:footprint(b.kind,b.turns)}))
    function accept(next:Draft){
      const line={points:next.points,gates:[],timber:0,gold:0,work:0}
      if(lots.some(({b,size})=>hitsChain(line,b,size)))return false
      if(surveyExtension(sim.scenario,sim.buildings,next.points,next.extras,sim.streets.lines).error)return false
      remember()
      draft=next
      draft.suggested=mode==='first'
      refresh()
      return true
    }
    const depths=[7,10,13,5,16,4,20,3,12,23]
    if(mode==='first'){
      // Prefer the whole side, then try recessed joins in a crowded town.
      for(const [a,b] of [[0,1],[.2,.8],[0,.6],[.4,1],[0,.4],[.6,1],[.35,.65],[.15,.55],[.45,.85]]){
        for(const d of depths)if(accept(stretch(edge,d,a,b)))return
      }
    }else{
      const handle=handles().find(h=>h.edge===edge)!
      const current=axis(edge).depth(handle.mid)
      const order=(d:number)=>d>current+.5?d:d+30
      const options=mode!=='adjust'?depths:[...depths].sort((a,b)=>order(a)-order(b))
      for(const d of options){
        if(mode==='adjust'&&Math.abs(d-current)<.5)continue
        if(accept(change(draft,edge,d,mode)))return
      }
      if(mode==='adjust')return 'Drag this arrow to adjust the wall.'
      // A partial first suggestion can end against a house. For two
      // automatic sides only, refit the bend and try stepping around the
      // outside of the old corner. Never discard a hand-drawn choice.
      if(draft.suggested&&draft.sides?.length===1&&!draft.extras.length){
        const other=draft.sides[0].edge
        const [first,last]=mode==='before'?[edge,other]:[other,edge]
        for(const fit of [undefined,{start:true},{start:false},{start:true,stepped:true},{start:false,stepped:true}]){
          for(const d of depths)for(const e of depths){
            const reach=fit?.start?d:e
            if(fit?.stepped&&reach<8)continue
            const proposal=joinSides(stretch(first,d),stretch(last,e))
            if(fit)widen(proposal,fit.start,!!fit.stepped,reach)
            if(accept(proposal))return
          }
        }
        // Where a river, house or earlier wall rules out a return at the
        // far end, try a shorter courtyard around the same shared corner.
        const shallow=[7,10,5,4,3,13]
        for(const keep of [.8,.65,.35,.2]){
          for(const [a,b] of [[0,keep],[1-keep,1],[1-keep,keep]]){
            if(axis(first).l*(1-a)<2.4||axis(last).l*b<2.4)continue
            for(const d of shallow)for(const e of shallow){
              if(accept(joinSides(stretch(first,d,a,1),stretch(last,e,0,b))))return
            }
          }
        }
      }
    }
    // Keep a blocked draft editable. Another side or corner can clear the
    // obstruction, and the same survey remains authoritative on confirm.
    const {a,normal}=axis(edge)
    pull(edge,offset(a,normal,7),true)
    draft.suggested=mode==='first'
  }
  return {feedback,handles,get canAddSide(){return handles().some(h=>h.mode!=='adjust')},rims,bankAt,sameRim,rimAt,cliffPlan:()=>applyPreset(cliffPreset()),riverPlan:()=>applyPreset(riverYard()),
    get hasRiverPlan(){return !!riverYard()},get hasCliffPlan(){return !!cliffPreset()},reset,undo,yard,close,click,move,snap,confirm,lock,pull,suggest,
    get base(){return base},
    toggleGates(){if(draft.closed)gates=!gates},
    get canUndo(){return history.length>0},get gates(){return gates},get revision(){return revision},
    get draft(){return draft},get result(){return result},get residents(){return residents}}
}
export type Survey=ReturnType<typeof createSurvey>
