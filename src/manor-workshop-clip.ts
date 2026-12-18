import {reliefDrill} from './manor-drill.ts'
import {raiderGait} from './manor-raider.ts'
import {mountSeconds} from './manor-riding.ts'
import {createManor,localPoint,projects,type BuildingKind,type Manor,type Person} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {personScale} from './manor-scale.ts'

export type WorkshopModel=BuildingKind|'scout'|'assault'|'melee'|'townhouse'
export const models=[{id:'hall',name:'Great hall'},{id:'store',name:'Storehouse'},
  ...Object.entries(projects).map(([id,p])=>({id,name:p.name})),{id:'scout',name:'Scout patrol'},
  {id:'townhouse',name:'Townhouse'},
  {id:'assault',name:'Gate assault'},{id:'melee',name:'Guard skirmish'}]

export const fps=30
export function recordClip(model:WorkshopModel,env:string){
  const scout=model==='scout'
  const assault=model==='assault'
  const melee=model==='melee'
  const id=model==='townhouse'?'cottage':scout?'stable':assault||melee?'wall':model
  const isolated=env==='isolated'
  const role=id==='range'?'archer':id==='yard'?'arms':id==='stable'?'mounted':undefined
  const stage=id==='keep' || env==='castle'&&id!=='hall'?'castle':
    id==='gatehouse'||id==='wall'||id==='watch'?'stronghold':'village'
  const game=assault||melee?reliefDrill().sim:createManor(makeScenario(16,{stage,estate:id==='dock'?'crossing':'woodland',
    landscape:'crossroads',threat:'quiet',water:id==='dock'?'east':'dry',tutorial:false}))
  if(assault)game.enemies.splice(5)
  // The same positions and attack orders are replayed by the ordinary raid AI.
  const field={x:-4,z:29}
  const line=melee?game.people.filter(p=>p.job==='guard').slice(0,3):[]
  if(melee){
    game.enemies.splice(3)
    for(const [i,p] of line.entries()){
      const e=game.enemies[i]
      p.x=field.x+(i-1)*2;p.z=field.z-3.4+.34*i
      e.x=p.x+[.38,-.38,.47][i];e.z=field.z+[2.41,1.95,1.03][i]
      const reason=game.order([p.id],'attack',e)
      if(reason)throw Error(reason)
    }
  }
  const startTime=game.time
  const lots=game.buildings
  let target=lots.find(b=>b.kind===id)
  if(!target){
    if(id==='hall'||id==='store')throw Error('Missing manor centre')
    const site=game.nextSite(id)
    if(!site)throw Error('No workshop site for '+id)
    target={...site,kind:id,id:'study-'+id,hp:100,progress:1,repairing:false}
    lots.push(target)
  }
  if(model==='townhouse'){
    target.upper=true
    target.paved=true
  }
  // Put the schools on matching plots for a consistent scale reference.
  const trainee=game.people.find(p=>p.job==='guard')!
  if(role){
    Object.assign(target,env==='castle'?{x:-15,z:-9}:{x:14,z:24},{turns:0})
    for(const p of game.people)if(p.job==='guard')game.specialise(p.id,'guard')
    if(!scout)game.specialise(trainee.id,role)
    Object.assign(trainee,localPoint(target,id==='stable'?-1.7:0,4.35))
    // Start riders on foot. Other schools resume near the end of a session to show departure.
    trainee.practice[role]=id==='stable'?0:.6-4/150
    if(scout){
      const reason=game.order([trainee.id],'scout')
      if(reason)throw Error(reason)
    }
  }
  // Record the end of the actual fight or scout trip, with room to see the return.
  let duration=melee?12:assault?14:scout?60:id==='stable'?10:role?6:4
  let finished=false
  const stages=new Map<string,number>()
  const cast=isolated?(melee?line:role?[trainee]:[]):game.people
  const tracks=new Map<string,{yaw:number,stride:number,moving:boolean,start:number}>()
  const frames:{phase:Manor["phase"],people:Person[],enemies:Manor["enemies"],tracks:typeof tracks,horses:Manor["horses"],camp:Manor["camp"],preparation:Manor["preparation"]}[]=[]
  let arrival=0,mountAt=0
  const route:{x:number,z:number}[]=[]
  for(let i=0;i<=Math.round(duration*fps);i++){
    if(melee&&!finished&&!game.enemies.length){
      finished=true
      stages.set('clear',i/fps)
      duration=(i+24)/fps
    }
    if(scout&&!finished){
      const stage=trainee.scoutStage
      if(stage&&!stages.has(stage))stages.set(stage,i/fps)
      if(trainee.order!=='scout'){
        finished=true
        stages.set('finish',i/fps)
        duration=(i+15)/fps
      }
    }
    const people=cast.map((p,n)=>{
      const prev=frames[i-1]?.people[n]
      const dx=prev?p.x-prev.x:0,dz=prev?p.z-prev.z:0
      const distance=Math.hypot(dx,dz)
      const last=tracks.get(p.id)
      let yaw=p.aim?Math.atan2(p.aim.x-p.x,p.aim.z-p.z):distance>.0001?Math.atan2(dx,dz):last?.yaw??Math.PI
      if(!last&&line.includes(p))yaw=0
      if(p.facing!==undefined)yaw=p.facing
      if(melee&&p.struckAt!==undefined&&!stages.has('strike'))stages.set('strike',i/fps)
      // Match the game renderer's eased steering between course waypoints.
      if(p.mounted && p.scoutStage!=='turn' && last){
        const delta=yaw-last.yaw
        yaw=last.yaw+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-14/fps))
      }
      const start=p.trainingNow?(last && last.start>=0?last.start:i/fps):-1
      if(p===trainee && p.trainingNow && !arrival)arrival=i/fps
      if(p===trainee && id==='stable'){
        if(!mountAt && p.mountProgress!==undefined)mountAt=i/fps
        if((scout?p.mounted:p.trainingNow) && i%3===0)route.push({x:p.x,z:p.z})
      }
      const gait=melee&&p.job==='guard'?raiderGait(p.id):undefined
      const stride=(last?.stride??gait?.phase??0)+distance*(gait?.rate??3.8/personScale)
      tracks.set(p.id,{yaw,stride,moving:distance>.0001,start})
      return {...p,aim:p.aim&&{x:p.aim.x,z:p.aim.z}}
    })
    const enemies=game.enemies.map(e=>{
      const prev=frames[i-1]?.enemies.find(old=>old.id===e.id)
      const dx=prev?e.x-prev.x:0,dz=prev?e.z-prev.z:0
      const distance=Math.hypot(dx,dz),moving=distance>.0001
      const last=tracks.get(e.id)
      const {phase,rate}=raiderGait(e.id)
      const stride=(last?.stride??phase)+distance*rate
      let yaw=moving?Math.atan2(dx,dz):e.obstruction&&e.assaultSlot!==undefined?e.obstruction.angle+Math.PI:last?.yaw??Math.PI
      if(e.fighting&&e.facing!==undefined)yaw=e.facing
      else if(last){
        const turn=yaw-last.yaw
        yaw=last.yaw+Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-14/fps))
      }
      tracks.set(e.id,{yaw,stride,moving,start:-1})
      if(e.struckAt!==undefined&&!stages.has('impact'))stages.set('impact',i/fps)
      if(melee&&prev?.struckAt!==undefined&&e.struckAt!==prev.struckAt&&!stages.has('exchange'))stages.set('exchange',i/fps)
      if(e.diverted&&!stages.has('turn'))stages.set('turn',i/fps)
      return {...e}
    })
    frames.push({phase:game.phase,people,enemies,tracks:new Map(tracks),horses:game.horses.map(h=>({...h})),camp:game.camp,preparation:game.preparation})
    if(i<duration*fps)game.update(1/fps)
  }
  function mark(name:string){
    const time=stages.get(name)
    if(time===undefined)throw Error(model+' did not reach '+name+' in '+env)
    return time
  }
  const middle=(a:string,b:string)=>(mark(a)+mark(b))/2
  const poses=melee?[
    {name:'Approach',time:.2},{name:'Wind-up',time:mark('strike')-.2},
    {name:'Strike',time:mark('strike')},{name:'Recoil',time:mark('strike')+.16},
    {name:'Exchange',time:mark('exchange')},{name:'Regroup',time:mark('clear')+.3}
  ]:assault?[
    {name:'Approach',time:1.6},{name:'Wind-up',time:mark('impact')-.2},
    {name:'Impact',time:mark('impact')},{name:'Recovery',time:mark('impact')+.3},
    {name:'Ranks',time:mark('impact')+1.2},{name:'Diversion',time:mark('turn')+1.4}
  ]:scout?[{name:'Approach',time:0},{name:'Mount',time:middle('mount','outbound')},
    {name:'Ride',time:middle('outbound','return')},{name:'Camp',time:mark('return')},
    {name:'Return',time:middle('return','turn')},
    {name:'Dismount',time:middle('dismount','finish')},{name:'Finish',time:duration}]:id==='stable'?[{name:'Approach',time:0},{name:'Stirrup',time:mountAt+mountSeconds*.26},
    {name:'Mount',time:mountAt+mountSeconds*.55},{name:'Saddle',time:arrival},
    {name:'Trot',time:arrival+.75},{name:'Turn',time:arrival+2.25}]:role?[{name:'Approach',time:0},{name:'Ready',time:arrival},
    ...(role==='arms'?[{name:'Wind-up',time:arrival+.6},{name:'Strike',time:arrival+.9},{name:'Recoil',time:arrival+1}]:
      [{name:'Draw',time:arrival+1.2},{name:'Release',time:arrival+1.5},{name:'Impact',time:arrival+1.7}]),
    {name:'Depart',time:arrival+4.3}]:[{name:'Start',time:0},{name:'Middle',time:2},{name:'End',time:4}]
  // Feed recorded transforms into the ordinary renderer. Rewinding never touches a save.
  let index=0
  const sim:Manor=Object.create(game,{
    phase:{get:()=>frames[index].phase},
    people:{get:()=>frames[index].people},enemies:{get:()=>frames[index].enemies},time:{get:()=>startTime+index/fps},
    camp:{get:()=>frames[index].camp},preparation:{get:()=>frames[index].preparation},
    horses:{get:()=>frames[index].horses},buildings:{value:isolated?[target]:lots}
  })
  // Frame the attacked opening without relocating the actual wall.
  const gate=assault?frames[0].enemies[0].obstruction:undefined
  const focus=melee?{...target,...field}:gate?{...target,x:gate.x,z:gate.z}:target
  return {route,sim,target:focus,duration,poses,traineeId:role?trainee.id:undefined,motion:(key:string)=>frames[index].tracks.get(key),
    seek(t:number){index=Math.max(0,Math.min(frames.length-1,Math.round(t*fps)))}}
}
