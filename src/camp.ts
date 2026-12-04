import './style.css'
import './camp.css'
import { cottagePrice, createCamp, dawnIncome, type Camper, type Destination } from './camp-site.ts'
import type { Point } from './model.ts'
import { createScene } from './scene.ts'

const study = new URLSearchParams(location.search).get('camp') === 'study'
document.title = 'Parapet: Canvas camp'
const app = document.querySelector<HTMLElement>('#app')!
const signs = {
  cottage: '<path d="M3 17 16 5l13 12-2 1-11-9L6 18zM7 17v11h18V17M13 28v-8h6v8M21 9V5h3v7"/>',
  watch: '<path d="M3 17h25v3H3zM6 20v8m18-8v8M7 26l14-6M6 17v-6m9 6v-6m9 6V4l6 2-6 3M6 12h18M3 29l6-9m-4 6h5m-2-3h4"/>',
  timber: '<path d="m6 13 12-7c4-2 9 4 5 7L11 20M6 13c5-2 9 5 5 7-4 3-9-4-5-7ZM12 21l11-7c3-1 7 4 4 6l-12 7M12 21c4-1 7 4 3 6-3 1-6-4-3-6Z"/>',
  grain: '<path d="m12 5 3 1 4-2 2 1-3 6c4 3 8 9 7 13-.5 3-4 4-9 4S7 27 7 23c0-5 4-10 7-12zM12 11h8M16 18v6m0-4 3-2"/>',
}
const glyph = (id: keyof typeof signs) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${signs[id]}</svg>`
app.innerHTML = `<main class="camp" aria-label="Canvas camp at Alder Bend">
  <div id="world"><div class="camp-person"><span></span><button data-home hidden>Return home</button></div></div><div class="vignette"></div>
  <header class="camp-heading"><p>Parapet · Alder Bend</p><h1>${study ? 'Camp building study' : 'Canvas camp'}</h1></header>
  <a class="camp-exit" href="?sandbox">Fort sandbox</a>
  <section class="camp-desk" aria-label="Camp orders">
    <div class="camp-title"><h2 tabindex="-1"></h2><span class="camp-stock"></span></div>
    <p class="camp-copy" role="status"></p>
    <p class="camp-account" hidden><span data-gold></span><span data-capacity></span></p>
    <div class="camp-choices">
      <button data-build="cottage">${glyph('cottage')}<span><strong>Cottage</strong><small>Gain a foot guard</small></span></button>
      <button data-build="watch">${glyph('watch')}<span><strong>Watch post</strong><small>Give Maud high ground</small></span></button>
    </div>
    <div class="camp-choices camp-housing" hidden>
      <button data-housing>${glyph('cottage')}<span><strong>Cottage</strong><small></small></span></button>
    </div>
    <p class="camp-build-note" role="status" hidden></p>
    <div class="camp-orders">
      <button data-watch>Begin watch</button><button data-restart hidden>Start over</button>
      <button data-confirm hidden>Build here · ${cottagePrice} gold</button><button data-cancel hidden>Cancel</button>
    </div>
    <div class="camp-map-actions quiet"><button data-cycle tabindex="-1">Next resident</button><button data-cart tabindex="-1">Post beside cart</button></div>
    <p class="camp-status" role="status"></p>
  </section></main>`

function play() {
  const site = createCamp(matchMedia('(prefers-reduced-motion: reduce)').matches, study ? 'study' : 'campaign')
  const store = 'alder-bend-canvas-camp-v1'
  if (study) try {
    const saved = sessionStorage.getItem(store)
    if (saved === 'cottage' || saved === 'watch') site.build(saved)
  } catch { /* The choice also works in memory. */ }
  const world = app.querySelector<HTMLElement>('#world')!
  const label = world.querySelector<HTMLElement>('.camp-person')!
  const status = app.querySelector<HTMLElement>('.camp-status')!
  const heading = app.querySelector<HTMLHeadingElement>('h2')!
  const housing = app.querySelector<HTMLButtonElement>('[data-housing]')!
  const confirm = app.querySelector<HTMLButtonElement>('[data-confirm]')!
  const buildNote = app.querySelector<HTMLParagraphElement>('.camp-build-note')!
  let placement: {at:Point; chosen:boolean; issue?:string} | undefined
  let builtNote = ''
  const canOrder = () => !placement && (!study || !!site.built)
  function orders() {
    const id=site.selected, show=canOrder()
    label.style.display = show && id ? '' : 'none'
    app.querySelector<HTMLElement>('.camp-map-actions')!.hidden = !show
    if (!id) { status.textContent=''; status.classList.add('quiet'); return }
    const {station,moving,visible}=site.state(id)
    label.firstElementChild!.textContent = `${id} · ${site.role(id)}${visible ? '' : ' · Inside'}`
    const home = app.querySelector<HTMLButtonElement>('[data-home]')!
    const onWatch = site.raid.phase === 'approach' || site.raid.phase === 'withdraw'
    home.textContent = onWatch && site.role(id) === 'Villager' ? 'Take shelter' : id === 'Maud' ? 'Back to fire' : id === 'Rowan' ? 'Back to cottage' : 'Back to camp'
    home.hidden = !show || station==='home' || station==='shelter'
    const where = station==='cart' ? 'the cart' : station==='ground' ? 'your chosen spot' : station==='watch' ? 'the deck' : id==='Rowan' ? 'the cottage' : station==='shelter' ? 'the common tent' : id==='Maud' ? 'the fire' : 'camp'
    status.classList.add('quiet')
    const text = !show ? '' : `${id}, ${site.role(id)}, ${moving ? 'walking to' : visible ? 'at' : 'inside'} ${where}.`
    if (status.textContent !== text) status.textContent = text
  }
  function note(text: string) { status.classList.remove('quiet'); status.textContent = text }
  function select(id: Camper) { site.select(id); orders() }
  function cycle(step: number, ids = site.residents) {
    if (!ids.length) return
    const i = site.selected ? ids.indexOf(site.selected) : -1
    select(i === -1 ? ids[step > 0 ? 0 : ids.length-1] : ids[(i + step + ids.length) % ids.length])
  }
  function send(where: Destination) {
    if (!canOrder()) return
    if (!site.selected) { note('Select a resident in camp first.'); return }
    if (site.order(site.selected,where)) orders()
    else note('Choose an unoccupied spot on the open camp ground.')
  }
  function render() {
    const built = site.built
    const {phase,result,sacks,night} = site.raid, lost = result === 'stolen', active = phase === 'approach' || phase === 'withdraw'
    const stock = `${sacks} ${sacks === 1 ? 'sack' : 'sacks'}`
    const people = site.residents.length, {gold,capacity,cottage,arrived} = site.account
    let title = 'The first watch', copy = 'Select a person, then a spot to watch. The archer stays out; villagers shelter at dusk unless you post them.'
    if (placement) {
      title = 'Place the cottage'; copy = 'Choose a site on the map, then confirm. The cottage adds one bed.'
    } else if (study && phase === 'ready') {
      title = built === 'watch' ? 'Watch post raised' : built === 'cottage' ? 'Rowan’s cottage' : 'Your first timber build'
      copy = built === 'watch' ? 'Maud can see farther from the deck. Select anyone, then open ground or the platform to move.' : built === 'cottage' ? 'Rowan joins the watch. Choose anyone, then open ground to cover the grain or the path.' : 'Try one timber build against the same prowler. This is a separate building study.'
    } else if (night > 1 && phase === 'ready') {
      title = `Watch ${night} preparations`
      copy = 'Boot prints skirt the bend through the meadow. Your posted lookouts stayed where you left them.'
    } else if (active) {
      title = site.raid.witness ? `${site.raid.witness} calls out` : 'On watch'
      copy = !site.raid.witness ? 'Lookouts can see across open grass. Select a shelter to choose someone inside.' : lost ? 'A red hood and a sack of grain, already on the way out.' : result === 'empty' ? 'A red hood leaves the empty cart.' : 'A red hood in the dark. The shout sends the prowler running empty-handed.'
      if (site.raid.witness && phase === 'approach') { title = `${site.raid.witness} spots movement`; copy = 'A red hood comes into view, creeping towards the grain.' }
    } else if (phase === 'finished') {
      const outcome = lost ? `One sack was stolen. ${stock} ${sacks === 1 ? 'remains' : 'remain'}.` : result === 'empty' ? 'The prowler found the cart empty.' : `${result} turned the prowler back. No grain was lost.`
      title = study ? lost ? 'One sack short' : 'The grain is safe' : `Dawn after watch ${night}`
      copy = `${outcome} All ${people} residents are safe.`
      if (!study) {
        copy += ` Camp work earned ${dawnIncome} gold.`
        if (arrived) copy += ` ${arrived} moved into the cottage. A timber hall would give the growing camp a shared shelter.`
        else if (!cottage) copy += ' You can now afford a cottage.'
      }
    }
    heading.textContent = title
    app.querySelector('.camp-copy')!.textContent = copy
    const choose = study && !built && phase === 'ready'
    app.querySelector('.camp-stock')!.innerHTML = choose ? `${glyph('timber')}1 load` : `${glyph('grain')}${stock}`
    app.querySelector<HTMLElement>('.camp-choices')!.hidden = !choose
    app.querySelector<HTMLElement>('.camp-account')!.hidden = study
    app.querySelector('[data-gold]')!.textContent = `${gold} gold`
    app.querySelector('[data-capacity]')!.textContent = `${people} of ${capacity} beds occupied`
    housing.parentElement!.hidden = study || active || cottage || !!placement
    housing.disabled = gold < cottagePrice
    housing.querySelector('small')!.textContent = gold < cottagePrice
      ? `${cottagePrice} gold · +1 bed · earn ${cottagePrice - gold} more at dawn` : `${cottagePrice} gold · +1 bed`
    confirm.hidden = !placement
    app.querySelector<HTMLButtonElement>('[data-cancel]')!.hidden = !placement
    renderPlacement()
    const start = app.querySelector<HTMLButtonElement>('[data-watch]')!
    start.hidden = active || choose || !!placement
    start.textContent = phase !== 'finished' ? (night === 1 ? 'Begin watch' : `Begin watch ${night}`)
      : study ? 'Replay with full cart' : `Prepare for watch ${night + 1}`
    app.querySelector<HTMLButtonElement>('[data-restart]')!.hidden = !study || active || !built
    orders()
  }
  function renderPlacement() {
    confirm.disabled = !placement?.chosen || !!placement.issue
    const text = placement ? placement.issue ?? (placement.chosen ? 'Site chosen. Build here or choose another spot.' : '') : builtNote
    buildNote.hidden = !text
    buildNote.classList.toggle('is-invalid', !!placement?.issue)
    if (buildNote.textContent !== text) buildNote.textContent = text
  }
  function aimCottage(at:Point, chosen:boolean) {
    placement = {at,chosen,issue:site.previewCottage(at)}
    renderPlacement()
  }
  function closePlacement() {
    placement = undefined; site.previewCottage(); view.canvas.classList.remove('aim')
    render()
  }
  function confirmCottage() {
    if (!placement?.chosen || placement.issue) return
    const issue = site.buyCottage(placement.at)
    if (issue) { aimCottage(placement.at,true); return }
    builtNote = `Cottage raised. Spent ${cottagePrice} gold. A newcomer can take the empty bed at the next dawn.`
    closePlacement(); heading.focus({preventScroll:true})
  }
  const publicPhase = () => site.raid.phase === 'withdraw' && !site.raid.witness ? 'approach' : site.raid.phase
  const view = createScene(world,
    {group:site.group, label:{at:site.labelAt,element:label}, get dusk() { return site.raid.phase === 'approach' || site.raid.phase === 'withdraw' }, update(delta) {
      const before = publicPhase(), witness = site.raid.witness, changed = site.update(delta, orders)
      if (before !== publicPhase() || witness !== site.raid.witness) render()
      return changed
    }})
  view.canvas.setAttribute('aria-label', 'Canvas camp. Select a person, then open ground. Select a shelter to choose someone inside. On the map, Q and E choose residents, W, A, S, D move their destination, C posts them by the cart, and H returns them home. Drag to orbit or scroll to zoom.' +
    (study ? '' : ' When placing a cottage, W, A, S, D move it, Enter selects or confirms the site, and Escape cancels.'))
  view.canvas.tabIndex = 0
  view.canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (placement && key === 'enter') {
      if (!event.repeat) {
        if (placement.chosen) confirmCottage(); else aimCottage(placement.at,true)
      }
    } else if (placement && ['w','a','s','d'].includes(key)) {
      const {x,z} = placement.at
      aimCottage({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')},false)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') view.turn(event.key === 'ArrowLeft' ? -.25 : .25)
    else if (['+', '=', '-'].includes(event.key)) view.zoom(event.key === '-' ? 1/1.15 : 1.15)
    else if (canOrder() && ['q','e'].includes(event.key.toLowerCase())) cycle(event.key.toLowerCase()==='q' ? -1 : 1)
    else if (key==='h') send('home')
    else if (key==='c') send('cart')
    else if (['w','a','s','d'].includes(event.key.toLowerCase())) {
      if (site.selected) {
        const {x,z}=site.state(site.selected).goal
        send({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')})
      } else if (canOrder()) note('Press E or Q to select a resident first.')
    } else return
    event.preventDefault()
  })
  app.addEventListener('keydown',event=>{
    if (event.key !== 'Escape' || !placement) return
    event.preventDefault(); closePlacement(); housing.focus({preventScroll:true})
  })
  app.addEventListener('click', event => {
    const btn = (event.target as Element).closest<HTMLButtonElement>('button')
    if (!btn) return
    const choice = btn.dataset.build
    if (btn.hasAttribute('data-watch')) {
      if (!study && site.raid.phase === 'finished') {
        if (!site.nextWatch()) return
      } else {
        if (!site.beginWatch()) return
        builtNote = ''
      }
    } else if (btn === housing && !btn.disabled) {
      aimCottage({x:-6,z:-3},false); view.canvas.classList.add('aim')
      render(); view.canvas.focus({preventScroll:true}); return
    } else if (btn === confirm) {
      confirmCottage(); return
    } else if (btn.hasAttribute('data-cancel')) {
      closePlacement(); housing.focus({preventScroll:true}); return
    } else if (study && (choice === 'cottage' || choice === 'watch') && site.build(choice)) {
      try { sessionStorage.setItem(store, choice) } catch { /* Memory-only camp. */ }
    } else if (btn.hasAttribute('data-restart')) {
      site.restart(); try { sessionStorage.removeItem(store) } catch { /* Memory-only camp. */ }
    } else if (btn.hasAttribute('data-cycle') && canOrder()) {
      cycle(1); return
    } else if (btn.hasAttribute('data-cart')) {
      send('cart'); return
    } else if (btn.hasAttribute('data-home')) {
      send('home'); view.canvas.focus({preventScroll:true})
      return
    } else return
    render(); (site.raid.phase === 'approach' ? view.canvas : heading).focus({preventScroll:true})
  })
  // A click orders; a camera drag or pinch never does.
  let start: PointerEvent | undefined
  view.canvas.addEventListener('pointerdown', e => { start = e.isPrimary ? e : undefined })
  view.canvas.addEventListener('pointermove', e => {
    if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>6) start=undefined
    if (!placement || placement.chosen || e.buttons) return
    const {point} = view.pointer(e.clientX,e.clientY)
    if (point) aimCottage(point,false)
  })
  view.canvas.addEventListener('pointercancel', () => { start=undefined })
  view.canvas.addEventListener('pointerup', e => {
    const click = start?.pointerId === e.pointerId && e.button === 0 && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) <= 6
    start=undefined
    if (!click) return
    const {point,target} = view.pointer(e.clientX,e.clientY,e.pointerType === 'touch')
    if (placement) { if (point) aimCottage(point,true); return }
    if (!canOrder()) return
    if (target?.kind === 'person' && site.residents.includes(target.id as Camper)) select(target.id as Camper)
    else if (target?.kind === 'plot' && (target.id==='common' || !study && target.id==='cottage')) {
      const inside = site.residents.filter(id => (target.id === 'cottage') === (id === 'Rowan') && site.state(id).station==='shelter' && !site.state(id).visible)
      if (inside.length) cycle(1,inside); else note('No one is inside.')
    }
    else if (target?.kind === 'plot' && (target.id==='cart' || target.id==='watch')) send(target.id)
    else if (target) note('Choose open ground beside the structure.')
    else if (point) send(point)
  })
  render()
}
try { play() } catch (error) {
  app.querySelector('.camp-desk')!.innerHTML = '<h2>The bluff could not be drawn.</h2><p>Canvas camp needs WebGL 2 and hardware acceleration.</p>'
  console.error(error)
}
