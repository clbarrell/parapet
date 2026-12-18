import {createManor,localPoint,projects,type BuildingKind,type Manor,type Person} from './manor-sim.ts'
import {makeScenario} from './manor-scenario.ts'
import {personScale} from './manor-scale.ts'

export const models=[{id:'hall',name:'Great hall'},{id:'store',name:'Storehouse'},
  ...Object.entries(projects).map(([id,p])=>({id,name:p.name}))]

export const fps=30
export function recordClip(id:BuildingKind,env:string){
  const isolated=env==='isolated'
  const role=id==='range'?'archer':id==='yard'?'arms':undefined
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
  // Put the schools on matching plots so both clips have the same scale reference.
  const trainee=game.people.find(p=>p.job==='guard')!
  if(role){
    Object.assign(target,env==='castle'?{x:-15,z:-9}:{x:14,z:24},{turns:0})
    for(const p of game.people)if(p.job==='guard')game.specialise(p.id,'guard')
    game.specialise(trainee.id,role)
    Object.assign(trainee,localPoint(target,0,4.35))
    // Resume a partly completed session to show the walk back out in the same clip.
    trainee.practice[role]=.6-4/150
  }
  const duration=role?6:4
  const cast=isolated?(role?[trainee]:[]):game.people
  const tracks=new Map<string,{yaw:number,stride:number,moving:boolean,start:number}>()
  const frames:{people:Person[],tracks:typeof tracks,horses:Manor["horses"]}[]=[]
  let arrival=0
  for(let i=0;i<=duration*fps;i++){
    const people=cast.map((p,n)=>{
      const prev=frames[i-1]?.people[n]
      const dx=prev?p.x-prev.x:0,dz=prev?p.z-prev.z:0
      const distance=Math.hypot(dx,dz)
      const last=tracks.get(p.id)
      const yaw=p.aim?Math.atan2(p.aim.x-p.x,p.aim.z-p.z):distance>.0001?Math.atan2(dx,dz):last?.yaw??Math.PI
      const start=p.trainingNow?(last && last.start>=0?last.start:i/fps):-1
      if(p===trainee && p.trainingNow && !arrival)arrival=i/fps
      tracks.set(p.id,{yaw,stride:(last?.stride??0)+distance*3.8/personScale,moving:distance>.0001,start})
      return {...p}
    })
    frames.push({people,tracks:new Map(tracks),horses:game.horses.map(h=>({...h}))})
    if(i<duration*fps)game.update(1/fps)
  }
  const poses=role?[{name:'Approach',time:0},{name:'Ready',time:arrival},
    ...(role==='arms'?[{name:'Wind-up',time:arrival+.6},{name:'Strike',time:arrival+.9},{name:'Recoil',time:arrival+1}]:
      [{name:'Draw',time:arrival+1.2},{name:'Release',time:arrival+1.5},{name:'Impact',time:arrival+1.7}]),
    {name:'Depart',time:arrival+4.3}]:[{name:'Start',time:0},{name:'Middle',time:2},{name:'End',time:4}]
  // Feed recorded transforms into the ordinary renderer. Rewinding never touches a save.
  let index=0
  const sim:Manor=Object.create(game,{
    people:{get:()=>frames[index].people},time:{get:()=>index/fps},
    horses:{get:()=>frames[index].horses},buildings:{value:isolated?[target]:lots}
  })
  return {sim,target,duration,poses,traineeId:role?trainee.id:undefined,motion:(key:string)=>frames[index].tracks.get(key),
    seek(t:number){index=Math.round(t*fps)}}
}
