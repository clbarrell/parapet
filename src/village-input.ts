export function villageInput(canvas:HTMLCanvasElement, act:()=>void) {
  const keys = new Set<string>()
  const bindings = new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyE'])
  let yaw = 0, pitch = -.06
  let drag:PointerEvent|undefined
  let stickX = 0, stickY = 0

  window.addEventListener('keydown',event=>{
    if (event.target instanceof HTMLElement && event.target.closest("dialog")) return
    if (event.metaKey || event.ctrlKey || event.altKey || !bindings.has(event.code)) return
    if (event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]')) return
    if (!event.code.startsWith('Shift')) event.preventDefault()
    if (event.code==='KeyE') {
      if (!event.repeat) act()
    } else keys.add(event.code)
  })
  window.addEventListener('keyup',event=>keys.delete(event.code))
  window.addEventListener('blur',()=>{
    keys.clear()
    drag=undefined
  })

  canvas.style.touchAction='none'
  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || drag) return
    canvas.setPointerCapture(event.pointerId)
    drag=event
  })
  canvas.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.pointerId) return
    const sensitivity=event.pointerType==='touch' ? .007 : .004
    yaw-=(event.clientX-drag.clientX)*sensitivity
    pitch=Math.max(-1.35, Math.min(1.35,pitch-(event.clientY-drag.clientY)*sensitivity))
    drag=event
  })
  const releaseLook=(event:PointerEvent)=>{
    if (event.pointerId===drag?.pointerId) drag=undefined
  }
  canvas.addEventListener('pointerup',releaseLook)
  canvas.addEventListener('pointercancel',releaseLook)
  canvas.addEventListener('lostpointercapture',releaseLook)

  if (matchMedia('(any-pointer: coarse)').matches) {
    const pad=document.createElement('div')
    const knob=document.createElement('div')
    pad.className='village-stick'
    pad.style.cssText=`
      position:fixed; left:calc(20px + env(safe-area-inset-left)); bottom:calc(22px + env(safe-area-inset-bottom));
      width:clamp(92px,23vmin,122px); aspect-ratio:1; display:grid; place-items:center; z-index:5;
      border:2px solid #ffedbc99; border-radius:50%; background:#18282180; box-shadow:inset 0 0 0 6px #18282142;
      touch-action:none; user-select:none; pointer-events:auto;
    `
    knob.style.cssText=`
      width:40%; aspect-ratio:1; border-radius:50%; border:2px solid #fff0d3;
      background:#ebc889db; box-shadow:0 3px 8px #16221a80;
    `
    pad.append(knob)
    document.body.append(pad)
    let pointer:number|undefined
    function steer(event:PointerEvent) {
      if (event.pointerId!==pointer) return
      const bounds=pad.getBoundingClientRect()
      const dx=event.clientX-bounds.left-bounds.width/2
      const dy=event.clientY-bounds.top-bounds.height/2
      const radius=bounds.width*.3
      const distance=Math.hypot(dx,dy)
      const scale=distance<5 ? 0 : 1/Math.max(radius,distance)
      stickX=dx*scale
      stickY=dy*scale
      knob.style.transform=`translate(${stickX*radius}px,${stickY*radius}px)`
    }
    function center() {
      pointer=undefined
      stickX=stickY=0
      knob.style.transform=''
    }
    const releaseStick=(event:PointerEvent)=>{
      if (event.pointerId===pointer) center()
    }
    pad.addEventListener('pointerdown',event=>{
      if (pointer!==undefined) return
      pointer=event.pointerId
      pad.setPointerCapture(pointer)
      steer(event)
    })
    pad.addEventListener('pointermove',steer)
    pad.addEventListener('pointerup',releaseStick)
    pad.addEventListener('pointercancel',releaseStick)
    pad.addEventListener('lostpointercapture',releaseStick)
    window.addEventListener('blur',center)
  }

  return (dt:number)=>{
    yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*2.2*dt
    const forward=Number(keys.has('KeyW') || keys.has('ArrowUp'))-Number(keys.has('KeyS') || keys.has('ArrowDown'))-stickY
    const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+stickX
    const scale=Math.max(1,Math.hypot(forward,right))
    return {forward:forward/scale, right:right/scale, yaw, pitch, run:keys.has('ShiftLeft') || keys.has('ShiftRight')}
  }
}
