import './style.css'
import './camp.css'
import { campProjects, cottagePrice, createCamp, dawnIncome, type Camper, type CampProject, type Destination, type WallOrder } from './camp-site.ts'
import { gatePrice, repairPrice, spanIds, spanNames, timberPlans, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import type { Point } from './model.ts'
import { createScene } from './scene.ts'

const study = new URLSearchParams(location.search).get('camp') === 'study'
document.title = 'Parapet: Canvas camp'
const app = document.querySelector<HTMLElement>('#app')!
const projectIds = Object.keys(campProjects) as CampProject[]
const planIds = Object.keys(timberPlans) as TimberPlan[]
type Placement =
  | {kind:'building'; project:CampProject; at?:Point; chosen:boolean; issue?:string}
  | {kind:'wall'; plan?:TimberPlan; issue?:string}
  | {kind:'gate'; span?:TimberSpan; issue?:string}
const signs = {
  cottage: '<path d="M3 17 16 5l13 12-2 1-11-9L6 18zM7 17v11h18V17M13 28v-8h6v8M21 9V5h3v7"/>',
  watch: '<path d="M3 17h25v3H3zM6 20v8m18-8v8M7 26l14-6M6 17v-6m9 6v-6m9 6V4l6 2-6 3M6 12h18M3 29l6-9m-4 6h5m-2-3h4"/>',
  timber: '<path d="m6 13 12-7c4-2 9 4 5 7L11 20M6 13c5-2 9 5 5 7-4 3-9-4-5-7ZM12 21l11-7c3-1 7 4 4 6l-12 7M12 21c4-1 7 4 3 6-3 1-6-4-3-6Z"/>',
  grain: '<path d="m12 5 3 1 4-2 2 1-3 6c4 3 8 9 7 13-.5 3-4 4-9 4S7 27 7 23c0-5 4-10 7-12zM12 11h8M16 18v6m0-4 3-2"/>',
}
const glyph = (id: keyof typeof signs) => `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${signs[id]}</svg>`
app.innerHTML = `<main class="camp" aria-label="Canvas camp at Alder Bend">
  <div id="world">
    <div class="camp-person"><span></span><button data-home hidden>Return home</button></div>
    <div class="camp-pin camp-destination" style="display:none"></div><div class="camp-pin camp-warning" style="display:none"></div>
  </div><div class="vignette"></div>
  <header class="camp-heading"><p>Parapet · Alder Bend</p><h1>${study ? 'Camp building study' : 'Canvas camp'}</h1></header>
  <a class="camp-exit" href="?sandbox">Fort sandbox</a>
  <section class="camp-desk" aria-label="Camp orders">
    <div class="camp-title"><h2 tabindex="-1"></h2><span class="camp-stock"></span></div>
    <p class="camp-copy" role="status"></p>
    <p class="camp-account" hidden><span data-gold></span><span data-capacity></span></p>
    <p class="camp-sight" role="status" hidden></p>
    <p class="camp-shelter" hidden></p>
    <div class="camp-choices">
      <button data-build="cottage">${glyph('cottage')}<span><strong>Cottage</strong><small>Gain a foot guard</small></span></button>
      <button data-build="watch">${glyph('watch')}<span><strong>Watch post</strong><small>Give Maud high ground</small></span></button>
    </div>
    <div class="camp-choices camp-projects" hidden>
      ${projectIds.map(id=>`<button data-project="${id}" ${id==='cottage' ? 'data-housing' : ''}><span><strong>${campProjects[id].name}</strong><small></small></span></button>`).join('')}
      <button data-perimeter><span><strong>Bank and palisade</strong><small></small></span></button>
      <button data-convert hidden><span><strong>Timber gate</strong><small></small></span></button>
    </div>
    <div class="camp-choices camp-layouts" aria-label="Yard layouts" hidden>
      ${planIds.map(id=>`<button data-plan="${id}"><span><strong>${timberPlans[id].name}</strong><small></small></span></button>`).join('')}
    </div>
    <div class="camp-choices camp-spans" aria-label="Palisade spans" hidden>
      ${spanIds.map(id=>`<button data-span="${id}"><span><strong>${spanNames[id]}</strong><small></small></span></button>`).join('')}
    </div>
    <p class="camp-build-note" role="status" hidden></p>
    <div class="camp-orders">
      <button data-watch>Begin watch</button><button data-restart hidden>Start over</button>
      <button data-confirm hidden>Build here</button><button data-cancel hidden>Cancel</button>
      <button data-gate-leaves hidden>Open gate</button><button data-gate-post hidden>Post at gate</button>
      <button data-wall-post hidden>Post at threatened span</button><button data-deselect hidden>Deselect</button>
      ${spanIds.map(id=>`<button data-repair="${id}" hidden>Repair ${spanNames[id].toLowerCase()} · ${repairPrice} gold</button>`).join('')}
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
  const destination = world.querySelector<HTMLElement>('.camp-destination')!
  const warningMark = world.querySelector<HTMLElement>('.camp-warning')!
  const status = app.querySelector<HTMLElement>('.camp-status')!
  const heading = app.querySelector<HTMLHeadingElement>('h2')!
  const projects = app.querySelector<HTMLElement>('.camp-projects')!
  const projectButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-project]')]
  const perimeterButton = app.querySelector<HTMLButtonElement>('[data-perimeter]')!
  const convert = app.querySelector<HTMLButtonElement>('[data-convert]')!
  const layoutButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-plan]')]
  const spanButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-span]')]
  const repairButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-repair]')]
  const gateLeaves = app.querySelector<HTMLButtonElement>('[data-gate-leaves]')!
  const gatePost = app.querySelector<HTMLButtonElement>('[data-gate-post]')!
  const wallPost = app.querySelector<HTMLButtonElement>('[data-wall-post]')!
  const deselect = app.querySelector<HTMLButtonElement>('[data-deselect]')!
  const confirm = app.querySelector<HTMLButtonElement>('[data-confirm]')!
  const buildNote = app.querySelector<HTMLParagraphElement>('.camp-build-note')!
  const sight = app.querySelector<HTMLParagraphElement>('.camp-sight')!
  const shelterCount = app.querySelector<HTMLParagraphElement>('.camp-shelter')!
  let placement: Placement | undefined, placementButton: HTMLButtonElement | undefined
  let builtNote = ''
  const touchOnly = matchMedia('(hover: none) and (pointer: coarse)').matches
  const howToPost = touchOnly ? 'Tap a resident, then tap a spot to post them.' : 'Click a resident, then right-click a spot to post them.'
  const canOrder = () => !placement && (!study || !!site.built)
  function sightNote(at?:Point|WallOrder|'gate') {
    const id = canOrder() ? site.selected : undefined
    const canSee = site.markSight(id,at)
    const trail = site.raid.night===1 ? 'worn trail' : 'boot prints'
    const message = id && canSee!==undefined ? at ? `${id} ${canSee ? 'could see' : 'could not see'} the ${trail} from here.`
      : site.state(id).moving ? `${id} ${canSee ? 'will' : 'will not'} see the ${trail} from the destination.`
      : `${id} ${canSee ? 'can' : 'cannot'} see the ${trail} from this post.` : ''
    sight.hidden = !message
    if (sight.textContent !== message) sight.textContent = message
  }
  function updateOrderMark() {
    const id = canOrder() ? site.command : undefined
    const state = id && site.state(id)
    const text = state ? state.moving ? `${id} moving · ${Math.max(1,Math.ceil(state.seconds))}s` : `${id} holding` : ''
    if (destination.textContent !== text) {
      destination.textContent = text
      destination.style.display = text ? '' : 'none'
      destination.classList.toggle('holding',!!state && !state.moving)
    }
  }
  function orders() {
    const id=site.selected, show=canOrder()
    const sheltered = site.residents.filter(id=>{
      const state = site.state(id)
      return state.shelter==='hall' && !state.visible
    })
    shelterCount.hidden = !sheltered.length
    if (sheltered.length) shelterCount.textContent = `${sheltered.join(', ')} sheltered in the timber hall.`
    label.style.display = show && id ? '' : 'none'
    deselect.hidden = !show || !id
    const warning = !study && site.raid.warning
    wallPost.hidden = !show || !warning || !id
    if (warning) wallPost.textContent = `Post at ${spanNames[warning].toLowerCase()}`
    app.querySelector<HTMLElement>('.camp-map-actions')!.hidden = !show
    gatePost.hidden = !show || !site.yard.gate || !id
    updateOrderMark()
    if (!id) { status.textContent=''; status.classList.add('quiet'); sightNote(); return }
    const {station,span,moving,visible,shelter}=site.state(id)
    label.firstElementChild!.textContent = `${id} · ${site.role(id)}${visible ? '' : ' · Inside'}`
    const home = app.querySelector<HTMLButtonElement>('[data-home]')!
    const onWatch = site.raid.phase === 'approach' || site.raid.phase === 'withdraw'
    home.textContent = onWatch && site.role(id) === 'Villager' ? 'Take shelter' : id === 'Maud' ? 'Back to fire' : id === 'Rowan' ? 'Back to cottage' : 'Back to camp'
    home.hidden = !show || station==='home' || station==='shelter'
    const where = station==='cart' ? 'the cart' : station==='ground' ? 'your chosen spot' : station==='watch' ? 'the deck' : station==='gate' ? 'the gate post' : span ? `the ${spanNames[span].toLowerCase()}` : shelter==='hall' ? 'the timber hall' : id==='Rowan' ? 'the cottage' : station==='shelter' ? 'the common tent' : id==='Maud' ? 'the fire' : 'camp'
    status.classList.toggle('quiet',!span)
    const text = !show ? '' : `${id}, ${site.role(id)}, ${moving ? 'walking to' : span ? 'holding' : visible ? 'at' : 'inside'} ${where}.`
    if (status.textContent !== text) status.textContent = text
    sightNote()
  }
  function note(text: string) { status.classList.remove('quiet'); status.textContent = text }
  function select(id?: Camper) { site.select(id); orders() }
  function cycle(step: number, ids = site.residents) {
    if (!ids.length) return
    const i = site.selected ? ids.indexOf(site.selected) : -1
    select(i === -1 ? ids[step > 0 ? 0 : ids.length-1] : ids[(i + step + ids.length) % ids.length])
  }
  function send(where: Destination) {
    if (!canOrder()) return
    if (!site.selected) { note('Select a resident in camp first.'); return }
    if (site.order(site.selected,where)) orders()
    else if (typeof where==='object' && 'kind' in where) note('Choose a clear deck spot with a reachable stair.')
    else note(site.yard.gate && !site.yard.open ? 'Choose reachable ground. Unbar the gate before crossing it.' : 'Choose an unoccupied spot you can reach.')
  }
  function render() {
    const built = site.built
    const {phase,result,sacks,night,contact,warning} = site.raid, lost = result === 'stolen', active = phase === 'approach' || phase === 'withdraw'
    const stock = `${sacks} ${sacks === 1 ? 'sack' : 'sacks'}`
    const people = site.residents.length, {gold,capacity,cottage,arrived} = site.account
    const {plan,gate,open,damage} = site.yard
    const contactName = contact ? spanNames[contact.id].toLowerCase() : 'palisade'
    warningMark.style.display = warning ? '' : 'none'
    if (warning) warningMark.textContent = `Footsteps · ${spanNames[warning]}`
    let title = 'The first watch', copy = `${howToPost} Villagers shelter at dusk unless posted.`
    if (placement?.kind==='building') {
      title = `Place the ${campProjects[placement.project].name.toLowerCase()}`
      copy = 'Rings mark clear sites. Choose a spot on the map, then confirm.'
    } else if (placement?.kind==='wall') {
      title = 'Lay out the palisade'; copy = 'The outlines show where each available yard would close. Choose a layout, then confirm.'
    } else if (placement?.kind==='gate') {
      title = 'Choose a gate span'; copy = 'Highlighted spans can take a gate. Its leaves control passage and the deck gives one resident a post.'
    } else if (study && phase === 'ready') {
      title = built === 'watch' ? 'Watch post raised' : built === 'cottage' ? 'Rowan’s cottage' : 'Your first timber build'
      copy = built === 'watch' ? 'Maud can see farther from the deck. Select anyone, then open ground or the platform to move.' : built === 'cottage' ? 'Rowan joins the watch. Choose anyone, then open ground to cover the grain or the path.' : 'Try one timber build against the same prowler. This is a separate building study.'
    } else if (night > 1 && phase === 'ready') {
      title = `Watch ${night} preparations`
      copy = plan ? `${timberPlans[plan].name} encloses the grain. ${gate ? `The gate is ${open ? 'open' : 'barred'}. ` : ''}${touchOnly ? 'Tap' : 'Right-click'} a span to use its deck as a lookout.`
        : 'Boot prints skirt the bend through the meadow. Your posted lookouts stayed where you left them.'
    } else if (active) {
      title = site.raid.witness ? `${site.raid.witness} calls out` : 'On watch'
      copy = !site.raid.witness ? 'Lookouts can see across open grass. Select a shelter to choose someone inside.' : lost ? 'A red hood and a sack of grain, already on the way out.' : result === 'empty' ? 'A red hood leaves the empty cart.' : 'A red hood in the dark. The shout sends the prowler running empty-handed.'
      if (site.raid.witness && phase === 'approach') { title = `${site.raid.witness} spots movement`; copy = 'A red hood comes into view, creeping towards the grain.' }
      else if (contact && (!site.raid.witness || result==='damaged' || result==='blocked')) {
        title = phase==='approach' ? `A knock at the ${contactName}` : result==='damaged' ? 'Timbers split' : 'The yard holds'
        copy = phase==='approach' ? 'Something is testing the barrier. Post someone who can see the approach.' : 'The barrier kept the prowler away from the grain.'
      } else if (warning) {
        title = `Footsteps by the ${spanNames[warning].toLowerCase()}`
        copy = `A lookout on the marked deck can see beyond the wall. ${howToPost}`
      }
    } else if (phase === 'finished') {
      const outcome = result==='damaged' ? `The ${contactName} held but split. ${contact && damage.includes(contact.id) ? `Repair costs ${repairPrice} gold.` : 'The split timbers are repaired.'} No grain was lost.`
        : result==='blocked' ? `The ${contactName} kept the prowler outside. No grain was lost.`
        : lost ? `One sack was stolen. ${stock} ${sacks === 1 ? 'remains' : 'remain'}.`
        : result === 'empty' ? 'The prowler found the cart empty.' : `${result} turned the prowler back. No grain was lost.`
      title = study ? lost ? 'One sack short' : 'The grain is safe' : `Dawn after watch ${night}`
      copy = `${outcome} All ${people} residents are safe.`
      if (!study) {
        copy += ` Camp work earned ${dawnIncome} gold.`
        if (arrived) copy += ` ${arrived} moved into the cottage.`
        else if (!cottage && gold>=cottagePrice) copy += ' You can afford a cottage.'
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
    const buildTime = !study && !active && !placement
    projects.hidden = !buildTime || !!gate && site.completed.length===projectIds.length
    for (const btn of projectButtons) {
      const id = btn.dataset.project as CampProject, {price,effect} = campProjects[id]
      btn.hidden = site.completed.includes(id); btn.disabled = !!site.buildingLock(id)
      btn.querySelector('small')!.textContent = `${price} gold · ${effect}`
    }
    perimeterButton.hidden = !!plan
    perimeterButton.disabled = !site.completed.includes('yard') || gold<timberPlans.track.cost
    perimeterButton.querySelector('small')!.textContent = site.completed.includes('yard') ? 'From 3 gold · Enclose the grain' : 'From 3 gold · Requires work yard'
    convert.hidden = !plan || !!gate; convert.disabled = gold<gatePrice
    convert.querySelector('small')!.textContent = `${gatePrice} gold · Convert a span`
    gateLeaves.hidden = !buildTime || !gate
    gateLeaves.textContent = open ? 'Bar gate' : 'Open barred gate'
    for (const btn of repairButtons) {
      btn.hidden = !buildTime || !damage.includes(btn.dataset.repair as TimberSpan)
      btn.disabled = gold<repairPrice
    }
    app.querySelector('.camp-heading h1')!.textContent = study ? 'Camp building study' : plan ? 'Timber yard' : 'Canvas camp'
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
    app.querySelector<HTMLElement>('.camp-layouts')!.hidden = placement?.kind!=='wall'
    app.querySelector<HTMLElement>('.camp-spans')!.hidden = placement?.kind!=='gate'
    for (const btn of layoutButtons) {
      const id=btn.dataset.plan as TimberPlan, why=placement?.kind==='wall' && site.planIssue(id)
      btn.disabled=!!why; btn.setAttribute('aria-pressed',String(placement?.kind==='wall' && placement.plan===id))
      btn.querySelector('small')!.textContent = why || `${timberPlans[id].cost} gold · ${id==='track' ? 'Near the tents' : 'More meadow and trail inside'}`
    }
    for (const btn of spanButtons) {
      const id=btn.dataset.span as TimberSpan, why=placement?.kind==='gate' && site.gateIssue(id)
      btn.disabled=!!why; btn.setAttribute('aria-pressed',String(placement?.kind==='gate' && placement.span===id))
      btn.querySelector('small')!.textContent = why || `${gatePrice} gold · Add an entrance and post`
    }
    let text = builtNote, label = 'Confirm build', chosen = false
    if (placement?.kind==='building') {
      chosen = placement.chosen
      label = `Build here · ${campProjects[placement.project].price} gold`
      text = placement.issue ?? (chosen ? 'Site chosen. Build here or choose another spot.' : '')
    } else if (placement?.kind==='wall') {
      chosen = !!placement.plan
      text = placement.issue ?? (placement.plan ? `${timberPlans[placement.plan].name} will close around the grain.` : '')
      if (placement.plan) label = `Build enclosure · ${timberPlans[placement.plan].cost} gold`
    } else if (placement?.kind==='gate') {
      chosen = !!placement.span
      text = placement.issue ?? (placement.span ? `${spanNames[placement.span]} will gain a barred gate and a deck post.` : '')
      if (placement.span) label = `Convert span · ${gatePrice} gold`
    }
    confirm.textContent = label
    confirm.disabled = !chosen || !!placement?.issue
    buildNote.hidden = !text
    buildNote.classList.toggle('is-invalid', !!placement?.issue)
    if (buildNote.textContent !== text) buildNote.textContent = text
  }
  function aimProject(at:Point, chosen:boolean) {
    if (placement?.kind!=='building') return
    placement = {...placement,at,chosen,issue:site.previewProject(placement.project,at)}
    renderPlacement()
  }
  function aimPlan(plan:TimberPlan) {
    placement = {kind:'wall',plan,issue:site.planIssue(plan)}
    site.markPlans(plan); renderPlacement()
  }
  function aimGate(span:TimberSpan) {
    placement = {kind:'gate',span,issue:site.gateIssue(span)}
    site.markGateSpans(span); renderPlacement()
  }
  function closePlacement() {
    placement = undefined; site.clearBuildPreview(); view.canvas.classList.remove('aim')
    render()
  }
  function confirmBuild() {
    if (!placement || placement.issue) return
    if (placement.kind==='building' && placement.chosen && placement.at) {
      const {project,at} = placement, {name,price} = campProjects[project]
      if (site.buyProject(project,at)) { aimProject(at,true); return }
      builtNote = `${name} raised. Spent ${price} gold. ${project==='cottage' ? 'A newcomer can take the empty bed at dawn.' : project==='hall' ? 'Unposted villagers will shelter here at dusk.' : 'You can commission a palisade.'}`
    } else if (placement.kind==='wall' && placement.plan) {
      if (site.buyPlan(placement.plan)) { aimPlan(placement.plan); return }
      const {name,cost} = timberPlans[placement.plan]
      builtNote = `${name} enclosed. Spent ${cost} gold. Convert a span to add a gate.`
    } else if (placement.kind==='gate' && placement.span) {
      if (site.buyGate(placement.span)) { aimGate(placement.span); return }
      builtNote = `${spanNames[placement.span]} converted. Spent ${gatePrice} gold. The new gate is barred.`
    } else return
    closePlacement(); heading.focus({preventScroll:true})
  }
  const publicPhase = () => site.raid.phase === 'withdraw' && !site.raid.witness && !site.raid.contact ? 'approach' : site.raid.phase
  const view = createScene(world,
    {group:site.group, label:{at:site.labelAt,element:label}, markers:[{at:site.destinationAt,element:destination},{at:site.warningAt,element:warningMark}],
      get dusk() { return site.raid.phase === 'approach' || site.raid.phase === 'withdraw' }, update(delta) {
      const before = publicPhase(), {witness,contact,warning} = site.raid, changed = site.update(delta, orders)
      if (before !== publicPhase() || witness !== site.raid.witness || contact !== site.raid.contact || warning !== site.raid.warning) render()
      updateOrderMark()
      return changed
    }})
  view.canvas.setAttribute('aria-label', `Canvas camp. ${study ? 'Select a resident, then click ground to move.' : howToPost} Select a shelter to choose someone inside. Escape deselects. Q and E choose residents, W, A, S, D move their destination, C posts them by the cart, and H returns them home. Drag to orbit or scroll to zoom.` +
    (study ? '' : ' G posts at the gate. F posts at the threatened span when footsteps are heard. When placing a building, W, A, S, D move it, Enter selects or confirms the site, and Escape cancels.'))
  view.canvas.tabIndex = 0
  view.canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (placement && key === 'enter') {
      if (!event.repeat) {
        if (placement.kind==='building' && !placement.chosen && placement.at) aimProject(placement.at,true)
        else confirmBuild()
      }
    } else if (placement?.kind==='building' && ['w','a','s','d'].includes(key)) {
      const {x,z} = placement.at ?? campProjects[placement.project].preferred
      aimProject({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')},false)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') view.turn(event.key === 'ArrowLeft' ? -.25 : .25)
    else if (['+', '=', '-'].includes(event.key)) view.zoom(event.key === '-' ? 1/1.15 : 1.15)
    else if (canOrder() && ['q','e'].includes(event.key.toLowerCase())) cycle(event.key.toLowerCase()==='q' ? -1 : 1)
    else if (key==='h') send('home')
    else if (key==='c') send('cart')
    else if (key==='g' && site.yard.gate) send('gate')
    else if (key==='f' && site.raid.warning) send({kind:'wall',id:site.raid.warning})
    else if (['w','a','s','d'].includes(event.key.toLowerCase())) {
      if (site.selected) {
        const {x,z}=site.state(site.selected).goal
        send({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')})
      } else if (canOrder()) note('Press E or Q to select a resident first.')
    } else return
    event.preventDefault()
  })
  app.addEventListener('keydown',event=>{
    if (event.key !== 'Escape') return
    if (placement) { event.preventDefault(); closePlacement(); placementButton?.focus({preventScroll:true}) }
    else if (site.selected) { event.preventDefault(); select(); view.canvas.focus({preventScroll:true}) }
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
    } else if (btn.dataset.project && !btn.disabled) {
      const project = btn.dataset.project as CampProject, sites = site.markSites(project)
      placement = {kind:'building',project,chosen:false,issue:sites.length ? undefined : 'Clear a resident order, or look for open ground on the bluff.'}
      if (sites[0]) aimProject(sites[0],false)
      placementButton = btn; view.canvas.classList.add('aim')
      render(); view.canvas.focus({preventScroll:true}); return
    } else if (btn === perimeterButton) {
      placement = {kind:'wall'}; placementButton = btn
      site.markPlans(); view.focus({x:-1.8,z:1.2},1.12); render()
      layoutButtons.find(button=>!button.disabled)?.focus({preventScroll:true}); return
    } else if (btn === convert) {
      placement = {kind:'gate'}; placementButton = btn
      site.markGateSpans(); render()
      spanButtons.find(button=>!button.disabled)?.focus({preventScroll:true}); return
    } else if (btn.dataset.plan && placement?.kind==='wall') {
      aimPlan(btn.dataset.plan as TimberPlan); return
    } else if (btn.dataset.span && placement?.kind==='gate') {
      aimGate(btn.dataset.span as TimberSpan); return
    } else if (btn === confirm) {
      confirmBuild(); return
    } else if (btn.hasAttribute('data-cancel')) {
      closePlacement(); placementButton?.focus({preventScroll:true}); return
    } else if (btn.dataset.repair) {
      const id = btn.dataset.repair as TimberSpan, issue = site.buyRepair(id)
      builtNote = issue ?? `${spanNames[id]} repaired. Spent ${repairPrice} gold.`
    } else if (btn === gateLeaves) {
      builtNote = site.toggleGate() ?? (site.yard.open ? 'The gate is open. Residents can pass through.' : 'The gate is barred. The passage is closed.')
    } else if (btn === gatePost) {
      send('gate'); return
    } else if (btn === wallPost && site.raid.warning) {
      send({kind:'wall',id:site.raid.warning}); return
    } else if (btn === deselect) {
      select(); view.canvas.focus({preventScroll:true}); return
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
  // A drag or pinch only moves the camera.
  let start: PointerEvent | undefined
  world.addEventListener('contextmenu',event=>event.preventDefault())
  view.canvas.addEventListener('pointerdown', e => { start = e.isPrimary ? e : undefined })
  view.canvas.addEventListener('pointermove', e => {
    if (start && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)>6) start=undefined
    if (e.buttons) return
    if (placement?.kind==='building' && !placement.chosen) {
      const {point} = view.pointer(e.clientX,e.clientY)
      if (point) aimProject(point,false)
    } else if (!placement && !study && site.selected) {
      const {point,target,surface} = view.pointer(e.clientX,e.clientY,false,true)
      sightNote(target?.kind==='wall' ? {kind:'wall',id:target.id as TimberSpan,at:surface} : target ? undefined : point)
    }
  })
  view.canvas.addEventListener('pointerleave',()=>sightNote())
  view.canvas.addEventListener('pointercancel', () => { start=undefined })
  view.canvas.addEventListener('pointerup', e => {
    const click = start?.pointerId === e.pointerId && e.button === start.button && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) <= 6
    start=undefined
    if (!click || (e.button!==0 && e.button!==2)) return
    const touch = e.pointerType==='touch', secondary = e.button===2
    const {point,target,surface} = view.pointer(e.clientX,e.clientY,touch,secondary && !placement)
    if (placement) {
      if (secondary) return
      if (placement.kind==='building' && point) aimProject(point,true)
      if (placement.kind==='wall' && point) {
        const plan = site.pickPlan(point)
        if (plan) aimPlan(plan)
      }
      if (placement.kind==='gate' && target?.kind==='wall') aimGate(target.id as TimberSpan)
      return
    }
    if (!canOrder()) return
    if (!secondary && target?.kind === 'person' && site.residents.includes(target.id as Camper)) {
      const id = target.id as Camper
      select(id===site.selected && !touch ? undefined : id)
      return
    }
    if (!secondary && !touch && !study && site.selected) { select(); return }
    if (!secondary && target?.kind === 'plot' && (target.id==='common' || !study && ['cottage','hall'].includes(target.id))) {
      const inside = site.residents.filter(id => {
        const state=site.state(id)
        return state.shelter === target.id && !state.visible
      })
      if (inside.length) cycle(1,inside); else note('No one is inside.')
      return
    }
    if (!secondary && !touch && !study) return
    if (target?.kind === 'plot' && (target.id==='cart' || target.id==='watch')) send(target.id)
    else if (target?.kind === 'wall') send({kind:'wall',id:target.id as TimberSpan,at:surface})
    else if (target) note('Choose open ground beside the structure.')
    else if (point) send(point)
  })
  render()
}
try { play() } catch (error) {
  app.querySelector('.camp-desk')!.innerHTML = '<h2>The bluff could not be drawn.</h2><p>Canvas camp needs WebGL 2 and hardware acceleration.</p>'
  console.error(error)
}
