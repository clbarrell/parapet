import type * as T from 'three'
import {createTools,modelTuner,type WorkshopTools} from './manor-workshop-tools.ts'
import {inspect,shotTarget} from './manor-workshop-inspect.ts'
import {models,recordClip,fps,type WorkshopModel} from './manor-workshop-clip.ts'
import {dummyX,dummyZ,stanceZ} from './manor-yard.ts'
import {mountWorkshop} from './manor-workshop-ui.ts'
import {footprint} from './manor-sim.ts'
import type {manorSession} from './manor-session.ts'

export type WorkshopApi={
  tools:WorkshopTools,models:typeof models,id:string,name:string,env:string,view:string,ready:boolean,
  poses:{name:string,time:number}[],duration:number,time:number,playing:boolean,speed:number,loop:boolean,loopStart?:number,
  seek:(time:number)=>void,camera:(name:string)=>void,select:(id:string,env:string)=>void
}
type Camera=(yaw:number,pitch:number,view:number,dx:number,dz:number)=>void

export function workshop(){
  const query=new URLSearchParams(location.search)
  const env=['castle','isolated'].find(e=>e===query.get('env'))??'village'
  const id=(models.find(m=>m.id===query.get('workshop'))?.id??'yard') as WorkshopModel
  const clip=recordClip(id,env)
  const {sim,target,duration,poses}=clip
  const capture=query.get('capture')==='1'
  const tools=createTools(id)
  if(query.has('tune')){
    try{tools.import(JSON.stringify({version:1,model:id,values:JSON.parse(query.get('tune')!)}))}
    catch{console.warn('Ignoring invalid workshop settings')}
  }
  for(const flag of query.getAll('inspect'))if(!tools.flags[flag])tools.toggle(flag)
  const riding=target.kind==='stable'
  const size=footprint(target.kind)
  const close=id==='melee'?9.5:Math.max(9.5,size.x*2.6,size.z*3.2,id==='keep'?18:['watch','mill','gatehouse','hall','chapel'].includes(id)?14:0)
  const pitch0=Math.atan2(92,104)
  let yaw=-.63,pitch=pitch0,zoom=close,dx=0,dz=0
  let position:Camera=()=>{}
  let refresh=()=>{}
  let clock=0
  const api:WorkshopApi={
    tools,models,id,name:models.find(m=>m.id===id)!.name,env,ready:false,poses,duration,time:0,
    playing:!capture,speed:1,loop:true,view:'close',
    select(model,environment){
      const url=new URL(location.href)
      url.searchParams.set('workshop',model)
      url.searchParams.set('env',environment)
      if(model!==id){
        url.searchParams.delete('tune')
        url.searchParams.delete('inspect')
        url.searchParams.delete('action')
        url.searchParams.delete('time')
        url.searchParams.delete('orbit')
        if(model==='scout'||model==='assault'||model==='melee'||api.view==='free'||api.view==='follow')url.searchParams.delete('camera')
      }
      location.assign(url)
    },
    seek(seconds){
      clock=Math.max(0,Math.min(duration,seconds))
      api.time=Math.round(clock*fps)/fps
      clip.seek(api.time)
    },
    camera(name){
      api.view=name
      if(name!=='free'&&name!=='follow'){
        dx=dz=0
        pitch=pitch0
        yaw=id==='range'?.54:-.68
        zoom=close
        if(id==='assault'&&name==='close'){yaw=.52;zoom=10;dz=2}
        if(riding&&name==='close'){zoom=13;dz=2.8}
        switch(name){
          case 'action':
            if(id==='melee'){yaw=.83;pitch=.68;zoom=6.5}
            else if(id==='assault'){yaw=.48;pitch=.78;zoom=6;dz=1.9}
            else if(riding){yaw=1.04;pitch=id==='scout'?.58:.39;zoom=id==='scout'?7:5.4}
            else if(id==='yard'){
              yaw=-1.05;pitch=.54;zoom=4.2
              dx=dummyX;dz=(stanceZ+dummyZ)/2
            }else if(id==='range'){
              yaw=1.12;pitch=.5;zoom=5.5
            }else zoom*=.7
            break
          case 'game':yaw=.32;zoom=42;break
          case 'context':zoom=Math.max(close*1.65,20);break
          case 'high':pitch=1.39;zoom*=1.17;break
          case 'front':pitch=.35;yaw=0;break
          case 'side':pitch=.38;yaw=-Math.PI/2;break
          case 'rear':pitch=.42;yaw=Math.PI;break
        }
        if(['front','side','rear'].includes(name)&&(id==='chapel'||id==='townhouse'))zoom*=1.15
        if(name!=='game'&&target.kind==='cottage')yaw+=(target.turns??0)*Math.PI/2
      }
      position(yaw,pitch,zoom*Math.max(1,1.1*innerHeight/innerWidth),dx,dz)
    }
  }
  const noop=()=>{}
  const session:ReturnType<typeof manorSession>={sim,camera:undefined,paths:undefined,track:noop,previous:undefined,
    tutorialDue:false,started:true,fog:false,rememberFog:noop,preview:noop,random:noop,replay:noop,
    saved:undefined,save:()=>'',load:()=>undefined}
  function updatePoses(){
    if(!clip.traineeId||riding)return
    const arrival=poses[1].time
    const {releaseAt,drawEnd,flight,impactTime}=tools.values
    // Snap named beats to the same frame grid as the recorder so extreme
    // settings still land before the next practice cycle.
    const offsets=id==='range'?
      [Math.min(drawEnd+.08,releaseAt-.02),releaseAt+flight*.42,Math.min(releaseAt+flight+.06,2-1/fps)]:
      [.6,impactTime,impactTime+.1]
    offsets.forEach((t,i)=>{
      const pose=poses[i+2]
      const pinned=!api.playing&&Math.abs(pose.time-api.time)<1/(fps*2)
      pose.time=Math.round((arrival+t)*fps)/fps
      if(pinned)api.seek(pose.time)
    })
  }
  function attach(canvas:HTMLCanvasElement,move:Camera){
    position=move
    document.title=api.name+' · Manor Workshop'
    canvas.ariaLabel='Workshop model. Drag to orbit, scroll to zoom.'
    updatePoses()
    const pose=poses.find(p=>p.name.toLowerCase()===query.get('action')?.toLowerCase())
    if(pose || query.has('time')){
      api.playing=false
      api.seek(pose?.time??(Number(query.get('time'))||0))
    }
    const orbit=query.get('orbit')?.split(',').map(Number)
    if(orbit?.length===5&&orbit.every(Number.isFinite)){
      ;[yaw,pitch,zoom,dx,dz]=orbit
      pitch=Math.max(.18,Math.min(1.54,pitch))
      zoom=Math.max(3,Math.min(68,zoom))
    }
    api.camera(query.get('camera')??(id==='scout'||id==='assault'||id==='melee'?'action':'close'))
    window.addEventListener('resize',()=>api.camera(api.view))
    if(!capture)refresh=mountWorkshop(api)
    canvas.addEventListener('pointerdown',e=>canvas.setPointerCapture(e.pointerId))
    canvas.addEventListener('pointermove',e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return
      yaw-=e.movementX*.008
      pitch=Math.max(.18,Math.min(1.54,pitch+e.movementY*.006))
      api.camera(tracking()?'follow':'free')
    })
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      zoom=Math.max(3,Math.min(68,zoom*Math.exp(e.deltaY*.001)))
      api.camera(tracking()?'follow':'free')
    },{passive:false})
    Object.assign(window,{workshop:api})
  }
  // A saved edit reloads Vite. Keep a paused study and free orbit in its link.
  let lastState='',timer=0
  function remember(){
    const orbit=api.view==='free'||api.view==='follow'?[yaw,pitch,zoom,api.view==='follow'?0:dx,api.view==='follow'?0:dz].map(v=>v.toFixed(4)).join(','):''
    const changes=JSON.stringify(tools.changed())
    const flags=Object.keys(tools.flags).filter(k=>tools.flags[k])
    const panel=document.getElementById('mw-tools')
    const tab=panel&&!panel.hidden?(panel.querySelector<HTMLElement>('.mw-tune')?.hidden?'inspect':'tune'):''
    const state=[tab,api.view,orbit,api.playing?'play':api.time,changes,flags.join(',')].join('/')
    if(lastState===state)return
    lastState=state
    clearTimeout(timer)
    timer=window.setTimeout(()=>{
      const url=new URL(location.href)
      const params=url.searchParams
      params.set('camera',api.view)
      if(tab)params.set('tools',tab)
      else params.delete('tools')
      if(changes!=='{}')params.set('tune',changes)
      else params.delete('tune')
      params.delete('inspect')
      for(const flag of flags)params.append('inspect',flag)
      if(orbit)params.set('orbit',orbit)
      else params.delete('orbit')
      params.delete('action')
      params.delete('time')
      if(!api.playing){
        const pose=poses.find(p=>Math.abs(p.time-api.time)<1/(fps*2))
        if(pose)params.set('action',pose.name.toLowerCase())
        else params.set('time',String(api.time))
      }
      history.replaceState(null,'',url)
    },100)
  }
  let tuneModel:ReturnType<typeof modelTuner>|undefined
  function prepare(model:T.Group){
    tuneModel??=modelTuner(model,target.x,target.z)
    tuneModel(tools.values)
  }
  function diagnose(pen:CanvasRenderingContext2D,camera:T.Camera,building:T.Group,actor:Parameters<typeof inspect>[5],height:(x:number,z:number)=>number){
    if(!capture){
      const root=document.getElementById('mw')
      if(root?.hidden||root?.classList.contains('mw-clean'))pen.clearRect(0,0,innerWidth,innerHeight)
      else inspect(pen,camera,tools,target,building,actor,sim.time,clip.route,sim.people.find(p=>p.id===clip.traineeId),height)
      refresh()
    }
  }
  const tracking=()=>riding && (api.view==='action'||api.view==='follow')
  function frame(dt:number){
    updatePoses()
    if(api.playing){
      const next=clock+dt*api.speed
      const start=api.loopStart??0
      const end=api.loopStart===undefined?duration:start+2
      if(next>=end&&!api.loop)api.playing=false
      api.seek(api.loop && next>=end?start+(next-end)%(end-start):next)
    }
    if(tracking()){
      const rider=sim.people.find(p=>p.id===clip.traineeId)!
      dx=rider.x-target.x;dz=rider.z-target.z
      position(yaw,pitch,zoom*Math.max(1,1.1*innerHeight/innerWidth),dx,dz)
    }
    if(!capture)remember()
    api.ready=true
  }
  return {tools,prepare,diagnose,get tracking(){return tracking()},trainee:clip.traineeId,shotTarget:(b:T.Group)=>shotTarget(b,tools),session,attach,frame,capture,env,target,motion:clip.motion}
}
