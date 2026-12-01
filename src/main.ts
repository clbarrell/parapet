import './style.css'
import { attachTower, buildings, construct, distance, endpoints, extend, gateConversionIssue, gatePostCount, lerp, moveCorner, placePerson, plotOccupant, plotRadius, readFort, removeWall, resolvePost, setGate, splitWall, starterFort, upgrade, wallHeight, wallPostCount, wallRemovalIssue, towerHeight, towerPostCount, type Building, type Fort, type Point, type Post } from './model.ts'
import { createScene, type Mode, type Target } from './scene.ts'

const icons = {
  plan: '<path d="m3 17 5-12 9 1 4 10-8 4z"/><path d="M3 17h.01M8 5h.01m9 1h.01m4 10h.01m-8 4h.01" stroke-width="3.6"/>',
  build: '<path d="M3 11 12 4l9 7M5 10v10h14V10m-9 10v-6h4v6"/>',
  people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M17 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 3 4v2"/>',
  undo: '<path d="M8 6 3 11l5 5m-5-5h12a5 5 0 0 1 0 10"/>',
  orbit: '<circle cx="12" cy="12" r="8"/><path d="m15 8-2 5-5 3 2-5z"/>',
  left: '<path d="m13 5-7 7 7 7"/>',
  right: '<path d="m11 5 7 7-7 7"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  reset: '<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><circle cx="12" cy="12" r="2.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  stone: '<path d="M3 6h18v12H3zM3 12h18M9 6v6m6 0v6"/>',
  gate: '<path d="M4 20V5h16v15M8 20v-7a4 4 0 0 1 8 0v7M4 7h16"/>',
  wall: '<path d="M4 19V7h4v4h3V7h3v4h3V7h3v12zM4 15h16"/>',
  tower: '<path d="M6 21V5h3v3h6V5h3v16m-7-5v-4h2v4M4 21h16"/>',
  remove: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',
} as const
const icon = (id: keyof typeof icons) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]}</svg>`
const brand = '<svg viewBox="0 0 42 49" fill="none" aria-hidden="true"><path d="M2 2h38v30c0 5-9 11-19 15C11 43 2 37 2 32z" fill="#254940" stroke="#dfbc79" stroke-width="1.5"/><path d="M9 28h24m-22 0V15h5v4h3v-7h4v7h3v-4h5v13M17 28v-3a4 4 0 0 1 8 0v3" stroke="#e7c684" stroke-width="1.4" stroke-linejoin="round"/><path d="m21 33 2.1 2.1L21 37.2l-2.1-2.1z" fill="#e7c684"/></svg>'
// Keep the original key so existing sandbox saves still load.
const storage = 'crestfall-alder-bend-v1'
let fort = starterFort()
let saveWarning = false
try { const data = localStorage.getItem(storage); if (data) fort = readFort(data) } catch { saveWarning = true }
let mode: Mode = 'plan'
let selected: Target | undefined
let tool: 'draw' | 'move' | 'remove' | undefined
let pendingMove: { base: Fort; id: string } | undefined
const draftHistory: Fort[] = []
const history: Fort[] = []
const names: Record<Building, string> = { hall: 'Great hall', cottage: 'Cottage', market: 'Market', workshop: 'Workshop' }
const buildNotes: Record<Building, string> = { hall: 'A meeting house', cottage: 'A place to call home', market: 'Stalls and awnings', workshop: 'A corner for craft' }
const buildingDetails: Record<Building, string> = { hall: 'The bench and barrels mark the entrance. Sandstone adds a taller keep with a slate roof.', cottage: 'A small home with a kitchen garden by the door.', market: 'A striped awning shelters the counter and the grain sacks.', workshop: 'A workbench, tall chimney and quench trough mark the smith’s yard.' }

const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <main aria-label="Parapet architectural sandbox">
    <div id="world"></div><div class="vignette"></div><div id="labels"></div>
    <header class="masthead">
      <div class="brand">${brand}<div><p class="eyebrow">THE ARCHITECTURAL SANDBOX</p><h1>Parapet</h1></div></div>
      <p class="location"><span></span> LOCATION: ALDER BEND <b>·</b> THE RIVER BLUFF</p>
      <a class="trial-link" href="?defence">Play trial</a>
    </header>
    <div class="view-tools" role="group" aria-label="Camera controls">
      <button data-do="left" aria-label="Orbit left" title="Orbit left">${icon('left')}</button><button data-do="right" aria-label="Orbit right" title="Orbit right">${icon('right')}</button><i></i>
      <button data-do="minus" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button><button data-do="plus" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><i></i>
      <button data-do="reset" aria-label="Reset camera" title="Reset camera">${icon('reset')}</button>
    </div>
    <div class="notice" role="status" id="notice" hidden></div>
    <aside class="inspector" id="inspector" aria-label="Workshop"></aside>
    <div class="base">
      <nav class="tooltray" aria-label="Sandbox tools">
        <button data-mode="plan">${icon('plan')}<span>Perimeter</span><kbd>1</kbd></button>
        <button data-mode="build">${icon('build')}<span>Buildings</span><kbd>2</kbd></button>
        <button data-mode="people">${icon('people')}<span>Residents</span><kbd>3</kbd></button>
        <i></i><button data-do="undo" aria-label="Undo last change" title="Undo last change">${icon('undo')}</button>
      </nav>
      <div class="view-hint">${icon('orbit')} Drag to orbit <b>·</b> Scroll to zoom</div>
    </div>
  </main>`

const world = document.querySelector<HTMLElement>('#world')!
const panel = document.querySelector<HTMLElement>('#inspector')!
const labels = document.querySelector<HTMLElement>('#labels')!
const notice = document.querySelector<HTMLElement>('#notice')!
const view = initView()

function initView() {
  try { return createScene(world) }
  catch (error) {
    world.innerHTML = '<div class="unavailable"><h2>The bluff could not be drawn.</h2><p>Parapet needs a browser with WebGL 2 and hardware acceleration.</p></div>'
    console.error(error)
    return undefined
  }
}

const button = (label: string, action: string, primary = false, disabled = false) => `<button class="${primary ? 'primary' : action === 'remove' || action === 'confirm-remove' ? 'danger' : 'secondary'}" data-do="${action}"${disabled ? ' disabled' : ''}>${label}</button>`
const actions = (...buttons: string[]) => `<div class="actions">${buttons.join('')}</div>`
const heading = (tag: string, title: string, text: string, dismiss = false) => `
  <div class="panel-top"><p class="eyebrow">${tag}</p>${dismiss ? `<div class="selection-tools"><button class="dismiss" data-do="focus" aria-label="Focus selection" title="Focus selection">${icon('reset')}</button><button class="dismiss" data-do="deselect" aria-label="Clear selection">${icon('close')}</button></div>` : ''}</div><h2>${title}</h2>${text ? `<p class="description">${text}</p>` : ''}`
const stoneButton = (material: string) => material === 'timber' ? button(`${icon('stone')} Rebuild in stone`, 'upgrade', true) : ''
const facts = (...entries: [string, string | number][]) => `<dl class="facts">${entries.map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('')}</dl>`
const hint = (copy: string) => `<p class="card-hint">${copy}</p>`
const feedback = '<p class="card-hint feedback" data-preview></p>'
const materialName = (value: string) => value === 'stone' ? 'Sandstone' : 'Timber'
const postName = (post: Post) => post.kind === 'wall' ? fort.walls.find(w => w.id === post.id)?.gate ? 'Gatehouse' : 'Wall walk' : post.kind === 'tower' ? 'Watchtower' : 'Courtyard'

function render(animate = false) {
  const focusedAction = panel.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.do : undefined
  clearHover()
  view?.sync(fort, animate)
  view?.showDraft()
  view?.decorate(fort, mode, selected, labels, selectPerson, tool === 'draw', enclose)
  view?.canvas.classList.toggle('aim', Boolean(tool === 'draw' || tool === 'move' || selected?.kind === 'person'))
  document.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)))
  document.querySelector<HTMLButtonElement>('[data-do="undo"]')!.disabled = (tool === 'draw' ? draftHistory : history).length === 0

  if (mode === 'plan') {
    if (tool === 'draw') {
      panel.innerHTML = heading('PERIMETER · UNSAVED DRAFT', 'Draw from the open end', 'Your next span starts at the turquoise marker. Click open ground to extend it, or click the gold target to finish.') +
        facts(['New spans', draftHistory.length], ['Saves when', 'Loop is closed']) + actions(button('Close & build', 'enclose', true), button('Discard draft', 'cancel')) + feedback
    } else if (tool === 'move') {
      panel.innerHTML = heading('PERIMETER · RESHAPING', selected?.kind === 'wall' ? 'Place a new corner' : 'Move this corner', 'Click the bluff to set the corner. The preview shows both connected spans; nothing changes until you click a valid spot.') + actions(button('Cancel move', 'cancel'))
    } else if (tool === 'remove') {
      panel.innerHTML = heading('PERIMETER · REMOVE', 'Remove this span?', fort.enclosed ? 'This opens one gap for redrawing. The other walls, towers and buildings stay in place.' : 'This trims the end of the open perimeter. You can redraw from the new end.') +
        actions(button(`${icon('remove')} Confirm removal`, 'confirm-remove'), button('Keep it', 'cancel'))
    } else if (selected?.kind === 'corner') {
      const c = fort.corners.find(c => c.id === (selected as { id: string }).id)!
      const spans = fort.walls.filter(w => w.from === c.id || w.to === c.id)
      const occupants = fort.people.filter(p => p.post.kind === 'tower' && p.post.id === c.id)
      panel.innerHTML = heading(c.tower ? 'PERIMETER · LOOKOUT' : 'PERIMETER · JOINT', c.tower ? `${materialName(c.tower)} watchtower` : spans.length === 1 ? 'End post' : 'Wall corner',
        c.tower ? 'A raised deck gives lookouts a view along the wall and out over the approach.' : 'Add a watchtower to raise a four-post lookout above the wall.', true) +
        (c.tower ? facts(['Deck height', `${towerHeight(c.tower).toFixed(1)} paces`], ['Lookout posts', `${occupants.length}/${towerPostCount} assigned`], ['Courtyard access', c.tower === 'stone' ? 'Stair turret' : 'Timber ladder']) : facts(['Connects', `${spans.length} ${spans.length === 1 ? 'span' : 'spans'}`])) +
        actions(c.tower ? stoneButton(c.tower) : button(`${icon('tower')} Add watchtower`, 'tower', true), button('Move corner', 'move'))
    } else if (selected?.kind === 'wall') {
      const w = fort.walls.find(w => w.id === (selected as { id: string }).id)!
      const length = distance(...endpoints(fort, w))
      const occupants = fort.people.filter(p => p.post.kind === 'wall' && p.post.id === w.id)
      const gateIssue = gateConversionIssue(fort, w)
      const splitIssue = !w.gate && (occupants.length ? 'Move residents off this span before splitting it.' : length < 7 ? 'A split needs a span at least 7 paces long.' : undefined)
      const removalIssue = wallRemovalIssue(fort, w.id)
      panel.innerHTML = heading(`PERIMETER · ${w.gate ? 'PASSAGE' : 'RAMPART'}`, `${materialName(w.material)} ${w.gate ? 'gatehouse' : 'wall'}`, w.gate ? 'A widened deck adds two posts above the entrance.' : '', true) +
        facts(['Span length', `${length.toFixed(1)} paces`], ['Walk height', `${wallHeight(w.material).toFixed(1)} paces`], ['Posts', `${occupants.length}/${w.gate ? gatePostCount : wallPostCount} assigned`]) +
        actions(stoneButton(w.material), button(w.gate ? `${icon('wall')} Convert to wall` : `${icon('gate')} Fit gatehouse`, 'gate', w.material === 'stone', Boolean(gateIssue)),
          ...(w.gate ? [] : [button('Insert corner', 'split', false, Boolean(splitIssue))]), button(`${icon('remove')} Remove span`, 'remove', false, Boolean(removalIssue))) +
        (gateIssue || splitIssue || removalIssue ? hint([gateIssue, splitIssue, removalIssue].filter(Boolean).join(' ')) : '')
    } else if (!fort.enclosed) {
      panel.innerHTML = heading('01 / THE PERIMETER · OPEN', 'Finish the boundary', 'Connect the two ends to unlock building plots. Draw a route or bridge the gap with one span.') +
        actions(button(`Draw perimeter ${icon('arrow')}`, 'draw', true), button('Close gap', 'enclose'))
    } else {
      panel.innerHTML = heading('01 / THE PERIMETER · ENCLOSED', 'The wall circuit', 'Select a span to fit a gate, or a gold joint to move a corner. A closed loop cannot grow loose ends.') +
        facts(['Spans', fort.walls.length], ['Gates', fort.walls.filter(w => w.gate).length], ['Towers', fort.corners.filter(c => c.tower).length]) + actions(button(`Show building plots ${icon('arrow')}`, 'build-mode', true))
    }
  }
  if (mode === 'build') {
    const id = selected?.kind === 'plot' ? selected.id : undefined
    const plot = fort.plots.find(p => p.id === id)
    if (plot?.kind) {
      panel.innerHTML = heading('BUILDINGS · OCCUPIED PLOT', plot.kind === 'hall' && plot.material === 'stone' ? 'Sandstone keep' : names[plot.kind], buildingDetails[plot.kind], true) +
        facts(['Construction', materialName(plot.material)]) + (plot.material === 'timber' ? actions(stoneButton(plot.material)) : '')
    } else if (plot) {
      const occupant = plotOccupant(fort, plot)
      const built = new Set(fort.plots.map(p => p.kind))
      panel.innerHTML = occupant
        ? heading('BUILDINGS · PLOT BLOCKED', 'Plot occupied', `${occupant.name} is standing inside the building footprint. Move them to free the plot.`, true) + actions(button(`Move ${occupant.name.split(' ')[0]}`, `person:${occupant.id}`, true))
        : heading('BUILDINGS · VACANT PLOT', buildings.every(b => built.has(b)) ? 'Settlement complete' : 'Raise a building', 'You can build one of each type.', true) +
          `<div class="build-choices">${buildings.map(b => `<button data-do="construct:${b}" ${built.has(b) ? 'disabled' : ''}><strong>${names[b]}</strong><small>${built.has(b) ? 'Already built' : buildNotes[b]}</small></button>`).join('')}</div>`
    } else {
      const empty = fort.plots.filter(p => !p.kind)
      const open = empty.filter(p => !plotOccupant(fort, p)).length
      panel.innerHTML = heading('02 / THE SETTLEMENT', 'Build on the bluff', !fort.enclosed ? 'Enclose the perimeter to mark new plots. You can still select and upgrade the starting hall or cottage.' : empty.length ? 'Select anywhere inside a marked footprint, or select an existing building to improve it.' : 'Select an existing structure to improve it, or expand the perimeter to make more space.') +
        (empty.length ? facts(['Ready to build', open], ['Blocked by residents', empty.length - open]) : !fort.enclosed ? actions(button('Back to perimeter', 'plan-mode', true)) : '')
    }
  }
  if (mode === 'people') {
    const id = selected?.kind === 'person' ? selected.id : undefined
    const person = fort.people.find(p => p.id === id)
    panel.innerHTML = heading('03 / THE RESIDENTS', person?.name ?? 'Choose a resident', person ? '' : 'Choose a name to see available posts and place a resident.', Boolean(person)) +
      (person ? facts(['Role', person.role], ['On post', postName(person.post)]) + hint('Diamonds mark open posts; rings are taken. Dashed circles mark building plots.') : '') +
      `<div class="roster">${fort.people.map(p => `<button data-do="person:${p.id}" aria-label="${p.name}, ${p.role}, ${postName(p.post)}" aria-pressed="${id === p.id}"><span>${p.name.split(' ')[0]}</span><small>${postName(p.post)}</small></button>`).join('')}</div>` + (person ? feedback : '')
  }
  if (focusedAction) {
    const next = panel.querySelector<HTMLElement>(`[data-do="${focusedAction}"]:not(:disabled)`) ?? panel.querySelector('h2')!
    if (next.tagName === 'H2') next.tabIndex = -1
    next.focus({ preventScroll: true })
  }
}

let noticeTimer = 0
function tell(text: string, warning = false) {
  clearTimeout(noticeTimer)
  notice.textContent = text
  notice.classList.toggle('warning', warning)
  notice.hidden = false
  noticeTimer = window.setTimeout(() => { notice.hidden = true }, 3100)
}

function store() {
  try { localStorage.setItem(storage, JSON.stringify(fort)); return true } catch { return false }
}
function edit(change: () => Fort, message: string, after?: () => void) {
  let next: Fort
  try { next = change() } catch (e) { tell((e as Error).message, true); return }
  history.push(draftHistory[0] ?? fort)
  fort = next
  after?.()
  const saved = store()
  render(true)
  tell(saved ? message : `${message} · This browser could not save your changes.`, !saved)
}

function stopTool() {
  if (draftHistory.length) fort = draftHistory[0]
  draftHistory.length = 0
  pendingMove = undefined
  tool = undefined
}

function switchMode(next: Mode, target?: Target) {
  if (draftHistory.length) {
    tell('Close or discard the perimeter draft before switching tools.', true)
    return
  }
  stopTool()
  mode = next
  selected = target
  render()
}
function selectPerson(id: string) { switchMode('people', { kind: 'person', id }) }
function enclose() { edit(() => extend(fort, 'close'), 'Perimeter enclosed · Building plots marked', () => {
  draftHistory.length = 0; tool = undefined; selected = undefined; mode = 'build'
}) }

function beginMove(id: string, split = false) {
  try {
    const base = split ? splitWall(fort, id) : fort
    pendingMove = { base, id: split ? `c${base.nextId - 1}` : id }
    tool = 'move'
    render()
  } catch (error) { tell((error as Error).message, true) }
}

app.addEventListener('click', e => {
  const pressed = (e.target as HTMLElement).closest<HTMLButtonElement>('button')
  if (!pressed) return
  if (pressed.dataset.mode) { switchMode(pressed.dataset.mode as Mode); return }
  const action = pressed.dataset.do
  if (!action) return
  const id = selected && 'id' in selected ? selected.id : ''
  if (action.startsWith('person:')) { selectPerson(action.slice(7)); return }
  if (action.startsWith('construct:')) {
    const kind = action.slice(10) as Building
    edit(() => construct(fort, id, kind), `${names[kind]} built in timber`)
    return
  }
  switch (action) {
    case 'plan-mode': switchMode('plan'); break
    case 'build-mode': switchMode('build'); break
    case 'deselect': switchMode(mode); break
    case 'cancel': {
      const discarded = draftHistory.length
      stopTool(); render(); if (discarded) tell('Unclosed draft discarded')
      break
    }
    case 'draw': tool = 'draw'; selected = undefined; render(); break
    case 'move': beginMove(id); break
    case 'enclose': enclose(); break
    case 'gate': {
      const gate = !fort.walls.find(w => w.id === id)!.gate
      edit(() => setGate(fort, id, gate), gate ? 'Gatehouse fitted into the span' : 'Gatehouse converted to a wall')
      break
    }
    case 'tower': edit(() => attachTower(fort, id), 'Timber watchtower raised'); break
    case 'split': beginMove(id, true); break
    case 'remove': tool = 'remove'; render(); break
    case 'confirm-remove': edit(() => removeWall(fort, id), 'Span removed · Perimeter open', () => { tool = undefined; selected = undefined }); break
    case 'upgrade': {
      const kind = selected?.kind === 'wall' ? 'wall' : selected?.kind === 'corner' ? 'tower' : 'building'
      edit(() => upgrade(fort, kind, id), 'Timber rebuilt in sandstone'); break
    }
    case 'left': view?.turn(Math.PI / 6); break
    case 'right': view?.turn(-Math.PI / 6); break
    case 'plus': view?.zoom(1.22); break
    case 'minus': view?.zoom(1 / 1.22); break
    case 'reset': view?.reset(); break
    case 'focus': {
      const at = selected?.kind === 'wall' ? lerp(...endpoints(fort, fort.walls.find(w => w.id === id)!), 0.5) :
        selected?.kind === 'corner' ? fort.corners.find(c => c.id === id) : selected?.kind === 'plot' ? fort.plots.find(p => p.id === id) :
        selected?.kind === 'person' ? resolvePost(fort, fort.people.find(p => p.id === id)!.post) : undefined
      if (at) view?.focus(at)
      break
    }
    case 'undo': undo(); break
  }
})

function undo() {
  if (tool === 'draw') {
    const previous = draftHistory.pop()
    if (previous) { fort = previous; render(); tell('Last draft span undone') }
    return
  }
  const prev = history.pop()
  if (!prev) return
  fort = prev
  const saved = store()
  switchMode(mode)
  tell(saved ? 'Last change undone' : 'Last change undone · This browser could not save your changes.', !saved)
}

let down: { x: number; y: number; id: number; dragged: boolean } | undefined
let hoverKey = ''
function clearHover() {
  hoverKey = ''
  view?.hover()
  view?.canvas.classList.remove('pick')
}
function previewMessage(message = '') {
  const state = panel.querySelector('[data-preview]')
  if (state && state.textContent !== message) state.textContent = message
}
function isClosing(point: Point, target?: Target) {
  return target?.kind === 'corner' && target.id === fort.corners[0].id || !target && distance(point, fort.corners[0]) < 1.25
}

function handleGround(point: Point, target?: Target) {
  if (tool === 'draw') {
    if (isClosing(point, target)) enclose()
    else if (target) tell('Click open ground or the gold close target.', true)
    else {
      try {
        const next = extend(fort, point)
        draftHistory.push(fort)
        fort = next
        render(true)
      } catch (error) { tell((error as Error).message, true) }
    }
    return
  }
  if (tool === 'move' && pendingMove) {
    const { base, id } = pendingMove
    edit(() => moveCorner(base, id, point), 'Perimeter reshaped', () => { stopTool(); selected = { kind: 'corner', id } })
    return
  }
  if (tool === 'remove') return
  if (target?.kind === 'person') { selectPerson(target.id); return }
  if (mode === 'people' && selected?.kind === 'person') {
    const id = selected.id
    if (target && target.kind !== 'post') { tell('Choose open ground or a marked post.', true); return }
    const post = target?.post ?? { kind: 'yard', point }
    const name = fort.people.find(p => p.id === id)!.name.split(' ')[0]
    edit(() => placePerson(fort, id, post), `${name} placed ${post.kind === 'yard' ? 'in the courtyard' : `on the ${postName(post).toLowerCase()}`}`)
  } else if (target?.kind === 'plot') switchMode('build', target)
  else if (target?.kind === 'wall' || target?.kind === 'corner') switchMode('plan', target)
  else if (selected) switchMode(mode)
}

view?.canvas.addEventListener('pointerdown', e => {
  clearHover()
  if (down) { down = undefined; return }
  if (e.button === 0) down = { x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false }
})
view?.canvas.addEventListener('pointerup', e => {
  if (down?.id !== e.pointerId) return
  const click = !down.dragged && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5
  down = undefined
  if (!click || !view) return
  hoverKey = ''
  const { point, target } = view.pointer(e.clientX, e.clientY)
  if (point) handleGround(point, target)
})
function clearPointerPreview() {
  clearHover()
  view?.showDraft()
  previewMessage()
}
view?.canvas.addEventListener('pointercancel', () => { down = undefined; clearPointerPreview() })
view?.canvas.addEventListener('pointerleave', clearPointerPreview)
world.addEventListener('wheel', clearPointerPreview, { capture: true, passive: true })
view?.canvas.addEventListener('pointermove', e => {
  if (e.buttons || down) {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 5 && !down.dragged) {
      down.dragged = true
      clearPointerPreview()
    }
    return
  }
  if (!view) return
  const { point, target } = view.pointer(e.clientX, e.clientY)
  if (!point) return
  const selectable = target && !tool && (selected?.kind !== 'person' || target.kind === 'person') ? target : undefined
  view.canvas.classList.toggle('pick', Boolean(selectable))
  const key = `${point.x}:${point.z}:${JSON.stringify(target)}:${tool}`
  if (key === hoverKey) return
  hoverKey = key
  let valid = true
  if (tool === 'draw') {
    const first = fort.corners[0]
    const close = isClosing(point, target)
    try {
      if (target && !close) throw new Error('Choose open ground for the next corner.')
      extend(fort, close ? 'close' : point)
      previewMessage(close ? 'Ready to close the loop.' : 'Click to add the draft span.')
    } catch (error) { valid = false; previewMessage((error as Error).message) }
    view.hover(close && valid ? target : undefined)
    view.showDraft({ from: [fort.corners.at(-1)!], to: close ? first : point, valid })
  } else if (tool === 'move' && pendingMove) {
    const { base, id } = pendingMove
    try { moveCorner(base, id, point) } catch { valid = false }
    const adjacent = base.walls.filter(w => w.from === id || w.to === id).map(w => base.corners.find(c => c.id === (w.from === id ? w.to : w.from))!)
    view.showDraft({ from: adjacent, to: point, valid })
  } else if (selected?.kind === 'person') {
    const post = target?.kind === 'post' ? target.post : { kind: 'yard', point } as const
    if (target && target.kind !== 'post') {
      view.hover(selectable)
      view.showDraft()
      previewMessage(selectable ? 'Click to select this resident.' : 'Choose open ground or a marked post.')
      return
    }
    try {
      placePerson(fort, selected.id, post)
      const onPlot = post.kind === 'yard' && fort.plots.some(p => !p.kind && distance(p, post.point) < plotRadius)
      previewMessage(onPlot ? 'This placement will block a building plot.' : 'Click to place the resident here.')
    } catch (error) { valid = false; previewMessage((error as Error).message) }
    view.hover(target, valid ? 0xd9fff2 : 0xf6a187)
    view.showPlacement(resolvePost(fort, post)!, valid)
  } else view.hover(selectable)
})

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') switchMode(mode)
  else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
  else if (!e.metaKey && !e.ctrlKey) {
    if (e.key === '1') switchMode('plan')
    if (e.key === '2') switchMode('build')
    if (e.key === '3') switchMode('people')
  }
})

render()
if (saveWarning) tell('Could not load the saved settlement. The starter fort is ready to play.', true)
