import './style.css'
import { buyGateMarket, defenderHealth, defenderRange, enclosure, expansion, gateMarketCost, gateMarketIncome, keepHealth, keepPosts, repairWall, startDefence, wallIntegrity, waveSize } from './defence.ts'
import { distance, endpoints, extend, placePerson, positions, resolvePost, starterFort, type Fort, type Point, type Post } from './model.ts'
import { createScene, type Target } from './scene.ts'
import { postInGap } from './travel.ts'

document.title = 'Parapet: First defence'
const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <main class="trial" aria-label="Parapet: First defence">
    <div id="world"></div><div class="vignette"></div><div id="labels"></div>
    <div class="command-rail">
      <header class="trial-heading"><div><h1>Parapet</h1><p>First defence<br>Location: Alder Bend</p></div><a href="?" title="Return to the architectural sandbox">Sandbox</a></header>
      <dl class="stores" aria-label="Settlement resources"></dl>
    </div>
    <section class="muster" aria-label="Defender roster"><div class="muster-heading"><h2>Defenders</h2><strong data-unplaced></strong></div><div class="muster-row"></div></section>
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
  </main>`

const world = app.querySelector<HTMLElement>('#world')!, labels = app.querySelector<HTMLElement>('#labels')!
const trial = app.querySelector<HTMLElement>('.trial')!
const panel = app.querySelector<HTMLElement>('.trial-command')!, hud = app.querySelector<HTMLElement>('.trial-hud')!
const stores = app.querySelector<HTMLElement>('.stores')!, muster = app.querySelector<HTMLElement>('.muster-row')!
const unplaced = app.querySelector<HTMLElement>('[data-unplaced]')!
const roundStatus = hud.querySelector<HTMLElement>('[data-round-status]')!
const announcement = hud.querySelector<HTMLElement>('.warning-announcement')!
const notice = app.querySelector<HTMLElement>('.notice')!
let view: ReturnType<typeof createScene> | undefined
try { view = createScene(world) } catch (error) {
  world.innerHTML = '<div class="unavailable"><h2>The bluff could not be drawn.</h2><p>First defence needs WebGL 2 and hardware acceleration.</p></div>'
  console.error(error)
}

const starter = starterFort(), roster = starter.people
let fort: Fort, gold: number, civilians: number, round: number, expanded: boolean
let damage = new Map<string, number>(), damagePoints = new Map<string, Point>()
let selected: string | undefined
let draft: Fort[] | undefined, expanding = false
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
  fort = { ...starter, people: [] }
  gold = 10; civilians = 4; round = 1; expanded = false
  damage = new Map(); damagePoints = new Map()
  live = undefined; draft = undefined; expanding = false; selected = undefined
  notice.hidden = true
  view?.reset()
  render()
}

function quoteText(quote: ReturnType<typeof enclosure>) {
  const remaining = gold - quote.cost
  return `${quote.cost} gold · ${remaining < 0 ? `${-remaining} more needed` : `${remaining} left`}`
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
  const raiders = activeRaiders(), person = roster.find(p => p.id === selected)!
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

function postAlert(post?: Post) {
  if (post?.kind === 'wall' && activeRaiders().some(r => r.approach.wallID === post.id && (r.phase === 'approaching' || r.phase === 'assaulting'))) return `${wallName(post.id)} is under threat`
  return activeRaiders().some(r => r.phase === 'entering' || r.phase === 'inside') ? 'Raiders inside. Order a defender to a keep post.' : ''
}

function paintMuster(shown: Fort) {
  const down = live ? [...live.defenderHP.values()].filter(hp => hp === 0).length : 0
  const reserve = roster.length - shown.people.length - (live?.moves.size ?? 0) - down
  unplaced.textContent = [reserve ? `${reserve} ${live ? 'in reserve' : 'to place'}` : '', down ? `${down} down` : ''].filter(Boolean).join(' · ') || 'All placed'
  unplaced.classList.toggle('pending', reserve > 0 && !live)
  stores.innerHTML = ([['Gold', gold], ['Defenders', roster.length], ['Population', live?.civilians ?? civilians]] as const).map(([name, value]) =>
    `<div>${emblem(name)}<dt>${name}</dt><dd>${value}</dd></div>`).join('')
  // Update the three fixed roster slots in place so changes never reorder them or discard focus.
  roster.forEach((p, i) => {
    let slot = muster.children[i] as HTMLButtonElement | undefined
    if (!slot) {
      slot = document.createElement('button'); slot.dataset.action = `person:${p.id}`
      slot.innerHTML = `<i class="portrait ${p.id}" aria-hidden="true"></i><small>${p.role}</small><em></em><b data-vitals hidden></b>`
      muster.append(slot)
    }
    const placed = shown.people.find(at => at.id === p.id), move = live?.moves.get(p.id)
    const hp = live?.defenderHP.get(p.id)
    const attention = placed ? postAlert(placed.post) : ''
    const location = hp === 0 ? 'Down' : move ? `To ${postName(move.post)}` : placed ? postName(placed.post) : 'In reserve'
    const detail = hp === undefined ? location : `${location} · ${hp}/${defenderHealth} HP`
    slot.querySelector('em')!.textContent = detail
    const vitals = slot.querySelector<HTMLElement>('[data-vitals]')!
    vitals.hidden = !live || live.finished || hp === undefined
    vitals.textContent = hp === undefined ? '' : `${hp}/${defenderHealth}`
    slot.toggleAttribute('data-attention', !!attention)
    slot.dataset.reserve = String(!placed && !move)
    slot.setAttribute('aria-label', [p.name, p.role, detail, attention].filter(Boolean).join(', '))
    slot.setAttribute('aria-pressed', String(selected === p.id))
    slot.disabled = !shown.enclosed || expanding || !!live?.finished || (!!live && !placed && !move)
    slot.title = !shown.enclosed ? 'Finish the palisade to place defenders.' : slot.getAttribute('aria-label')!
  })
}

function render(animate = false, clockUpdate = false) {
  trial.dataset.phase = live?.finished ? 'result' : live ? 'live' : 'prep'
  const focus = panel.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined
  const shown = live?.fort ?? pointFort()
  const target: Target | undefined = selected ? { kind: 'person', id: selected } : undefined
  view?.hover()
  view?.showDraft()
  const integrity = live?.walls ?? damage, impacts = live?.damagePoints ?? damagePoints
  const gaps = live?.gaps ?? new Map([...impacts].filter(([id]) => integrity.get(id) === 0))
  view?.sync(shown, animate, { moves: live?.moves ?? new Map(), elapsed: live?.elapsed ?? 0, civilians: live?.civilians ?? civilians, phase: live?.finished ? 'result' : live ? 'live' : 'prep', gaps })
  view?.syncCombat(shown, live)
  const contacts = activeRaiders().filter(r => r.phase === 'approaching' || r.phase === 'assaulting').map(r => r.approach.route.at(-1)!)
  view?.decorate(shown, shown.enclosed ? 'people' : 'plan', target, labels, selectPerson, Boolean(draft), closeFort, {
    beginDrawing, quote: draft ? quoteText(enclosure(shown)) : undefined,
    civilians: shown.enclosed ? live?.civilians ?? civilians : undefined,
    contacts, damage: integrity, damagePoints: impacts, defenderHP: live?.defenderHP ?? new Map(), keepHP: live?.keepHP ?? keepHealth,
    destinations: Array.from(live?.moves.values() ?? [], move => ({ post: move.post, seconds: (move.arrival - move.departure) / 1000 })),
  })
  if (draft) view?.showDraft({ from: [shown.corners.at(-1)!], to: shown.corners[0], valid: true })
  view?.canvas.classList.toggle('aim', Boolean(draft || expanding || selected))
  const person = roster.find(p => p.id === selected)
  paintMuster(shown)
  panel.classList.toggle('trial-result', !!live?.finished)
  let markup = ''
  const market = shown.plots.some(p => p.id === 'gate-market')
  if (live?.finished) {
    const gapsText = gaps.size ? ` Open: ${[...gaps.keys()].map(wallName).join(', ')}.` : ''
    markup = live.keepHP === 0
      ? title('Keep lost', `The villagers’ shelter fell. A wall gap alone does not end the round: send defenders to posts by the keep.${gapsText}`) + buttons(button('Retry trial', 'retry', true))
      : title(round === 2 ? 'Trial complete' : 'Keep held', `${civilians} villagers safe · keep ${live.keepHP}/${keepHealth} HP · +${civilians} gold${market ? (live.income ? ` · +${live.income} market gold` : ' · Market trade lost') : ''}.${gapsText}`) +
        `<ul class="trial-losses">${live.raiders.map(r => `<li>${r.approach.entry}: ${r.phase === 'escaped' ? 'driven off' : 'defeated'}</li>`).join('')}</ul>` +
        buttons(round === 1 ? button('Prepare next round', 'next', true) : button('Retry trial', 'retry', true))
  } else if (draft || expanding) {
    markup = `<p>${draft ? 'Add a corner on open ground, or finish at the gold post.' : 'Choose an outward corner for the new wall.'}</p><p class="trial-quote" data-quote>${draft ? quoteText(enclosure(shown)) : 'Point outside the new wall for a quote.'}</p>` +
      buttons(...(draft && draft.length > 1 ? [button('Undo corner', 'undo')] : []), button('Cancel', 'clear'))
  } else if (shown.enclosed) {
    if (person) markup = postChoices(shown)
    if (!live) {
      const reserve = roster.length - shown.people.length
      const repairs = [...damage].filter(([, hp]) => hp < wallIntegrity)
      markup += title(`Day ${round}`, `${round === 1 ? 'Gate road first' : 'Far meadow first'}. Both fronts will attack. If a wall opens, pull defenders back to the keep.`) +
        hint('Select a defender, then choose a marked post. Scroll or pinch to zoom.') +
        (reserve ? hint(`${reserve} in reserve won’t join.`) : '') +
        (repairs.length ? buttons(...repairs.map(([id, hp]) => button(`Repair ${wallName(id)} (${hp}/${wallIntegrity}) · 1 gold`, `repair:${id}`, false, gold < 1))) : '') +
        hint(market ? `Gate Market built. Earn +${gateMarketIncome} gold on a win if the Gatehouse takes no hits and starts closed.` : `Gate Market earns +${gateMarketIncome} gold on a win if the Gatehouse takes no hits and starts closed.`) +
        buttons(...(person && shown.people.some(p => p.id === person.id) ? [button('Return to Reserve', 'reserve')] : []),
          ...(!market ? [button(`Build Gate Market · ${gateMarketCost} gold`, 'market', false, gold < gateMarketCost)] : []),
          ...(round === 2 && !expanded ? [button('Expand new wall', 'expand')] : []), button(`Start round ${round}`, 'start', true, !view))
    }
  }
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
  const alerts = activeRaiders().map(r => {
    const id = r.approach.wallID, name = wallName(id), health = live!.walls.get(id) ?? wallIntegrity
    const status = r.phase === 'entering' ? `Gap at ${name}` : r.phase === 'inside' ? 'Raider inside · defend the keep' :
      `${r.phase === 'assaulting' ? 'Attacking' : 'Approaching'} ${name}`
    return { status, html: `<div class="trial-warning"><strong>${status}</strong><small class="trial-entry">${r.approach.entry} · Raider ${r.hp}/10 HP · ${health}/${wallIntegrity} wall</small></div>` }
  })
  const html = `<div class="trial-clock"><strong>Keep ${live.keepHP}/${keepHealth} HP</strong><span>${stopped} of ${waveSize} Raiders stopped</span></div>` + alerts.map(a => a.html).join('')
  const status = alerts.map(a => a.status).join('. ') || 'Watching the approaches'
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
    alert('Palisade complete. Choose a defender below to place them.')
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
      const p = roster.find(p => p.id === selected)!
      const placed = fort.people.some(at => at.id === p.id) ? fort : { ...fort, people: [...fort.people, p] }
      fort = placePerson(placed, p.id, post)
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

function preview(point?: Point, target?: Target) {
  if (!view || !point) return
  if (live && target?.kind !== 'person' && target?.kind !== 'post') target = undefined
  if (!draft && !expanding) { view.hover(target); return }
  const quoteLabel = panel.querySelector<HTMLElement>('[data-quote]')!, shown = pointFort()
  const close = isClose(point, target)
  const from = expanding ? [...endpoints(fort, fort.walls.at(-1)!)] : [shown.corners.at(-1)!]
  const to = draft && close ? shown.corners[0] : point
  let valid = false
  try {
    if (draft && target && !close) throw new Error('Choose open ground for the next corner.')
    const quote = expanding ? expansion(fort, point, damage) : enclosure(close ? shown : extend(shown, point))
    valid = quote.cost <= gold
    quoteLabel.textContent = quoteText(quote)
  } catch (error) { quoteLabel.textContent = (error as Error).message }
  view.showDraft({ from, to, valid })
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
    render(); return
  }
  switch (action) {
    case 'left': view?.turn(Math.PI / 6); return
    case 'right': view?.turn(-Math.PI / 6); return
    case 'minus': view?.zoom(1 / 1.22); return
    case 'plus': view?.zoom(1.22); return
    case 'reset': view?.reset(); return
    case 'clear': selected = undefined; draft = undefined; expanding = false; break
    case 'undo': if (draft && draft.length > 1) draft.pop(); break
    case 'reserve': fort = { ...fort, people: fort.people.filter(p => p.id !== selected) }; break
    case 'market':
      if (live || gold < gateMarketCost) return
      try { ({ fort, gold } = buyGateMarket(fort, gold)) } catch (error) { alert((error as Error).message) }
      break
    case 'expand':
      if ((damage.get(fort.walls.at(-1)!.id) ?? wallIntegrity) < wallIntegrity) { alert('Repair this span before redrawing it.'); return }
      if (fort.people.some(p => p.post.kind === 'wall' && p.post.id === fort.walls.at(-1)!.id)) { alert('Move defenders off the new wall before expanding it.'); return }
      selected = undefined; expanding = true; break
    case 'start':
      if (live || !fort.enclosed || draft || expanding || !view) return
      window.clearTimeout(noticeTimer)
      notice.hidden = true
      try { live = startDefence(fort, civilians, performance.now(), damage, round === 2, damagePoints) }
      catch (error) { alert((error as Error).message); return }
      selected = undefined
      clock = window.setInterval(advance, 100); break
    case 'next':
      if (!live?.finished || live.keepHP === 0 || round !== 1) return
      fort = { ...live.fort, people: [...live.fort.people, ...Array.from(live.moves.values(), ({ person, post }) => ({ ...person, post }))] }
      damage = new Map(live.walls); damagePoints = new Map(live.damagePoints)
      live = undefined; round = 2; break
    case 'retry': reset(); return
  }
  render()
})

panel.addEventListener('change', event => {
  if (!(event.target instanceof HTMLSelectElement) || !event.target.value) return
  const post = postOptions(live?.fort ?? fort).find(({ post }) => postKey(post) === (event.target as HTMLSelectElement).value)?.post
  if (post) {
    const issuer = selected
    event.target.value = ''
    if (choosePost(post)) muster.querySelector<HTMLButtonElement>(`[data-action="person:${issuer}"]`)?.focus({ preventScroll: true })
  }
})

let down: { x: number; y: number; id: number; dragged: boolean } | undefined
view?.canvas.addEventListener('pointerdown', e => { down = e.button === 0 && !down ? { x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false } : undefined })
view?.canvas.addEventListener('pointerup', e => {
  const click = down?.id === e.pointerId && !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
  down = undefined
  if (click && view) {
    const { point, target } = view.pointer(e.clientX, e.clientY, e.pointerType === 'touch')
    if (point) atPoint(point, target)
    if (target?.kind === 'person' && e.pointerType !== 'touch') view.hover(target)
  }
})
view?.canvas.addEventListener('pointercancel', () => { down = undefined })
view?.canvas.addEventListener('pointermove', e => {
  if (down && !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) {
    down.dragged = true
    view?.showDraft()
    view?.hover()
  }
  if (e.buttons || !view || live?.finished || e.pointerType === 'touch') return
  const { point, target } = view.pointer(e.clientX, e.clientY)
  preview(point, target)
})
view?.canvas.addEventListener('pointerleave', () => { view?.hover(); view?.showDraft() })
world.addEventListener('wheel', () => view?.hover(), { capture: true, passive: true })
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const issuer = panel.contains(document.activeElement) ? selected : undefined
    selected = undefined; draft = undefined; expanding = false; render()
    if (issuer) muster.querySelector<HTMLButtonElement>(`[data-action="person:${issuer}"]`)?.focus({ preventScroll: true })
  }
  if (!live && draft && draft.length > 1 && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); draft.pop(); render() }
})

reset()
