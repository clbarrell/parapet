import {glyph} from './manor-icons.ts'
import type {WorkshopApi} from './manor-workshop.ts'
import './manor-workshop.css'

const paths={
  isolated:'M12 2 6 11h3l-5 7h16l-5-7h3ZM12 18v4',
  village:'M2 12 9 5l7 7M4 10v10h10V10M8 20v-5h2v5M13 7l3-3 6 7m-2-2v10h-3',
  castle:'M3 20V4h3v3h3V4h2v6h2V4h2v3h3V4h3v16h-7v-4a2 2 0 0 0-4 0v4Z',
  camera:'M2 8h5l2-3h6l2 3h5v12H2ZM16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  hide:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 14 6M9 10a3 3 0 0 0 5 4',
  previous:'M5 5v14M18 5 8 12l10 7Z',
  next:'M19 5v14M6 5l10 7-10 7Z',
  restart:'M4 11a8 8 0 1 1 2 6M4 4v7h7',
  loop:'M2 12V9q0-3 3-3h14m-4-4 4 4-4 4m7 2v3q0 3-3 3H5m4-4-4 4 4 4',
  down:'M6 9l6 6 6-6',
}
const icon=(key:keyof typeof paths)=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${paths[key]}"/></svg>`
const action=(id:keyof typeof paths,label:string)=>`<button data-act="${id}" title="${label}" aria-label="${label}">${icon(id)}</button>`
const cameras={game:'Game',context:'Context',close:'Close',action:'Action',high:'High',front:'Front',side:'Side',rear:'Rear',free:'Free orbit'}

export function mountWorkshop(api:WorkshopApi){
  const root=document.createElement('div')
  root.id='mw'
  root.innerHTML=`
    <header>
      <div class="mw-frame mw-title">
        <a href="?manor" aria-label="Return to The Manor" title="Return to The Manor">${glyph('crest')}</a>
        <h1>Workshop</h1>
        <label><select aria-label="Model"></select>${icon('down')}</label>
      </div>
      <nav class="mw-frame" aria-label="Environment">
        ${(['isolated','village','castle'] as const).map(env=>`<button data-env="${env}" aria-pressed="${api.env===env}">${icon(env)}${env[0].toUpperCase()+env.slice(1)}</button>`).join('')}
      </nav>
      <div class="mw-frame mw-camera">
        <label title="Camera preset · Drag to orbit · Scroll to zoom">${icon('camera')}<select aria-label="Camera"></select>${icon('down')}</label>
        ${action('hide','Hide or show controls · H')}
      </div>
    </header>
    <section class="mw-frame" aria-label="Playback">
      <div class="mw-beats" role="group" aria-label="Jump to pose"></div>
      <div class="mw-controls">
        ${action('restart','Restart')}
        ${action('previous','Previous frame · Left arrow')}
        <button data-act="play" title="Play or pause · Space"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4v16l13-8Z"/><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg></button>
        ${action('next','Next frame · Right arrow')}
        <input type="range" min="0" step="any" aria-label="Playhead">
        <span class="mw-clock"></span>
        <label><select aria-label="Speed"></select>${icon('down')}</label>
        ${action('loop','Loop playback')}
      </div>
    </section>`
  document.body.append(root)
  const [model,camera,speed]=root.querySelectorAll('select')
  for(const item of api.models)model.add(new Option(item.name,item.id))
  model.value=api.id
  model.onchange=()=>api.select(model.value,api.env)
  for(const [key,name] of Object.entries(cameras))camera.add(new Option(name,key))
  camera.onchange=()=>{api.camera(camera.value);camera.blur()}
  for(const rate of [.25,.5,1,2])speed.add(new Option(rate+'×',String(rate)))
  speed.value=String(api.speed)
  speed.onchange=()=>{api.speed=Number(speed.value);speed.blur()}
  const scrub=root.querySelector('input')!
  const clock=root.querySelector('.mw-clock')!
  const beats=root.querySelector('.mw-beats')!
  const play=root.querySelector('[data-act=play]')!
  const loop=root.querySelector('[data-act=loop]')!
  const pauseAt=(t:number)=>{
    api.playing=false
    api.seek(Math.max(0,Math.min(api.duration,t)))
  }
  const jump=api.poses.map(pose=>{
    const button=document.createElement('button')
    button.textContent=pose.name
    button.onclick=()=>pauseAt(pose.time)
    beats.append(button)
    return button
  })
  root.querySelector('section')!.hidden=api.duration<=0
  scrub.max=String(api.duration)
  scrub.oninput=()=>pauseAt(scrub.valueAsNumber)
  function command(action:string){
    switch(action){
      case 'hide':
        if(matchMedia('(pointer:coarse)').matches)root.classList.toggle('mw-clean')
        else root.hidden=!root.hidden
        break
      case 'play':
        if(!api.playing&&api.time>=api.duration)api.seek(0)
        api.playing=!api.playing
        break
      case 'restart':api.seek(0);api.playing=true;break
      case 'loop':api.loop=!api.loop;break
      case 'previous':pauseAt(api.time-1/30);break
      case 'next':pauseAt(api.time+1/30);break
    }
  }
  root.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(!button)return
    const {act,env}=button.dataset
    if(env&&env!==api.env)api.select(api.id,env)
    if(act)command(act)
    if(e.detail)button.blur()
  }
  window.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.metaKey||event.altKey)return
    if(event.code==='KeyH'){
      if(!event.repeat)command('hide')
      return
    }
    if(!api.duration||event.target instanceof HTMLSelectElement)return
    const action=event.code==='Space'?'play':event.code==='ArrowLeft'?'previous':event.code==='ArrowRight'?'next':''
    if(!action||action==='play'&&event.target instanceof HTMLButtonElement)return
    event.preventDefault()
    if(action!=='play'||!event.repeat)command(action)
  })
  let previousTime=-1
  return ()=>{
    if(root.hidden)return
    if(camera.value!==api.view)camera.value=api.view
    if(!api.duration)return
    const label=api.playing?'Pause':'Play'
    if(play.getAttribute('aria-label')!==label)play.setAttribute('aria-label',label)
    if(loop.getAttribute('aria-pressed')!==String(api.loop))loop.setAttribute('aria-pressed',String(api.loop))
    if(previousTime===api.time)return
    previousTime=api.time
    scrub.value=String(api.time)
    scrub.style.setProperty('--fill',100*api.time/api.duration+'%')
    clock.textContent=api.time.toFixed(2)+' / '+api.duration.toFixed(2)+'s'
    jump.forEach((button,i)=>{
      const active=Math.abs(api.poses[i].time-api.time)<1/60
      if(button.matches('.is-beat')!==active)button.classList.toggle('is-beat',active)
    })
  }
}
