import type { WebGLRenderer } from 'three'

const capacity=240
const slow=1000/30

// Keep a bounded history, including the stalls that the simulation clock clamps.
function history(){
  const values=new Float64Array(capacity)
  let frames=0,worstMs=0,slowFrames=0
  function push(ms:number){
    values[frames++%capacity]=ms
    worstMs=Math.max(worstMs,ms)
    if(ms>slow)slowFrames++
  }
  function recent(n=capacity){
    const samples=[]
    for(let i=Math.max(0,frames-n);i<frames;i++)samples.push(values[i%capacity])
    return samples
  }
  function report(){
    const ms=recent().sort((a,b)=>a-b)
    const meanMs=ms.length?ms.reduce((a,b)=>a+b,0)/ms.length:0
    return {meanMs,p95Ms:ms[Math.ceil(ms.length*.95)-1]??0,worstMs}
  }
  return {push,recent,report,get frames(){return frames},get slowFrames(){return slowFrames}}
}

export function frameStats(){
  let last:number|undefined
  const intervals=history()
  const phases=new Map<string,ReturnType<typeof history>>()
  function begin(now:number){
    if(last!==undefined && now>last)intervals.push(now-last)
    last=now
  }
  function record(name:string,ms:number){
    let phase=phases.get(name)
    if(!phase){phase=history();phases.set(name,phase)}
    phase.push(ms)
  }
  function report(){
    const {meanMs,p95Ms,worstMs}=intervals.report()
    const frames=intervals.frames
    return {frames,windowFrames:Math.min(capacity,frames),fps:meanMs?1000/meanMs:0,meanMs,p95Ms,worstMs,
      slowFrames:intervals.slowFrames,
      phases:Object.fromEntries(Array.from(phases,([name,h])=>[name,h.report()] as const))}
  }
  return {begin,record,report,recent:intervals.recent,interrupt(){last=undefined}}
}

type Report=ReturnType<ReturnType<typeof frameStats>['report']> & {calls:number;triangles:number;pixelRatio:number}

function draw(canvas:HTMLCanvasElement,r:Report,samples:number[]){
  const phases=Object.entries(r.phases)
  const width=224,height=150+Math.ceil(phases.length/2)*16
  if(canvas.height!==height*2 || canvas.width!==width*2){
    canvas.width=width*2
    canvas.height=height*2
    canvas.style.width=width+'px'
    canvas.style.height=height+'px'
  }
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(2,0,0,2,0,0)
  ctx.clearRect(0,0,width,height)
  const mint='#9ce3ba',gold='#ecc780',red='#ff9980',cream='#fff2d6'
  const color=(ms:number)=>ms>slow?red:ms>18?gold:mint
  // Show roughly a second in the headline and retain a longer history below.
  let duration=0,count=0
  while(duration<1000 && count<samples.length)duration+=samples[samples.length-1-count++]
  ctx.fillStyle=duration?color(duration/count):cream
  ctx.font='bold 17px system-ui'
  ctx.fillText((duration?Math.round(1000*count/duration):'–')+' FPS',10,22)
  ctx.font='11px system-ui'
  ctx.fillStyle=cream
  ctx.textAlign='right'
  ctx.fillText('P95   '+r.p95Ms.toFixed(1)+' ms',width-10,21)
  ctx.textAlign='left'
  ctx.fillStyle='#081917'
  ctx.fillRect(10,31,204,34)
  for(let i=0;i<samples.length;i++){
    const ms=samples[i],h=Math.min(34,Math.ceil(ms*.6))
    ctx.fillStyle=color(ms)
    ctx.fillRect(214-samples.length+i,65-h,1,h)
  }
  ctx.fillStyle='#ffffff70'
  ctx.fillRect(10,55,204,.5) // 60 Hz
  ctx.fillStyle=cream
  ctx.fillText('Peak '+r.worstMs.toFixed(1)+' ms',10,81)
  ctx.fillText(r.slowFrames+' over 33 ms',116,81)
  ctx.fillText(r.calls+' draws',10,98)
  ctx.fillText((r.triangles/1000).toFixed(1)+'k tris',116,98)
  ctx.fillStyle=gold
  ctx.fillText('CPU  ·  average ms',10,118)
  ctx.fillText(r.pixelRatio.toFixed(2)+'× scale',151,118)
  ctx.fillStyle=cream
  phases.forEach(([name,timing],i)=>{
    ctx.fillText(name+'  '+timing.meanMs.toFixed(2),10+(i%2)*106,134+Math.floor(i/2)*16,99)
  })
  ctx.fillStyle='#d0d3bd'
  ctx.fillText('F3  Hide      Shift + F3  Reset',10,height-10)
}

declare global {
  interface Window {manorPerformance:ReturnType<typeof createPerformanceMonitor>}
}

export function createPerformanceMonitor(renderer:WebGLRenderer){
  let enabled=false,stats=frameStats(),previous=0,nextDraw=0,active=false
  const canvas=document.createElement('canvas')
  canvas.id='manor-performance'
  canvas.style.cssText='position:fixed;right:clamp(10px,1.5vw,24px);top:125px;pointer-events:none;z-index:30;background:#162724f5;border:1px solid #eed39755;border-radius:9px;box-shadow:0 3px 10px #15221633'
  function reset(){
    stats=frameStats()
    active=false
    nextDraw=0
  }
  function toggle(){
    enabled=!enabled
    if(enabled){reset();document.body.append(canvas)}
    else {active=false;canvas.remove()}
    return enabled
  }
  function report():Report{
    const {calls,triangles}=renderer.info.render
    return {...stats.report(),calls,triangles,pixelRatio:renderer.getPixelRatio()}
  }
  function begin(now:number){
    active=enabled&&!document.hidden
    if(!active)return
    stats.begin(now)
    previous=performance.now()
  }
  function mark(name:string){
    if(!active)return
    const now=performance.now()
    stats.record(name,now-previous)
    previous=now
  }
  function end(){
    if(!active)return
    active=false
    if(previous<nextDraw)return
    nextDraw=previous+250
    draw(canvas,report(),stats.recent(204))
  }
  document.addEventListener('visibilitychange',()=>stats.interrupt())
  if(new URLSearchParams(location.search).has('fps'))toggle()
  const monitor={get enabled(){return enabled},toggle,begin,mark,end,reset,report}
  window.manorPerformance=monitor
  return monitor
}
