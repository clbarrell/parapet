import * as T from 'three'
import {towerPreview} from './manor-palisade.ts'
import {baseYard} from './manor-extension.ts'
import type {Manor,Point} from './manor-sim.ts'

export type TowerTarget={index?:number;part:string}
type Screen=(p:Point,lift?:number)=>{x:number;y:number}

export function towerTool(sim:Manor,scene:T.Scene,screen:Screen,height:(x:number,z:number)=>number){
  let ghost:T.Group|undefined
  function span({index,part}:TowerTarget){
    const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1)!
    const line=index===undefined?baseYard(wall):wall.dividers![index]
    const edge=Number(part.slice(5))
    const a=line.points[edge],b=line.points[(edge+1)%line.points.length]
    const lift=line.stoneEdges?.includes(edge)?3.5:2.15
    const length=Math.hypot(b.x-a.x,b.z-a.z)
    const at=(t:number)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})
    return {a,b,lift,length,at}
  }
  // Project the wall walk itself. Ground picking would put the cursor behind
  // a high wall, especially when looking down the length of the curtain.
  function pick(target:TowerTarget,x:number,y:number){
    const {at,length,lift}=span(target)
    const steps=Math.ceil(length)
    let t=0,best=Infinity,prev=screen(at(0),lift)
    for(let i=1;i<=steps;i++){
      const next=screen(at(i/steps),lift)
      const dx=next.x-prev.x,dy=next.y-prev.y
      const f=T.MathUtils.clamp(((x-prev.x)*dx+(y-prev.y)*dy)/(dx*dx+dy*dy||1),0,1)
      const d=Math.hypot(prev.x+dx*f-x,prev.y+dy*f-y)
      if(d<best){best=d;t=(i-1+f)/steps}
      prev=next
    }
    if(best>Math.max(34,Math.abs(screen(at(t)).y-screen(at(t),lift).y)))return
    if(t*length<1.85)t=0
    else if((1-t)*length<1.85)t=1
    const site=at(t)
    const blocked=sim.masonryQuote(target.index,target.part,'tower',site).error
    return {site,blocked,corner:t===0||t===1}
  }
  function preview(target?:TowerTarget,hover?:Point){
    if(ghost)ghost.visible=false
    if(!target||!hover)return
    const result=pick(target,hover.x,hover.z)
    if(!result)return
    if(!ghost){
      ghost=towerPreview()
      scene.add(ghost)
      ghost.traverse(mesh=>{
        if(!(mesh instanceof T.Mesh))return
        mesh.material.transparent=true
        mesh.material.opacity=.68
        mesh.material.depthWrite=false
      })
    }
    const {site,blocked}=result
    ghost.visible=true
    ghost.position.set(site.x,height(site.x,site.z),site.z)
    ghost.traverse(mesh=>{
      if(mesh instanceof T.Mesh){
        mesh.material.color.setHex(blocked?0xff5747:0x86ffab)
        mesh.material.emissive.setHex(blocked?0x8a2420:0x237052)
      }
    })
    return {...result,size:{x:1.8,z:1.8},kind:'wall' as const}
  }
  function draw(pen:CanvasRenderingContext2D,target:TowerTarget,placement:ReturnType<typeof preview>,label:(p:Point,text:string,color:string)=>void){
    const {a,b,lift,length,at}=span(target)
    pen.save()
    pen.strokeStyle='#ffdc80'
    pen.lineWidth=3
    pen.shadowColor='#241908'
    pen.shadowBlur=4
    pen.beginPath()
    for(let i=0;i<=Math.ceil(length);i++){
      const p=screen(at(i/Math.ceil(length)),lift)
      pen.lineTo(p.x,p.y)
    }
    pen.stroke()
    for(const joint of [a,b]){
      const p=screen(joint,lift)
      pen.fillStyle=sim.masonryQuote(target.index,target.part,'tower',joint).error?'#a0372c':'#26503d'
      pen.beginPath()
      pen.arc(p.x,p.y,8,0,Math.PI*2)
      pen.fill()
      pen.stroke()
    }
    pen.restore()
    if(placement){
      const p=screen(placement.site,6.9)
      label({x:p.x,z:Math.max(65,p.y-14)},placement.blocked??(placement.corner?'Corner tower':'Wall tower'),placement.blocked?'#ffae92':'#b2ffd4')
    }
  }
  return {pick,preview,draw}
}
