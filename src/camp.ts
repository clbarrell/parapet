import './style.css'
import './camp-hud.css'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { campProjects, commonSite, createCamp, shelterUpgrade, type Camper, type CampProject, type Destination } from './camp-site.ts'
import { gatePrice, palisadePrice, repairPrice, spanIds, spanNames, stoneGatePrice, stoneSpanPrice, timberCorners, timberPlans, type Masonry, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import { raisedRefuge, refugeWorks, type RefugeWork } from './camp-refuge.ts'
import { createScene, type Target } from './scene.ts'
import type { Point } from './model.ts'
import { glyph, type HudIcon } from './camp-hud-icons.ts'

type Pin = {key:string; at:Vector3; icon:HudIcon; text:string; action?:()=>void; tone?:'work'|'watch'|'warning'|'order'; detail?:string; near?:'above'|'below'; pip?:boolean}
type Quote = {name:string; at:Vector3; icon:HudIcon; text:string; price?:number; issue?:string; buy?:()=>string|undefined}
type Building = {id:CampProject; sites:Point[]; at?:Point}
const plotIds = ['cottage','yard','stores','lookout','mason','hold'] as const
const plotSigns = {cottage:'house',yard:'hammer',stores:'stores',lookout:'eye',mason:'stone',hold:'tower'} as const
const at = (point:Point,y=0) => new Vector3(point.x,y,point.z)
const midpoint = (a:Point,b:Point) => ({x:(a.x+b.x)/2,z:(a.z+b.z)/2})
const hearth = new Vector3(-.5,1.02,.65)
const fencePeg = new Vector3(7.5,.24,8.7)
const cart = new Vector3(2.95,1.32,-2.6)
const stakes = ['cottage','stores','lookout','mason','hold','fence'] as const
const money = (n:number) => `${n} gold`
const seconds = (n:number) => `${Math.max(1,Math.ceil(n))}s`
const app = document.querySelector<HTMLElement>('#app')!

app.innerHTML = `<main class="alder-board" aria-label="Alder Bend">
  <div id="world"></div>
  <div class="alder-pins" aria-label="Settlement"></div>
  <header class="alder-hud">
    <div class="alder-identity">${glyph('crest')}<div><h1>Alder Bend</h1><span data-stage>Canvas camp</span></div></div>
    <div class="alder-balance" aria-label="Settlement resources">
      <button type="button" data-gold aria-label="Gold and dawn earnings" aria-expanded="false">${glyph('gold')}<b></b><span>Gold</span></button>
      <div data-grain title="Sacks on the cart">${glyph('grain')}<b></b><span>Grain</span></div>
      <div data-reserve title="Reserve sacks" hidden>${glyph('stores')}<b></b><span>Reserve</span></div>
      <div data-folk aria-label="Residents and beds" title="Residents and beds">${glyph('people')}<b></b><span>Beds</span></div>
    </div>
    <div class="alder-clock"><span data-phase-icon></span><b data-phase></b></div>
    <div class="alder-receipt" data-receipt hidden></div>
    <p class="alder-dawn" data-dawn hidden></p>
  </header>
  <p class="alder-notice" role="status" aria-live="polite"></p>
  <p class="alder-keys"></p>
</main>`

function play() {
  const site = createCamp(matchMedia('(prefers-reduced-motion: reduce)').matches)
  const world = app.querySelector<HTMLElement>('#world')!
  const stakeWood = new MeshStandardMaterial({color:0x755437,roughness:1})
  const stakePaint = new MeshStandardMaterial({color:0xc49354,roughness:.9})
  const stakePost = new BoxGeometry(.13,.86,.13), stakeBoard=new BoxGeometry(.51,.27,.11)
  const pegs = stakes.map(id=>{
    const point=id==='fence'?fencePeg:campProjects[id].preferred
    const stake=new Group()
    const post=new Mesh(stakePost,stakeWood), cap=new Mesh(stakeBoard,stakePaint)
    post.position.y=.43; cap.position.y=.67; cap.rotation.z=.08
    stake.add(post,cap); stake.position.copy(at(point))
    stake.userData.target={kind:'plot',id:`peg-${id}`}
    site.group.add(stake)
    return {id,stake}
  })
  const pinLayer = app.querySelector<HTMLElement>('.alder-pins')!
  const notice = app.querySelector<HTMLElement>('.alder-notice')!
  const keys = app.querySelector<HTMLElement>('.alder-keys')!
  const receipt = app.querySelector<HTMLElement>('[data-receipt]')!
  const goldButton = app.querySelector<HTMLButtonElement>('[data-gold]')!
  const pips = new Map<string,{node:HTMLElement; spec:Pin; markup:string; width:number; height:number}>()
  let pins:Pin[] = []
  let quote:Quote|undefined, building:Building|undefined, choosingFence = false, choosingSpan:('gate'|Masonry)|undefined
  let inspected: {id:TimberSpan; at?:Point} | 'hold' | undefined
  let noticeTimer:number|undefined, actionKey:string|undefined, focusKey:string|undefined, sightText = ''
  let refugeOrder = false
  let lastDawn = ''
  type Projection = (point:Vector3)=>{x:number;y:number;visible:boolean}
  let layout: {project:Projection;width:number;height:number}|undefined
  let keepClear:Vector3[]=[], gateClear:Vector3|undefined
  let refresh = 0, phase = '', sightKey = '', forecast: ReturnType<typeof site.predictIntercept>
  const active = () => site.raid.phase==='approach' || site.raid.phase==='withdraw'
  const editing = () => !!quote || !!building || choosingFence || !!choosingSpan
  const anchor = (id:string,y:number) => {
    const point = site.group.children.find(o=>o.userData.target?.kind==='plot' && o.userData.target.id===id)?.position
    return point ? at(point,point.y+y) : new Vector3(0,y,0)
  }
  const spanPoint = (plan:TimberPlan,id:TimberSpan) => {
    const points = timberCorners(plan), index = spanIds.indexOf(id)
    return midpoint(points[index],points[(index+1)%points.length])
  }
  const spanAnchor = (id:TimberSpan) => {
    const {plan,raised,stone,gate,stoneGate} = site.yard
    return at(spanPoint(plan!,id),!raised ? .95 : id===gate ? stoneGate ? 5.1 : 3.45 : stone.includes(id) ? 3.75 : 2.65)
  }
  const lock = (message?:string,price?:number) => message?.startsWith('Earn ') && price!==undefined
    ? `Short ${money(Math.max(0,price-site.account.gold))} · Have ${money(site.account.gold)}` : message
  const text = (selector:string,value:string) => {
    const node = app.querySelector<HTMLElement>(selector)!
    if (node.textContent!==value) node.textContent=value
  }
  const announce = (value:string) => {
    notice.textContent=value
    notice.classList.toggle('shown',!!value)
    clearTimeout(noticeTimer)
    if (value) noticeTimer=window.setTimeout(()=>notice.classList.remove('shown'),4600)
  }

  function updateResources() {
    const {gold,capacity,reserve,stores,arrived,income,restored,banked} = site.account
    const {phase:watchPhase,night,firstLight,sacks,taken,result,contact} = site.raid
    const {plan,raised,damage,stone,stoneGate} = site.yard
    const refuge = site.refuge
    const stage = site.castle ? 'Developed Castle' : stone.length===spanIds.length ? 'Stone curtain' : stone.length || stoneGate ? 'Mixed masonry' : raised ? 'Timber yard' : plan ? 'Fenced camp' : 'Canvas camp'
    text('[data-stage]',stage)
    text('[data-gold] b',String(gold))
    text('[data-grain] b',String(sacks))
    text('[data-folk] b',`${site.residents.length}/${capacity}`)
    text('[data-reserve] b',String(reserve+refuge.reserve))
    app.querySelector<HTMLElement>('[data-reserve]')!.hidden = !stores
    const icon = watchPhase==='finished' || firstLight ? 'sun' : watchPhase==='ready' ? 'fire' : 'moon'
    const iconNode = app.querySelector<HTMLElement>('[data-phase-icon]')!
    if (iconNode.dataset.icon!==icon) { iconNode.innerHTML=glyph(icon); iconNode.dataset.icon=icon }
    text('[data-phase]',watchPhase==='finished' ? `Dawn · ${night}` : firstLight ? `First light · ${night}` : `Watch ${night}`)
    if (watchPhase==='finished' && income && lastDawn!==String(night)) {
      lastDawn=String(night)
      const total = income.camp+Number(!!income.yard)+Number(!!income.cottage)
      const after = result==='damaged' && contact ? `${spanNames[contact.id]} damaged`
        : taken ? `${taken} ${taken===1?'sack':'sacks'} lost${restored?' · 1 recovered':''}`
          : result==='blocked' ? 'The yard held' : result==='empty' ? 'Cart empty' : 'Grain safe'
      const dawn = app.querySelector<HTMLElement>('[data-dawn]')!
      dawn.textContent = `+${money(total)} · ${after}${arrived?` · ${arrived} arrived`:''}`
      const lines = [`Camp work +${income.camp}`,income.yard && `Work yard · ${income.yard} +1`,income.cottage && `Cottage work · ${income.cottage} +1`,
        taken && `${taken} ${taken===1?'sack':'sacks'} taken`,restored && (refuge.used?'Protected reserve restored 1 sack':'Stores restored 1 sack'),
        banked && '1 sack put in reserve',refuge.outerLost && '1 outer reserve sack lost',
        damage.length && `Damaged · ${damage.map(id=>spanNames[id]).join(', ')}`,arrived && `${arrived} moved into the cottage`,
        refuge.shelteredLast.length && `Sheltered · ${refuge.shelteredLast.join(', ')}`,
        refuge.rattled.length && `Resting next watch · ${refuge.rattled.join(', ')}`]
      receipt.replaceChildren(...lines.filter(Boolean).map(value=>{
        const line = document.createElement('p')
        line.textContent=String(value)
        return line
      }))
    }
    app.querySelector<HTMLElement>('[data-dawn]')!.hidden = watchPhase!=='finished' || !receipt.hidden
  }

  function clearPreview() {
    quote=undefined; building=undefined; choosingFence=false; choosingSpan=undefined
    site.clearBuildPreview()
    site.markSight()
    view.canvas.classList.remove('aim')
  }
  function back() {
    clearPreview()
    const key=actionKey
    actionKey=undefined
    refreshHud()
    if (key) pips.get(key)?.node.focus({preventScroll:true})
  }
  function openQuote(spec:Quote) {
    quote=spec
    if (focusKey) focusKey=spec.issue || !spec.buy ? 'cancel' : 'confirm'
    refreshHud()
  }
  function commit() {
    if (!quote?.buy || quote.issue) return
    const {buy,name,price} = quote
    const wasCastle = site.castle, wasEnclosed = !!site.yard.plan
    const issue = buy()
    if (issue) { quote.issue=lock(issue,price); refreshHud(); return }
    clearPreview()
    inspected=undefined
    if (!wasEnclosed && site.yard.plan==='meadow' && world.clientWidth>=650) view.focus({x:-2.1,z:1},1.24)
    actionKey=undefined
    announce(!wasCastle && site.castle ? 'Developed Castle earned' : `${name} · ${money(price!)} spent`)
    refreshHud()
    view.canvas.focus({preventScroll:true})
  }
  function chooseBuilding(id:CampProject,point:Point) {
    const spec=campProjects[id], issue=site.previewProject(id,point)
    if (building) building.at=point
    const isShelf=id==='hold' && site.onShelf(point)
    openQuote({name:spec.name,at:at(point,isShelf ? raisedRefuge.height : 0),icon:shelterUpgrade(id)?'house':plotSigns[id],price:spec.price,
      issue:lock(issue,spec.price),
      text:shelterUpgrade(id)?'Same doorway and beds':id==='hold'?isShelf?'Raised site · Great tower or Shell keep':'Low site · Great tower only':spec.effect,
      buy:()=>site.buyProject(id,point)})
  }
  function beginBuilding(id:CampProject) {
    clearPreview(); inspected=undefined
    const spec=campProjects[id], issue=site.buildingLock(id)
    if (issue) {
      openQuote({name:spec.name,at:id==='rough'||id==='hall'?anchor('common',.2):at(spec.preferred),icon:shelterUpgrade(id)?'house':plotSigns[id],price:spec.price,text:spec.effect,issue:lock(issue,spec.price)})
    } else if (shelterUpgrade(id)) chooseBuilding(id,commonSite)
    else {
      building={id,sites:site.markSites(id)}
      view.canvas.classList.add('aim')
      if (focusKey) focusKey=building.sites.length ? 'site-0' : 'cancel'
      refreshHud()
    }
  }
  function beginFence() {
    clearPreview(); inspected=undefined; choosingFence=true
    site.markPlans()
    if (focusKey) focusKey='line-track'
    refreshHud()
  }
  function chooseLine(id:TimberPlan) {
    const plan=timberPlans[id]
    site.markPlans(id)
    openQuote({name:plan.name,at:at(spanPoint(id,'track'),.25),icon:'fence',price:plan.cost,
      text:'Low rails slow a prowler · Track opening stays',issue:lock(site.planIssue(id),plan.cost),buy:()=>site.buyPlan(id)})
  }
  function raise(id:TimberSpan) {
    clearPreview(); site.markRaise()
    openQuote({name:'Bank and palisade',at:spanAnchor(id),icon:'fence',price:palisadePrice,
      text:'Keep this line · Add stairs and a walk',issue:lock(site.raiseIssue(),palisadePrice),buy:site.buyPalisade})
  }
  function chooseSpan(kind:'gate'|Masonry,id:TimberSpan) {
    const price=kind==='gate'?gatePrice:kind==='stonegate'?stoneGatePrice:stoneSpanPrice
    const issue=kind==='gate'?site.gateIssue(id):site.stoneIssue(kind,id)
    const center=kind==='gate'?site.markGateSpans(id):site.markStone(kind,id)
    if (kind==='gate') site.markSight(undefined,undefined,id)
    const gateStays = kind==='stonewall' && id===site.yard.gate && !site.yard.stoneGate
    const name = kind==='gate'?'Timber gate':kind==='stonegate'?'Stone gatehouse':'Stone curtain'
    const outcome = kind==='gate'?'New opening and post · Expect footsteps here'
      : gateStays?'Stone sides · Keep the timber gate':'Same footing · Holds longer under pressure'
    openQuote({name,at:center ? center.clone().setY(kind==='stonegate'?5.3:kind==='stonewall'?3.75:3.45) : spanAnchor(id),icon:kind==='stonewall'?'stone':'gate',price,text:`${spanNames[id]} · ${outcome}`,issue:lock(issue,price),
      buy:()=>kind==='gate'?site.buyGate(id):site.buyStone(kind,id)})
  }
  function repair(id:TimberSpan) {
    openQuote({name:`Repair · ${spanNames[id]}`,at:spanAnchor(id),icon:'hammer',price:repairPrice,text:'Restore this damaged section',issue:site.account.gold<repairPrice?lock('Earn',repairPrice):undefined,buy:()=>site.buyRepair(id)})
  }
  function refugeWork(work:RefugeWork) {
    clearPreview()
    const {name,price}=refugeWorks[work]
    openQuote({name,at:anchor('hold',site.refuge.stage==='tower'?4.1:2.8).clone(),icon:work==='ready'?'water':'tower',price,
      text:work==='ready'?'Protect water and one reserve sack':'Keep the footprint and entrance',
      issue:lock(site.previewRefuge(work),price),buy:()=>site.buyRefuge(work)})
  }

  function select(id?:Camper) {
    site.select(id)
    sightText=''
    site.markSight(id)
    inspected=undefined
    refreshHud()
  }
  function cycle(step:number,list=site.residents) {
    if (!list.length) return
    const index=site.selected ? list.indexOf(site.selected) : -1
    select(list[index<0 ? step<0 ? list.length-1 : 0 : (index+step+list.length)%list.length])
  }
  function send(where:Destination,id=site.selected) {
    if (!id) { announce('Select a resident first.'); return }
    if (!site.order(id,where)) { announce('No walkable route from here.'); return }
    if (id!==site.selected) site.select(id)
    site.markSight(id)
    sightText=''; sightKey=''
    refreshHud()
  }
  function shelterAll() {
    refugeOrder=true
    const assigned=site.shelterAll()
    announce(assigned.length ? `${assigned.join(', ')} heading to the refuge` : 'No new shelter orders')
    refreshHud()
  }
  function watch() {
    announce('')
    inspected=undefined; shelterAllFocus=false; refugeOrder=false; sightKey=''
    site.markSight()
    if (site.raid.phase==='finished') site.nextWatch()
    else site.beginWatch()
    refreshHud()
    view.canvas.focus({preventScroll:true})
  }
  function openGate() {
    const issue=site.toggleGate()
    announce(issue ?? (site.yard.open?'Gate open · Passage clear':'Gate barred'))
    refreshHud()
  }
  function prepareSpan(id:TimberSpan,here?:Point) {
    inspected=typeof inspected==='object' && inspected.id===id ? undefined : {id,at:here}
    if (inspected && !site.yard.raised) { raise(id); return }
    refreshHud()
  }
  function beginSpanChoice(kind:'gate'|Masonry) {
    clearPreview()
    inspected=undefined
    choosingSpan=kind
    if (kind==='gate') site.markGateSpans()
    else site.markStone(kind)
    if (focusKey) focusKey='pick-span-track'
    refreshHud()
  }

  let shelterAllFocus = false
  function refreshHud() {
    const next:Pin[] = []
    const push = (pin:Pin) => next.push(pin)
    const work = (key:string,point:Vector3,icon:HudIcon,label:string,action:()=>void,detail?:string,near?:Pin['near'],pip=false) =>
      push({key,at:point,icon,text:label,action,detail,tone:'work',near,pip})
    const {phase:watchPhase,night,warning,firstLight,yardRisk,yardExposed,witness,seconds:approachSeconds,result} = site.raid
    const {plan,raised,gate,open,stoneGate,stone,damage} = site.yard
    const refuge=site.refuge, selected=site.selected
    const finished=watchPhase==='finished'
    const plotReady = (id:typeof plotIds[number]) => !site.completed.includes(id) &&
      (id!=='stores' || site.shelterStage==='hall') && (id!=='lookout' || raised) &&
      (id!=='mason' || site.completed.includes('yard')) && (id!=='hold' || raised && site.shelterStage==='hall')
    for (const {id,stake} of pegs) stake.visible=!active() && !editing() && (id==='fence' ? !plan : plotReady(id))
    keepClear=site.residents.map(id=>personAnchor(id)).filter((_,i)=>site.state(site.residents[i]).visible)
    gateClear=gate ? at(spanPoint(plan!,gate),stoneGate?2.25:1.7) : undefined
    if (refuge.built) keepClear.push(anchor('hold',2.35))
    if (phase!==watchPhase) { phase=watchPhase; sightKey='' }
    updateResources()
    const tip = editing() ? building && !quote ? 'Choose a site on the ground · Esc cancels' : 'Confirm to spend · Esc cancels'
      : selected ? matchMedia('(pointer: coarse)').matches ? 'Tap a place to post · Tap resident to clear' : 'Right-click to post · Esc clears selection'
        : night===1 && !finished ? 'Select a resident to post a lookout' : ''
    if (keys.textContent!==tip) keys.textContent=tip

    if (editing()) {
      if (building && !quote) {
        const {id,sites}=building, spec=campProjects[id]
        const title=sites.length ? id==='hold'?'Choose low ground or the raised shelf':'Choose a ground ring' : 'Clear a plot or move a resident’s order'
        push({key:'build-instruction',at:at(spec.preferred),icon:plotSigns[shelterUpgrade(id)?'cottage':id],text:title,detail:`${spec.name} · ${money(spec.price)}`,tone:'work'})
        for (const [i,point] of sites.entries()) {
          const shelf=id==='hold' && site.onShelf(point)
          work(`site-${i}`,at(point,shelf?raisedRefuge.height:0),'peg',shelf?'Raised shelf':i===0?'Build here':'',
            ()=>chooseBuilding(id,point),shelf?'Tower or Shell keep':undefined,'below')
        }
      }
      if (choosingFence && !quote) for (const id of ['track','meadow'] as const)
        work(`line-${id}`,at(spanPoint(id,'track'),.22),'fence',timberPlans[id].name,()=>chooseLine(id),money(timberPlans[id].cost),'below')
      if (choosingSpan && !quote && plan) {
        const kind=choosingSpan
        for (const id of spanIds) {
          if (kind==='stonewall' && stone.includes(id) || kind==='stonegate' && id!==gate) continue
          work(`pick-span-${id}`,spanAnchor(id),kind==='stonewall'?'stone':'gate',spanNames[id],()=>chooseSpan(kind,id))
        }
      }
      const center=quote?.at ?? (building ? at(campProjects[building.id].preferred) : fencePeg)
      if (quote) {
        push({key:'quote',at:center,icon:quote.icon,text:`${quote.name}${quote.price===undefined?'':` · ${money(quote.price)}`}`,tone:quote.issue?'warning':'work',
          detail:quote.issue ?? quote.text})
        if (quote.buy && !quote.issue) work('confirm',center,'check','Confirm',commit,undefined,'below')
      }
      work('cancel',center,'close','Cancel',back,undefined,'below')
    } else if (!active()) {
      push({key:'hearth',at:hearth,icon:finished?'sun':'fire',text:finished?`Prepare watch ${night+1}`:firstLight?`Begin at first light`:`Begin watch ${night}`,action:watch,tone:'watch',near:'below',pip:true})
      if (site.shelterStage!=='hall') {
        const upgrade=site.shelterStage==='tent'?'rough':'hall'
        work('common',anchor('common',site.shelterStage==='tent'?3.75:4.12),'house',site.shelterStage==='tent'?'Main tent':'Rough hall',()=>beginBuilding(upgrade),undefined,'above',true)
      }
      for (const id of plotIds) {
        if (!plotReady(id)) continue
        const point = id==='yard' ? anchor('logs',1) : at(campProjects[id].preferred,.7)
        work(`plot-${id}`,point,plotSigns[id],campProjects[id].name,()=>beginBuilding(id),undefined,'below',true)
      }
      if (!plan) work('fence',fencePeg,'fence','Fence line',beginFence,undefined,'below',true)
      else if (!raised) work('raise',spanAnchor('track'),'fence','Raise fence',()=>raise('track'),undefined,'below',true)
      else {
        if (!gate) work('choose-gate',spanAnchor('track'),'gate','Choose gate span',()=>beginSpanChoice('gate'),undefined,'below')
        else work('gate',spanAnchor(gate),'gate',stoneGate?'Stone gatehouse':open?'Open gate':'Barred gate',()=>prepareSpan(gate),undefined,'below',true)
        if (site.completed.includes('mason') && stone.length<spanIds.length)
          work('masonry',anchor('mason',2.9),'stone','Lay stone',()=>beginSpanChoice('stonewall'),undefined,'above',true)
      }
      for (const id of damage) push({key:`damage-${id}`,at:spanAnchor(id),icon:'hammer',text:`Repair ${spanNames[id].toLowerCase()}`,action:()=>repair(id),tone:'warning'})
      if (typeof inspected==='object') {
        const {id}=inspected, center=spanAnchor(id)
        if (id===gate) {
          if (!site.yard.forcedOpen) work('toggle-gate',center,'gate',open?'Bar gate':'Open gate',openGate,undefined,'below')
          if (!stoneGate) work('stonegate',center,'stone','Build gatehouse',()=>chooseSpan('stonegate',id))
        } else if (!gate) work('span-gate',center,'gate','Fit timber gate',()=>chooseSpan('gate',id))
        if (!stone.includes(id)) work('stonewall',center,'stone','Rebuild in stone',()=>chooseSpan('stonewall',id),undefined,'below')
      }
      if (refuge.built) {
        const center=anchor('hold',refuge.stage==='tower'?5.2:3.5)
        const name=refuge.stage==='hold'?'Strongpoint':refugeWorks[refuge.stage].name
        work('hold',center,'tower',name,()=>{inspected=inspected==='hold'?undefined:'hold'; refreshHud()},undefined,'above',true)
        if (inspected==='hold') {
          if (refuge.stage==='hold') {
            work('refuge-tower',center,'tower','Great tower',()=>refugeWork('tower'),undefined,'below')
            work('refuge-shell',center,'stone','Shell keep',()=>refugeWork('shell'),undefined,'below')
          } else if (!refuge.fitted) work('refuge-fit',center,'water','Fit out refuge',()=>refugeWork('ready'),undefined,'below')
          if (refuge.fitted) push({key:'refuge-reserve',at:center,icon:'water',tone:'order',near:'below',
            text:`Protected ${refuge.reserve}/1 sack`,detail:`Water secured · Outer Stores ${site.account.reserve}/2`})
        }
      }
    }
    if (!editing() && selected) {
      const state=site.state(selected)
      push({key:'resident',at:site.labelAt,icon:'people',text:state.moving?`${selected} · ${seconds(state.seconds)}`:selected,action:()=>select(),tone:'order',
        detail:sightText || (state.moving?'Moving':state.span?`Holding ${spanNames[state.span].toLowerCase()}`:state.shelter?'Inside shelter':site.role(selected))})
      if (!active() && site.account.lookout) work('staff-lookout',anchor('lookout',5.15),'post',site.staffed===selected?'Lookout staffed':'Post at lookout',()=>send('lookout'))
      if (active() || site.raid.phase==='ready') work('cart-post',cart,'post','Guard grain',()=>send('cart'),undefined,'below')
      if (plan && gate && !active()) work('gate-post',spanAnchor(gate),'post','Post at gate',()=>send('gate'),undefined,'below')
    }
    if (!editing() && site.command) {
      const id=site.command, state=site.state(id)
      push({key:'destination',at:site.destinationAt,icon:'post',text:state.moving?`${id}’s post · ${seconds(state.seconds)}`:`${id} holding`,tone:'order',near:'below',action:()=>select(id)})
    }
    if (active()) {
      if (yardExposed && gate && watchPhase==='approach')
        push({key:'threat',at:spanAnchor(gate),icon:'danger',text:`Yard exposed · ${site.raid.yardSeconds}s`,
          detail:site.raid.forced?'The damaged gate was forced':'Threat inside the open gate',tone:'warning'})
      else if (warning && watchPhase==='approach') {
        const name=plan?spanNames[warning]:'Meadow approach'
        const order=site.warningOrder
        let timing=''
        if (order && raised) {
          const id=selected ?? 'Maud'
          const key=`${id}/${warning}/${approachSeconds}/${site.state(id).moving}/${site.state(id).station}`
          if (sightKey!==key) { forecast=site.predictIntercept(id,order); sightKey=key }
          timing=forecast?.alarmOnly?'Call out':forecast?.canTurn?'In time':'Too late'
        }
        push({key:'threat',at:site.warningAt,icon:'danger',text:`${name}${approachSeconds?` · ${approachSeconds}s`:''}`,
          detail:yardRisk?'Vulnerable entrance':firstLight?'Raiders':'Footsteps',tone:'warning'})
        if (!site.firstSight && order && raised && forecast?.canTurn)
          push({key:'first-sight',at:at(forecast.at,forecast.at.y+.55),icon:'eye',text:'',tone:'order'})
        if (order && raised && !yardExposed) push({key:'threat-post',at:site.warningAt,icon:'post',text:`Post ${selected??'Maud'} · ${timing}`,tone:'order',near:'below',action:()=>send(order,selected??'Maud'),
          detail:forecast?.canTurn && forecast.moving?`Sight en route · ${seconds(forecast.seconds)}`:undefined})
      }
      const actual=site.firstSight
      if (actual) push({key:'sighting',at:at(actual.at,actual.at.y+1.2),icon:'eye',text:watchPhase==='withdraw' && result===actual.id?`${actual.id} turned them back`:`${actual.id} calls out`,tone:'order',
        detail:actual.moving?'First sight on the way to the post':'First sight from the post'})
      else if (witness && watchPhase==='approach') push({key:'sighting',at:site.residents.includes(witness)?personAnchor(witness):site.warningAt,icon:'eye',text:`${witness} calls out`,tone:'order'})
      if (refuge.built && (yardRisk || yardExposed || refugeOrder || shelterAllFocus)) {
        const center=anchor('hold',refuge.stage==='tower'?4.85:3.2)
        const outside=site.residents.filter(id=>!refuge.indoors.includes(id))
        const count=`${refuge.indoors.length}/${site.residents.length} sheltered`
        push({key:'shelter-all',at:center,icon:'people',text:outside.length?'Shelter all residents':count,tone:'order',
          action:outside.length?shelterAll:undefined,detail:outside.length?`${count} · Outside: ${outside.join(', ')}`:undefined})
        if (refuge.fitted) push({key:'refuge-reserve',at:center,icon:'water',tone:'order',near:'below',
          text:`Protected ${refuge.reserve}/1 sack`,detail:`Outer Stores ${site.account.reserve}/2`})
      }
    }
    pins=next
    syncPins()
    if (layout) hud(layout.project,layout.width,layout.height)
  }

  function personAnchor(id:Camper) {
    const person = site.group.children.find(o=>o.userData.target?.kind==='person' && o.userData.target.id===id)
    return person ? at(person.position,person.position.y+1.85) : site.labelAt
  }
  function syncPins() {
    const needed=new Set(pins.map(pin=>pin.key))
    for (const [key,pip] of pips) if (!needed.has(key)) { pip.node.remove(); pips.delete(key) }
    for (const pin of pins) {
      let pip=pips.get(pin.key)
      if (pip && !!(pip.node instanceof HTMLButtonElement)!==!!pin.action) { pip.node.remove(); pips.delete(pin.key); pip=undefined }
      if (!pip) {
        const node=document.createElement(pin.action?'button':'div')
        node.dataset.pin=pin.key
        if (node instanceof HTMLButtonElement) {
          node.type='button'
          node.addEventListener('click',event=>{
            actionKey=editing()?actionKey:pin.key
            if (event.detail===0) focusKey=pin.key
            pips.get(pin.key)?.spec.action?.()
            focusKey=undefined
          })
        }
        pinLayer.append(node)
        pip={node,spec:pin,markup:'',width:44,height:34}
        pips.set(pin.key,pip)
      }
      pip.spec=pin
      const markup=`${glyph(pin.icon)}${pin.text||pin.detail?`<span><b>${pin.text}</b>${pin.detail?`<small>${pin.detail}</small>`:''}</span>`:''}`
      if (pip.markup!==markup) {
        pip.markup=markup
        pip.node.innerHTML=markup
        pip.node.className=`alder-pin tone-${pin.tone??'work'}${pin.pip || !pin.text?' pip-only':''}`
        if (pin.pip || !pin.text && pin.action) pip.node.setAttribute('aria-label',pin.text || 'Choose this marked site')
        pip.width=pip.node.offsetWidth || 44
        pip.height=pip.node.offsetHeight || 34
      }
      if (pin.key===focusKey) pip.node.focus({preventScroll:true})
    }
  }

  function hud(project:Projection,width:number,height:number) {
    layout={project,width,height}
    const bounds:{left:number;right:number;top:number;bottom:number}[]=[]
    const floor=height-36, ceiling=width<570?104:72
    for (const point of keepClear) {
      const p=project(point)
      bounds.push({left:p.x-12,right:p.x+12,top:p.y-10,bottom:p.y+13})
    }
    if (gateClear) {
      const p=project(gateClear)
      bounds.push({left:p.x-46,right:p.x+46,top:p.y-29,bottom:p.y+32})
    }
    // Labels seek a nearby shoulder, leaving their anchor and the miniature visible.
    for (const pin of pins) {
      const item=pips.get(pin.key)!
      const p=project(pin.at)
      const visible=p.visible && p.x>-30 && p.x<width+30 && p.y>-18 && p.y<height+20
      item.node.hidden=!visible
      if (!visible) continue
      const w=item.width,h=item.height
      const direction=pin.near==='below'?1:-1
      const dx=Math.min(Math.max(p.x,w/2+8),width-w/2-8)
      const distance=pin.pip || !pin.text ? 17 : 24
      const dy=Math.max(ceiling+h/2,Math.min(floor-h/2,p.y+direction*(distance+h/2)))
      let chosen={x:dx,y:dy}, cost=Infinity
      for (const turn of [direction,-direction]) for (const offset of [0,-1,1,-2,2]) for (const step of [0,1,2]) {
        const x=Math.max(w/2+8,Math.min(width-w/2-8,p.x+offset*Math.min(104,w/2+35)))
        const y=Math.max(ceiling+h/2,Math.min(floor-h/2,p.y+turn*(distance+h/2+step*28)))
        if (bounds.some(b=>x+w/2+5>b.left && x-w/2-5<b.right && y+h/2+5>b.top && y-h/2-5<b.bottom)) continue
        const score=(x-dx)**2+(y-dy)**2 + Number(turn!==direction)*1600
        if (score<cost) { chosen={x,y}; cost=score }
      }
      bounds.push({left:chosen.x-w/2,right:chosen.x+w/2,top:chosen.y-h/2,bottom:chosen.y+h/2})
      item.node.style.transform=`translate3d(${Math.round(chosen.x-w/2)}px,${Math.round(chosen.y-h/2)}px,0)`
      const length=Math.hypot(p.x-chosen.x,p.y-chosen.y)
      item.node.style.setProperty('--stem',`${Math.round(Math.min(length,122))}px`)
      item.node.style.setProperty('--bearing',`${Math.round(Math.atan2(chosen.x-p.x,p.y-chosen.y)*180/Math.PI)}deg`)
    }
  }

  const view=createScene(world,{group:site.group,hud,
    get dusk(){return active() && !site.raid.firstLight},
    get firstLight(){return site.raid.firstLight},
    update(delta) {
      const changed=site.update(delta)
      refresh+=delta
      if (phase!==site.raid.phase || changed && refresh>=.18) { refresh=0; refreshHud() }
      return changed
    },
  })
  if (world.clientWidth<650) view.focus({x:-2.6,z:3.8},1.31)
  view.canvas.tabIndex=0
  view.canvas.setAttribute('aria-label','Alder Bend map. Q and E select a resident. Space starts the watch. Arrow keys orbit.')
  goldButton.addEventListener('click',()=>{
    if (!receipt.childElementCount) {
      const line=document.createElement('p')
      line.textContent='Watch earnings are paid at dawn.'
      receipt.append(line)
    }
    receipt.hidden=!receipt.hidden
    goldButton.setAttribute('aria-expanded',String(!receipt.hidden))
    updateResources()
  })
  function orderDestination(target:Target|undefined,point?:Point,surface?:Vector3):Destination|undefined {
    if (target?.kind==='wall') return {kind:'wall',id:target.id as TimberSpan,at:surface}
    if (target?.kind==='plot') {
      if (target.id==='hold') return 'refuge'
      if (target.id==='cart'||target.id==='lookout') return target.id
      if (target.id==='common'||target.id==='cottage') return 'home'
    }
    if (!target) return point
  }
  function inspect(target:Target|undefined,point?:Point) {
    if (target?.kind==='wall' && site.yard.plan && !active()) { prepareSpan(target.id as TimberSpan,point); return }
    if (target?.kind==='plot') {
      if (target.id==='peg-fence' && !site.yard.plan && !active()) { beginFence(); return }
      const peg=pegs.find(({id,stake})=>id!=='fence' && stake.visible && target.id===`peg-${id}`)
      if (peg && peg.id!=='fence') { beginBuilding(peg.id); return }
      if (target.id==='hearth' && !active()) { watch(); return }
      if (target.id==='logs' && !site.completed.includes('yard') && !active()) { beginBuilding('yard'); return }
      if (target.id==='mason' && site.yard.raised && !active()) { beginSpanChoice('stonewall'); return }
      if (target.id==='common' && !active() && site.shelterStage!=='hall') {
        beginBuilding(site.shelterStage==='tent'?'rough':'hall'); return
      }
      if (target.id==='hold') {
        if (active()) {
          shelterAllFocus=true
          if (site.refuge.indoors.length) cycle(1,site.refuge.indoors)
        } else inspected=inspected==='hold'?undefined:'hold'
        refreshHud()
        return
      }
      if (target.id==='common' || target.id==='cottage') {
        const occupants=site.residents.filter(id=>{
          const state=site.state(id)
          return !state.visible && (target.id==='cottage'?state.shelter==='cottage':state.shelter==='common'||state.shelter==='rough'||state.shelter==='hall')
        })
        if (occupants.length) cycle(1,occupants)
        return
      }
    }
    inspected=undefined
    refreshHud()
  }

  let pointer:PointerEvent|undefined
  world.addEventListener('contextmenu',event=>event.preventDefault())
  view.canvas.addEventListener('pointerdown',event=>{ pointer=event.isPrimary ? event : undefined })
  view.canvas.addEventListener('pointercancel',()=>{pointer=undefined})
  view.canvas.addEventListener('pointermove',event=>{
    if (pointer && Math.hypot(event.clientX-pointer.clientX,event.clientY-pointer.clientY)>6) pointer=undefined
    if (event.buttons || event.pointerType==='touch') return
    const picked=view.pointer(event.clientX,event.clientY,false,!!site.selected && !editing())
    if (building && !quote && picked.point) {
      const sitePoint=building.id==='hold' && picked.target?.kind==='plot' && picked.target.id==='refuge-shelf' ? raisedRefuge : site.snapSite(picked.point)
      site.previewProject(building.id,sitePoint,false)
    } else if (!editing() && site.selected) {
      const destination=orderDestination(picked.target,picked.point,picked.surface)
      const point=destination==='lookout'?destination:typeof destination==='string'?undefined:destination
      const inView=site.markSight(site.selected,point)
      const estimate=site.raid.warning && destination ? site.predictIntercept(site.selected,destination) : undefined
      const next=estimate ? estimate.alarmOnly?'Can call out':estimate.canTurn?`In time · sight in ${seconds(estimate.seconds)}`:'Too late'
        : inView===undefined?'':inView?'Trail in sight':'Trail out of sight'
      if (next!==sightText) { sightText=next; refreshHud() }
    }
  })
  view.canvas.addEventListener('pointerleave',()=>{
    if (!editing()) { sightText=''; site.markSight(site.selected); refreshHud() }
  })
  view.canvas.addEventListener('pointerup',event=>{
    const click=pointer?.pointerId===event.pointerId && event.button===pointer.button
    pointer=undefined
    if (!click || (event.button!==0 && event.button!==2)) return
    const touch=event.pointerType==='touch', secondary=event.button===2
    const {target,point,surface}=view.pointer(event.clientX,event.clientY,touch,!editing() && secondary)
    if (editing()) {
      if (secondary) return
      if (building && point) chooseBuilding(building.id,building.id==='hold' && target?.kind==='plot' && target.id==='refuge-shelf' ? raisedRefuge : site.snapSite(point))
      else if (choosingFence && point) {
        const line=site.pickPlan(point)
        if (line) chooseLine(line)
      } else if (choosingSpan && target?.kind==='wall') chooseSpan(choosingSpan,target.id as TimberSpan)
      return
    }
    if (!secondary && target?.kind==='person' && site.residents.includes(target.id as Camper)) {
      const id=target.id as Camper
      select(id===site.selected?undefined:id)
    } else if (site.selected && (secondary || touch)) {
      const where=orderDestination(target,point,surface)
      if (where) send(where)
      else announce('Choose open ground or a reachable post.')
    } else if (!secondary && site.selected) select()
    else if (!secondary) inspect(target,surface??point)
  })

  app.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key=event.key.toLowerCase()
    if (key==='escape') {
      if (editing()) back()
      else if (!receipt.hidden) { receipt.hidden=true; goldButton.setAttribute('aria-expanded','false'); updateResources(); goldButton.focus() }
      else if (site.selected) select()
      else { inspected=undefined; refreshHud() }
      event.preventDefault()
      return
    }
    if (event.target!==view.canvas) return
    if (key==='arrowleft' || key==='arrowright') view.turn(key==='arrowleft'?-.25:.25)
    else if (key==='+' || key==='=' || key==='-') view.zoom(key==='-'?1/1.15:1.15)
    else if (editing()) {
      if (key==='enter' && !event.repeat) {
        if (quote) commit()
        else if (building?.sites[0]) chooseBuilding(building.id,building.sites[0])
        else if (choosingFence) chooseLine('track')
      } else if (building && ['w','a','s','d'].includes(key)) {
        const {x,z}=building.at??building.sites[0]??campProjects[building.id].preferred
        chooseBuilding(building.id,{x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')})
      } else return
    } else if (key===' ' && !active() && !event.repeat) watch()
    else if (key==='q'||key==='e') cycle(key==='q'?-1:1)
    else if (key==='h') send('home')
    else if (key==='c') send('cart')
    else if (key==='g' && site.yard.gate) send('gate')
    else if (key==='l' && site.account.lookout) send('lookout')
    else if (key==='r' && site.refuge.built) {
      if (event.shiftKey) shelterAll()
      else send('refuge')
    } else if (key==='f' && site.warningOrder && site.yard.raised) send(site.warningOrder,site.selected??'Maud')
    else if (site.selected && ['w','a','s','d'].includes(key)) {
      const {x,z}=site.state(site.selected).goal
      send({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')})
    } else return
    event.preventDefault()
  })
  refreshHud()
}
try { play() } catch (error) {
  app.querySelector('.alder-notice')!.classList.add('shown')
  app.querySelector('.alder-notice')!.textContent='Alder Bend needs WebGL 2 and hardware acceleration.'
  console.error(error)
}
