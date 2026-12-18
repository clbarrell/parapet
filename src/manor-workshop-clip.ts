import {mountSeconds} from './manor-riding.ts'
import {createManor,localPoint,projects,type BuildingKind,type Manor,type Person} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {personScale} from './manor-scale.ts'

export type WorkshopModel=BuildingKind|'scout'
export const models=[{id:'hall',name:'Great hall'},{id:'store',name:'Storehouse'},
  ...Object.entries(projects).map(([id,p])=>({id,name:p.name})),{id:'scout',name:'Scout patrol'}]

export const fps=30
export function recordClip(model:WorkshopModel,env:string){
  const scout=model==='scout'
  const id=scout?'stable':model
  const isolated=env==='isolated'
  const role=id==='range'?'archer':id==='yard'?'arms':id==='stable'?'mounted':undefined
  const stage=id==='keep' || env==='castle'&&id!=='hall'?'castle':
    id==='gatehouse'||id==='wall'||id==='watch'?'stronghold':'village'
  const game=createManor(makeScenario(16,{stage,estate:id==='dock'?'crossing':'woodland',
    landscape:'crossroads',threat:'quiet',water:id==='dock'?'east':'dry',tutorial:false}))
  const lots=game.buildings
  let target=lots.find(b=>b.kind===id)
  if(!target){
    if(id==='hall'||id==='store')throw Error('Missing manor centre')
    const site=game.nextSite(id)
    if(!site)throw Error('No workshop site for '+id)
    target={...site,kind:id,id:'study-'+id,hp:100,progress:1,repairing:false}
    lots.push(target)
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
  // Finish the scout clip when the rider releases the horse. Different
  // estates take different amounts of time to reach the raiders' camp.
  let duration=scout?60:id==='stable'?10:role?6:4
  let finished=false
  const stages=new Map<string,number>()
  const cast=isolated?(role?[trainee]:[]):game.people
  const tracks=new Map<string,{yaw:number,stride:number,moving:boolean,start:number}>()
  const frames:{people:Person[],tracks:typeof tracks,horses:Manor["horses"],camp:Manor["camp"],preparation:Manor["preparation"]}[]=[]
  let arrival=0,mountAt=0
  const route:{x:number,z:number}[]=[]
  for(let i=0;i<=Math.round(duration*fps);i++){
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
      tracks.set(p.id,{yaw,stride:(last?.stride??0)+distance*3.8/personScale,moving:distance>.0001,start})
      return {...p}
    })
    frames.push({people,tracks:new Map(tracks),horses:game.horses.map(h=>({...h})),camp:game.camp,preparation:game.preparation})
    if(i<duration*fps)game.update(1/fps)
  }
  function mark(name:string){
    const time=stages.get(name)
    if(time===undefined)throw Error('Scout did not reach '+name+' in '+env)
    return time
  }
  const middle=(a:string,b:string)=>(mark(a)+mark(b))/2
  const poses=scout?[{name:'Approach',time:0},{name:'Mount',time:middle('mount','outbound')},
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
    people:{get:()=>frames[index].people},time:{get:()=>index/fps},
    camp:{get:()=>frames[index].camp},preparation:{get:()=>frames[index].preparation},
    horses:{get:()=>frames[index].horses},buildings:{value:isolated?[target]:lots}
  })
  return {route,sim,target,duration,poses,traineeId:role?trainee.id:undefined,motion:(key:string)=>frames[index].tracks.get(key),
    seek(t:number){index=Math.max(0,Math.min(frames.length-1,Math.round(t*fps)))}}
}
