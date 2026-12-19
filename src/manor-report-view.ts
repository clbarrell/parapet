import {footprint,type Point,type Building} from './manor-sim.ts'
import type {Briefing} from './manor-report.ts'

type Screen=(p:Point,lift?:number)=>{x:number,y:number}
type Pen=CanvasRenderingContext2D

// Outline the actual footprint at ground level, including rotated fields.
// One short pair of chevrons indicates a bearing, never an exact enemy path.
export function highlightSite(pen:Pen,screen:Screen,site:Building,colour:string,active:boolean){
  const size=footprint(site.kind,site.turns)
  pen.save()
  pen.beginPath()
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const q=screen({x:site.x+u*size.x,z:site.z+v*size.z},.13)
    pen.lineTo(q.x,q.y)
  }
  pen.closePath()
  pen.lineJoin='round'
  pen.fillStyle=colour+(active?'22':'12')
  pen.fill()
  pen.strokeStyle='#281513ac'
  pen.lineWidth=active?5:3
  pen.stroke()
  pen.lineWidth=active?2.5:1.6
  pen.strokeStyle=colour
  pen.stroke()
  pen.restore()
}

export function drawBriefing(pen:Pen,screen:Screen,report:Briefing){
  const {plan}=report
  if(!plan)return
  const {site,approach,crossing}=plan.target
  for(const b of report.sites)highlightSite(pen,screen,b,b===site?'#ffe399':'#ffa579',b===site)
  const end=screen(crossing??site,crossing?2.85:.18)
  const start=screen(approach,crossing?2.85:.18)
  const angle=Math.atan2(end.y-start.y,end.x-start.x)
  const size=footprint(site.kind,site.turns)
  // Bring the arrow right up to the edge, leaving people on the plot visible.
  const dx=approach.x-site.x,dz=approach.z-site.z
  const scale=Math.max(1,Math.abs(dx)/size.x,Math.abs(dz)/size.z)
  const mark=crossing?end:screen({x:site.x+dx/scale,z:site.z+dz/scale},.25)
  pen.save()
  pen.translate(mark.x,mark.y)
  pen.rotate(angle)
  pen.shadowColor='#39191495';pen.shadowBlur=3
  pen.lineJoin='round'
  for(const step of [37,23]){
    pen.beginPath()
    pen.moveTo(-step,0)
    pen.lineTo(-step-12,10)
    pen.lineTo(-step-8,0)
    pen.lineTo(-step-12,-10)
    pen.closePath()
    pen.strokeStyle='#49281a'
    pen.lineWidth=4
    pen.stroke()
    pen.fillStyle='#b34227'
    pen.fill()
    pen.lineWidth=1.5
    pen.strokeStyle='#ffebaf'
    pen.stroke()
  }
  pen.restore()
  pen.save()
  pen.setLineDash([5,2])
  for(const {at} of plan.posts){
    const p=screen(at,.15)
    pen.beginPath()
    pen.ellipse(p.x,p.y,7,5,0,0,Math.PI*2)
    pen.lineWidth=4;pen.strokeStyle='#163d45e6';pen.stroke()
    pen.lineWidth=2;pen.strokeStyle='#bff3ee';pen.stroke()
  }
  pen.restore()
  const at=screen(site,site.kind==='farm'?1.4:site.kind==='keep'?8:3.1)
  const x=Math.round(at.x),y=Math.round(at.y)-16
  pen.save()
  pen.font='bold 14px Georgia, serif'
  const text=plan.title+'  ·  '+plan.target.count
  const w=Math.ceil(pen.measureText(text).width/2)+11
  pen.translate(x,y)
  pen.beginPath()
  pen.moveTo(-w,-12);pen.lineTo(w,-12);pen.lineTo(w,12)
  pen.lineTo(6,12);pen.lineTo(0,18);pen.lineTo(-6,12);pen.lineTo(-w,12);pen.closePath()
  pen.strokeStyle='#301e15';pen.lineWidth=4;pen.stroke()
  pen.fillStyle='#682c20';pen.fill()
  pen.strokeStyle='#e9bd6e';pen.lineWidth=1;pen.stroke()
  pen.fillStyle='#fff0c8';pen.textAlign='center';pen.fillText(text,0,5)
  pen.restore()
}
