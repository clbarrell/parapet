import {scoutLabels} from './manor-rider.ts'
import type {Person,Point} from './manor-sim.ts'
import * as T from 'three'
import {footprint,type Building} from './manor-sim.ts'
import type {archeryRig} from './manor-archery.ts'
import {sampleSwordTip,swordTip,swordContact} from './manor-sword.ts'
import {bullseyeY,targetZ} from './manor-range.ts'
import type {WorkshopTools} from './manor-workshop-tools.ts'

type Actor={model:T.Group,bow?:ReturnType<typeof archeryRig>,practiceStart:number}
const mint='#73ffdb',gold='#ffce73',rose='#ff826a',sky='#9adfff'
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const fmt=(n:number)=>n.toFixed(3)
export function shotTarget(building:T.Group,tools:WorkshopTools){
  return building.localToWorld(vec(tools.values.aimX,bullseyeY+tools.values.aimY,targetZ))
}

// Project the final posed joints into the existing overlay, including when
// paused. No helper objects participate in picking, lighting or shadow passes.
export function inspect(pen:CanvasRenderingContext2D,camera:T.Camera,tools:WorkshopTools,
    target:Building,building:T.Group,actor:Actor|undefined,time:number,route:Point[],person:Person|undefined,height:(x:number,z:number)=>number){
  pen.clearRect(0,0,innerWidth,innerHeight)
  const {flags,values}=tools
  const info:Record<string,string>={}
  const size=footprint(target.kind,target.turns)
  info['Plot']=(size.x*2)+' × '+(size.z*2)
  const project=(p:T.Vector3)=>{
    const v=p.clone().project(camera)
    return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2] as const
  }
  function line(points:T.Vector3[],color:string,dashed=false){
    pen.beginPath()
    for(const p of points)pen.lineTo(...project(p))
    pen.setLineDash(dashed?[5,4]:[])
    pen.lineWidth=4;pen.strokeStyle='#18140ec9';pen.stroke()
    pen.lineWidth=1.8;pen.strokeStyle=color;pen.stroke()
    pen.setLineDash([])
  }
  function dot(p:T.Vector3,color:string,r=3){
    pen.beginPath()
    pen.arc(...project(p),r,0,2*Math.PI)
    pen.fillStyle=color;pen.fill()
    pen.lineWidth=1.5;pen.strokeStyle='#1c1814';pen.stroke()
  }
  function chain(points:T.Vector3[],color:string){
    line(points,color)
    points.forEach(p=>dot(p,color))
  }
  function rect(x:number,y:number,z:number,w:number,d:number){
    return [vec(x-w,y,z-d),vec(x+w,y,z-d),vec(x+w,y,z+d),vec(x-w,y,z+d)]
  }
  if(flags['Plot boundary']){
    const p=rect(target.x,building.userData.bounds.min.y,target.z,size.x,size.z)
    line([...p,p[0]],gold,true)
  }
  if(flags['Model bounds']){
    const bounds=new T.Box3().setFromObject(building)
    const c=bounds.getCenter(vec()),s=bounds.getSize(vec())
    const low=rect(c.x,bounds.min.y,c.z,s.x/2,s.z/2)
    const high=rect(c.x,bounds.max.y,c.z,s.x/2,s.z/2)
    line([...low,low[0]],sky);line([...high,high[0]],sky)
    low.forEach((p,i)=>line([p,high[i]],sky))
    info['Model W × H × D']=[s.x,s.y,s.z].map(v=>v.toFixed(2)).join(' × ')
  }
  if(!actor){tools.report(info);return}
  const {model,bow,practiceStart}=actor
  const world=(v:T.Vector3)=>v.clone().applyMatrix4(model.matrixWorld)
  const local=(joint:T.Group,x:number,y:number,z:number)=>vec(x,y,z).sub(joint.position).applyMatrix4(joint.matrixWorld)
  const elapsed=time-practiceStart
  const active=practiceStart>=0
  const {head,legs,rightArm,leftArm}=model.userData
  info['Phase']=active?(elapsed%(bow?2:1.6)).toFixed(2)+' s':'Walking'
  for(const [i,leg] of legs.entries()){
    // The first instance of each articulated leg is the boot.
    const boot=leg.children[0] as T.InstancedMesh
    const matrix=new T.Matrix4()
    boot.getMatrixAt(0,matrix)
    const foot=vec().setFromMatrixPosition(matrix).applyMatrix4(boot.matrixWorld)
    foot.y-=.084*model.scale.y
    const hip=vec(i ? .093 : -.093,0,-.037).applyMatrix4(leg.matrixWorld)
    if(flags.Joints){
      chain([hip,vec(i ? .119 : -.119,-.312,matrix.elements[14]-.05).applyMatrix4(leg.matrixWorld),foot],sky)
      line([hip,vec().setFromMatrixPosition(head.matrixWorld)],sky)
    }
    if(flags['Foot placement']){
      const ground=foot.clone()
      ground.y=active?building.position.y+(bow ? .04 : .044)*building.scale.y:model.position.y
      const gap=foot.y-ground.y
      info[i?'Left sole gap':'Right sole gap']=fmt(gap)
      const color=Math.abs(gap)>.06?rose:mint
      line([foot,ground],color)
      dot(ground,color,5);dot(foot,gold,2)
    }
  }
  if(target.kind==='stable'){
    const stage=person?.scoutStage
    info['Phase']=person?.observeUntil?'Observing camp':stage?scoutLabels[stage]:person?.mountProgress!==undefined?'Mounting':person?.mounted?'Trotting':'On foot'
    if(person?.mountProgress!==undefined){
      const fraction=stage==='dismount'?1-person.mountProgress:person.mountProgress
      info['Phase']+=' '+Math.round(fraction*100)+'%'
    }
    if(flags['Riding line'])line(route.map(p=>vec(p.x,height(p.x,p.z)+.05,p.z)),mint,true)
    tools.report(info)
    return
  }
  if(bow){
    if(flags.Joints){
      chain([bow.leadShoulder,bow.leadElbow,bow.grip].map(world),mint)
      chain([bow.drawShoulder,bow.drawElbow,bow.drawHand].map(world),gold)
    }
    const handGap=world(bow.nock).distanceTo(world(bow.drawHand))
    info['Hand to string']=fmt(handGap)
    const reach=bow.leadShoulder.distanceTo(bow.grip)
    info['Bow arm reach']=fmt(reach*model.scale.y)+(reach>.664?' · stretched':'')
    if(active){
      const start=world(bow.releasePoint),end=shotTarget(building,tools)
      const point=(t:number)=>{
        const p=start.clone().lerp(end,t)
        p.y+=4*values.arc*t*(1-t)
        return p
      }
      if(flags['Weapon path']){
        line(Array.from({length:33},(_,i)=>point(i/32)),gold,true)
        const age=elapsed%2-values.releaseAt
        if(age>=0)dot(point(Math.min(1,age/values.flight)),gold,4)
        else if(elapsed%2>=.48)chain([world(bow.nock),world(bow.tip)],mint)
      }
      const centre=building.localToWorld(vec(0,bullseyeY,targetZ))
      const hit=Math.hypot(values.aimX,values.aimY)<=1
      info['Aim error']=fmt(end.distanceTo(centre))+(hit?' · hit':' · miss')
      if(flags.Contact){
        dot(centre,mint,7);dot(end,hit?gold:rose,4)
        line([world(bow.nock),world(bow.drawHand)],gold)
        dot(world(bow.nock),mint);dot(world(bow.drawHand),gold)
      }
    }
  }else{
    if(flags.Joints)for(const [arm,x,y,z] of [[leftArm,-.325,.77,.203],[rightArm,.361,.813,.123]] as const){
      chain([vec().setFromMatrixPosition(arm.matrixWorld),local(arm,x*.87,(y+.91)/2-.045,-.005),local(arm,x,y,z)],x>0?gold:mint)
    }
    if(active){
      const dummy=building.userData.dummies[1] as T.Group
      const tip=swordTip(model,vec()),gap=swordContact(tip,dummy)
      info['Tip to padding']=fmt(gap)+(gap<=0?' · inside':' · clear')
      if(flags['Weapon path']){
        line(Array.from({length:49},(_,i)=>sampleSwordTip(model,i/30,tools.sword,vec())),gold,true)
        chain([local(rightArm,.361,.813,.123),tip],gold)
      }
      if(flags.Contact){
        const color=gap<=0?mint:rose
        for(const y of [.425,1.295]){
          line(Array.from({length:25},(_,i)=>dummy.localToWorld(vec(.33*Math.sin(i*Math.PI/12),y,.33*Math.cos(i*Math.PI/12)))),color,true)
        }
        dot(tip,color,5)
      }
    }
  }
  tools.report(info)
}
