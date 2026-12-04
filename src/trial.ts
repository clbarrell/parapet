import './style.css'
import { buyGateMarket, campSite, defenderRange, enclosure, expansion, finalNight, gateMarketCost, gateMarketPlot, keepHealth, keepPosts, repairWall, startDefence, wallIntegrity } from './defence.ts'
import { campSeat } from './fort-life.ts'
import { distance, endpoints, extend, placePerson, positions, resolvePost, starterFort, type Fort, type Point, type Post } from './model.ts'
import { createScene, type Target } from './scene.ts'
import { postInGap } from './travel.ts'

const study = new URLSearchParams(location.search).has('fort-life')
const heading = study ? 'Life in the fort' : 'First defence'
document.title = `Parapet: ${heading}`
const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <main class="trial" aria-label="Parapet: ${heading}">
    <div id="world"></div><div class="vignette"></div><div id="labels"></div>
    <div class="command-rail">
      <header class="trial-heading"><div><h1>Parapet</h1><p>${heading}<br>Location: Alder Bend</p></div><a href="?" title="Return to the architectural sandbox">Sandbox</a></header>
      <dl class="stores" aria-label="Settlement resources"></dl>
    </div>
    <div class="trial-dusk" hidden><p data-dusk-hint></p>${study ? '<div class="actions"><button type="button" data-action="drill">Call to shelter</button>' : ''}<button type="button" data-action="start"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v2M5 17h14l-2-3v-4a5 5 0 0 0-10 0v4zm5 3a2 2 0 0 0 4 0"/></svg>Ring the bell</button>${study ? '</div>' : ''}</div>
    <details class="trial-camera"><summary aria-label="Camera controls" title="Camera controls"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="3.4"/></svg></summary><div class="view-tools" role="group" aria-label="Adjust camera">
      <button data-action="left" aria-label="Orbit left" title="Orbit left"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m14 6-6 6 6 6"/></svg></button>
      <button data-action="right" aria-label="Orbit right" title="Orbit right"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m10 6 6 6-6 6"/></svg></button><i></i>
      <button data-action="minus" aria-label="Zoom out" title="Zoom out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 12h12"/></svg></button>
      <button data-action="plus" aria-label="Zoom in" title="Zoom in"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 12h12m-6-6v12"/></svg></button><i></i>
      <button data-action="reset" aria-label="Reset camera" title="Reset camera"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="2.5"/></svg></button>
    </div></details>
    <section class="trial-hud" aria-label="Round status" hidden><div data-round-status></div><p class="warning-announcement" role="status"></p></section>
    <div class="notice" role="status" hidden></div>
    <aside class="trial-command" aria-label="First defence controls" hidden></aside>
    <div class="trial-quote" aria-hidden="true" hidden></div>
  </main>`

const world = app.querySelector<HTMLElement>('#world')!, labels = app.querySelector<HTMLElement>('#labels')!
const trial = app.querySelector<HTMLElement>('.trial')!
const panel = app.querySelector<HTMLElement>('.trial-command')!, hud = app.querySelector<HTMLElement>('.trial-hud')!
const stores = app.querySelector<HTMLElement>('.stores')!
const dusk = app.querySelector<HTMLElement>('.trial-dusk')!, duskHint = dusk.querySelector<HTMLElement>('[data-dusk-hint]')!
const bell = dusk.querySelector<HTMLButtonElement>('[data-action=start]')!, drill = dusk.querySelector<HTMLButtonElement>('[data-action=drill]')
const roundStatus = hud.querySelector<HTMLElement>('[data-round-status]')!
const announcement = hud.querySelector<HTMLElement>('.warning-announcement')!
const notice = app.querySelector<HTMLElement>('.notice')!
const pointerQuote = app.querySelector<HTMLElement>('.trial-quote')!
let view: ReturnType<typeof createScene> | undefined
try { view = createScene(world, study) } catch (error) {
  world.innerHTML = '<div class="unavailable"><h2>The bluff could not be drawn.</h2><p>First defence needs WebGL 2 and hardware acceleration.</p></div>'
  console.error(error)
}

const starter = starterFort()
const camp = starter.people.map((p, i) => ({ ...p, post: { kind: 'yard', point: [{ x: 4.4, z: -.75 }, { x: 7.8, z: -1 }, { x: 8.3, z: -4.5 }][i] } as const }))
const focusPerson = (id: string) => labels.querySelector<HTMLButtonElement>(`button[data-person="${id}"]`)?.focus({ preventScroll: true })
let fort: Fort, gold: number, civilians: number, round: number, expanded: boolean
let damage = new Map<string, number>(), damagePoints = new Map<string, Point>()
let selected: string | undefined
let draft: Fort[] | undefined, expanding = false, shelterDrill = false
let touchRedraw: { point: Point; x: number; y: number } | undefined
let live: ReturnType<typeof startDefence> | undefined
let clock: number | undefined, noticeTimer = 0
let hudMarkup = ''
const button = (label: string, action: string, primary = false, disabled = false) => `<button type="button" class="${primary ? 'primary' : 'secondary'}" data-action="${action}"${disabled ? ' disabled' : ''}>${label}</button>`
const buttons = (...items: string[]) => `<div class="actions">${items.join('')}</div>`
const hint = (text: string) => `<p class="card-hint">${text}</p>`
const title = (name: string, text = '') => `<h2>${name}</h2>${text ? `<p class="description">${text}</p>` : ''}`
const wallName = (id: string) => fort.walls.find(w => w.id === id)?.gate ? 'Gatehouse'
  : fort.walls.length === 5 && id === fort.walls.at(-1)?.id ? 'New wall' : `Wall ${id.slice(1)}`
const pointFort = () => draft?.at(-1) ?? fort
function postName(post: Post, detail = false) {
  if (post.kind === 'yard') {
    const guard = keepPosts.findIndex(at => samePost(post, at))
    return guard === -1 ? 'Courtyard' : `Keep · ${['West', 'Meadow side', 'East'][guard]}`
  }
  const wall = fort.walls.find(w => w.id === post.id)
  const name = post.kind === 'tower' ? 'Watchtower' : wall && (wall.gate || fort.walls.indexOf(wall) >= 4) ? wallName(wall.id) : 'Wall walk'
  return detail ? `${name}${name === 'Wall walk' || name === 'Watchtower' ? ` ${post.id.slice(1)}` : ''} · Post ${post.slot + 1}` : name
}

function alert(text: string) {
  window.clearTimeout(noticeTimer)
  notice.textContent = text
  notice.hidden = false
  noticeTimer = window.setTimeout(() => { notice.hidden = true }, 3800)
}

function reset() {
  window.clearInterval(clock)
  fort = { ...starter, people: camp }
  gold = 10; civilians = 4; round = 1; expanded = false
  damage = new Map(); damagePoints = new Map()
  live = undefined; draft = undefined; expanding = false; selected = undefined; shelterDrill = false
  if (study) {
    const closed = enclosure(fort)
    gold -= closed.cost
    fort = { ...closed.fort, people: [
      { ...camp[0], post: camp[2].post },
      { ...camp[1], post: { kind: 'yard', point: campSeat } },
      { ...camp[2], post: { kind: 'wall', id: 'w1', slot: 2 } },
    ] }
  }
  notice.hidden = true
  view?.reset()
  render()
}

function beginDrawing() {
  if (live || fort.enclosed || draft) return
  selected = undefined
  draft = [fort]
  render()
  labels.querySelector<HTMLButtonElement>('.trial-finish')?.focus({ preventScroll: true })
}

function selectPerson(id: string) {
  if (!fort.enclosed || draft || expanding || live?.finished || (live && !live.fort.people.some(p => p.id === id) && !live.moves.has(id))) return
  selected = selected === id ? undefined : id
  render()
}

const activeRaiders = () => live?.raiders.filter(r => r.phase === 'approaching' || r.phase === 'assaulting' || r.phase === 'entering' || r.phase === 'inside') ?? []
const postOptions = (shown: Fort) => [
  ...positions(shown).filter(({ post }) => !postInGap(shown, post, live?.gaps.get(post.id) ?? (damage.get(post.id) === 0 ? damagePoints.get(post.id) : undefined))),
  ...keepPosts.map(post => ({ ...resolvePost(shown, post)!, post })),
]
const postKey = (post: Post) => post.kind === 'yard' ? `yard:${post.point.x}:${post.point.z}` : `${post.kind}:${post.id}:${post.slot}`

function postChoices(shown: Fort) {
  const moves = [...(live?.moves.values() ?? [])]
  const raiders = activeRaiders(), person = camp.find(p => p.id === selected)!
  const rerouting = live?.moves.has(person.id)
  const free = postOptions(shown).filter(({ post }) => !shown.people.some(p => samePost(p.post, post)) &&
    !moves.some(move => samePost(move.post, post)))
  return `<label class="trial-post-picker">${rerouting ? 'Reroute · walk time confirmed when sent' : live ? 'Choose a post · walk time shown' : 'Choose a post'}<select data-action="post-picker"><option value="">Select a post…</option>${free.map(at => {
    const coverage = at.post.kind !== 'yard' && raiders.filter(r => (r.phase === 'approaching' || r.phase === 'assaulting') && distance(at, r.approach.route.at(-1)!) <= defenderRange(person.role)).map(r => r.approach.entry)
    const eta = live && !rerouting ? ` · ${(live.transferTime(person.id, at.post) / 1000).toFixed(1)}s` : ''
    return `<option value="${postKey(at.post)}">${postName(at.post, true)}${eta}${coverage && coverage.length ? ` · ${coverage.join(' + ')}` : ''}</option>`
  }).join('')}</select></label>`
}

function samePost(a: Post, b: Post) {
  return postKey(a) === postKey(b)
}

const emblems = {
  Gold: '<ellipse cx="9" cy="8" rx="6" ry="3"/><path d="M3 8v5c0 3 10 4 12 0V8m-8 9c4 3 13 2 13-2V9m-4-3c4 0 6 4 1 5"/>',
  Defenders: '<path d="M4 4h16v8c0 4-4 7-8 9-4-2-8-5-8-9z"/><path d="M12 5v14M5 10h14"/>',
  Population: '<path d="m2 10 10-7 10 7M5 9v11h14V9m-9 11v-6h4v6"/>',
}
function emblem(key: keyof typeof emblems) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">${emblems[key]}</svg>`
}

function render(animate = false, clockUpdate = false) {
  trial.dataset.phase = live?.finished ? 'result' : live ? 'live' : 'prep'
  const focus = panel.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined
  const shown = live?.fort ?? pointFort()
  const target: Target | undefined = selected ? { kind: 'person', id: selected } : undefined
  view?.hover()
  view?.showDraft()
  pointerQuote.hidden = true
  touchRedraw = undefined
  view?.setDrawing(Boolean(draft || expanding))
  const integrity = live?.walls ?? damage, impacts = live?.damagePoints ?? damagePoints
  const gaps = live?.gaps ?? new Map([...impacts].filter(([id]) => integrity.get(id) === 0))
  const market = shown.plots.some(p => p.id === gateMarketPlot.id)
  const preparing = !live && shown.enclosed && !draft && !expanding
  view?.sync(shown, animate, { moves: live?.moves ?? new Map(), elapsed: live?.elapsed ?? 0, civilians: live?.civilians ?? civilians, phase: live?.finished ? 'result' : live ? 'live' : 'prep', gaps, shelterDrill })
  view?.syncCombat(shown, live)
  const contacts = activeRaiders().filter(r => r.phase === 'approaching' || r.phase === 'assaulting').map(r => r.approach.route.at(-1)!)
  view?.decorate(shown, shown.enclosed ? 'people' : 'plan', target, labels, selectPerson, Boolean(draft), closeFort, {
    beginDrawing, closeCost: draft ? enclosure(shown).cost : undefined,
    contacts, fallback: activeRaiders().some(r => r.phase === 'entering' || r.phase === 'inside'),
    damage: integrity, damagePoints: impacts, defenderHP: live?.defenderHP ?? new Map(),
    destinations: live?.finished ? [] : Array.from(live?.moves.values() ?? [], move => ({ post: move.post, seconds: (move.arrival - move.departure) / 1000 })),
    canOrder: shown.enclosed && !expanding && !live?.finished,
    ...(preparing && !selected ? { repairGold: gold, market: !market ? { affordable: gold >= gateMarketCost } : undefined,
      expand: round > 1 && !expanded } : {}),
  })
  if (draft) view?.showDraft({ from: [shown.corners.at(-1)!], to: shown.corners[0], valid: true })
  view?.canvas.classList.toggle('aim', Boolean(draft || expanding || selected))
  const person = camp.find(p => p.id === selected)
  stores.innerHTML = ([['Gold', gold], ['Defenders', shown.people.length + (live?.moves.size ?? 0)], ['Population', live?.civilians ?? civilians]] as const).map(([name, value]) =>
    `<div>${emblem(name)}<dt>${name}</dt><dd>${value}</dd></div>`).join('')
  dusk.hidden = !preparing
  bell.disabled = !view
  if (drill) {
    drill.disabled = !view
    drill.textContent = shelterDrill ? 'All clear' : 'Call to shelter'
  }
  duskHint.innerHTML = `<strong>${round === 1 ? 'First watch' : 'Dawn'} · Night ${round}/${finalNight}</strong><span>${person
    ? `Choose a diamond or courtyard spot for ${person.name.split(' ')[0]}.`
    : `${['Gate road first, then Far meadow.', 'Three Raiders tonight. Two from the meadow.', 'Two Raiders from each front, close together.'][round - 1]}${round === 1 ? ' Select a defender to give an order.' : ''}`}</span>`
  panel.classList.toggle('trial-result', !!live?.finished)
  panel.classList.toggle('trial-keyboard', !!person)
  let markup = ''
  if (live?.finished) {
    const final = round === finalNight
    const losses = [...live.defenderHP.values()].filter(hp => hp === 0).length
    const aftermath = `${gaps.size ? `${gaps.size} ${gaps.size === 1 ? 'breach' : 'breaches'}` : 'No breaches'} · ${losses ? `${losses} ${losses === 1 ? 'defender down' : 'defenders down'}${final ? '' : ' · recover at camp by dawn'}` : 'All defenders standing'}`
    markup = live.keepHP === 0
      ? title(`The keep fell on night ${round}`, 'A breach can still be held. Fall back before Raiders reach the shelter, or change your posts before trying again.') +
        buttons(button(`Retry night ${round}`, 'retry-night', true), button('Start over', 'retry'))
      : title(final ? 'Alder Bend held' : 'The keep held', final ? 'Three nights survived. The villagers can come out of shelter.' : 'Surviving wall damage carries into dawn.') +
        `<p class="trial-tally">${civilians} villagers safe · keep ${live.keepHP}/${keepHealth} HP</p>` + hint(aftermath) +
        hint(final ? `${gold} gold left in the treasury` : `+${civilians} gold for sheltering villagers${market ? (live.income ? ` · +${live.income} from the Gate Market` : ' · no market income (gate hit or open)') : ''}`) +
        buttons(final ? button('Play again', 'retry', true) : button(`Plan night ${round + 1}`, 'next', true))
  } else if (draft || expanding) {
    markup = `<p>${draft ? 'Add a corner on open ground, or finish at the gold post.' : 'Choose an outward corner for the new wall.'}</p>` +
      buttons(...(draft && draft.length > 1 ? [button('Undo corner', 'undo')] : []), button('Cancel', 'clear'))
  } else if (person) markup = postChoices(shown)
  hud.hidden = !live || live.finished
  paintHud()
  // Leave the native picker open while the clock updates the scene and HUD.
  if (!(clockUpdate && focus === 'post-picker' && !live?.finished)) {
    panel.hidden = !markup
    panel.innerHTML = markup
    if (focus) {
      const next = panel.querySelector<HTMLElement>(`[data-action="${focus}"]:not(:disabled)`) ?? panel.querySelector<HTMLElement>('button:enabled')
      next?.focus({ preventScroll: true })
    }
  }
}

function paintHud() {
  if (!live) return
  const stopped = live.raiders.filter(r => r.resolvedAt !== undefined).length
  const incoming = activeRaiders()
  const breached = incoming.some(r => r.phase === 'entering' || r.phase === 'inside')
  const urgency = { approaching: 0, assaulting: 1, entering: 2, inside: 3, retreating: -1, defeated: -1, escaped: -1 }
  const alerts = [...new Set(incoming.map(r => r.approach.entry))].map(entry => {
    const front = incoming.filter(r => r.approach.entry === entry).sort((a, b) => urgency[b.phase] - urgency[a.phase])
    const r = front[0]
    const id = r.approach.wallID, name = wallName(id), health = live!.walls.get(id) ?? wallIntegrity
    const status = r.phase === 'entering' ? `Gap at ${name}` : r.phase === 'inside' ? 'Inside the fort' :
      `${r.phase === 'assaulting' ? 'Attacking' : 'Approaching'} ${name}`
    return { status, html: `<div class="trial-warning"><strong>${status}</strong><small class="trial-entry">${entry} · ${front.length > 1 ? `${front.length} Raiders` : `Raider ${r.hp}/10 HP`} · ${health}/${wallIntegrity} wall</small></div>` }
  })
  const fallback = 'Move defenders to diamonds around the keep.'
  const html = `<div class="trial-clock"><strong>Night ${round}/${finalNight} · Keep ${live.keepHP}/${keepHealth}</strong><span>${stopped}/${live.raiderCount} stopped</span></div>` +
    (breached ? `<p class="trial-fallback"><strong>Fall back to the keep</strong>${fallback}</p>` : '') + alerts.map(a => a.html).join('')
  const status = [breached ? fallback : '', ...alerts.map(a => a.status)].filter(Boolean).join(' ') || 'Watching the approaches'
  if (announcement.textContent !== status) announcement.textContent = status
  if (hudMarkup !== html) { roundStatus.innerHTML = html; hudMarkup = html }
}

function advance(now = performance.now()) {
  if (!live || live.finished) return
  const visibleState = () => live && `${live.keepHP}:${live.raiders.map(r => `${r.phase}:${r.hp}:${r.struckAt}`)}:${[...live.defenderHP.values()]}`
  const previousFort = live.fort, previous = visibleState()
  live.advance(now)
  if (live.finished) {
    window.clearInterval(clock)
    if (live.keepHP > 0) gold += civilians + live.income
    selected = undefined
    render()
  } else if (previousFort !== live.fort || previous !== visibleState()) {
    if (selected && live.defenderHP.get(selected) === 0) selected = undefined
    render(false, true)
  }
  else { view?.syncCombat(live.fort, live); paintHud() }
}

function closeFort() {
  if (!draft || live || fort.enclosed) return
  try {
    const quote = enclosure(pointFort())
    if (quote.cost > gold) throw new Error(`Closing costs ${quote.cost} gold. You have ${gold}.`)
    gold -= quote.cost; fort = quote.fort; draft = undefined
    render(true)
  } catch (error) { alert((error as Error).message) }
}

function choosePost(post: Post) {
  const id = selected
  if (!id) return
  try {
    if (live) {
      const now = performance.now()
      advance(now)
      if (live.finished || live.defenderHP.get(id) === 0) return
      live.order(id, post, now)
      const move = live.moves.get(id)!
      if (panel.contains(document.activeElement)) alert(`${move.person.name.split(' ')[0]} → ${postName(post, true)} · ${((move.arrival - move.departure) / 1000).toFixed(1)}s`)
    } else {
      if (post.kind === 'yard' && distance(post.point, campSite) < campSite.radius) throw new Error('Choose open ground beside the tent.')
      fort = placePerson(fort, id, post)
    }
    selected = undefined
    render()
    return true
  } catch (error) { alert((error as Error).message); if (live) render() }
}

function isClose(point: Point, target?: Target) {
  const first = pointFort().corners[0]
  return target?.kind === 'corner' && target.id === first.id || !target && distance(point, first) < 1.25
}

function atPoint(point: Point, target?: Target) {
  try {
    if (draft) {
      if (isClose(point, target)) { closeFort(); return }
      if (target) throw new Error('Choose open ground for the next corner.')
      const next = extend(pointFort(), point), quote = enclosure(next)
      if (quote.cost > gold) throw new Error(`Closing this route costs ${quote.cost} gold. Try a shorter wall.`)
      draft.push(next); render(true)
    } else if (expanding) {
      const quote = expansion(fort, point, damage)
      if (quote.cost > gold) throw new Error(`This expansion costs ${quote.cost} gold. Try a smaller bend.`)
      fort = quote.fort; gold -= quote.cost; expanded = true; expanding = false; render(true)
    } else if (!fort.enclosed && target?.kind === 'corner' && target.id === fort.corners.at(-1)!.id) beginDrawing()
    else if (target?.kind === 'person') selectPerson(target.id)
    else if (target?.kind === 'post') choosePost(target.post)
    else if (selected && !live && !target) choosePost({ kind: 'yard', point })
    else if (selected && live) { selected = undefined; render() }
  } catch (error) { alert((error as Error).message) }
}

function drawingPoint(e: PointerEvent): { point?: Point; target?: Target } {
  const under = document.elementFromPoint(e.clientX, e.clientY)
  if (draft && under?.closest('.trial-finish')) return { point: pointFort().corners[0] }
  if (view && under === view.canvas) return view.pointer(e.clientX, e.clientY)
  return {}
}

function confirmingRedraw(e: PointerEvent) {
  return e.pointerType === 'touch' && touchRedraw && Math.hypot(e.clientX - touchRedraw.x, e.clientY - touchRedraw.y) <= 18 ? touchRedraw : undefined
}

function preview(e: PointerEvent, point?: Point, target?: Target, confirm = false) {
  if (!view || !point) { clearPreview(); return }
  const shown = pointFort()
  const close = isClose(point, target)
  const from = expanding ? [...endpoints(fort, fort.walls.at(-1)!)] : [shown.corners.at(-1)!]
  const to = draft && close ? shown.corners[0] : point
  let valid = false
  try {
    if (draft && target && !close) throw new Error('Choose open ground for the next corner.')
    const quote = expanding ? expansion(fort, point, damage) : enclosure(close ? shown : extend(shown, point))
    valid = quote.cost <= gold
    pointerQuote.textContent = `${quote.cost} gold ${expanding ? 'to redraw' : 'to close'}${!valid ? ` · ${quote.cost - gold} short` : confirm ? ' · Tap again' : ''}`
  } catch (error) { pointerQuote.textContent = (error as Error).message }
  pointerQuote.hidden = false
  pointerQuote.classList.toggle('invalid', !valid)
  const { offsetWidth: width, offsetHeight: height } = pointerQuote
  pointerQuote.style.left = `${Math.max(8, Math.min(innerWidth - width - 8, e.clientX + 15))}px`
  pointerQuote.style.top = `${e.pointerType === 'touch' || e.clientY + height + 23 > innerHeight ? Math.max(8, e.clientY - height - 18) : e.clientY + 15}px`
  view.showDraft({ from, to, valid })
  return valid
}

app.addEventListener('click', event => {
  const action = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')?.dataset.action
  if (!action) return
  if (action.startsWith('person:')) {
    selectPerson(action.slice(7))
    if (event.detail === 0) panel.querySelector<HTMLSelectElement>('[data-action=post-picker]')?.focus({ preventScroll: true })
    return
  }
  if (!live && action.startsWith('repair:')) {
    const id = action.slice(7)
    gold = repairWall(damage, id, gold)
    if (damage.get(id) === wallIntegrity) { damage.delete(id); damagePoints.delete(id) }
    render()
    if (event.detail === 0 && document.activeElement === document.body) bell.focus({ preventScroll: true })
    return
  }
  switch (action) {
    case 'left': view?.turn(Math.PI / 6); return
    case 'right': view?.turn(-Math.PI / 6); return
    case 'minus': view?.zoom(1 / 1.22); return
    case 'plus': view?.zoom(1.22); return
    case 'reset': view?.reset(); return
    case 'clear': selected = undefined; draft = undefined; expanding = false; break
    case 'undo': if (draft && draft.length > 1) draft.pop(); break
    case 'market':
      if (live || gold < gateMarketCost) return
      try { ({ fort, gold } = buyGateMarket(fort, gold)) } catch (error) { alert((error as Error).message) }
      break
    case 'expand':
      if ((damage.get(fort.walls.at(-1)!.id) ?? wallIntegrity) < wallIntegrity) { alert('Repair this span before redrawing it.'); return }
      if (fort.people.some(p => p.post.kind === 'wall' && p.post.id === fort.walls.at(-1)!.id)) { alert('Move defenders off the new wall before expanding it.'); return }
      selected = undefined; expanding = true; break
    case 'retry-night':
      if (!live?.finished || live.keepHP > 0) return
      live = undefined; break
    case 'drill':
      if (!study || live) return
      shelterDrill = !shelterDrill; break
    case 'start':
      if (live || !fort.enclosed || draft || expanding || !view) return
      window.clearTimeout(noticeTimer)
      notice.hidden = true
      try { live = startDefence(fort, civilians, performance.now(), damage, round, damagePoints) }
      catch (error) { alert((error as Error).message); return }
      shelterDrill = false; selected = undefined
      clock = window.setInterval(advance, 100); break
    case 'next':
      if (!live?.finished || live.keepHP === 0 || round === finalNight) return
      fort = { ...live.fort, people: [...live.fort.people, ...Array.from(live.moves.values(), ({ person, post }) => ({ ...person, post }))] }
      for (const defender of camp.filter(p => live!.defenderHP.get(p.id) === 0)) {
        // Camp spots are more than twice the yard clearance apart, so each
        // remaining defender can block at most one spot.
        const spot = [defender, ...camp].find(({ post }) => !fort.people.some(person =>
          person.post.kind === 'yard' && distance(person.post.point, post.point) < 1.1))!
        fort.people.push({ ...defender, post: spot.post })
      }
      damage = new Map(live.walls); damagePoints = new Map(live.damagePoints)
      live = undefined; round++; view?.reset(); break
    case 'retry': reset(); return
  }
  render()
  if (event.detail === 0) {
    if (action === 'expand') panel.querySelector('button')?.focus({ preventScroll: true })
    if (action === 'market' || action === 'next') dusk.querySelector('button')!.focus({ preventScroll: true })
  }
})

panel.addEventListener('change', event => {
  if (!(event.target instanceof HTMLSelectElement) || !event.target.value) return
  const post = postOptions(live?.fort ?? fort).find(({ post }) => postKey(post) === (event.target as HTMLSelectElement).value)?.post
  if (post) {
    const issuer = selected
    event.target.value = ''
    if (choosePost(post) && issuer) focusPerson(issuer)
  }
})

let down: { x: number; y: number; id: number; dragged: boolean } | undefined
view?.canvas.addEventListener('pointerdown', e => {
  down = e.button === 0 && e.isPrimary && !down ? { x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false } : undefined
  if (!down) { clearPreview(); return }
  if ((draft || expanding) && view) {
    view.canvas.setPointerCapture(e.pointerId)
    const { point, target } = drawingPoint(e)
    const confirmed = confirmingRedraw(e)
    preview(e, confirmed?.point ?? point, confirmed ? undefined : target, !!confirmed)
  }
})
view?.canvas.addEventListener('pointerup', e => {
  if (down?.id !== e.pointerId) return
  const drawing = draft || expanding
  const dragged = down.dragged || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5
  down = undefined
  pointerQuote.hidden = true
  if ((drawing || !dragged) && view) {
    const { point, target } = drawing ? drawingPoint(e) : view.pointer(e.clientX, e.clientY, e.pointerType === 'touch')
    if (!point) { clearPreview(); return }
    if (expanding && e.pointerType === 'touch' && !dragged) {
      const confirmed = confirmingRedraw(e)
      if (confirmed) atPoint(confirmed.point)
      else touchRedraw = preview(e, point, target, true) ? { point, x: e.clientX, y: e.clientY } : undefined
      return
    }
    touchRedraw = undefined
    atPoint(point, target)
    if (target?.kind === 'person' && e.pointerType !== 'touch') view.hover(target)
  }
})
function clearPreview() { touchRedraw = undefined; pointerQuote.hidden = true; view?.hover(); view?.showDraft() }
view?.canvas.addEventListener('pointercancel', () => { down = undefined; clearPreview() })
view?.canvas.addEventListener('pointermove', e => {
  if (!view || live?.finished) return
  if (draft || expanding) {
    if (down?.id === e.pointerId || (!e.buttons && e.pointerType !== 'touch')) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) { down.dragged = true; touchRedraw = undefined }
      const { point, target } = drawingPoint(e)
      preview(e, point, target)
    }
    return
  }
  if (down && !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) {
    down.dragged = true
    clearPreview()
  }
  if (e.buttons || e.pointerType === 'touch') return
  const { target } = view.pointer(e.clientX, e.clientY)
  view.hover(!live || target?.kind === 'person' || target?.kind === 'post' ? target : undefined)
})
view?.canvas.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch' || !touchRedraw) clearPreview() })
world.addEventListener('wheel', clearPreview, { capture: true, passive: true })
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const issuer = panel.contains(document.activeElement) ? selected : undefined
    down = undefined
    selected = undefined; draft = undefined; expanding = false; render()
    if (issuer) focusPerson(issuer)
  }
  if (!live && draft && draft.length > 1 && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); draft.pop(); render() }
})

reset()
