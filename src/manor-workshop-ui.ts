import {glyph} from './manor-icons.ts'
import type {WorkshopApi} from './manor-workshop.ts'
import './manor-workshop.css'

const paths={
  isolated:'M12 2 6 11h3l-5 7h16l-5-7h3ZM12 18v4',
  village:'M2 12 9 5l7 7M4 10v10h10V10M8 20v-5h2v5M13 7l3-3 6 7m-2-2v10h-3',
  castle:'M3 20V4h3v3h3V4h2v6h2V4h2v3h3V4h3v16h-7v-4a2 2 0 0 0-4 0v4Z',
  tools:'M3 5h4m4 0h10M3 12h11m4 0h3M3 19h4m4 0h10M7 3h4v4H7zM14 10h4v4h-4zM7 17h4v4H7z',
  inspect:'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close:'M5 5l14 14M5 19 19 5',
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
        <button data-act="tools" aria-label="Tools" aria-expanded="false" aria-controls="mw-tools" title="Workshop tools · T">${icon('tools')}<span>Tools</span></button>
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
        <button data-act="focus" title="Loop two seconds around the playhead · L" aria-label="Loop 2 seconds">2s</button>
        ${action('loop','Loop playback')}
      </div>
    </section>`
  document.body.append(root)
  const [model,camera,speed]=root.querySelectorAll('select')
  for(const item of api.models)model.add(new Option(item.name,item.id))
  model.value=api.id
  model.onchange=()=>api.select(model.value,api.env)
  for(const [key,name] of Object.entries(cameras))camera.add(new Option(name,key))
  if(api.id==='stable'||api.id==='scout')camera.add(new Option('Follow orbit','follow'))
  camera.onchange=()=>{api.camera(camera.value);camera.blur()}
  for(const rate of [.25,.5,1,2])speed.add(new Option(rate+'×',String(rate)))
  speed.value=String(api.speed)
  speed.onchange=()=>{api.speed=Number(speed.value);speed.blur()}
  const scrub=root.querySelector('input')!
  const clock=root.querySelector('.mw-clock')!
  const beats=root.querySelector('.mw-beats')!
  const play=root.querySelector('[data-act=play]')!
  const loop=root.querySelector('[data-act=loop]')!
  const focus=root.querySelector('[data-act=focus]')!
  const loopFrom=(t:number)=>Math.max(0,Math.min(api.duration-2,t-1))
  const pauseAt=(t:number)=>{
    api.playing=false
    const start=api.loopStart??0,end=api.loopStart===undefined?api.duration:start+2
    api.seek(Math.max(start,Math.min(end,t)))
  }
  const jump=api.poses.map(pose=>{
    const button=document.createElement('button')
    button.textContent=pose.name
    button.onclick=()=>{
      if(api.loopStart!==undefined)api.loopStart=loopFrom(pose.time)
      pauseAt(pose.time)
    }
    beats.append(button)
    return button
  })
  root.querySelector('section')!.hidden=api.duration<=0
  scrub.max=String(api.duration)
  scrub.oninput=()=>pauseAt(scrub.valueAsNumber)
  const inspector=mountInspector(root,api)
  function command(action:string){
    switch(action){
      case 'tools':inspector.toggle();break
      case 'hide':
        if(matchMedia('(pointer:coarse)').matches)root.classList.toggle('mw-clean')
        else root.hidden=!root.hidden
        break
      case 'play':
        if(!api.playing&&api.time>=api.duration)api.seek(api.loopStart??0)
        api.playing=!api.playing
        break
      case 'restart':api.seek(api.loopStart??0);api.playing=true;break
      case 'focus':
        if(api.loopStart===undefined){
          api.loopStart=loopFrom(api.time)
          api.loop=true
          api.seek(api.loopStart)
          api.playing=true
        }else api.loopStart=undefined
        break
      case 'loop':api.loopStart=undefined;api.loop=!api.loop;break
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
    if(event.code==='Escape'&&inspector.open){inspector.toggle();return}
    if(event.target instanceof HTMLInputElement && event.target!==scrub)return
    if(event.code==='KeyT'&&!event.repeat){inspector.toggle();return}
    if(event.code==='KeyH'){
      if(!event.repeat)command('hide')
      return
    }
    if(!api.duration||event.target instanceof HTMLSelectElement)return
    if(event.code==='KeyL'&&!event.repeat){command('focus');return}
    const action=event.code==='Space'?'play':event.code==='ArrowLeft'?'previous':event.code==='ArrowRight'?'next':''
    if(!action||action==='play'&&event.target instanceof HTMLButtonElement)return
    event.preventDefault()
    if(action!=='play'||!event.repeat)command(action)
  })
  let previousTime=-1,previousStart:number|undefined
  return ()=>{
    if(root.hidden)return
    inspector.refresh()
    if(camera.value!==api.view)camera.value=api.view
    if(!api.duration)return
    const label=api.playing?'Pause':'Play'
    if(play.getAttribute('aria-label')!==label)play.setAttribute('aria-label',label)
    if(loop.getAttribute('aria-pressed')!==String(api.loop))loop.setAttribute('aria-pressed',String(api.loop))
    if(previousTime===api.time && previousStart===api.loopStart)return
    previousStart=api.loopStart
    const start=api.loopStart??0,end=api.loopStart===undefined?api.duration:start+2
    if(scrub.min!==String(start)||scrub.max!==String(end)||previousTime===-1){
      focus.setAttribute('aria-pressed',String(api.loopStart!==undefined))
      scrub.min=String(start)
      scrub.max=String(end)
    }
    previousTime=api.time
    scrub.value=String(api.time)
    scrub.style.setProperty('--fill',100*(api.time-start)/(end-start)+'%')
    clock.textContent=api.time.toFixed(2)+' / '+api.duration.toFixed(2)+'s'
    jump.forEach((button,i)=>{
      const active=Math.abs(api.poses[i].time-api.time)<1/60
      if(button.matches('.is-beat')!==active)button.classList.toggle('is-beat',active)
    })
  }
}

function mountInspector(root:HTMLElement,{tools,id}:WorkshopApi){
  const trigger=root.querySelector<HTMLButtonElement>('[data-act=tools]')!
  const panel=document.createElement('aside')
  panel.className='mw-frame'
  panel.id='mw-tools'
  panel.hidden=true
  panel.setAttribute('aria-label','Workshop tools')
  panel.innerHTML=`
    <div class="mw-tabs">
      <button aria-pressed="true">${icon('tools')}Tune</button>
      <button aria-pressed="false">${icon('inspect')}Inspect</button>
      ${action('close','Close tools')}
    </div>
    <div class="mw-scroll mw-tune"></div>
    <div class="mw-scroll mw-inspect" hidden>
      <h2>Overlays</h2><div class="mw-flags"></div>
      <h2>Live readings</h2><dl></dl>
    </div>
    <footer>
      <button title="Restore all defaults">Reset all</button>
      <button title="Copy settings as JSON">Copy</button>
      <button title="Download settings as JSON">Export</button>
      <button title="Load settings from JSON">Import</button>
      <input type="file" accept=".json,application/json" hidden>
    </footer>
    <output role="status" hidden></output>`
  root.append(panel)
  const [tune,inspect]=panel.querySelectorAll<HTMLElement>('.mw-scroll')
  const [edit,diagnostics,close]=panel.querySelectorAll<HTMLButtonElement>('.mw-tabs button')
  const [reset,copy,save,load]=panel.querySelectorAll<HTMLButtonElement>('footer button')
  const file=panel.querySelector<HTMLInputElement>('input[type=file]')!
  const status=panel.querySelector('output')!
  let timer=0
  function announce(message:string){
    status.textContent=message
    status.hidden=false
    window.clearTimeout(timer)
    timer=window.setTimeout(()=>status.hidden=true,3200)
  }
  function tab(display:boolean){
    tune.hidden=display
    inspect.hidden=!display
    edit.setAttribute('aria-pressed',String(!display))
    diagnostics.setAttribute('aria-pressed',String(display))
  }
  edit.onclick=()=>tab(false)
  diagnostics.onclick=()=>tab(true)
  function toggle(){
    panel.hidden=!panel.hidden
    trigger.setAttribute('aria-expanded',String(!panel.hidden))
    if(panel.hidden)trigger.focus()
  }
  close.onclick=toggle
  const initial=new URLSearchParams(location.search).get('tools')
  if(initial==='inspect'||initial==='tune'){
    toggle()
    tab(initial==='inspect')
  }

  const groups=new Map<string,HTMLElement>()
  const rows=tools.fields.map(({group,key,label,min,max,step,initial})=>{
    let box=groups.get(group)
    if(!box){
      box=document.createElement('div')
      const heading=document.createElement('h2')
      heading.textContent=group
      box.append(heading)
      groups.set(group,box)
      tune.append(box)
    }
    const row=document.createElement('div')
    row.className='mw-field'
    row.innerHTML=`<label></label><input type="number"><input type="range">${action('restart','Reset')}`
    box.append(row)
    const title=row.querySelector('label')!
    const [number,slider]=row.querySelectorAll('input')
    const undo=row.querySelector('button')!
    // Per-field reset must never trigger playback restart.
    delete undo.dataset.act
    title.textContent=label
    number.id='mw-value-'+key
    title.htmlFor=number.id
    slider.setAttribute('aria-label',label)
    undo.title='Reset '+label+' to '+initial
    undo.setAttribute('aria-label',undo.title)
    for(const input of [number,slider]){
      input.min=String(min)
      input.max=String(max)
      input.step=String(step)
      input.oninput=()=>{
        if(Number.isFinite(input.valueAsNumber))tools.set(key,Math.max(min,Math.min(max,input.valueAsNumber)))
        sync()
      }
      input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
    }
    slider.onchange=()=>slider.blur()
    number.onblur=()=>sync()
    undo.onclick=()=>{tools.set(key,initial);sync()}
    function sync(){
      const value=tools.values[key]
      if(number!==document.activeElement)number.value=String(value)
      slider.value=String(value)
      slider.style.setProperty('--fill',100*(value-min)/(max-min)+'%')
      undo.disabled=value===initial
      row.classList.toggle('mw-changed',!undo.disabled)
    }
    sync()
    return sync
  })
  const sync=()=>rows.forEach(refresh=>refresh())
  reset.onclick=()=>{tools.reset();sync();announce('Defaults restored')}
  copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(tools.export());announce('Settings copied')}
    catch{announce('Clipboard unavailable. Use Export to save a file.')}
  }
  save.onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([tools.export()],{type:'application/json'}))
    link.download='manor-'+id+'.json'
    link.click()
    window.setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  load.onclick=()=>file.click()
  file.onchange=async()=>{
    const selected=file.files?.[0]
    if(!selected)return
    try{
      if(selected.size>100000)throw Error('Choose a small workshop settings file.')
      tools.import(await selected.text())
      sync()
      announce('Settings loaded')
    }catch(error){announce(error instanceof Error?error.message:'Invalid workshop file')}
    file.value=''
  }
  const activeCount=document.createElement('small')
  activeCount.setAttribute('aria-hidden','true')
  diagnostics.append(activeCount)
  const flags=Object.keys(tools.flags).map(key=>{
    const button=document.createElement('button')
    button.textContent=key
    button.onclick=()=>tools.toggle(key)
    panel.querySelector('.mw-flags')!.append(button)
    return {key,button}
  })
  const list=panel.querySelector('dl')!
  const readings=new Map<string,HTMLElement>()
  function refresh(){
    if(panel.hidden)return
    const count=flags.filter(({key})=>tools.flags[key]).length
    const text=count?String(count):''
    if(activeCount.textContent!==text)activeCount.textContent=text
    if(inspect.hidden)return
    for(const {key,button} of flags){
      const pressed=String(tools.flags[key])
      if(pressed!==button.getAttribute('aria-pressed'))button.setAttribute('aria-pressed',pressed)
    }
    const data=tools.readouts()
    for(const [key,node] of readings){
      const hide=!(key in data)
      if(node.hidden!==hide)node.hidden=hide
    }
    for(const [key,value] of Object.entries(data)){
      let node=readings.get(key)
      if(!node){
        node=document.createElement('div')
        node.innerHTML='<dt></dt><dd></dd>'
        node.firstElementChild!.textContent=key
        readings.set(key,node)
        list.append(node)
      }
      const out=node.lastElementChild!
      if(out.textContent!==value)out.textContent=value
    }
  }
  return {get open(){return !panel.hidden},toggle,refresh}
}
