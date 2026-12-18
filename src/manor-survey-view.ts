import * as T from 'three'
import {palisade,palisadeReverse,yardWash} from './manor-palisade.ts'
import {nearestSpan,type Survey} from './manor-survey.ts'
import type {Stake} from './manor-enclosure.ts'

export function disposePalisade(group:T.Group){
  group.removeFromParent()
  group.traverse(part=>{
    if(part instanceof T.InstancedMesh)part.dispose()
    if(part instanceof T.Mesh){
      part.geometry.dispose()
      part.material.dispose()
    }
  })
}

function caption(pen:CanvasRenderingContext2D,x:number,y:number,text:string){
  pen.font='13px Georgia, serif'
  const width=pen.measureText(text).width+18
  x=Math.max(width/2+3,Math.min(innerWidth-width/2-3,x))
  pen.fillStyle='#302216ed'
  pen.strokeStyle='#f6d085'
  pen.lineWidth=1
  pen.fillRect(x-width/2,y-11,width,22)
  pen.strokeRect(x-width/2,y-11,width,22)
  pen.fillStyle='#ffe4a0'
  pen.textAlign='center'
  pen.fillText(text,x,y+4)
}
export function innerLine(pen:CanvasRenderingContext2D,points:Stake[],
  screen:(p:Stake,lift?:number)=>{x:number;y:number},name:string,removing=false){
  pen.save()
  pen.beginPath()
  let longest=0,at=screen(points[0])
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z)
    const steps=Math.ceil(length)*2
    for(let k=0;k<=steps;k++){
      const q=screen({x:a.x+(b.x-a.x)*k/steps,z:a.z+(b.z-a.z)*k/steps},2.5)
      pen.lineTo(q.x,q.y)
      if(k===steps/2&&length>longest){at=q;longest=length}
    }
  }
  pen.lineWidth=5
  pen.strokeStyle='#462813ae'
  pen.stroke()
  pen.lineWidth=3
  pen.strokeStyle=removing?'#ff7153':'#ffcb55'
  if(removing){pen.lineWidth=5;pen.setLineDash([10,4])}
  pen.stroke()
  pen.setLineDash([])
  caption(pen,at.x,at.y-22,name)
  pen.restore()
}

export function surveyView(scene:T.Scene,editor:Survey,height:(x:number,z:number)=>number,
  screen:(p:Stake,lift?:number)=>{x:number;y:number},ground:(x:number,y:number)=>Stake){
  let ghost:T.Group|undefined,revision=-1
  function sync(active:boolean){
    if(active && revision===editor.revision)return
    if(ghost)disposePalisade(ghost)
    ghost=undefined
    revision=active?editor.revision:-1
    if(!active || !editor.draft.points.length)return
    const {plan,extension}=editor.result
    const feedback=editor.feedback()
    const preview={...plan,gates:feedback.gates}
    ghost=palisade(preview,height,true,editor.draft.closed&&!editor.base,feedback.obstructed,
      extension?palisadeReverse(extension.outer):undefined)
    if(extension){
      const yard=[...plan.points,...extension.divider.points.slice(1,-1).reverse()]
      ghost.add(yardWash(yard,height,0xd9ef6b))
    }
    scene.add(ghost)
  }
  function cornerAt(x:number,y:number){
    let best=-1,radius=13
    editor.draft.points.forEach((p,i)=>{
      const pt=screen(p),cap=screen(p,2.83)
      const d=Math.min(Math.hypot(pt.x-x,pt.y-y),Math.hypot(cap.x-x,cap.y-y))
      if(d<radius){best=i;radius=d}
    })
    return best
  }
  function pick(x:number,y:number){
    const raw=ground(x,y)
    const starting=editor.base && !editor.draft.closed
    // A steep face can hide its lip from the ground picker. Measure a
    // small screen-space margin along the blue guide in either direction.
    if(!editor.draft.closed)for(const rim of editor.rims){
      let best=12,spot:Stake|undefined
      for(let i=1;i<rim.length;i++){
        const a=rim[i-1],b=rim[i]
        const left=screen(a,.1),right=screen(b,.1)
        const dx=right.x-left.x,dy=right.y-left.y
        const t=Math.min(1,Math.max(0,((x-left.x)*dx+(y-left.y)*dy)/(dx*dx+dy*dy||1)))
        const d=Math.hypot(left.x+t*dx-x,left.y+t*dy-y)
        if(d<best){best=d;spot={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z)}}
      }
      if(spot)return spot
    }
    if(!editor.draft.closed&&!starting)return raw
    // A player may click the illustrated gate or the tops of the logs.
    for(const g of editor.result.plan.gates){
      const at=screen(g,3.5)
      if(Math.hypot(at.x-x,at.y-y)<11)return g
    }
    const points=starting?editor.base!.points:editor.draft.points
    const loop=starting||!editor.base&&!editor.result.plan.natural?.includes(editor.result.plan.points.length-1)
    let best=nearestSpan(points,raw,loop)
    if(best.distance>.4){
      const lift=screen(raw).y-screen(raw,2.2).y
      for(const step of [.5,1]){
        const hit=nearestSpan(points,ground(x,y+lift*step),loop)
        if(hit.distance<best.distance)best=hit
      }
    }
    return best.distance<1?best.at:raw
  }
  function handles(){
    if(!editor.base)return []
    const sign=palisadeReverse(editor.base)?1:-1
    return editor.handles().map(h=>{
      const {mid,edge}=h
      const p=editor.base!.points,a=p[edge],b=p[(edge+1)%p.length]
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)
      const foot=screen(mid),tip=screen({x:mid.x+sign*dz/length,z:mid.z-sign*dx/length})
      const angle=Math.atan2(tip.y-foot.y,tip.x-foot.x)
      // Keep handles beyond the visible silhouette, including a gate on
      // the same midpoint. The drag uses the ground point, not this lift.
      const at=screen(mid,1.6*(1-Math.sin(angle)))
      return {...h,x:at.x+Math.cos(angle)*24,y:at.y+Math.sin(angle)*24,angle}
    })
  }
  function handleAt(x:number,y:number){
    return handles().find(h=>Math.hypot(h.x-x,h.y-y)<15)
  }
  function draw(pen:CanvasRenderingContext2D,hover:Stake|undefined,free:boolean){
    const {points,closed}=editor.draft
    const {plan,error,errorAt}=editor.result
    const corner=hover?cornerAt(hover.x,hover.z):-1
    const gold='#ffe4a1',red='#ff644d',green='#91ff9f'
    pen.save()
    function dot(p:Stake,r:number,color:string){
      const q=screen(p)
      pen.beginPath()
      pen.arc(q.x,q.y,r,0,Math.PI*2)
      pen.fillStyle='#35251d'
      pen.fill()
      pen.strokeStyle=color
      pen.lineWidth=2
      pen.stroke()
      pen.fillStyle=color
      pen.beginPath()
      pen.arc(q.x,q.y,r*.4,0,Math.PI*2)
      pen.fill()
    }
    function cord(a:Stake,b:Stake,dashed:boolean,color=gold,lift=.1){
      pen.beginPath()
      const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z))+1
      for(let i=0;i<=n;i++){
        const pt=screen({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n},lift)
        pen.lineTo(pt.x,pt.y)
      }
      pen.setLineDash(dashed?[6,5]:[])
      const guide=color===green||color===red
      if(color===blue||guide){
        pen.strokeStyle='#092632c9'
        pen.lineWidth=5
        pen.stroke()
      }
      pen.lineWidth=color===blue||guide?3:2
      pen.strokeStyle=dashed?'#ffe8b5c9':color
      pen.stroke()
      pen.setLineDash([])
    }
    const blue='#79e8ff'
    const base=editor.base
    if(!closed){
      for(const rim of editor.rims){
        for(let i=1;i<rim.length;i++)cord(rim[i-1],rim[i],false,blue)
        dot(rim[0],5,blue)
        dot(rim[rim.length-1],5,blue)
      }
    }else for(const i of plan.natural??[]){
      cord(plan.points[i],plan.points[(i+1)%plan.points.length],false,blue)
    }
    const arrows=handles()
    const handle=hover&&arrows.find(h=>Math.hypot(h.x-hover.x,h.y-hover.z)<15)
    if(base&&(!closed||error)){
      for(const [i,a] of base.points.entries()){
        if(base.natural?.includes(i))continue
        cord(a,base.points[(i+1)%base.points.length],false,'#ffe69b',2.34)
        dot(a,5,gold)
      }
    }
    const divider=editor.result.extension?.divider
    if(divider){
      innerLine(pen,divider.points,screen,'Kept as inner wall')
    }
    if(handle&&handle.mode!=='adjust')cord(handle.start,handle.end,false,'#fff0ad',2.4)
    let marks=editor.feedback()
    if(hover && !closed && !handle){
      const at=pick(hover.x,hover.z)
      const hit=base&&nearestSpan(base.points,at)
      const cursor=corner>=0?points[corner]:hit&&hit.distance<1.25?hit.at:editor.snap(at,-1,free)
      const rim=corner<0&&editor.rimAt(cursor,.02)
      if(points.length&&corner<0&&!(rim&&editor.sameRim(points[points.length-1],cursor)))marks=editor.feedback(cursor)
      if(!base&&corner===0&&points.length>=3)marks=editor.feedback(cursor)
      const finish=!base&&points.length>=2&&rim&&editor.sameRim(points[0],cursor)
      if(!base&&points.length>=2&&corner!==0&&!finish)cord(cursor,points[0],true)
      if(rim&&(!hit||hit.distance>=1.25)){
        const at=screen(rim)
        dot(rim,9,blue)
        caption(pen,at.x,at.y-30,finish?'Finish here':editor.bankAt(cursor)?'Riverbank':'Cliff edge')
      }else if(corner<0)dot(cursor,hit&&hit.distance<1.25?9:5,hit&&hit.distance<1.25?green:gold)
    }else if(hover && closed && corner<0&&!handle){
      const hit=nearestSpan(points,pick(hover.x,hover.z),!base)
      if(hit.distance<1.45&&!editor.rimAt(hit.at,.02)&&!marks.obstructed(hit.at.x,hit.at.z))dot(hit.at,editor.gates?10:5,green)
    }
    // Trace the footprint over roofs and foliage even when the 3D preview
    // is occluded. Crosses mark obstructions independently of colour.
    for(const r of marks.runs)cord(r.a,r.b,false,r.reason?red:green,.15)
    for(const [i,p] of points.entries()){
      const first=!closed&&i===0
      dot(p,i===corner?10:first?8:6,editor.rimAt(p,.02)?blue:marks.obstructed(p.x,p.z)?red:first?green:gold)
    }
    for(const g of marks.gates){
      const at=screen(g,3.5)
      pen.fillStyle='#35251d'
      pen.strokeStyle=marks.obstructed(g.x,g.z)?red:gold
      pen.lineWidth=1.5
      pen.beginPath()
      pen.arc(at.x,at.y,9,0,Math.PI*2)
      pen.fill()
      pen.stroke()
      pen.beginPath()
      pen.moveTo(at.x-4,at.y+4)
      pen.lineTo(at.x-4,at.y-3)
      pen.lineTo(at.x+4,at.y-3)
      pen.lineTo(at.x+4,at.y+4)
      pen.stroke()
    }
    let tooltip:{x:number,y:number,text:string}|undefined
    const pins:{x:number,y:number}[]=[]
    for(const {a,b,reason} of marks.blocked){
      const at=screen({x:(a.x+b.x)/2,z:(a.z+b.z)/2},1.35)
      if(hover){
        for(const lift of [.15,1.35,2.55]){
          const left=screen(a,lift),right=screen(b,lift)
          const dx=right.x-left.x,dy=right.y-left.y
          const t=Math.max(0,Math.min(1,((hover.x-left.x)*dx+(hover.z-left.y)*dy)/(dx*dx+dy*dy||1)))
          if(Math.hypot(left.x+t*dx-hover.x,left.y+t*dy-hover.z)<13){
            tooltip={...at,text:reason!}
            break
          }
        }
      }
      if(pins.some(p=>Math.hypot(p.x-at.x,p.y-at.y)<19))continue
      pins.push(at)
      pen.beginPath()
      pen.arc(at.x,at.y,9,0,Math.PI*2)
      pen.fillStyle='#79251b'
      pen.fill()
      pen.lineWidth=1.5
      pen.strokeStyle='#ffad85'
      pen.stroke()
      pen.beginPath()
      pen.moveTo(at.x-3.5,at.y-3.5);pen.lineTo(at.x+3.5,at.y+3.5)
      pen.moveTo(at.x-3.5,at.y+3.5);pen.lineTo(at.x+3.5,at.y-3.5)
      pen.strokeStyle='#fff2d4'
      pen.lineWidth=2
      pen.stroke()
    }
    if(closed&&error&&errorAt&&!pins.length)dot(errorAt,15,red)
    for(const h of arrows){
      const adjust=h.mode==='adjust'
      pen.save()
      pen.translate(h.x,h.y)
      pen.rotate(h.angle)
      pen.fillStyle=h===handle?(adjust?'#23533a':'#8b6128'):'#282219'
      pen.strokeStyle=adjust?green:gold
      pen.lineWidth=1.8
      pen.beginPath()
      pen.arc(0,0,h===handle?14:12,0,Math.PI*2)
      pen.fill();pen.stroke()
      pen.beginPath()
      pen.moveTo(-6,0);pen.lineTo(6,0);pen.lineTo(1,-5)
      pen.moveTo(6,0);pen.lineTo(1,5)
      if(adjust){pen.moveTo(-1,-5);pen.lineTo(-6,0);pen.lineTo(-1,5)}
      pen.stroke()
      pen.restore()
    }
    if(handle)caption(pen,handle.x,handle.y-32,handle.mode==='adjust'?'Drag to resize · Click for another fit':
      handle.mode==='first'?'Click for a plan · Drag to extend':'Add this side · Click or drag')
    else if(tooltip)caption(pen,tooltip.x,Math.max(14,tooltip.y-27),tooltip.text)
    pen.restore()
  }
  return {sync,cornerAt,pick,draw,handleAt}
}
