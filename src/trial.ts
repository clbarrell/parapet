import './style.css'
import { enclosure, expansion, spanNeed, startDefence } from './defence.ts'
import { distance, endpoints, extend, placePerson, positions, starterFort, type Fort, type Point, type Post } from './model.ts'
import { createScene, type Target } from './scene.ts'

document.title = 'Parapet: First defence'
const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <main class="trial" aria-label="Parapet: First defence">
    <div id="world"></div><div class="vignette"></div><div id="labels"></div>
    <div class="command-rail">
      <header class="trial-heading"><div><h1>First defence</h1><p>Alder Bend</p></div><a href="?" title="Return to the architectural sandbox">Sandbox</a></header>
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
    <section class="trial-hud" aria-label="Round status" hidden><div data-round-status></div><p class="warning-announcement" role="status"></p><p class="trial-tick" role="status" hidden></p></section>
    <div class="notice" role="status" hidden></div>
    <aside class="trial-command" aria-label="First defence controls" hidden></aside>
  </main>`

const world = app.querySelector<HTMLElement>('#world')!, labels = app.querySelector<HTMLElement>('#labels')!
const trial = app.querySelector<HTMLElement>('.trial')!
const panel = app.querySelector<HTMLElement>('.trial-command')!, hud = app.querySelector<HTMLElement>('.trial-hud')!
const stores = app.querySelector<HTMLElement>('.stores')!, muster = app.querySelector<HTMLElement>('.muster-row')!
const unplaced = app.querySelector<HTMLElement>('[data-unplaced]')!
const roundStatus = hud.querySelector<HTMLElement>('[data-round-status]')!, tickStatus = hud.querySelector<HTMLElement>('.trial-tick')!
const announcement = hud.querySelector<HTMLElement>('.warning-announcement')!
const notice = app.querySelector<HTMLElement>('.notice')!
let view: ReturnType<typeof createScene> | undefined
try { view = createScene(world) } catch (error) {
  world.innerHTML = '<div class="unavailable"><h2>The bluff could not be drawn.</h2><p>First defence needs WebGL 2 and hardware acceleration.</p></div>'
  console.error(error)
}

const starter = starterFort(), roster = starter.people
let fort: Fort, gold: number, civilians: number, round: number, expanded: boolean
let selected: string | undefined
let draft: Fort[] | undefined, expanding = false
let live: ReturnType<typeof startDefence> | undefined
let clock: number | undefined, noticeTimer = 0
let hudMarkup = ''
const button = (label: string, action: string, primary = false, disabled = false) => `<button type="button" class="${primary ? 'primary' : 'secondary'}" data-action="${action}"${disabled ? ' disabled' : ''}>${label}</button>`
const buttons = (...items: string[]) => `<div class="actions">${items.join('')}</div>`
const hint = (text: string) => `<p class="card-hint">${text}</p>`
const title = (name: string, text = '') => `<h2>${name}</h2>${text ? `<p class="description">${text}</p>` : ''}`
const seconds = (ms: number) => `${Math.ceil(ms / 1000)}s`
const coverage = (need: number) => need === 2 ? 'Long span · 2 defenders' : 'Short span · 1 defender'
const wallName = (wall: 'gate' | 'closing') => wall === 'gate' ? 'Gatehouse' : 'New wall'
const pointFort = () => draft?.at(-1) ?? fort
function postName(post: Post, detail = false) {
  if (post.kind === 'yard') return 'Courtyard'
  const wall = fort.walls.find(w => w.id === post.id)
  const name = post.kind === 'tower' ? 'Watchtower' : wall?.gate ? 'Gatehouse' : wall === fort.walls.at(-1) && fort.enclosed ? 'New wall' : 'Wall walk'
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
  live = undefined; draft = undefined; expanding = false; selected = undefined
  notice.hidden = true
  view?.reset()
  render()
}

function quoteText(quote: ReturnType<typeof enclosure>) {
  const remaining = gold - quote.cost
  return `${quote.cost} gold · ${remaining < 0 ? `${-remaining} more needed` : `${remaining} left`} · ${coverage(quote.need)}`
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
  selected = id
  render()
}

function postChoices(shown: Fort) {
  const moves = [...(live?.moves.values() ?? [])]
  const free = positions(shown).filter(({ post }) => !shown.people.some(p => samePost(p.post, post)) &&
    !moves.some(move => samePost(move.post, post)))
  return `<label class="trial-post-picker">Choose a marked post${live ? ' · 2s walk' : ''}<select data-action="post-picker"><option value="">Select a post…</option>${free.map(({ post }) => `<option value="${post.kind}:${post.id}:${post.slot}">${postName(post, true)}</option>`).join('')}</select></label>`
}

function samePost(a: Post, b: Post) {
  return a.kind !== 'yard' && b.kind !== 'yard' && a.kind === b.kind && a.id === b.id && a.slot === b.slot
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
  const warning = post?.kind === 'wall' && live?.warnings.find(w => w.id === post.id && w.covered < w.need)
  return warning ? `${wallName(warning.wall)} needs ${warning.need - warning.covered} more` : ''
}

function paintMuster(shown: Fort) {
  const reserve = roster.length - shown.people.length - (live?.moves.size ?? 0)
  unplaced.textContent = reserve ? `${reserve} ${live ? 'in reserve' : 'to place'}` : 'All placed'
  unplaced.classList.toggle('pending', reserve > 0 && !live)
  stores.innerHTML = ([['Gold', gold], ['Defenders', roster.length], ['Population', live?.civilians ?? civilians]] as const).map(([name, value]) =>
    `<div>${emblem(name)}<dt>${name}</dt><dd>${value}</dd></div>`).join('')
  // Update the three fixed roster slots in place so changes never reorder them or discard focus.
  roster.forEach((p, i) => {
    let slot = muster.children[i] as HTMLButtonElement | undefined
    if (!slot) {
      slot = document.createElement('button'); slot.dataset.action = `person:${p.id}`
      slot.innerHTML = `<i class="portrait ${p.id}" aria-hidden="true"></i><span>${p.name.split(' ')[0]}</span><small>${p.role}</small><em></em>`
      muster.append(slot)
    }
    const placed = shown.people.find(at => at.id === p.id), move = live?.moves.get(p.id)
    const attention = postAlert(placed?.post)
    const detail = move ? `To ${postName(move.post)}` : placed ? postName(placed.post) : 'In reserve'
    slot.querySelector('em')!.textContent = detail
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
  view?.sync(shown, animate, { moves: live?.moves ?? new Map(), elapsed: live?.elapsed ?? 0, civilians: live?.civilians ?? civilians, phase: live?.finished ? 'result' : live ? 'live' : 'prep' })
  view?.decorate(shown, shown.enclosed ? 'people' : 'plan', target, labels, selectPerson, Boolean(draft), closeFort, {
    beginDrawing, quote: draft ? quoteText(enclosure(shown)) : undefined,
    civilians: live?.civilians,
    warnings: (live?.warnings ?? []).map(w => ({ id: w.id, label: `${wallName(w.wall)} · ${w.covered}/${w.need}`, covered: w.covered >= w.need })),
    destinations: Array.from(live?.moves.values() ?? [], move => ({ post: move.post, name: move.person.name.split(' ')[0] })),
  })
  if (draft) view?.showDraft({ from: [shown.corners.at(-1)!], to: shown.corners[0], valid: true })
  view?.canvas.classList.toggle('aim', Boolean(draft || expanding || selected))
  const person = roster.find(p => p.id === selected)
  paintMuster(shown)
  panel.classList.toggle('trial-result', !!live?.finished)
  let markup = ''
  if (live?.finished) {
    const finished = live, lost = civilians - finished.civilians
    markup = title(!finished.civilians ? 'Overrun' : round === 2 ? 'Trial complete' : 'Round survived',
      `${finished.civilians} of ${civilians} civilians survived · ${finished.civilians} gold earned.`) +
      (lost ? `<ul class="trial-losses">${finished.ticks.filter(t => t.lost).map(t => `<li>${seconds(t.time)} · ${wallName(t.wall)} · 1 civilian lost</li>`).join('')}</ul>` : hint('No civilians lost.')) +
      buttons(finished.civilians && round === 1 ? button('Prepare next round', 'next', true) : button('Retry trial', 'retry', true))
  } else if (draft || expanding) {
    markup = `<p>${draft ? 'Add a corner on open ground, or finish at the gold post.' : 'Choose an outward corner for the new wall.'}</p><p class="trial-quote" data-quote>${draft ? quoteText(enclosure(shown)) : 'Point outside the new wall for a quote.'}</p>` +
      buttons(...(draft && draft.length > 1 ? [button('Undo corner', 'undo')] : []), button('Cancel', 'clear'))
  } else if (shown.enclosed) {
    if (person) markup = title(`${person.name} · ${person.role}`, live ? '' : 'Choose a post or courtyard spot. Any soldier type can cover a wall post.') + (live ? '<p data-attention-text></p>' : '') +
      postChoices(shown) + buttons(button('Done', 'clear'), ...(!live && shown.people.some(p => p.id === person.id) ? [button('Return to Reserve', 'reserve')] : []))
    if (!live && !person) {
      const reserve = roster.length - shown.people.length
      markup = hint(`${coverage(spanNeed(fort))} when pressured.${reserve ? ` ${reserve} in reserve won’t join.` : ''}`) +
        buttons(...(round === 2 && !expanded ? [button('Expand new wall', 'expand')] : []), button(`Start round ${round}`, 'start', true, !view))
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
  const attentionText = panel.querySelector<HTMLElement>('[data-attention-text]')
  if (attentionText) attentionText.textContent = postAlert(shown.people.find(p => p.id === selected)?.post)
}

function paintHud() {
  if (!live) return
  const tick = live.ticks.at(-1), left = Math.ceil((40000 - live.elapsed) / 1000)
  const warnings = live.warnings, elapsed = live.elapsed
  const html = `<div class="trial-clock"><strong>Round ${round}</strong><time>${left}s left</time><span>${live.civilians} civilians</span></div>` +
    warnings.map(w => `<div class="trial-warning${w.covered >= w.need ? ' covered' : ''}"><strong>${wallName(w.wall)}</strong><span>${w.covered} of ${w.need} covered</span><time>In ${seconds(w.time - elapsed)}</time></div>`).join('')
  const status = warnings.map(w => `${wallName(w.wall)}: ${w.covered} of ${w.need} covered for the check at ${seconds(w.time)}.`).join(' ')
  if (announcement.textContent !== status) announcement.textContent = status
  if (hudMarkup !== html) { roundStatus.innerHTML = html; hudMarkup = html }
  const result = tick && !live.finished ? `${wallName(tick.wall)} at ${seconds(tick.time)} · ${tick.covered} of ${tick.need} covered · ${tick.lost ? '1 civilian lost' : 'No losses'}` : ''
  tickStatus.hidden = !tick || live.finished || live.elapsed - tick.time > 2400
  if (tickStatus.textContent !== result) tickStatus.textContent = result
}

function advance(now = performance.now()) {
  if (!live || live.finished) return
  const previousFort = live.fort, previousTick = live.ticks.length, warningCount = live.warnings.length
  live.advance(now)
  if (live.finished) {
    window.clearInterval(clock)
    gold += live.civilians
    selected = undefined
    render()
  } else if (previousFort !== live.fort || previousTick !== live.ticks.length || warningCount !== live.warnings.length) render(false, true)
  else paintHud()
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
  if (!selected) return
  try {
    if (live) {
      const now = performance.now()
      advance(now)
      if (live.finished) return
      live.order(selected, post, now)
      selected = undefined
    } else {
      const p = roster.find(p => p.id === selected)!
      const placed = fort.people.some(at => at.id === p.id) ? fort : { ...fort, people: [...fort.people, p] }
      fort = placePerson(placed, p.id, post)
    }
    render()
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
      const quote = expansion(fort, point)
      if (quote.cost > gold) throw new Error(`This expansion costs ${quote.cost} gold. Try a smaller bend.`)
      fort = quote.fort; gold -= quote.cost; expanded = true; expanding = false; render(true)
    } else if (!fort.enclosed && target?.kind === 'corner' && target.id === fort.corners.at(-1)!.id) beginDrawing()
    else if (target?.kind === 'person') selectPerson(target.id)
    else if (target?.kind === 'post') choosePost(target.post)
    else if (selected && !live && !target) choosePost({ kind: 'yard', point })
  } catch (error) { alert((error as Error).message) }
}

function preview(point?: Point, target?: Target) {
  if (!view || !point) return
  if (!draft && !expanding) { view.hover(target); return }
  const quoteLabel = panel.querySelector<HTMLElement>('[data-quote]')!, shown = pointFort()
  const close = isClose(point, target)
  const from = expanding ? [...endpoints(fort, fort.walls.at(-1)!)] : [shown.corners.at(-1)!]
  const to = draft && close ? shown.corners[0] : point
  let valid = false
  try {
    if (draft && target && !close) throw new Error('Choose open ground for the next corner.')
    const quote = expanding ? expansion(fort, point) : enclosure(close ? shown : extend(shown, point))
    valid = quote.cost <= gold
    quoteLabel.textContent = quoteText(quote)
  } catch (error) { quoteLabel.textContent = (error as Error).message }
  view.showDraft({ from, to, valid })
}

app.addEventListener('click', event => {
  const action = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]')?.dataset.action
  if (!action) return
  if (action.startsWith('person:')) { selectPerson(action.slice(7)); return }
  switch (action) {
    case 'left': view?.turn(Math.PI / 6); return
    case 'right': view?.turn(-Math.PI / 6); return
    case 'minus': view?.zoom(1 / 1.22); return
    case 'plus': view?.zoom(1.22); return
    case 'reset': view?.reset(); return
    case 'clear': selected = undefined; draft = undefined; expanding = false; break
    case 'undo': if (draft && draft.length > 1) draft.pop(); break
    case 'reserve': fort = { ...fort, people: fort.people.filter(p => p.id !== selected) }; break
    case 'expand':
      if (fort.people.some(p => p.post.kind === 'wall' && p.post.id === fort.walls.at(-1)!.id)) { alert('Move defenders off the new wall before expanding it.'); return }
      selected = undefined; expanding = true; break
    case 'start':
      if (live || !fort.enclosed || draft || expanding || !view) return
      selected = undefined; live = startDefence(fort, civilians, performance.now())
      clock = window.setInterval(advance, 100); break
    case 'next':
      if (!live?.finished || !live.civilians || round !== 1) return
      civilians = live.civilians; live = undefined; round = 2; break
    case 'retry': reset(); return
  }
  render()
})

panel.addEventListener('change', event => {
  if (!(event.target instanceof HTMLSelectElement) || !event.target.value) return
  const post = positions(live?.fort ?? fort).find(({ post }) => `${post.kind}:${post.id}:${post.slot}` === (event.target as HTMLSelectElement).value)?.post
  if (post) {
    const issuer = selected
    event.target.value = ''; choosePost(post)
    if (live && !selected) muster.querySelector<HTMLButtonElement>(`[data-action="person:${issuer}"]`)?.focus({ preventScroll: true })
  }
})

let down: { x: number; y: number; id: number; dragged: boolean } | undefined
view?.canvas.addEventListener('pointerdown', e => { down = e.button === 0 && !down ? { x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false } : undefined })
view?.canvas.addEventListener('pointerup', e => {
  const click = down?.id === e.pointerId && !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
  down = undefined
  if (click && view) {
    const { point, target } = view.pointer(e.clientX, e.clientY)
    if (point) atPoint(point, target)
  }
})
view?.canvas.addEventListener('pointercancel', () => { down = undefined })
view?.canvas.addEventListener('pointermove', e => {
  if (down && !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5) {
    down.dragged = true
    view?.showDraft()
  }
  if (e.buttons || !view || live?.finished) return
  const { point, target } = view.pointer(e.clientX, e.clientY)
  preview(point, target)
})
view?.canvas.addEventListener('pointerleave', () => { view?.hover(); view?.showDraft() })
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { selected = undefined; draft = undefined; expanding = false; render() }
  if (!live && draft && draft.length > 1 && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); draft.pop(); render() }
})

reset()
