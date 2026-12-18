import {models,recordClip,fps} from './manor-workshop-clip.ts'
import {dummyX,dummyZ,stanceZ} from './manor-yard.ts'
import {mountWorkshop} from './manor-workshop-ui.ts'
import {footprint,type BuildingKind} from './manor-sim.ts'
import type {manorSession} from './manor-session.ts'

export type WorkshopApi={
  models:typeof models,id:string,name:string,env:string,view:string,ready:boolean,
  poses:{name:string,time:number}[],duration:number,time:number,playing:boolean,speed:number,loop:boolean,
  seek:(time:number)=>void,camera:(name:string)=>void,select:(id:string,env:string)=>void
}
type Camera=(yaw:number,pitch:number,view:number,dx:number,dz:number)=>void

export function workshop(){
  const query=new URLSearchParams(location.search)
  const env=['castle','isolated'].find(e=>e===query.get('env'))??'village'
  const id=(models.find(m=>m.id===query.get('workshop'))?.id??'yard') as BuildingKind
  const clip=recordClip(id,env)
  const {sim,target,duration,poses}=clip
  const capture=query.get('capture')==='1'
  const size=footprint(id)
  const close=Math.max(9.5,size.x*2.6,size.z*3.2,id==='keep'?18:['watch','mill','gatehouse','hall'].includes(id)?14:0)
  const pitch0=Math.atan2(92,104)
  let yaw=-.63,pitch=pitch0,zoom=close,dx=0,dz=0
  let position:Camera=()=>{}
  let refresh=()=>{}
  let clock=0
  const api:WorkshopApi={
    models,id,name:models.find(m=>m.id===id)!.name,env,ready:false,poses,duration,time:0,
    playing:!capture,speed:1,loop:true,view:'close',
    select(model,environment){
      const url=new URL(location.href)
      url.searchParams.set('workshop',model)
      url.searchParams.set('env',environment)
      if(model!==id){
        url.searchParams.delete('action')
        url.searchParams.delete('time')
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
      if(name!=='free'){
        dx=dz=0
        pitch=pitch0
        yaw=id==='range'?.54:-.68
        zoom=close
        switch(name){
          case 'action':
            if(id==='yard'){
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
      }
      position(yaw,pitch,zoom*Math.max(1,1.1*innerHeight/innerWidth),dx,dz)
    }
  }
  const noop=()=>{}
  const session:ReturnType<typeof manorSession>={sim,camera:undefined,paths:undefined,track:noop,previous:undefined,
    tutorialDue:false,started:true,fog:false,rememberFog:noop,preview:noop,random:noop,replay:noop,
    saved:undefined,save:()=>'',load:()=>undefined}
  function attach(canvas:HTMLCanvasElement,move:Camera){
    position=move
    document.title=api.name+' · Manor Workshop'
    canvas.ariaLabel='Workshop model. Drag to orbit, scroll to zoom.'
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
    api.camera(query.get('camera')??'close')
    window.addEventListener('resize',()=>api.camera(api.view))
    if(!capture)refresh=mountWorkshop(api)
    canvas.addEventListener('pointerdown',e=>canvas.setPointerCapture(e.pointerId))
    canvas.addEventListener('pointermove',e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return
      yaw-=e.movementX*.008
      pitch=Math.max(.18,Math.min(1.54,pitch+e.movementY*.006))
      api.camera('free')
    })
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      zoom=Math.max(3,Math.min(68,zoom*Math.exp(e.deltaY*.001)))
      api.camera('free')
    },{passive:false})
    Object.assign(window,{workshop:api})
  }
  // A saved edit reloads Vite. Keep a paused study and free orbit in its link.
  let lastState='',timer=0
  function remember(){
    const orbit=api.view==='free'?[yaw,pitch,zoom,dx,dz].map(v=>v.toFixed(4)).join(','):''
    const state=[api.view,orbit,api.playing?'play':api.time].join('/')
    if(lastState===state)return
    lastState=state
    clearTimeout(timer)
    timer=window.setTimeout(()=>{
      const url=new URL(location.href)
      const params=url.searchParams
      params.set('camera',api.view)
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
  function frame(dt:number){
    if(api.playing){
      const next=clock+dt*api.speed
      if(next>=duration&&!api.loop)api.playing=false
      api.seek(api.loop?next%duration:next)
    }
    if(!capture)remember()
    api.ready=true
    refresh()
  }
  return {session,attach,frame,capture,env,target,motion:clip.motion}
}
