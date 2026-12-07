import './style.css'
import './camp.css'
import { campProjects, commonSite, createCamp, reserveCapacity, shelterUpgrade, type Camper, type CampProject, type Destination, type WallOrder } from './camp-site.ts'
import { gatePrice, palisadePrice, repairPrice, spanIds, spanNames, stoneGatePrice, stoneSpanPrice, timberPlans, type Masonry, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import type { Point } from './model.ts'
import { raisedRefuge, refugeWorks, type RefugeWork } from './camp-refuge.ts'
import { createScene } from './scene.ts'

const study = new URLSearchParams(location.search).get('camp') === 'study'
document.title = 'Parapet: Canvas camp'
const app = document.querySelector<HTMLElement>('#app')!
const projectIds = Object.keys(campProjects) as CampProject[]
const planIds = Object.keys(timberPlans) as TimberPlan[]
type Placement =
  | {kind:'building'; project:CampProject; at?:Point; chosen:boolean; issue?:string}
  | {kind:'wall'; plan?:TimberPlan; issue?:string}
  | {kind:'raise'; issue?:string}
  | {kind:'gate'; span?:TimberSpan; issue?:string}
  | {kind:'masonry'; project:Masonry; span?:TimberSpan; issue?:string}
  | {kind:'refuge'; work:RefugeWork; issue?:string}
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
    <div class="camp-pin camp-intercept" style="display:none"></div>
  </div><div class="vignette"></div>
  <header class="camp-heading"><p>Parapet · Alder Bend</p><h1>${study ? 'Camp building study' : 'Canvas camp'}</h1></header>
  <a class="camp-exit" href="?sandbox">Fort sandbox</a>
  <section class="camp-desk" aria-label="Camp orders">
    <div class="camp-title"><h2 tabindex="-1"></h2><span class="camp-stock"></span></div>
    <p class="camp-copy" role="status"></p>
    <p class="camp-account" hidden><span data-gold></span><span data-capacity></span><span data-reserve hidden></span><span data-protected hidden></span></p>
    <p class="camp-income" hidden></p>
    <p class="camp-sight" role="status" hidden></p>
    <p class="camp-intercept-note" hidden></p>
    <p class="camp-shelter" hidden></p>
    <div class="camp-choices">
      <button data-build="cottage">${glyph('cottage')}<span><strong>Cottage</strong><small>Gain a foot guard</small></span></button>
      <button data-build="watch">${glyph('watch')}<span><strong>Watch post</strong><small>Give Maud high ground</small></span></button>
    </div>
    <div class="camp-choices camp-projects" hidden>
      ${projectIds.map(id=>`<button data-project="${id}" ${id==='cottage' ? 'data-housing' : ''}><span><strong>${campProjects[id].name}</strong><small></small></span></button>`).join('')}
      <button data-perimeter><span><strong>Low wooden fence</strong><small></small></span></button>
      <button data-raise><span><strong>Bank and palisade</strong><small></small></span></button>
      <button data-convert hidden><span><strong>Timber gate</strong><small></small></span></button>
      <button data-stone-gate hidden><span><strong>Stone gatehouse</strong><small></small></span></button>
      <button data-stone-wall hidden><span><strong>Stone curtain</strong><small></small></span></button>
      ${(Object.keys(refugeWorks) as RefugeWork[]).map(work=>`<button data-refuge-work="${work}" hidden><span><strong>${refugeWorks[work].name}</strong><small></small></span></button>`).join('')}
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
      <button data-confirm hidden>Build here</button><button data-raised-site hidden>Choose raised shelf</button><button data-cancel hidden>Cancel</button>
      <button data-gate-leaves hidden>Open gate</button><button data-gate-post hidden>Post at gate</button>
      <button data-lookout-post hidden>Post at lookout</button><button data-wall-post hidden>Post at threatened span</button><button data-fallback hidden>Shelter in refuge</button><button data-shelter-villagers hidden>Send villagers to refuge</button><button data-deselect hidden>Deselect</button>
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
  const interceptMark = world.querySelector<HTMLElement>('.camp-intercept')!
  const interceptNote = app.querySelector<HTMLElement>('.camp-intercept-note')!
  const stoneGate = app.querySelector<HTMLButtonElement>('[data-stone-gate]')!
  const stoneWall = app.querySelector<HTMLButtonElement>('[data-stone-wall]')!
  const warningMark = world.querySelector<HTMLElement>('.camp-warning')!
  const status = app.querySelector<HTMLElement>('.camp-status')!
  const heading = app.querySelector<HTMLHeadingElement>('h2')!
  const desk = app.querySelector<HTMLElement>('.camp-desk')!
  const refugeButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-refuge-work]')]
  const fallback = app.querySelector<HTMLButtonElement>('[data-fallback]')!
  const shelterVillagers = app.querySelector<HTMLButtonElement>('[data-shelter-villagers]')!
  const projects = app.querySelector<HTMLElement>('.camp-projects')!
  const projectButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-project]')]
  const perimeterButton = app.querySelector<HTMLButtonElement>('[data-perimeter]')!
  const raiseButton = app.querySelector<HTMLButtonElement>('[data-raise]')!
  const convert = app.querySelector<HTMLButtonElement>('[data-convert]')!
  const layoutButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-plan]')]
  const spanButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-span]')]
  const repairButtons = [...app.querySelectorAll<HTMLButtonElement>('[data-repair]')]
  const gateLeaves = app.querySelector<HTMLButtonElement>('[data-gate-leaves]')!
  const gatePost = app.querySelector<HTMLButtonElement>('[data-gate-post]')!
  const lookoutPost = app.querySelector<HTMLButtonElement>('[data-lookout-post]')!
  const wallPost = app.querySelector<HTMLButtonElement>('[data-wall-post]')!
  const deselect = app.querySelector<HTMLButtonElement>('[data-deselect]')!
  const confirm = app.querySelector<HTMLButtonElement>('[data-confirm]')!
  const raisedSite = app.querySelector<HTMLButtonElement>('[data-raised-site]')!
  const buildNote = app.querySelector<HTMLParagraphElement>('.camp-build-note')!
  const sight = app.querySelector<HTMLParagraphElement>('.camp-sight')!
  const shelterCount = app.querySelector<HTMLParagraphElement>('.camp-shelter')!
  let placement: Placement | undefined, placementButton: HTMLButtonElement | undefined
  let restoreView:(()=>void) | undefined, inspectBuilt:(()=>void) | undefined
  let prospective:Destination | undefined, forecastClock = 0
  let builtNote = ''
  const touchOnly = matchMedia('(hover: none) and (pointer: coarse)').matches
  const howToPost = touchOnly ? 'Tap a resident, then tap a spot to post them.' : 'Click a resident, then right-click a spot to post them.'
  const canOrder = () => !placement && (!study || !!site.built)
  const refugeName = () => site.refuge.stage==='hold' ? 'Timber strongpoint' : refugeWorks[site.refuge.stage].name
  function sightNote(at?:Point|WallOrder|'gate'|'lookout') {
    if (placement?.kind==='gate' || placement?.kind==='masonry' || placement?.kind==='refuge') return
    const id = canOrder() ? site.selected : undefined
    const canSee = site.markSight(id,at)
    const {night,target,phase} = site.raid
    const trail = night===1 ? 'worn trail' : target && (phase==='approach' || phase==='withdraw') ? 'approach' : 'boot prints'
    const message = id && canSee!==undefined ? at ? `${id} ${canSee ? 'could see' : 'could not see'} the ${trail} from here.`
      : site.state(id).moving ? `${id} ${canSee ? 'will' : 'will not'} see the ${trail} from the destination.`
      : `${id} ${canSee ? 'can' : 'cannot'} see the ${trail} from this post.` : ''
    sight.hidden = !message
    if (sight.textContent !== message) sight.textContent = message
  }
  function updateIntercept() {
    const id = site.selected, actual = site.firstSight
    const phase = site.raid.phase
    let pin = '', note = ''
    function mark(at:typeof site.interceptAt,text:string) {
      site.interceptAt.copy(at).y += .68
      pin = text
    }
    if (!study && !placement && site.raid.night>1 && actual && (phase==='approach' || phase==='withdraw')) {
      mark(actual.at,`${actual.id} spotted from here`)
    } else if (id && !placement && site.warningOrder && site.yard.raised) {
      const where = prospective ?? (site.state(id).moving ? undefined : site.warningOrder)
      const estimate = site.predictIntercept(id,where)
      if (estimate) {
        const time = Math.max(1,Math.ceil(estimate.seconds))
        mark(estimate.at,`${id} · sight in ~${time}s`)
        const moment = estimate.moving ? 'while moving' : 'from the post'
        const result = estimate.alarmOnly ? 'Can call out. Maud is needed to turn them back.'
          : estimate.canTurn ? estimate.afterContact ? 'The barrier buys enough time to turn them back.' : 'Enough time to turn them back.'
          : 'Too late to turn them back on this route.'
        note = `${where ? 'If ordered now' : 'On this route'}, first sight in ~${time}s ${moment}. ${result}`
      } else note = `This route gives ${id} no clear sight before the threat reaches its objective.`
    }
    if (!wallPost.hidden && id && site.warningOrder && !actual) {
      const quote = site.predictIntercept(id,site.warningOrder)
      const label = `Post at ${spanNames[site.warningOrder.id].toLowerCase()}`
      const timing = quote?.alarmOnly ? 'Call out' : quote?.canTurn ? 'In time' : 'Too late'
      if (wallPost.textContent!==`${label} · ${timing}`) {
        wallPost.setAttribute('aria-label',label)
        wallPost.textContent = `${label} · ${timing}`
        wallPost.classList.toggle('late',timing==='Too late')
      }
    }
    interceptMark.classList.toggle('actual',!!actual)
    if (interceptMark.textContent!==pin) {
      interceptMark.textContent=pin; interceptMark.style.display=pin ? '' : 'none'
    }
    interceptNote.hidden = !note
    if (interceptNote.textContent!==note) interceptNote.textContent=note
  }
  function frameDesk() {
    const onWatch = site.raid.phase==='approach' || site.raid.phase==='withdraw'
    const at = site.selected ? site.labelAt : site.raid.yardExposed && site.refuge.built ? site.refuge.at : undefined
    let right = !study && !placement && site.raid.night===1 && site.raid.phase==='ready' && innerWidth>1080 && innerHeight>580
    if (!placement && onWatch && at && innerWidth>1080 && innerHeight>580) {
      const point = view.screenPoint(at), bounds = desk.getBoundingClientRect()
      right = point.x>=0 && point.x<bounds.width+42 && point.y>bounds.top-32
    }
    desk.classList.toggle('camp-desk-right',right)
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
      return (state.shelter==='hall' || state.shelter==='rough') && !state.visible
    })
    shelterCount.hidden = !sheltered.length
    const indoors = site.refuge.indoors
    shelterCount.hidden = !sheltered.length && !indoors.length
    shelterCount.textContent = indoors.length ? `${indoors.join(', ')} sheltered in the ${refugeName()}.`
      : sheltered.length ? `${sheltered.join(', ')} sheltered in the ${site.shelterStage==='rough' ? 'rough' : 'timber'} hall.` : ''
    label.style.display = show && id ? '' : 'none'
    deselect.hidden = !show || !id
    const warning = !study && site.raid.warning
    wallPost.hidden = !show || !warning || !id || !site.yard.raised
    if (warning && wallPost.getAttribute('aria-label')!==`Post at ${spanNames[warning].toLowerCase()}`) {
      wallPost.textContent = `Post at ${spanNames[warning].toLowerCase()}`
      wallPost.setAttribute('aria-label',wallPost.textContent)
    }
    const risk = site.raid.yardRisk || site.raid.yardExposed && site.raid.phase==='approach'
    fallback.hidden = !show || !site.refuge.built || !id || site.state(id).station==='refuge'
    fallback.textContent = `Shelter ${id ?? ''} in refuge`
    shelterVillagers.hidden = !show || !site.refuge.built || !risk ||
      site.residents.every(person=>site.role(person)!=='Villager' || site.state(person).station==='refuge')
    app.querySelector<HTMLElement>('.camp-map-actions')!.hidden = !show
    gatePost.hidden = !show || !site.yard.gate || !id
    lookoutPost.hidden = !show || !site.account.lookout || !id
    updateOrderMark(); updateIntercept()
    if (!id) { status.textContent=''; status.classList.add('quiet'); sightNote(); return }
    const {station,span,moving,visible,shelter}=site.state(id)
    label.firstElementChild!.textContent = `${id} · ${site.role(id)}${visible ? '' : ' · Inside'}`
    const home = app.querySelector<HTMLButtonElement>('[data-home]')!
    const onWatch = site.raid.phase === 'approach' || site.raid.phase === 'withdraw'
    home.textContent = onWatch && site.role(id) === 'Villager' ? 'Take shelter' : id === 'Maud' ? 'Back to fire' : id === 'Rowan' ? 'Back to cottage' : 'Back to camp'
    home.hidden = !show || station==='home' || station==='shelter'
    const where = station==='refuge' ? refugeName() : station==='cart' ? 'the cart' : station==='ground' ? 'your chosen spot' : station==='watch' ? 'the deck' : station==='gate' ? 'the gate post' : station==='lookout' ? 'the lookout platform' : station==='yard' ? 'the work yard'
      : span ? `the ${spanNames[span].toLowerCase()}` : shelter==='hall' ? 'the timber hall' : shelter==='rough' ? 'the rough hall' : id==='Rowan' ? 'the cottage' : station==='shelter' ? 'the common tent' : id==='Maud' ? 'the fire' : 'camp'
    status.classList.toggle('quiet',!span && station!=='lookout' && station!=='refuge')
    const text = !show ? '' : `${id}, ${site.role(id)}, ${moving ? 'walking to' : span ? 'holding' : visible ? 'at' : 'inside'} ${where}.`
    if (status.textContent !== text) status.textContent = text
    sightNote()
  }
  function note(text: string) { status.classList.remove('quiet'); status.textContent = text }
  function select(id?: Camper) { prospective = undefined; site.select(id); orders() }
  function cycle(step: number, ids = site.residents) {
    if (!ids.length) return
    const i = site.selected ? ids.indexOf(site.selected) : -1
    select(i === -1 ? ids[step > 0 ? 0 : ids.length-1] : ids[(i + step + ids.length) % ids.length])
  }
  function send(where: Destination) {
    if (!canOrder()) return
    if (!site.selected) { note('Select a resident in camp first.'); return }
    prospective = undefined
    if (site.order(site.selected,where)) orders()
    else if (typeof where==='object' && 'kind' in where) note(site.yard.raised ? 'Choose a clear deck spot with a reachable stair.' : 'The low fence has no deck. Post on clear ground beside it.')
    else note(site.yard.gate && !site.yard.open ? 'Choose reachable ground. Unbar the gate before crossing it.' : 'Choose an unoccupied spot you can reach.')
  }
  function updateWarning() {
    const {warning,seconds,firstLight,contact} = site.raid
    const name = warning && (site.yard.plan ? spanNames[warning] : 'Meadow approach')
    const text = name ? `${firstLight ? 'Raiders' : 'Footsteps'} · ${name}${seconds ? ` · ${seconds}s` : contact ? ' · At the barrier' : ''}` : ''
    if (warningMark.textContent !== text) {
      warningMark.textContent = text
      warningMark.style.display = text ? '' : 'none'
    }
  }
  function render() {
    const built = site.built
    const {phase,result,sacks,night,taken,contact,warning,fenceCrossed,firstLight,nextFirstLight} = site.raid
    const refuge = site.refuge, exposed = site.raid.yardExposed
    const lost = result === 'stolen', active = phase === 'approach' || phase === 'withdraw'
    const stock = `${sacks} ${sacks === 1 ? 'sack' : 'sacks'}`
    const people = site.residents.length, {gold,capacity,arrived,stores,reserve,restored,banked,income} = site.account
    const {plan,raised,gate,open,damage,stoneGate:gatehouse,stone} = site.yard
    const contactName = contact ? spanNames[contact.id].toLowerCase() : 'palisade'
    const damageWord = contact?.stone ? 'chipped' : 'split'
    updateWarning()
    let title = 'The first watch', copy = `${howToPost} Villagers shelter at dusk unless posted.`
    const firstSight = site.firstSight
    if (placement?.kind==='building') {
      const id = placement.project
      title = `${shelterUpgrade(id) ? 'Preview the' : 'Place the'} ${campProjects[id].name.toLowerCase()}`
      copy = shelterUpgrade(id) ? 'The shared doorway and shelter stay on this plot.'
        : id==='hold' ? 'Choose a clear plot. A Shell keep needs the full raised shelf inside the Wide meadow yard.'
        : 'Choose a ring or clear ground. Confirm the site before paying.'
    } else if (placement?.kind==='wall') {
      title = 'Lay out the low fence'; copy = 'Choose a line around the camp. The worn track keeps an opening.'
    } else if (placement?.kind==='raise') {
      title = 'Raise the existing fence'; copy = 'The upper line shows the new walk. The track opening closes until you convert a span into a gate.'
    } else if (placement?.kind==='gate') {
      title = 'Choose a gate span'; copy = 'Highlighted spans can take a gate. Its leaves control passage and the deck gives one resident a post.'
    } else if (placement?.kind==='masonry') {
      title = placement.project==='stonegate' ? 'Preview the stone gatehouse' : 'Choose a curtain span'
      copy = placement.project==='stonegate' ? 'The arch uses your existing passage and joins the wall walk.'
        : `${stone.length} of ${spanIds.length} curtain spans in stone. Choose a highlighted run to rebuild on its current footing.`
    } else if (placement?.kind==='refuge') {
      const work = placement.work
      title = work==='ready' ? 'Fit out the inner refuge' : `Preview the ${refugeWorks[work].name.toLowerCase()}`
      copy = work==='ready' ? 'Protect a source of water and one reserve sack from the yard.'
        : 'The shelter stays on the same footprint with the same entrance.'
    } else if (study && phase === 'ready') {
      title = built === 'watch' ? 'Watch post raised' : built === 'cottage' ? 'Rowan’s cottage' : 'Your first timber build'
      copy = built === 'watch' ? 'Maud can see farther from the deck. Select anyone, then open ground or the platform to move.' : built === 'cottage' ? 'Rowan joins the watch. Choose anyone, then open ground to cover the grain or the path.' : 'Try one timber build against the same prowler. This is a separate building study.'
    } else if (night > 1 && phase === 'ready') {
      title = firstLight ? `First light · Watch ${night} preparations` : `Watch ${night} preparations`
      copy = firstLight ? `Three raiders are expected at sunrise. Look for the map cue and give Maud a clear view of their approach.${open ? ' The gate is open.' : ''}`
        : plan ? raised ? gate ? `The ${spanNames[gate].toLowerCase()} gate is ${open ? 'open' : 'barred'}. Watch for footsteps before sending a lookout.`
        : `${timberPlans[plan].name} encloses the grain. ${touchOnly ? 'Tap' : 'Right-click'} a span to use its deck as a lookout.`
        : 'The rails slow the prowler. Post on clear ground with a view of the boot prints.'
        : 'Boot prints skirt the bend through the meadow. Your posted lookouts stayed where you left them.'
    } else if (active && exposed && phase==='approach') {
      title = firstLight ? 'First light · Yard exposed' : 'The yard is exposed'
      copy = `${site.raid.forced ? 'The damaged gate was forced. ' : 'The threat came through the open gate. '}${refuge.built ? 'Send residents to the refuge. The hall and cart are exposed.' : 'Hold the approach if you can. The hall and cart are exposed.'}`
    } else if (active && firstLight) {
      const approach = warning && (plan ? spanNames[warning].toLowerCase() : 'meadow approach')
      title = phase==='withdraw' ? 'First light · Raiders retreat' : contact ? `First light · At the ${contactName}`
        : approach ? `First light · Raiders near the ${approach}` : 'First light · Raiders approach'
      copy = phase==='withdraw' ? lost ? `They are carrying off ${taken} ${taken===1 ? 'sack' : 'sacks'} from the cart.`
        : result==='Maud' ? firstSight?.moving ? 'Maud spotted the band on the way to her post and held them in view until they turned.' : 'Maud held them in view and drove the band off.' : contact ? 'The palisade kept the raiders out.' : 'The raiders found the cart empty.'
        : `${site.raid.witness && site.raid.witness!=='Maud' ? `${site.raid.witness} calls out. ` : ''}Maud can turn them back from a post with a clear view. ${howToPost}`
    } else if (active) {
      title = site.raid.witness ? `${site.raid.witness} calls out` : 'On watch'
      copy = !site.raid.witness ? 'Lookouts can see across open grass. Select a shelter to choose someone inside.' : lost ? 'A red hood and a sack of grain, already on the way out.' : result === 'empty' ? 'A red hood leaves the empty cart.' : 'A red hood in the dark. The shout sends the prowler running empty-handed.'
      if (phase==='withdraw' && firstSight?.moving && result===firstSight.id) copy = `${firstSight.id} spotted the prowler on the way to the post. The prowler turned back.`
      if (site.raid.witness && phase === 'approach') { title = `${site.raid.witness} spots movement`; copy = firstSight?.moving
        ? `${firstSight.id} has a clear view before reaching the post.` : 'A red hood comes into view, creeping towards the grain.' }
      else if (contact?.low && phase==='approach') {
        title = 'The prowler reaches the fence'; copy = 'The rails slow the prowler for a moment. Keep a lookout on the ground nearby.'
      } else if (contact && !contact.low && (!site.raid.witness || result==='damaged' || result==='blocked')) {
        title = phase==='approach' ? `A knock at the ${contactName}` : result==='damaged' ? contact.stone ? 'Stone chipped' : 'Timbers split' : 'The yard holds'
        copy = phase==='approach' ? 'Something is testing the barrier. Post someone who can see the approach.' : 'The barrier kept the prowler away from the grain.'
      } else if (warning && site.raid.yardRisk) {
        title = `Footsteps by the ${spanNames[warning].toLowerCase()}`
        copy = refuge.built ? 'This entrance is vulnerable. Send villagers to the refuge or intercept the approach.' : 'This entrance is vulnerable. Intercept the approach to protect the yard.'
      } else if (warning) {
        title = `Footsteps by the ${spanNames[warning].toLowerCase()}`
        const order = `“Post at ${spanNames[warning].toLowerCase()}”`
        copy = raised ? site.selected ? `Choose ${order} to watch this approach.` : `Select a resident, then choose ${order}.`
          : `Post a lookout on clear ground inside the rails. ${howToPost}`
      } else if (fenceCrossed && phase==='approach') {
        title = 'The prowler climbs over'; copy = 'The low rails bought time. The grain is still at risk.'
      }
    } else if (phase === 'finished') {
      const enemy = firstLight ? 'the raiders' : 'the prowler'
      const outcome = result==='damaged' ? `The ${contactName} held but ${damageWord}. ${contact && damage.includes(contact.id) ? `Repair costs ${repairPrice} gold.` : 'The damage is repaired.'} No grain was lost.`
        : result==='blocked' ? `The ${contactName} kept ${enemy} outside. No grain was lost.`
        : lost ? `${taken===1 ? 'One sack was' : `${taken} sacks were`} stolen. ${restored ? refuge.used ? 'The protected reserve put one sack back on the cart. ' : 'Stores put one reserve sack back on the cart. ' : ''}${stock} on the cart.`
        : result === 'empty' ? `${firstLight ? 'The raiders' : 'The prowler'} found the cart empty.` : `${result} turned ${enemy} back. No grain was lost.`
      title = study ? lost ? 'One sack short' : 'The grain is safe' : firstLight ? `Morning after watch ${night}` : `Dawn after watch ${night}`
      copy = `${fenceCrossed ? `${firstLight ? 'The raiders' : 'The prowler'} climbed over the low fence. ` : ''}${outcome} All ${people} residents are safe.`
      if (!study) {
        if (arrived) copy += ` ${arrived} moved into the cottage.`
        if (refuge.shelteredLast.length) copy += ` ${refuge.shelteredLast.join(', ')} sheltered in the ${refugeName()}.`
        if (refuge.rattled.length) copy += ` ${refuge.rattled.join(', ')} will rest through the next watch’s work settlement.`
        if (refuge.outerLost) copy += ' The raiders took one sack from the yard Stores.'
        if (site.raid.forced) copy += ' The forced gate needs repair to bar it again.'
        if (nextFirstLight) copy += ' The next watch starts at sunrise.'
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
    const reserveLabel = app.querySelector<HTMLElement>('[data-reserve]')!
    reserveLabel.hidden = !stores
    reserveLabel.textContent = `${reserve}/${reserveCapacity} reserve sacks`
    const protectedLabel = app.querySelector<HTMLElement>('[data-protected]')!
    protectedLabel.hidden = !refuge.fitted
    protectedLabel.textContent = `Protected water · ${refuge.reserve}/1 sack`
    const incomeLine = app.querySelector<HTMLElement>('.camp-income')!
    incomeLine.hidden = !income || !!placement
    if (income) {
      const sources = [`+${income.camp} gold from camp work`,income.yard.length ? income.yard.map(id=>`+1 from ${id} at the yard`).join(' · ')
        : site.completed.includes('yard') ? 'Work yard idle' : '',...income.cottages.map(id=>`+1 from ${id}`)].filter(Boolean)
      incomeLine.textContent = `${sources.join(' · ')}${banked ? ' · +1 sack to Stores' : ''}`
    }
    const buildTime = !study && !active && !placement
    for (const btn of projectButtons) {
      const id = btn.dataset.project as CampProject, {price,effect} = campProjects[id]
      const lock = site.buildingLock(id)
      btn.hidden = site.completed.includes(id) || id==='hall' && site.shelterStage==='tent' ||
        id==='stores' && site.shelterStage==='tent' || id==='lookout' && !plan || id==='mason' && !site.completed.includes('yard') || id==='hold' && !raised
      btn.disabled = !!lock
      btn.querySelector('small')!.textContent = `${price} gold · ${buildTime && lock ? lock : effect}`
    }
    perimeterButton.hidden = !!plan
    perimeterButton.disabled = gold<timberPlans.track.cost
    perimeterButton.querySelector('small')!.textContent = gold<timberPlans.track.cost ? 'From 1 gold · Earn gold at dawn' : 'From 1 gold · Slows the prowler'
    const raiseLock = site.raiseIssue()
    raiseButton.hidden = raised; raiseButton.disabled = !!raiseLock
    raiseButton.querySelector('small')!.textContent = `${palisadePrice} gold · ${!plan ? 'Needs low fence and work yard' : raiseLock ?? 'Raise the line in place'}`
    convert.hidden = !!gate; convert.disabled = !raised || gold<gatePrice
    convert.querySelector('small')!.textContent = `${gatePrice} gold · ${!raised ? 'Needs palisade' : gold<gatePrice ? 'Earn 1 more at dawn' : 'Convert a span'}`
    const mason = site.completed.includes('mason')
    const gateLock = site.stoneLock('stonegate'), curtainLock = site.stoneLock('stonewall')
    stoneGate.hidden = !mason || gatehouse; stoneGate.disabled = !!gateLock
    stoneWall.hidden = !mason || stone.length===spanIds.length; stoneWall.disabled = !!curtainLock
    stoneGate.querySelector('small')!.textContent = `${stoneGatePrice} gold · ${gateLock ?? 'Rebuild your entrance in place'}`
    stoneWall.querySelector('small')!.textContent = `${stoneSpanPrice} gold per span · ${curtainLock ?? `${stone.length} of ${spanIds.length} in stone`}`
    for (const button of refugeButtons) {
      const work = button.dataset.refugeWork as RefugeWork
      const lock = site.refugeIssue(work)
      button.hidden = !refuge.built || (work==='ready' ? refuge.stage==='hold' || refuge.fitted : refuge.stage!=='hold')
      button.disabled = !!lock && !(work==='shell' && lock.includes('raised shelf'))
      button.querySelector('small')!.textContent = `${refugeWorks[work].price} gold · ${lock ?? (work==='ready'
        ? 'Protect water and one sack' : 'Convert the same strongpoint')}`
    }
    projects.hidden = !buildTime || [...projectButtons,...refugeButtons,perimeterButton,raiseButton,convert,stoneGate,stoneWall].every(button=>button.hidden)
    gateLeaves.hidden = !buildTime || !gate
    gateLeaves.textContent = site.yard.forcedOpen ? 'Gate forced open' : open ? 'Bar gate' : 'Open barred gate'
    gateLeaves.disabled = site.yard.forcedOpen
    for (const btn of repairButtons) {
      btn.hidden = !buildTime || !damage.includes(btn.dataset.repair as TimberSpan)
      btn.disabled = gold<repairPrice
    }
    app.querySelector('.camp-heading h1')!.textContent = study ? 'Camp building study' : site.castle ? 'Developed Castle' : stone.length===spanIds.length ? 'Stone curtain' : stone.length || gatehouse ? 'Mixed masonry' : raised ? 'Timber yard' : plan ? 'Fenced camp' : 'Canvas camp'
    confirm.hidden = !placement
    app.querySelector<HTMLButtonElement>('[data-cancel]')!.hidden = !placement
    renderPlacement()
    const start = app.querySelector<HTMLButtonElement>('[data-watch]')!
    start.hidden = active || choose || !!placement
    start.textContent = phase !== 'finished' ? (night === 1 ? 'Begin watch' : firstLight ? `Begin at first light · Watch ${night}` : `Begin watch ${night}`)
      : study ? 'Replay with full cart' : `Prepare for watch ${night + 1}`
    app.querySelector<HTMLButtonElement>('[data-restart]')!.hidden = !study || active || !built
    orders()
  }
  function renderPlacement() {
    app.querySelector<HTMLElement>('.camp-layouts')!.hidden = placement?.kind!=='wall'
    app.querySelector<HTMLElement>('.camp-spans')!.hidden = placement?.kind!=='gate' && (placement?.kind!=='masonry' || placement.project!=='stonewall')
    for (const btn of layoutButtons) {
      const id=btn.dataset.plan as TimberPlan, why=placement?.kind==='wall' && site.planIssue(id)
      btn.disabled=!!why; btn.setAttribute('aria-pressed',String(placement?.kind==='wall' && placement.plan===id))
      btn.querySelector('small')!.textContent = why || `${timberPlans[id].cost} gold · ${id==='track' ? 'Near the tents' : 'More meadow and trail inside'}`
    }
    for (const btn of spanButtons) {
      const id = btn.dataset.span as TimberSpan
      const masonry = placement?.kind==='masonry'
      const why = masonry ? site.stoneIssue('stonewall',id) : placement?.kind==='gate' && site.gateIssue(id)
      btn.disabled=!!why; btn.setAttribute('aria-pressed',String((placement?.kind==='masonry' || placement?.kind==='gate') && placement.span===id))
      btn.querySelector('small')!.textContent = why || (masonry ? `${stoneSpanPrice} gold · Stone wall walk` : `${gatePrice} gold · Add an entrance and post`)
    }
    let text = builtNote, label = 'Confirm build', chosen = false
    if (placement?.kind==='refuge') {
      chosen = true
      label = `${placement.work==='ready' ? 'Fit out refuge' : 'Convert strongpoint'} · ${refugeWorks[placement.work].price} gold`
      text = placement.issue ?? 'Preview on the existing refuge. Confirm to pay.'
    } else if (placement?.kind==='building') {
      chosen = placement.chosen
      const fixed = shelterUpgrade(placement.project)
      label = `${fixed ? 'Upgrade here' : 'Build here'} · ${campProjects[placement.project].price} gold`
      text = placement.issue ?? (fixed ? 'The new shelter will use the same entrance.' : chosen
        ? placement.project==='hold' && placement.at && site.onShelf(placement.at)
          ? 'Raised shelf chosen. This site can take either stone conversion.'
          : 'Site chosen. Confirm or choose another spot.' : 'Choose a site. The outline shows the footprint.')
    } else if (placement?.kind==='wall') {
      chosen = !!placement.plan
      text = placement.issue ?? (placement.plan ? `${timberPlans[placement.plan].name} will keep the track opening and slow the prowler.` : '')
      if (placement.plan) label = `Build fence · ${timberPlans[placement.plan].cost} gold`
    } else if (placement?.kind==='raise') {
      chosen = true; label = `Raise palisade · ${palisadePrice} gold`
      text = placement.issue ?? 'The same fence line gains a bank, stairs and a lookout deck.'
    } else if (placement?.kind==='gate') {
      chosen = !!placement.span
      text = placement.issue ?? (placement.span ? `The stakes mark the gate on the ${spanNames[placement.span].toLowerCase()}. The shaded ground is visible from its deck. Expect footsteps here next watch.` : '')
      if (placement.span) label = `Convert span · ${gatePrice} gold`
    } else if (placement?.kind==='masonry') {
      chosen = !!placement.span
      if (placement.span) {
        label = placement.project==='stonegate' ? `Build gatehouse · ${stoneGatePrice} gold` : `Rebuild span · ${stoneSpanPrice} gold`
        const gateStaysTimber = placement.project==='stonewall' && placement.span===site.yard.gate && !site.yard.stoneGate
        const raisedDeck = site.yard.stone.includes(placement.span) || placement.span===site.yard.gate && site.yard.stoneGate
        text = placement.issue ?? `${spanNames[placement.span]}. Same footing. ${raisedDeck ? 'Keeps the raised deck.' : 'Raises the deck.'} ${gateStaysTimber
          ? 'The stone sides withstand pressure longer. The entrance stays timber.' : 'Masonry buys three extra seconds under pressure.'}`
      }
    }
    confirm.textContent = label
    confirm.disabled = !chosen || !!placement?.issue
    raisedSite.hidden = placement?.kind!=='building' || placement.project!=='hold' || site.yard.plan!=='meadow'
    buildNote.hidden = !text
    buildNote.classList.toggle('is-invalid', !!placement?.issue)
    if (buildNote.textContent !== text) buildNote.textContent = text
  }
  function aimProject(at:Point, chosen:boolean) {
    if (placement?.kind!=='building') return
    const point = shelterUpgrade(placement.project) ? commonSite : site.snapSite(at)
    placement = {...placement,at:point,chosen,issue:site.previewProject(placement.project,point,chosen)}
    if (chosen && placement.project==='hold') view.focus(point,1.05)
    renderPlacement()
  }
  function beginProject(project:CampProject,button?:HTMLButtonElement) {
    placement = {kind:'building',project,chosen:false}
    if (project==='hold') { restoreView=inspectBuilt ?? view.saveFrame(); inspectBuilt=undefined }
    if (shelterUpgrade(project)) aimProject(commonSite,true)
    else {
      const sites = site.markSites(project)
      if (sites[0]) aimProject(sites[0],false)
      else placement.issue = 'Clear a resident order, or look for open ground inside the camp.'
    }
    placementButton = button
    view.canvas.classList.toggle('aim',!shelterUpgrade(project))
    render(); view.canvas.focus({preventScroll:true})
  }
  function aimPlan(plan:TimberPlan) {
    placement = {kind:'wall',plan,issue:site.planIssue(plan)}
    site.markPlans(plan); renderPlacement()
  }
  function aimGate(span:TimberSpan) {
    placement = {kind:'gate',span,issue:site.gateIssue(span)}
    const at = site.markGateSpans(span)
    if (at) view.focus(at,1.12)
    site.markSight(undefined,undefined,span); renderPlacement()
  }
  function aimStone(project:Masonry,span?:TimberSpan) {
    placement = {kind:'masonry',project,span,issue:span ? site.stoneIssue(project,span) : undefined}
    const at = site.markStone(project,span)
    if (at && span) view.focus(at,1.12)
    sight.hidden = true; render()
  }
  function closePlacement(keepView = false) {
    placement = undefined; site.clearBuildPreview(); view.canvas.classList.remove('aim')
    if (keepView) inspectBuilt = restoreView
    else restoreView?.()
    restoreView = undefined
    render()
  }
  function confirmBuild() {
    if (!placement || placement.issue) return
    const keepView = placement.kind==='masonry' || placement.kind==='gate' || placement.kind==='refuge' || placement.kind==='building' && placement.project==='hold'
    const castleBefore = site.castle
    if (placement.kind==='building' && placement.chosen && placement.at) {
      const {project,at} = placement, {name,price} = campProjects[project]
      if (site.buyProject(project,at)) { aimProject(at,true); return }
      builtNote = `${name} built. Spent ${price} gold. ${project==='cottage' ? 'A newcomer can take the empty bed at dawn.' : shelterUpgrade(project)
        ? 'Unposted villagers still use the shared doorway at dusk.' : project==='yard' ? 'A worker earns 1 gold here at each settlement.'
        : project==='stores' ? 'Workers fill the reserve at watch settlement. It can replace a stolen sack.'
        : project==='mason' ? 'The stone gatehouse and curtain spans can now be quoted separately.'
        : project==='hold' ? 'Order residents here when the yard is at risk.' : 'Post a resident on the platform to get earlier warning.'}`
    } else if (placement.kind==='wall' && placement.plan) {
      if (site.buyPlan(placement.plan)) { aimPlan(placement.plan); return }
      const {name,cost} = timberPlans[placement.plan]
      builtNote = `Low fence built around ${name.toLowerCase()}. Spent ${cost} gold. The track opening stays clear.`
    } else if (placement.kind==='raise') {
      const issue = site.buyPalisade()
      if (issue) { placement.issue=issue; site.markRaise(); renderPlacement(); return }
      builtNote = `Palisade raised on the fence line. Spent ${palisadePrice} gold. Right-click the deck to post a lookout.`
    } else if (placement.kind==='gate' && placement.span) {
      if (site.buyGate(placement.span)) { aimGate(placement.span); return }
      builtNote = `${spanNames[placement.span]} converted. Spent ${gatePrice} gold. The gate is barred. Expect footsteps on this span next watch.`
    } else if (placement.kind==='masonry' && placement.span) {
      const {project,span} = placement
      const issue = site.buyStone(project,span)
      if (issue) { aimStone(project,span); return }
      builtNote = project==='stonegate' ? `Stone gatehouse built on the ${spanNames[span].toLowerCase()}. Spent ${stoneGatePrice} gold. The leaves are still ${site.yard.open ? 'open' : 'barred'}.`
        : `${spanNames[span]} rebuilt. Spent ${stoneSpanPrice} gold. ${site.yard.stone.length===spanIds.length ? 'The stone curtain now closes the circuit.' : `${site.yard.stone.length} of ${spanIds.length} curtain spans in stone.`}`
    } else if (placement.kind==='refuge') {
      const {work}=placement
      const issue=site.buyRefuge(work)
      if (issue) { placement.issue=issue; renderPlacement(); return }
      builtNote = work==='ready' ? `Refuge fitted out. Spent ${refugeWorks[work].price} gold. Water and one reserve space are protected here.`
        : `${refugeWorks[work].name} built on the strongpoint site. Spent ${refugeWorks[work].price} gold.`
    } else return
    const earnedCastle = !castleBefore && site.castle
    if (earnedCastle) builtNote += ' Developed Castle earned. The settlement can keep playing.'
    closePlacement(keepView)
    if (earnedCastle) view.focus({x:-8.2,z:6.1},.9)
    heading.focus({preventScroll:true})
  }
  const publicPhase = () => site.raid.phase === 'withdraw' && !site.raid.witness && !site.raid.contact && !site.raid.firstLight ? 'approach' : site.raid.phase
  const view = createScene(world,
    {group:site.group, label:{at:site.labelAt,element:label}, markers:[{at:site.destinationAt,element:destination},{at:site.warningAt,element:warningMark},{at:site.interceptAt,element:interceptMark}],
      get firstLight() { return site.raid.firstLight },
      get dusk() { return !site.raid.firstLight && (site.raid.phase === 'approach' || site.raid.phase === 'withdraw') }, update(delta) {
      const before = publicPhase(), {witness,contact,warning,fenceCrossed,sacks,yardExposed} = site.raid, changed = site.update(delta, orders)
      if (before !== publicPhase() || witness !== site.raid.witness || contact !== site.raid.contact ||
        warning !== site.raid.warning || fenceCrossed !== site.raid.fenceCrossed || sacks !== site.raid.sacks || yardExposed!==site.raid.yardExposed) render()
      if (site.raid.yardExposed && site.raid.phase==='approach') {
        const face = `${site.raid.firstLight ? 'First light · Yard' : 'Yard'} exposed · ${site.raid.yardSeconds}s`
        if (heading.textContent!==face) heading.textContent=face
      }
      updateOrderMark(); updateWarning()
      if ((forecastClock+=delta)>.28) { forecastClock=0; updateIntercept(); frameDesk() }
      return changed
    }})
  if (!study && world.clientWidth<680) {
    inspectBuilt = view.saveFrame()
    view.focus({x:-4,z:4},1.48)
  }
  view.canvas.setAttribute('aria-label', `Canvas camp. ${study ? 'Select a resident, then click ground to move.' : howToPost} Select a shelter to choose someone inside. Escape deselects. Q and E choose residents, W, A, S, D move their destination, C posts them by the cart, and H returns them home. Drag to orbit or scroll to zoom.` +
    (study ? '' : ' G posts at the gate. L posts at the lookout. F posts at the threatened span when footsteps are heard. R shelters the selected resident in the refuge. When placing a building, W, A, S, D move it, Enter selects or confirms the site, and Escape cancels.'))
  view.canvas.tabIndex = 0
  view.canvas.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (placement && key === 'enter') {
      if (!event.repeat) {
        if (placement.kind==='building' && !placement.chosen && placement.at) aimProject(placement.at,true)
        else confirmBuild()
      }
    } else if (placement?.kind==='building' && !shelterUpgrade(placement.project) && ['w','a','s','d'].includes(key)) {
      const {x,z} = placement.at ?? campProjects[placement.project].preferred
      aimProject({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')},false)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') view.turn(event.key === 'ArrowLeft' ? -.25 : .25)
    else if (['+', '=', '-'].includes(event.key)) view.zoom(event.key === '-' ? 1/1.15 : 1.15)
    else if (canOrder() && ['q','e'].includes(event.key.toLowerCase())) cycle(event.key.toLowerCase()==='q' ? -1 : 1)
    else if (key==='h') send('home')
    else if (key==='c') send('cart')
    else if (key==='g' && site.yard.gate) send('gate')
    else if (key==='l' && site.account.lookout) send('lookout')
    else if (key==='r' && site.refuge.built) send('refuge')
    else if (key==='f' && site.warningOrder && site.yard.raised) send(site.warningOrder)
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
      inspectBuilt?.(); inspectBuilt = undefined; prospective = undefined
      if (!study && site.raid.phase === 'finished') {
        if (!site.nextWatch()) return
      } else {
        if (!site.beginWatch()) return
        builtNote = ''
      }
    } else if (btn.dataset.project && !btn.disabled) {
      beginProject(btn.dataset.project as CampProject,btn); return
    } else if (btn === perimeterButton) {
      placement = {kind:'wall'}; placementButton = btn
      site.markPlans(); view.focus({x:-1.8,z:1.2},1.12); render()
      layoutButtons.find(button=>!button.disabled)?.focus({preventScroll:true}); return
    } else if (btn === raiseButton) {
      placement = {kind:'raise',issue:site.raiseIssue()}; placementButton = btn
      site.markRaise(); render(); confirm.focus({preventScroll:true}); return
    } else if (btn === convert) {
      placement = {kind:'gate'}; placementButton = btn
      restoreView = inspectBuilt ?? view.saveFrame(); inspectBuilt = undefined
      site.markGateSpans(); site.markSight(); sight.hidden = true; render()
      spanButtons.find(button=>!button.disabled)?.focus({preventScroll:true}); return
    } else if (btn===stoneGate || btn===stoneWall) {
      const project = btn===stoneGate ? 'stonegate' : 'stonewall'
      placementButton = btn; restoreView = inspectBuilt ?? view.saveFrame(); inspectBuilt = undefined
      aimStone(project,project==='stonegate' ? site.yard.gate : undefined)
      if (project==='stonegate') (confirm.disabled ? app.querySelector<HTMLButtonElement>('[data-cancel]') : confirm)?.focus({preventScroll:true})
      else spanButtons.find(button=>!button.disabled)?.focus({preventScroll:true})
      return
    } else if (btn.dataset.plan && placement?.kind==='wall') {
      aimPlan(btn.dataset.plan as TimberPlan); return
    } else if (btn.dataset.span && placement?.kind==='gate') {
      aimGate(btn.dataset.span as TimberSpan); return
    } else if (btn.dataset.refugeWork && !btn.disabled) {
      const work = btn.dataset.refugeWork as RefugeWork
      placementButton=btn; restoreView=inspectBuilt ?? view.saveFrame(); inspectBuilt=undefined
      placement={kind:'refuge',work,issue:site.previewRefuge(work)}
      view.focus(site.refuge.at,1.05); render()
      return
    } else if (btn.dataset.span && placement?.kind==='masonry') {
      aimStone(placement.project,btn.dataset.span as TimberSpan); return
    } else if (btn === confirm) {
      confirmBuild(); return
    } else if (btn === raisedSite && placement?.kind==='building' && placement.project==='hold') {
      aimProject(raisedRefuge,true); return
    } else if (btn.hasAttribute('data-cancel')) {
      closePlacement(); placementButton?.focus({preventScroll:true}); return
    } else if (btn.dataset.repair) {
      const id = btn.dataset.repair as TimberSpan, issue = site.buyRepair(id)
      builtNote = issue ?? `${spanNames[id]} repaired. Spent ${repairPrice} gold.`
    } else if (btn === gateLeaves) {
      builtNote = site.toggleGate() ?? (site.yard.open ? 'The gate is open. Residents can pass through.' : 'The gate is barred. The passage is closed.')
    } else if (btn === gatePost) {
      send('gate'); return
    } else if (btn === lookoutPost) {
      send('lookout'); return
    } else if (btn === wallPost && site.warningOrder) {
      send(site.warningOrder); return
    } else if (btn === fallback) {
      send('refuge'); return
    } else if (btn === shelterVillagers) {
      const assigned = site.shelterVillagers()
      orders()
      if (assigned.length) note(`${assigned.join(', ')} heading to the refuge.`)
      return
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
      const {point,target} = view.pointer(e.clientX,e.clientY)
      if (placement.project==='hold' && target?.kind==='plot' && target.id==='refuge-shelf') aimProject(raisedRefuge,false)
      else if (point) aimProject(point,false)
    } else if (!placement && !study && site.selected) {
      const {point,target,surface} = view.pointer(e.clientX,e.clientY,false,true)
      const where = target?.kind==='wall' ? {kind:'wall',id:target.id as TimberSpan,at:surface} as const : target ? undefined : point
      sightNote(where)
      if (site.raid.warning) prospective = where
    }
  })
  view.canvas.addEventListener('pointerleave',()=>{ prospective=undefined; sightNote(); updateIntercept() })
  view.canvas.addEventListener('pointercancel', () => { start=undefined })
  view.canvas.addEventListener('pointerup', e => {
    const click = start?.pointerId === e.pointerId && e.button === start.button && Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY) <= 6
    start=undefined
    if (!click || (e.button!==0 && e.button!==2)) return
    const touch = e.pointerType==='touch', secondary = e.button===2
    const {point,target,surface} = view.pointer(e.clientX,e.clientY,touch,secondary && !placement)
    if (placement) {
      if (secondary) return
      if (placement.kind==='building' && !shelterUpgrade(placement.project)) {
        if (placement.project==='hold' && target?.kind==='plot' && target.id==='refuge-shelf') aimProject(raisedRefuge,true)
        else if (point) aimProject(point,true)
      }
      if (placement.kind==='wall' && point) {
        const plan = site.pickPlan(point)
        if (plan) aimPlan(plan)
      }
      if (placement.kind==='gate' && target?.kind==='wall') aimGate(target.id as TimberSpan)
      if (placement.kind==='masonry' && placement.project==='stonewall' && target?.kind==='wall') aimStone(placement.project,target.id as TimberSpan)
      return
    }
    if (!canOrder()) return
    if (!secondary && target?.kind === 'person' && site.residents.includes(target.id as Camper)) {
      const id = target.id as Camper
      select(id===site.selected && !touch ? undefined : id)
      return
    }
    if (!secondary && target?.kind==='plot' && target.id==='hold' && site.refuge.indoors.length && !site.selected) {
      cycle(1,site.refuge.indoors); return
    }
    if (!secondary && !touch && !study && site.selected) { select(); return }
    if (!secondary && target?.kind === 'plot' && (target.id==='common' || !study && target.id==='cottage')) {
      const inside = site.residents.filter(id => {
        const state=site.state(id)
        return (state.shelter===target.id || target.id==='common' && (state.shelter==='rough' || state.shelter==='hall')) && !state.visible
      })
      if (inside.length) cycle(1,inside)
      else if (!study && target.id==='common' && site.shelterStage!=='hall' && ['ready','finished'].includes(site.raid.phase)) {
        const project = site.shelterStage==='tent' ? 'rough' : 'hall'
        beginProject(project,projectButtons.find(button=>button.dataset.project===project))
      } else note('No one is inside.')
      return
    }
    if (!secondary && !touch && !study) return
    if (target?.kind==='plot' && target.id==='hold') send('refuge')
    else if (target?.kind === 'plot' && (target.id==='cart' || target.id==='watch' || target.id==='lookout')) send(target.id)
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
