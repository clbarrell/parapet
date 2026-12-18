import './style.css'
import './camp-hud.css'
import { Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three'
import { campProjects, commonSite, createCamp, earnings, frontOffset, projectYawStep, shelterUpgrade, snapProjectYaw, type Camper, type CampProject, type Destination, type Income, type ProjectSite, type WallOrder } from './camp-site.ts'
import { gatePrice, palisadePrice, repairPrice, spanIds, spanNames, stoneGatePrice, stoneSpanPrice, timberCorners, timberPlans, type Masonry, type TimberPlan, type TimberSpan } from './camp-timber.ts'
import { raisedRefuge, refugeWorks, type RefugeWork } from './camp-refuge.ts'
import { createScene, type Target } from './scene.ts'
import type { Point } from './model.ts'
import { glyph, type HudIcon } from './camp-hud-icons.ts'
import { musterHalls, type MusterHall } from './camp-army.ts'
import { loadCampArt } from './camp-art.ts'
import { buildCategories, type BuildCategory, type BuildProject } from './camp-build-projects.ts'

type Pin = {key:string; at:Vector3; icon:HudIcon; text:string; action?:()=>void; tone?:'work'|'warning'|'order'; detail?:string; near?:'above'|'below'; dock?:boolean; fixed?:boolean; disabled?:boolean; cost?:number; label?:string}
type Quote = {name:string; at:Vector3; icon:HudIcon; text:string; price?:number; issue?:string; buy?:()=>string|undefined}
type Building = {id:Exclude<CampProject,'rough'|'hall'>; sites:ProjectSite[]; cursor?:ProjectSite; locked?:ProjectSite; lockClick?:{x:number;y:number;time:number}}
type Inspection = {kind:'plot'|'wall';id:string;at?:Point;followUpHire?:true}
const plotSigns = {cottage:'house',rough:'house',hall:'house',yard:'hammer',stores:'stores',lookout:'eye',mason:'stone',hold:'tower',
  'guard-tent':'people',garrison:'gate',barracks:'people',range:'post',stable:'people'} as const
type BuildOffer = {name:string;price:number|string;perSpan?:boolean;detail:string;issue?:string;complete?:boolean;action:string;start:()=>void}
const buildStates = {
  ready:{label:'Available',icon:undefined},
  short:{label:'Short on gold',icon:undefined},
  locked:{label:'Unavailable',icon:'lock'},
  complete:{label:'Built',icon:'check'},
} as const
const planIds = ['track','meadow'] as const
const at = (point:Point,y=0) => new Vector3(point.x,y,point.z)
const midpoint = (a:Point,b:Point) => ({x:(a.x+b.x)/2,z:(a.z+b.z)/2})
const trackOpening = new Vector3(7.5,0,7.65)
const cart = new Vector3(2.95,1.32,-2.6)
const money = (n:number) => `${n} gold`
const soldiers = (n:number) => `${n} ${n===1?'soldier':'soldiers'}`
const postName = (post:TimberSpan|'grain'|'ground'|'field') =>
  post==='grain'?'Grain cart':post==='ground'?'Yard ground':post==='field'?'Battle line':spanNames[post]
const fieldRoles = (offer: {infantry:number;knights:number;archers:number}) =>
  [offer.infantry&&`${offer.infantry} infantry`,offer.knights&&`${offer.knights} knights`,offer.archers&&`${offer.archers} archers`].filter(Boolean).join(' · ')
const wages = (payment:Income) => [
  {label:'Camp work',amount:`+${payment.camp}`},
  ...payment.yard.map(id=>({label:`${id} · Work yard`,amount:'+1'})),
  ...payment.cottages.map(id=>({label:`${id} · Cottage work`,amount:'+1'})),
  ...(payment.supplies?[{label:'Daytime supply work',amount:`+${payment.supplies}`}]:[]),
  ...(payment.defence?[{label:'Siege won',amount:`+${payment.defence}`}]:[]),
]
const railName = (id:TimberSpan) => spanNames[id].replace(' span',' rails')
const mapLabel = (canBuild:boolean) => `Bramblewick map.${canBuild?' B opens Build.':''} Bracket keys cycle targets and Enter inspects. Q and E select residents. Space starts the encounter. M selects all soldiers and F posts to the warning. Arrow keys orbit. Escape clears the inspection or cancels placement.`
const app = document.querySelector<HTMLElement>('#app')!

app.innerHTML = `<main class="alder-board" aria-label="Bramblewick">
  <div id="world"></div>
  <div class="alder-pins" aria-label="Settlement"></div>
  <header class="alder-hud">
    <div class="alder-identity">${glyph('crest')}<div><h1>Bramblewick</h1><a class="village-link" href="?village" target="_blank" rel="noopener">Play as a villager ↗</a><span data-stage>Canvas camp</span></div></div>
    <div class="alder-balance" aria-label="Settlement resources">
      <button type="button" data-gold aria-controls="alder-treasury" aria-label="Gold and earnings" aria-expanded="false">${glyph('gold')}<b></b><span>Gold</span><span class="alder-forecast"><strong></strong> <span data-pay-period>Dawn</span></span></button>
      <div data-grain title="Sacks on the cart">${glyph('grain')}<b></b><span>Grain</span></div>
      <div data-reserve title="Reserve sacks" hidden>${glyph('stores')}<b></b><span>Reserve</span></div>
      <button type="button" data-garrison aria-controls="garrison-roster" aria-expanded="false">${glyph('people')}<b data-army-count></b><span>Garrison</span></button>
      <div data-folk aria-label="Residents and beds" title="Residents and beds">${glyph('people')}<b></b><span>Beds</span></div>
    </div>
    <div class="alder-clock">
      <div class="alder-clock-heading">
        <span data-phase-icon hidden>${glyph('moon')}${glyph('sunrise')}</span>
        <b data-phase></b>
        <span data-night-stage hidden></span>
      </div>
      <div class="alder-watch-path" role="meter" aria-label="Night to dawn" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden>
        <span>${glyph('moon')}Night</span>
        <svg viewBox="0 0 112 18" aria-hidden="true">
          <path class="alder-watch-track" d="M5 13 Q56 -4 107 13"/>
          <path class="alder-watch-travel" d="M5 13 Q56 -4 107 13" pathLength="1"/>
          <path class="alder-watch-ticks" d="M5 10v6m25-12v4m26-7v4m26-1v4m25 2v6"/>
          <path class="alder-watch-bead" d="m0-4 4 4-4 4-4-4z" transform="translate(5 13)"/>
        </svg>
        <span class="alder-watch-dawn">${glyph('sunrise')}Dawn</span>
      </div>
    </div>
    <section id="garrison-roster" class="alder-garrison" aria-label="Garrison" hidden></section>
    <section id="alder-treasury" class="alder-receipt" data-receipt aria-label="Treasury" hidden></section>
    <p class="alder-dawn" data-dawn role="status" hidden></p>
  </header>
  <div class="alder-tent-controls"></div>
  <div class="alder-bottom">
    <p class="alder-notice" role="status" aria-live="polite"></p>
    <p class="alder-keys"></p>
    <div class="alder-facing" aria-label="Construction controls"></div>
    <p class="alder-first-light" data-first-light role="status" hidden></p>
    <section class="alder-build-menu" id="alder-build-menu" aria-label="Construction" hidden>
      <div class="alder-build-categories" role="group" aria-label="Construction categories">
        ${Object.entries(buildCategories).map(([id,{icon,label}])=>`<button type="button" data-build-category="${id}" aria-pressed="false" aria-controls="alder-build-projects">${glyph(icon)}${label}</button>`).join('')}
      </div>
      <div class="alder-build-projects" id="alder-build-projects"></div>
      <div class="alder-build-preview" hidden>
        <div class="alder-build-tooltip" role="tooltip" id="alder-build-tooltip">
          <div class="alder-project-heading"><b data-project-name></b><strong data-project-price></strong></div>
          <p data-project-effect></p>
          <p data-project-status></p>
        </div>
        <button type="button" class="alder-project-action" data-build-action hidden></button>
      </div>
    </section>
    <div class="alder-commands">
      <button class="alder-build" type="button" data-build aria-controls="alder-build-menu" aria-expanded="false" aria-keyshortcuts="B">${glyph('hammer')}<span>Build</span></button>
      <button class="alder-watch" type="button" data-watch hidden>${glyph('fire')}${glyph('sunrise')}<span></span></button>
    </div>
  </div>
</main>`

function play() {
  const site = createCamp(matchMedia('(prefers-reduced-motion: reduce)').matches,'campaign',true)
  const world = app.querySelector<HTMLElement>('#world')!
  const focusRing = new Mesh(new RingGeometry(.94,1,48),new MeshBasicMaterial({color:0xffda89,transparent:true,opacity:.84,depthWrite:false,toneMapped:false}))
  focusRing.geometry.rotateX(-Math.PI/2)
  focusRing.visible=false
  site.group.add(focusRing)
  const pinLayer = app.querySelector<HTMLElement>('.alder-pins')!
  const facingLayer = app.querySelector<HTMLElement>('.alder-facing')!
  const tentControls = app.querySelector<HTMLElement>('.alder-tent-controls')!
  const notice = app.querySelector<HTMLElement>('.alder-notice')!
  const keys = app.querySelector<HTMLElement>('.alder-keys')!
  const watchButton = app.querySelector<HTMLButtonElement>('[data-watch]')!
  const buildButton = app.querySelector<HTMLButtonElement>('[data-build]')!
  const buildMenu = app.querySelector<HTMLElement>('#alder-build-menu')!
  const buildList = app.querySelector<HTMLElement>('#alder-build-projects')!
  const buildPreview = buildMenu.querySelector<HTMLElement>('.alder-build-preview')!
  const buildAction = buildMenu.querySelector<HTMLButtonElement>('[data-build-action]')!
  let buildOpen=false, buildCategory:BuildCategory='camp', buildKey=''
  let previewed:BuildProject|undefined, touchPreview=false, pointerPreview=false
  const receipt = app.querySelector<HTMLElement>('[data-receipt]')!
  const garrisonButton=app.querySelector<HTMLButtonElement>('[data-garrison]')!
  const roster=app.querySelector<HTMLElement>('.alder-garrison')!
  let rosterOpen=false, rosterKey=''
  const goldButton = app.querySelector<HTMLButtonElement>('[data-gold]')!
  const pips = new Map<string,{node:HTMLElement; spec:Pin; markup:string; width:number; height:number}>()
  let pins:Pin[] = []
  let quote:Quote|undefined, building:Building|undefined, choosingFence = false, choosingSpan:('gate'|Masonry)|undefined
  let inspected:Inspection|undefined, keyboardTarget:Inspection|undefined, hovered:Inspection|undefined
  const coarse = matchMedia('(pointer: coarse)').matches
  let constructionReceipt:{project:Building['id'];at:Vector3;text:string}|undefined
  let constructionTimer:number|undefined
  let noticeTimer:number|undefined, actionKey:string|undefined, focusKey:string|undefined
  let refugeOrder = false
  let settledNight=0, receiptKey=''
  let sunriseRemaining=0
  const arrivalNotices=new Map<Camper,number>()
  const dawn=app.querySelector<HTMLElement>('[data-dawn]')!
  const nightWatch=app.querySelector<HTMLElement>('.alder-watch-path')!
  const nightStage=app.querySelector<HTMLElement>('[data-night-stage]')!
  const watchTrack=nightWatch.querySelector<SVGPathElement>('.alder-watch-track')!
  const watchBead=nightWatch.querySelector<SVGPathElement>('.alder-watch-bead')!
  const watchTrackLength=watchTrack.getTotalLength()
  const phaseIcon=app.querySelector<HTMLElement>('[data-phase-icon]')!
  const clock=app.querySelector<HTMLElement>('.alder-clock')!
  type Projection = (point:Vector3)=>{x:number;y:number;visible:boolean}
  let layout: {project:Projection;width:number;height:number}|undefined
  let keepClear:Vector3[]=[], gateClear:Vector3|undefined
  let refresh=0, hudDirty=false, phase='', watchElapsed=0
  let choiceIndex:number|undefined
  let alert: {order:WallOrder;destination:Destination;at:Vector3;deadline:number;covered:boolean}|undefined
  let guardWarning:ReturnType<typeof site.nightGuardPost>
  const active = () => site.raid.phase==='approach' || site.raid.phase==='withdraw'
  const placing = () => !!building || choosingFence || !!choosingSpan
  const editing = () => !!quote || placing()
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
  const payAfterBattle = () => site.raid.phase==='finished' ? !!site.raid.nextDay : !!site.raid.day
  const payWhen = () => payAfterBattle() ? 'after battle' : 'at dawn'

  function updateResources() {
    const {gold,capacity,reserve,stores,arrivals,income,restored} = site.account
    const expected=site.expectedIncome()
    const expectedGold=earnings(expected)
    const {phase:watchPhase,night,day,firstLight,nextDay,sacks,taken,result,contact} = site.raid
    const {plan,raised,damage,stone,stoneGate} = site.yard
    const refuge = site.refuge
    const stage = site.castle ? 'Developed Castle' : stone.length===spanIds.length ? 'Stone curtain' : stone.length || stoneGate ? 'Mixed masonry' : raised ? 'Timber yard' : plan ? 'Fenced camp' : 'Canvas camp'
    text('[data-stage]',stage)
    text('[data-gold] b',String(gold))
    text('.alder-forecast strong',`+${expectedGold}`)
    text('[data-pay-period]',payAfterBattle()?'After battle':'Dawn')
    const goldLabel=`${gold} gold, ${expectedGold} gold expected ${payWhen()}. View daily income`
    if (goldButton.getAttribute('aria-label')!==goldLabel) goldButton.setAttribute('aria-label',goldLabel)
    text('[data-grain] b',String(sacks))
    text('[data-folk] b',`${site.residents.length}/${capacity}`)
    text('[data-reserve] b',String(reserve+refuge.reserve))
    app.querySelector<HTMLElement>('[data-reserve]')!.hidden = !stores
    const timedNight=!firstLight && active()
    const atNightfall=timedNight && watchElapsed<3
    const atFirstLight=sunriseRemaining>0 || firstLight && active() && watchElapsed<4
    phaseIcon.hidden=!timedNight && !atFirstLight && !firstLight
    phaseIcon.querySelector('[data-glyph="moon"]')!.toggleAttribute('hidden',!timedNight)
    phaseIcon.querySelector('[data-glyph="sunrise"]')!.toggleAttribute('hidden',timedNight)
    clock.classList.toggle('at-nightfall',atNightfall)
    clock.classList.toggle('at-first-light',atFirstLight)
    nightWatch.hidden=!timedNight
    nightStage.hidden=!timedNight && !atFirstLight
    if (timedNight) {
      const progress=site.raid.progress
      const status=atNightfall ? 'Nightfall' : progress>=.76 ? 'Near dawn' : 'Midwatch'
      const reading=String(Math.floor(progress*100))
      if (nightWatch.getAttribute('aria-valuenow')!==reading) {
        const point=watchTrack.getPointAtLength(watchTrackLength*progress)
        watchBead.setAttribute('transform',`translate(${point.x} ${point.y})`)
        nightWatch.style.setProperty('--watch-remaining',String(1-progress))
        nightWatch.setAttribute('aria-valuenow',reading)
      }
      if (nightWatch.getAttribute('aria-valuetext')!==status) {
        nightWatch.setAttribute('aria-valuetext',status)
        nightWatch.classList.toggle('near-dawn',progress>=.76)
      }
      if (nightStage.textContent!==status) nightStage.textContent=status
    } else if (atFirstLight && nightStage.textContent!=='First light') nightStage.textContent='First light'
    const battle=site.army.battle
    text('[data-phase]',day ? `Day ${day} · ${battle?.result==='held'?'Held':battle?.result==='breached'?'Breached':battle
      ? `${site.army.enemyRemaining}/${battle.count} attackers${site.army.engineRemaining?` + ${site.army.engineRemaining} ${site.army.engineRemaining===1?'engine':'engines'}`:''}` : 'First light'}`
      : watchPhase==='finished' ? `Dawn · ${night}` : active() ? `On watch ${night}` : `Watch ${night}`)
    if (watchPhase==='finished' && income && settledNight!==night) {
      settledNight=night
      const after = battle ? (battle.result==='held'?`Siege held · ${battle.count-site.army.enemyRemaining} attackers stopped`
        : `Yard breached${taken?` · ${taken} sacks lost${restored?' · 1 recovered':''}`:''}`)+
        (battle.lost?` · ${battle.lost} defenders lost`:'')
        : result==='Guard' ? 'Guard drove off the prowler'
        : result==='damaged' && contact ? `${spanNames[contact.id]} damaged`
        : taken ? `${taken} ${taken===1?'sack':'sacks'} lost${restored?' · 1 recovered':''}`
          : result==='blocked' ? 'The yard held' : result==='empty' ? 'Cart empty' : 'Grain safe'
      dawn.textContent = `${day?'Paid':'Sunrise'} · +${money(earnings(income))} · ${after}`
      for (const id of arrivals) {
        clearTimeout(arrivalNotices.get(id))
        arrivalNotices.set(id,window.setTimeout(()=>dismissArrival(id),7000))
      }
    }
    if (!receipt.hidden) {
      const key=JSON.stringify(expected)
      if (key!==receiptKey) {
        receiptKey=key
        receipt.innerHTML=`<h2>${glyph('gold')} Daily income <strong>+${money(expectedGold)}</strong></h2>
          <div class="treasury-forecast">${wages(expected).map(({label,amount})=>
            `<p class="treasury-row"><span>${label}</span><span>${amount}</span></p>`).join('')}</div>`
      }
    }
    dawn.hidden = watchPhase!=='finished' || !receipt.hidden
  }

  function dismissArrival(id:Camper) {
    clearTimeout(arrivalNotices.get(id))
    arrivalNotices.delete(id)
    refreshHud()
  }

  function clearPreview() {
    quote=undefined; building=undefined; choosingFence=false; choosingSpan=undefined; choiceIndex=undefined
    site.clearBuildPreview()
    view.canvas.classList.remove('aim')
  }
  function back() {
    clearPreview()
    const key=actionKey
    actionKey=undefined
    refreshHud()
    const focus = key==='build-menu' ? buildButton : (key ? pips.get(key)?.node : undefined) ?? view.canvas
    focus.focus({preventScroll:true})
  }
  function openQuote(spec:Quote) {
    quote=spec
    if (focusKey) {
      focusKey=spec.buy && !spec.issue ? 'confirm' : 'cancel'
    }
    refreshHud()
  }
  function commit() {
    if (!quote?.buy || quote.issue) return
    const {buy,name,price,at:builtAt} = quote
    const builtProject=building?.locked && building.id
    const pitched=builtProject==='guard-tent'
    const wasCastle = site.castle, wasEnclosed = !!site.yard.plan
    const issue = buy()
    if (issue) { quote.issue=lock(issue,price); refreshHud(); return }
    clearPreview()
    site.playConstruction()
    inspected=pitched?{kind:'plot',id:'guard-tent'}:undefined
    hovered=undefined
    if (!wasEnclosed && site.yard.plan==='meadow' && world.clientWidth>=650) view.focus({x:-2.1,z:1},1.24)
    actionKey=undefined
    if (builtProject) {
      constructionReceipt={project:builtProject,at:builtAt,text:`${name} built · −${money(price!)}`}
      clearTimeout(constructionTimer)
      constructionTimer=window.setTimeout(()=>{constructionReceipt=undefined; refreshHud()},2400)
    } else announce(!wasCastle && site.castle ? 'Developed Castle earned'
      : name===campProjects.hall.name ? `Timber hall · ${money(price!)} spent · Second yard job open`
        : `${name} · ${money(price!)} spent`)
    refreshHud()
    const hire=pitched && pips.get('hire-guard')?.node
    if (hire instanceof HTMLButtonElement && !hire.disabled) hire.focus({preventScroll:true})
    else view.canvas.focus({preventScroll:true})
  }
  const projectName=(id:CampProject)=>id==='cottage' && site.account.cottage ? 'Second cottage' : campProjects[id].name
  const homeowner=(plot:string)=>site.residents.find(id=>site.state(id).house===plot)
  const isCottage=(plot:string)=>plot==='cottage' || plot==='cottage-2'
  function showFacing() {
    const locked=building?.locked
    if (!building || !locked) return
    const {id}=building, spec=campProjects[id]
    const issue=lock(site.previewProject(id,locked),spec.price)
    if (quote && quote.issue===issue) return
    const shelf=id==='hold' && site.onShelf(locked)
    quote={name:projectName(id),at:at(locked,shelf?raisedRefuge.height:0),icon:plotSigns[id],price:spec.price,issue,
      text:coarse ? 'Turn the entrance 45° or tap open ground to face and build'
        : `Aim the ${shelf?'stair':'entrance'} in 45° steps · Click open ground to build · [ / ] turn`,
      buy:()=>building?.locked ? site.buyProject(id,building.locked) : undefined}
    refreshHud()
  }
  function lockSite(point:ProjectSite) {
    if (!building) return
    building.locked=site.lockProjectSite(building.id,point)
    quote=undefined
    showFacing()
    if (focusKey) view.canvas.focus({preventScroll:true})
  }
  function changeSite() {
    if (!building) return
    const {id}=building
    beginBuilding(id)
    view.canvas.focus({preventScroll:true})
  }
  function rotateFacing(turn:-1|1) {
    if (!building?.locked) return
    building.locked.yaw=snapProjectYaw((building.locked.yaw??0)+turn*projectYawStep)
    showFacing()
  }
  function pointFacing(point:Point) {
    if (!building?.locked) return
    const {id,locked}=building
    const dx=point.x-locked.x, dz=point.z-locked.z
    if (Math.hypot(dx,dz)<.38) return
    locked.yaw=snapProjectYaw(Math.atan2(dx,dz)-frontOffset(id))
    showFacing()
  }
  function beginBuilding(id:CampProject) {
    clearPreview(); inspected=undefined
    const spec=campProjects[id], issue=site.buildingLock(id)
    const upgrade=shelterUpgrade(id)
    if (issue || upgrade) {
      const atSite=upgrade?anchor('common',.2):at(spec.preferred)
      openQuote({name:projectName(id),at:atSite,icon:plotSigns[id],price:spec.price,
        text:id==='hall'?'Second work yard job · +1 gold when staffed':upgrade?'Same doorway and beds':spec.effect,issue:lock(issue??(upgrade?site.previewProject(id,commonSite):undefined),spec.price),
        buy:issue?undefined:()=>site.buyProject(id,commonSite)})
    } else {
      building={id,sites:site.markSites(id)}
      view.canvas.classList.add('aim')
      if (focusKey) view.canvas.focus({preventScroll:true})
      refreshHud()
    }
  }
  function beginFence() {
    clearPreview(); inspected=undefined; choosingFence=true
    site.markPlans()
    if (focusKey) view.canvas.focus({preventScroll:true})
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
      text:`${railName(id)} · Raise the whole line with stairs and a walk`,issue:lock(site.raiseIssue(),palisadePrice),buy:site.buyPalisade})
  }
  function chooseSpan(kind:'gate'|Masonry,id:TimberSpan) {
    const price=kind==='gate'?gatePrice:kind==='stonegate'?stoneGatePrice:stoneSpanPrice
    const issue=kind==='gate'?site.gateIssue(id):site.stoneIssue(kind,id)
    const center=kind==='gate'?site.markGateSpans(id):site.markStone(kind,id)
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
    const form = work==='tower' ? 'Tall, compact stone refuge' : 'Walled courtyard on the raised shelf'
    openQuote({name,at:anchor('hold',site.refuge.stage==='tower'?4.1:2.8).clone(),icon:work==='ready'?'water':'tower',price,
      text:work==='ready'?'Protect water and one reserve sack':form+(site.account.stores?'':' · Stores needed to fit out'),
      issue:lock(site.previewRefuge(work),price),buy:()=>site.buyRefuge(work)})
  }

  function select(id?:Camper,add=false) {
    if (!add) site.army.choose()
    site.select(id)
    inspected=undefined
    refreshHud()
  }
  function selectSquad(id:string,add=false) {
    if (!add) site.select()
    site.army.choose(id,add)
    inspected=undefined
    refreshHud()
  }
  function musterAll() {
    if (!site.army.soldiers) return
    site.select()
    site.army.selectAll()
    inspected=undefined
    rosterOpen=true
    refreshHud()
  }
  function postArmy(id:TimberSpan,point?:Point) {
    const army=site.army
    if (!army.selected && !army.fielded) army.selectAll()
    const number=army.order(id,point)
    const resident=site.selected
    const joined=resident && site.yard.raised && site.order(resident,{kind:'wall',id,at:point})
    if (number || joined) announce(`${number?soldiers(number):''}${joined?(number?' and ':'')+resident:''} ordered to ${spanNames[id]}`)
    else announce('No reachable posts on this span.')
    refreshHud()
  }
  function formBattleLine(allMelee=false) {
    if (!site.raid.siege || editing()) return
    const offer=site.army.fieldOffer(allMelee)
    const number=site.army.fieldArmy(allMelee)
    if (!offer || !number) { announce('No companies can reach the field through this gate.'); return }
    inspected=undefined; rosterOpen=false
    announce(`${soldiers(number)} ordered outside ${spanNames[offer.id]}`)
    view.focus(offer.focus,world.clientWidth<650?1.36:1.19)
    refreshHud()
    view.canvas.focus({preventScroll:true})
  }
  function postWarning(id?:TimberSpan) {
    if (site.raid.siege) {
      if (site.army.battle?.result) return
      const fronts=site.army.battle?.fronts ?? site.army.forecast.fronts
      const front=id ? fronts.find(front=>front.id===id) : fronts[0]
      if (!front) return
      if (site.army.soldiers) postArmy(front.id,front.at)
      else if (!site.yard.raised) announce('Raise the palisade to post Maud.')
      else if ('breached' in front && front.breached) announce('Select Maud and right-click open ground in the yard.')
      else send({kind:'wall',id:front.id,at:front.at},'Maud')
    } else if (site.army.selected) postNightGuards()
    else if (alert && canAnswerAlert()) send(alert.destination,'Maud')
  }
  function postNightGuards() {
    const post=site.orderNightGuards()
    if (!post) {
      const status=site.nightGuardPost()?.status
      announce(status==='posted'?'Guard already ordered to the threat.'
        : status==='covering'?'Guard already covers the approach.'
        : status==='late'?'Too late to reach this post during the watch.'
          : status==='unreachable'?'No reachable guard post at this threat.':'No active guard warning · Choose a post on the map.')
      refreshHud()
      return
    }
    const {soldiers:number,span,resident,joined}=post
    const destination=span?spanNames[span]:'the grain'
    const ordered=[number?soldiers(number):undefined,joined?resident:undefined].filter(Boolean).join(' and ')
    const issue=!number?`No reachable soldier post ${span?'on this span':'beside the grain'}.`
      : resident && !joined?`${resident} could not reach the post.`:''
    announce([ordered?`${ordered} ordered to guard ${destination}`:'',issue].filter(Boolean).join(' · '))
    if (joined && resident==='Maud') readAlert()
    refreshHud()
  }
  function postGrainGuards() {
    const number=site.orderGrainGuards()
    if (number) {
      announce(`${soldiers(number)} ordered to guard the grain`)
      view.canvas.focus({preventScroll:true})
    } else announce(site.army.selectedTroops.some(troop=>troop.role==='Guard' && troop.destination==='grain')
      ? 'Guard already ordered to the grain.' : 'No reachable guard post beside the grain.')
    refreshHud()
  }
  function recruitArmy(hall:MusterHall,atTent=false) {
    const {price,role,count,plural}=site.army.quote(hall)
    const issue=site.recruit(hall,atTent)
    if (issue) { announce(issue); return }
    site.select()
    if (hall==='garrison' && constructionReceipt?.project==='guard-tent') {
      constructionReceipt=undefined
      clearTimeout(constructionTimer)
    }
    if (atTent) inspected=site.recruitIssue('garrison',true) ? undefined : {kind:'plot',id:'guard-tent',followUpHire:true}
    announce(`${count===1?role:`${count} ${plural.toLowerCase()}`} recruited · ${money(price)} spent`)
    refreshHud()
    if (atTent && !inspected) view.canvas.focus({preventScroll:true})
  }
  function updateRoster() {
    const count=site.army.soldiers, selected=site.army.selected
    const tent=site.completed.includes('guard-tent'), room=site.completed.includes('garrison')
    garrisonButton.hidden=!tent && !site.yard.raised && !site.raid.siege && !site.raid.nextDay
    garrisonButton.setAttribute('aria-expanded',String(rosterOpen))
    text('[data-army-count]',count?String(count):'')
    roster.hidden=!rosterOpen || editing()
    if (roster.hidden) return
    const squads=site.army.squads, recruitRows=musterHalls.map(hall=>{
      const building:CampProject=hall==='garrison' && !room?'guard-tent':hall
      const ready=site.completed.includes(building)
      return {hall,building,ready,issue:ready?site.recruitIssue(hall):undefined,...site.army.quote(hall)}
    })
    const battle=site.army.battle
    const firstLight=site.raid.siege && !battle?.result
    const field=firstLight && site.army.fieldOffer(true)
    const gate=site.yard.gate
    const gateThreat=gate && (battle?.fronts??site.army.forecast.fronts).some(f=>f.id===gate)
    const fieldDetail=field ? `${fieldRoles(field)} · Outside ${spanNames[field.id]}`
      : !gate ? 'Build a gate to reach the field.' : !gateThreat ? 'Attackers are approaching other spans.' : 'No infantry or knights available to field.'
    const key=JSON.stringify([count,selected,squads,recruitRows,site.selected,firstLight,fieldDetail])
    if (key===rosterKey) return
    rosterKey=key
    const current=document.activeElement instanceof HTMLElement ? document.activeElement : undefined
    const focused=roster.contains(current ?? null) && current ? Array.from(current.attributes).find(a=>a.name.startsWith('data-')) : undefined
    const roleName={garrison:room?'Recruit guard':'Hire guard',barracks:'Recruit infantry',range:'Recruit archers',stable:'Recruit knights'}
    roster.innerHTML=`<header><div><h2>Garrison</h2><p>${count}/50 soldiers${selected?` · ${selected} selected`:''}</p></div><button data-close-garrison aria-label="Close garrison">${glyph('close')}</button></header>
      ${count?`<div class="garrison-orders"><button data-muster-all>Muster all</button><button data-escort aria-pressed="${site.selected==='Maud'}">Add Maud</button></div>
      ${firstLight?`<div class="garrison-facility"><div><b>Field army</b><small>${fieldDetail}</small></div>${field?'<button data-field-all>Field infantry and knights</button>':''}</div>`:''}
      <div class="garrison-squads">${squads.map(({id,name,count,selected,destination,moving})=>`<button data-squad="${id}" aria-label="${name} company ${id}, ${soldiers(count)}" aria-pressed="${selected}"><b>${name} · ${count}</b><small>${destination ? `${moving?'Marching to':'Posted at'} ${postName(destination)}` : 'In the yard'}</small></button>`).join('')}</div>` : ''}
      ${recruitRows.map(({hall,building,ready,issue,count,price,capacity})=>`<div class="garrison-facility">
        <div><b>${campProjects[building].name}</b><small>${ready
          ? `${site.army.count(hall)}/${capacity} ${hall==='garrison'?'military berths':'trained'}${issue?` · ${issue}`:''}`
          : 'Open Build, then Military'}</small></div>
        ${ready?`<button data-recruit="${hall}" ${issue?'disabled':''}>
          <b>${roleName[hall]}</b>${count>1?`<small>${count} soldiers</small>`:''}
          ${count?`<small>${money(price)}</small>`:''}</button>`:''}
      </div>`).join('')}`
    if (focused) roster.querySelector<HTMLElement>(`[${focused.name}="${focused.value}"]`)?.focus({preventScroll:true})
  }
  function cycle(step:number,list=site.residents) {
    if (!list.length) return
    const index=site.selected ? list.indexOf(site.selected) : -1
    select(list[index<0 ? step<0 ? list.length-1 : 0 : (index+step+list.length)%list.length])
  }
  function readAlert() {
    if (!alert || site.raid.phase!=='approach' || site.firstSight) return
    alert.covered=site.coversApproach()
    alert.deadline=watchElapsed+(alert.covered ? 0 : site.interceptWindow(alert.destination).latest)
  }
  function canAnswerAlert() {
    return !!alert && !alert.covered && !!site.raid.warning && alert.deadline>watchElapsed
  }
  const warningActionable=()=>site.army.selected ? guardWarning?.status==='ready' : canAnswerAlert()
  function send(where:Destination,id=site.selected,secondJob=false) {
    if (!id) { announce('Select a resident first.'); return }
    const previous=site.expectedIncome()
    if (!(secondJob ? site.fillSecondYardJob(id) : site.order(id,where))) {
      const crew=site.assignedYard
      announce(where==='yard' && crew.length>=site.yardJobs && !crew.includes(id)
        ? site.yardJobs===1 ? `${crew[0]} has the yard job · Timber hall opens a second` : 'Both yard jobs are assigned'
        : 'No walkable route from here.')
      return
    }
    if (id!==site.selected) site.select(id)
    const state=site.state(id)
    const change=earnings(site.expectedIncome())-earnings(previous)
    const wages=change ? ` · ${change>0?'+':'−'}${money(Math.abs(change))} expected ${payWhen()}` : ''
    if (where==='yard') announce(`${id} assigned to the work yard${wages || ' · +1 from yard work after reaching the yard'}`)
    else if (where==='home') announce(`${state.shelter||state.station==='shelter'?`${id} ordered to shelter`:`${id} released from their post`}${wages}`)
    else if (where==='refuge') announce(`${id} ordered to the refuge${wages}`)
    else announce(`${id} ordered to guard ${where==='cart'?'the grain':state.span?spanNames[state.span].toLowerCase():'this spot'}${wages}`)
    if (id==='Maud') readAlert()
    refreshHud()
  }
  function shelterAll() {
    refugeOrder=true
    const assigned=site.shelterAll()
    if (assigned.includes('Maud')) readAlert()
    announce(assigned.length ? `${assigned.join(', ')} heading to the refuge` : 'No new shelter orders')
    refreshHud()
  }
  function watch() {
    if (active() || editing()) return
    const keepFocus = document.activeElement===watchButton
    buildOpen=false
    receipt.hidden=true
    rosterOpen=false
    goldButton.setAttribute('aria-expanded','false')
    announce('')
    inspected=undefined; keyboardTarget=undefined; shelterAllFocus=false; refugeOrder=false; alert=undefined; watchElapsed=0; sunriseRemaining=0
    if (site.raid.phase==='finished' && site.raid.nextDay) site.nextWatch()
    else if (site.raid.firstLight && site.raid.phase==='ready') site.beginWatch()
    else site.startNightWatch()
    refreshHud()
    if (!keepFocus || watchButton.hidden) view.canvas.focus({preventScroll:true})
  }
  function openGate() {
    const issue=site.toggleGate()
    announce(issue ?? (site.yard.open?'Gate open · Passage clear':'Gate barred'))
    refreshHud()
  }
  function markObject(target?:Inspection) {
    focusRing.visible=!!target
    if (!target) return
    const {id,kind}=target
    const placed=target.at ? at(target.at) : kind==='wall' ? spanAnchor(id as TimberSpan) : anchor(id,0)
    const project=id in campProjects ? campProjects[id as CampProject] : undefined
    const size=id==='common'?2.25:project?project.width+.35:id==='red-tent'?1.65:1.2
    focusRing.position.set(placed.x, .067+(id==='hold' && site.refuge.raised?raisedRefuge.height:0),placed.z)
    focusRing.scale.set(kind==='wall'?1:size,1,kind==='wall'?.75:project?project.depth+.36:size)
  }
  function prepareSpan(id:TimberSpan,here?:Point) {
    inspected=inspected?.kind==='wall' && inspected.id===id ? undefined : {kind:'wall',id,at:here}
    refreshHud()
  }
  function inspectRails(id:TimberSpan) {
    keyboardTarget=undefined
    revealFocus(spanAnchor(id))
    prepareSpan(id)
    pips.get('raise')?.node.focus({preventScroll:true})
  }
  function plotName(id:string) {
    if (id==='common') return site.shelterStage==='tent'?'Main tent':site.shelterStage==='rough'?'Rough hall':'Timber hall'
    if (id==='hold') return site.refuge.stage==='hold'?'Timber strongpoint':refugeWorks[site.refuge.stage].name
    if (isCottage(id)) {
      const owner=homeowner(id)
      return owner?`${owner}’s cottage`:id==='cottage-2'?'Second cottage':'Cottage'
    }
    const project=id as CampProject
    return (campProjects[project] && projectName(project)) ?? ({logs:'Timber stack',cart:'Grain cart',hearth:'Hearth','red-tent':'Red tent','refuge-shelf':'Raised refuge shelf'} as Record<string,string>)[id] ?? id
  }
  function cycleObject(step:number) {
    const targets=site.group.children.flatMap<Inspection>(object=>{
      const target=object.userData.target as Target|undefined
      return object.visible && (target?.kind==='plot' && target.id!=='build-guides' && target.id!=='watch-warning' && !target.id.startsWith('siege-')||target?.kind==='wall') ? [{kind:target.kind,id:target.id}] : []
    })
    if (!targets.length) return
    const index=targets.findIndex(t=>keyboardTarget?.id===t.id && keyboardTarget.kind===t.kind)
    keyboardTarget=targets[index===-1 ? step>0?0:targets.length-1 : (index+step+targets.length)%targets.length]
    revealFocus(keyboardTarget.kind==='wall'?spanAnchor(keyboardTarget.id as TimberSpan):anchor(keyboardTarget.id,1.1))
    inspected=undefined
    refreshHud()
  }
  function beginSpanChoice(kind:'gate'|Masonry) {
    clearPreview()
    inspected=undefined
    choosingSpan=kind
    if (kind==='gate') site.markGateSpans()
    else site.markStone(kind)
    if (focusKey) view.canvas.focus({preventScroll:true})
    refreshHud()
  }

  function buildOffer(id:BuildProject):BuildOffer {
    if (id==='fence') {
      const issues=planIds.map(plan=>site.planIssue(plan))
      const detail=planIds.map(plan=>`${timberPlans[plan].name} ${money(timberPlans[plan].cost)}`).join(' · ')
      return {name:'Low fence',price:`${timberPlans.track.cost}–${timberPlans.meadow.cost}`,
        detail:`Delays prowlers who climb the rails, giving guards more time to protect the grain. The track stays open. ${detail}.`,
        issue:issues.every(Boolean)?lock(issues[0],timberPlans.track.cost):undefined,
        complete:!!site.yard.plan,action:'Choose a yard line',start:beginFence}
    }
    if (id==='palisade') return {name:'Bank and palisade',price:palisadePrice,complete:site.yard.raised,
      detail:'Raise the whole fence with stairs and a walk',issue:lock(site.raiseIssue(),palisadePrice),
      action:'Raise palisade',start:()=>raise(site.yard.lastFenceApproach??'track')}
    if (id==='gate' || id==='stonewall' || id==='stonegate') {
      const name=id==='gate'?'Timber gate':id==='stonegate'?'Stone gatehouse':'Stone curtain'
      const price=id==='gate'?gatePrice:id==='stonegate'?stoneGatePrice:stoneSpanPrice
      const {gate,stone,stoneGate}=site.yard
      const complete=id==='gate'?!!gate:id==='stonegate'?stoneGate:stone.length===spanIds.length
      const candidates=id==='stonegate' && gate?[gate]:id==='stonewall'?spanIds.filter(span=>!stone.includes(span)):spanIds
      const issues=candidates.map(span=>id==='gate'?site.gateIssue(span):site.stoneIssue(id,span))
      const issue=issues.every(Boolean)?lock(issues.find(value=>value?.startsWith('Earn '))??issues[0],price):undefined
      const detail=id==='stonewall'?'Rebuild one palisade span in stone':id==='stonegate'?'Rebuild the timber gate in place':'Convert a palisade span into a gate'
      return {name,price,perSpan:id==='stonewall',detail,issue,complete,
        action:id==='stonegate'?'Upgrade gate':'Choose a span',start:()=>id==='stonegate'?chooseSpan(id,gate!):beginSpanChoice(id)}
    }
    if (id==='tower' || id==='shell' || id==='ready') {
      const {name,price}=refugeWorks[id]
      return {name,price,issue:lock(site.refugeIssue(id),price),complete:id==='ready'?site.refuge.fitted:site.refuge.stage===id,
        detail:id==='ready'?'Protect water and a reserve sack':id==='tower'?'Convert the strongpoint into a stone tower':'Convert a raised strongpoint into a shell keep',
        action:id==='ready'?'Fit out refuge':'Upgrade strongpoint',start:()=>refugeWork(id)}
    }
    const {price,effect}=campProjects[id]
    return {name:projectName(id),price,detail:effect,issue:lock(site.buildingLock(id),price),
      complete:site.buildingComplete(id),action:shelterUpgrade(id)?'Upgrade hall':'Choose a site',start:()=>beginBuilding(id)}
  }

  const buildState = (offer:BuildOffer) => offer.complete ? 'complete' : !offer.issue ? 'ready' : offer.issue.startsWith('Short ') ? 'short' : 'locked'
  const buildStatus = (offer:BuildOffer) => offer.complete ? 'Already built.' : offer.issue ?? 'Available.'
  const buildPrice = ({price,perSpan}:BuildOffer) => `${price} gold${perSpan?' per span':''}`

  function showBuildPreview(id?:BuildProject,touch=false,pointer=false) {
    buildList.querySelector('[aria-describedby]')?.removeAttribute('aria-describedby')
    previewed=id; touchPreview=touch; pointerPreview=pointer
    if (id) {
      updateBuildPreview(buildOffer(id))
      buildList.querySelector(`[data-build-project="${id}"]`)?.setAttribute('aria-describedby','alder-build-tooltip')
    }
    else buildPreview.hidden=true
  }
  function updateBuildPreview(offer:BuildOffer) {
    const state=buildState(offer)
    buildPreview.hidden=false
    buildPreview.dataset.state=state
    text('[data-project-name]',offer.name)
    text('[data-project-price]',buildPrice(offer))
    text('[data-project-effect]',offer.detail)
    text('[data-project-status]',buildStatus(offer))
    buildAction.hidden=!touchPreview || state!=='ready'
    buildAction.textContent=offer.action
  }
  function updateBuildMenu() {
    const battle=active()
    if (buildButton.hidden!==battle) {
      buildButton.hidden=battle
      view.canvas.setAttribute('aria-label',mapLabel(!battle))
    }
    if (battle) buildOpen=false
    buildMenu.hidden=!buildOpen
    buildButton.setAttribute('aria-expanded',String(buildOpen))
    if (!buildOpen) { if (previewed) showBuildPreview(); return }
    const offers=buildCategories[buildCategory].projects.map(id=>({id,...buildOffer(id)}))
    const key=JSON.stringify(offers)
    if (buildKey===key) return
    buildKey=key
    if (buildList.dataset.category!==buildCategory) {
      buildList.dataset.category=buildCategory
      const row=Object.keys(buildCategories).indexOf(buildCategory)
      buildList.innerHTML=offers.map(({id},col)=>`<button class="alder-project" type="button" data-build-project="${id}">
        <span class="alder-project-picture" style="background-position:${col*20}% ${row*100/3}%" aria-hidden="true"></span>
        <span class="alder-project-price" aria-hidden="true">${glyph('gold')}<b></b></span>
        <span class="alder-project-mark" aria-hidden="true"></span></button>`).join('')
      for (const tab of buildMenu.querySelectorAll<HTMLButtonElement>('[data-build-category]'))
        tab.setAttribute('aria-pressed',String(tab.dataset.buildCategory===buildCategory))
    }
    offers.forEach((offer,i)=>{
      const tile=buildList.children[i] as HTMLButtonElement
      const state=buildState(offer), {label,icon}=buildStates[state]
      const price=tile.querySelector<HTMLElement>('.alder-project-price')!
      price.hidden=state==='complete'
      price.querySelector('b')!.textContent=String(offer.price)
      if (tile.dataset.state!==state) {
        tile.dataset.state=state
        tile.lastElementChild!.innerHTML=icon?glyph(icon):''
      }
      tile.setAttribute('aria-label',offer.name)
      tile.setAttribute('aria-disabled',String(state!=='ready'))
      tile.setAttribute('aria-description',[buildPrice(offer),offer.detail,label,offer.issue && !offer.complete ? offer.issue : undefined].filter(Boolean).join(' · '))
      if (previewed===offer.id) updateBuildPreview(offer)
    })
  }

  function buildChoices() {
    if (building) return building.sites.map((point,index)=>({
      at:at(point,site.onShelf(point)?raisedRefuge.height:0),
      name:site.onShelf(point)?'Raised shelf':`Plot ${index+1}`,
      choose:()=>lockSite(point),
    }))
    if (choosingFence) return planIds.filter(id=>!site.planIssue(id)).map(id=>({
      at:at(spanPoint(id,'track')),name:`${timberPlans[id].name} · ${money(timberPlans[id].cost)}`,choose:()=>chooseLine(id),
    }))
    const kind=choosingSpan
    if (kind) return spanIds.filter(id=>!(kind==='gate'?site.gateIssue(id):site.stoneIssue(kind,id))).map(id=>({
      at:spanAnchor(id),name:spanNames[id],choose:()=>chooseSpan(kind,id),
    }))
    return []
  }
  function focusChoice(step:number) {
    const choices=buildChoices()
    if (!choices.length) return
    choiceIndex=choiceIndex===undefined ? step>0?0:choices.length-1 : (choiceIndex+step+choices.length)%choices.length
    revealFocus(choices[choiceIndex].at)
    refreshHud()
  }
  function revealFocus(point:Vector3) {
    const p=view.screenPoint(point), {left,top,width,height}=world.getBoundingClientRect()
    if (p.x<left+25 || p.x>left+width-25 || p.y<top+55 || p.y>top+height-35) view.focus(point,1.12)
  }
  function startAlert() {
    const order=site.warningOrder
    if (!order) return
    alert={order,destination:site.yard.raised?order:'cart',at:site.warningAt.clone(),deadline:watchElapsed,covered:false}
    readAlert()
  }

  function cottageJob(id:Camper) {
    const state=site.state(id)
    return state.resting?'Resting · No cottage income':state.station==='yard'?'Assigned to the work yard'
      : state.assigned?'Posted away from cottage work':`Cottage work · +1 gold ${payWhen()}`
  }
  let shelterAllFocus = false
  function refreshHud() {
    const next:Pin[] = []
    const push = (pin:Pin) => next.push(pin)
    const work = (key:string,point:Vector3,icon:HudIcon,label:string,action:()=>void,detail?:string,near?:Pin['near']) =>
      push({key,at:point,icon,text:label,action,detail,tone:'work',near,dock:editing()})
    const {phase:watchPhase,night,warning,day,nextDay,yardRisk,yardExposed,witness} = site.raid
    const {plan,raised,gate,open,stoneGate,stone,damage} = site.yard
    const refuge=site.refuge, selected=site.selected
    const lowFence=plan && !raised && !active() ? site.yard.lastFenceApproach??'meadow' : undefined
    const finished=watchPhase==='finished'
    const watchLabel=finished && nextDay ? `Prepare Day ${nextDay}`
      : day ? `Begin siege · ${site.army.forecast.count} attackers` : `Begin night watch ${night+Number(finished)}`
    watchButton.hidden=active() || editing()
    watchButton.querySelector('[data-glyph="fire"]')!.toggleAttribute('hidden',!!day || finished && !!nextDay)
    watchButton.querySelector('[data-glyph="sunrise"]')!.toggleAttribute('hidden',!day && !(finished && nextDay))
    text('[data-watch] span',watchLabel)
    const firstLight=app.querySelector<HTMLElement>('[data-first-light]')!
    firstLight.hidden=watchButton.hidden || !!day || !nextDay || !finished
    if (!firstLight.hidden) text('[data-first-light]',`Army at first light · ${site.army.forecast.count} attackers`)
    const focused=inspected?.followUpHire ? keyboardTarget : inspected??keyboardTarget
    markObject(editing()?undefined:focused)
    const wall=!placing() && (hovered?.kind==='wall' ? hovered : focused?.kind==='wall' ? focused : undefined)
    site.highlightSpan(wall ? wall.id as TimberSpan : undefined)
    keepClear=site.residents.map(id=>personAnchor(id)).filter((_,i)=>site.state(site.residents[i]).visible)
    gateClear=gate ? at(spanPoint(plan!,gate),stoneGate?2.25:1.7) : undefined
    if (refuge.built) keepClear.push(anchor('hold',2.35))
    phase=watchPhase
    const battle=site.army.battle
    if (!editing() && site.raid.siege && !finished && !battle?.result) {
      const fronts=battle?.fronts ?? site.army.forecast.fronts
      const maud=site.state('Maud')
      const field=site.army.fieldOffer()
      if (field) push({key:'field-army',at:at(field.at,1.1),icon:'crest',tone:'order',text:'Form battle line',
        detail:`${fieldRoles(field)} · Outside ${spanNames[field.id]}`,action:()=>formBattleLine()})
      for (const front of fronts) {
        if ('field' in front && front.field?.clash && !front.field.withdrawn && !front.field.routed) continue
        const anchored=raised ? at(front.at,spanAnchor(front.id).y+.4) : at(front.at,1.5)
        const remaining='units' in front ? front.units.filter(e=>e.hp>0 && !e.engine && !e.departed).length : front.initial
        const engines='units' in front ? front.units.filter(e=>e.hp>0 && e.engine && !e.departed).length : front.engines
        if ('units' in front && !remaining && !engines) continue
        const title=`${spanNames[front.id]} · ${remaining} attackers${engines?` + ${engines} ${engines===1?'engine':'engines'}`:''}`
        const seconds='units' in front ? site.army.secondsToContact(front) : 0
        const post=site.army.soldiers ? 'Post soldiers' : maud.span===front.id ? maud.moving ? 'Maud en route' : 'Maud posted'
          : raised ? 'Post Maud' : 'Raise the palisade to post Maud'
        const detail='breached' in front && front.breached ? site.army.soldiers ? 'Breached · Rally in the yard'
          : raised ? 'Breached · Right-click open ground with Maud' : 'Yard exposed · Raise the palisade after battle'
          : seconds ? `Contact in ${seconds}s · ${post}`
            : 'hp' in front ? `Wall ${Math.ceil(100*front.hp/front.maxHP)}% · ${post}` : `First light forecast · ${post}`
        push({key:`siege-${front.id}`,at:anchored,icon:'danger',text:title,detail,
          action:()=>postWarning(front.id),tone:'warning'})
      }
      if (battle && site.army.selected) keepClear.push(...fronts.map(f=>at(f.at,1.6)))
    }
    if (warning && !alert && watchPhase==='approach' && !site.army.selected) startAlert()
    guardWarning=site.nightGuardPost()
    updateResources()
    updateRoster()
    updateBuildMenu()
    const units=site.army.selectedTroops
    const offerGrain=!active() && units.some(unit=>unit.role==='Guard' && unit.destination!=='grain')
    const warningShortcut=site.raid.siege && !finished?' · F posts to the siege threat':''
    const tip = editing() ? !quote && !coarse ? '[ / ] cycles marked targets · Enter selects' : ''
      : units.length ? offerGrain && !warningShortcut ? '' : `${coarse?'Tap':'Right-click'} a wall or ground to post${warningShortcut}`
      : selected ? coarse ? 'Tap a place to post · Tap resident to clear' : 'Right-click to post · Esc clears selection' : ''
    const commandTip=site.army.challenging ? '' : tip
    if (keys.textContent!==commandTip) keys.textContent=commandTip

    if (editing() && !buildOpen) {
      const center=quote?.at ?? (building ? at(campProjects[building.id].preferred) : trackOpening)
      if (!quote) {
        const choice=choiceIndex===undefined?undefined:buildChoices()[choiceIndex]
        const spec=building && campProjects[building.id]
        const title=choice?.name ?? (building ? building.sites.length?'Choose marked or open ground':'Choose open ground or move a resident’s order'
          : choosingFence?'Choose an illuminated fence line':'Choose an illuminated span')
        if (choice) {
          focusRing.visible=true
          focusRing.position.copy(choice.at).y+=.08
          focusRing.scale.set(1,1,1)
        }
        push({key:'build-instruction',at:choice?.at??center,icon:'peg',text:title,detail:spec?`${projectName(building!.id)} · ${money(spec.price)}`:undefined,tone:'work'})
      }
      if (quote) {
        push({key:'quote',at:center,icon:quote.icon,text:`${quote.name}${quote.price===undefined?'':` · ${money(quote.price)}`}`,tone:quote.issue?'warning':'work',
          detail:quote.issue ?? quote.text,dock:true})
        if (quote.buy && !quote.issue) {
          if (building?.id==='guard-tent')
            push({key:'confirm',at:center,icon:'check',text:'Pitch guard tent',action:commit,fixed:true})
          else work('confirm',center,'check',building?.locked?`Build ${quote.name}`:'Confirm',commit,undefined,'below')
        }
        if (building?.locked) {
          work('change-site',center,'peg','Change site',changeSite,undefined,'below')
          if (coarse)
            work('turn-building',center,'post','Turn 45°',()=>rotateFacing(1),undefined,'below')
        }
      }
      work('cancel',center,'close','Cancel',back,undefined,'below')
    }
    if (!editing() && !inspected && !keyboardTarget && hovered?.id==='hearth' && !active()) {
      push({key:'object-hint',at:anchor('hearth',1.2),icon:'fire',text:watchLabel,tone:'work'})
    }
    if (!editing()) for (const name of arrivalNotices.keys()) {
      const home=site.state(name).house
      if (home) push({key:`arrival-${name}`,at:anchor(home,1.7),icon:'close',text:`${name} arrived`,
        label:`Dismiss ${name}’s arrival`,action:()=>dismissArrival(name),tone:'order'})
    }
    if (!editing() && constructionReceipt)
      push({key:'construction-receipt',at:constructionReceipt.at,icon:'check',text:constructionReceipt.text,tone:'order',near:'below'})
    if (!editing() && keyboardTarget && !inspected) {
      const {id,kind}=keyboardTarget
      const name=kind==='wall' ? id===gate ? (stoneGate?'Stone gatehouse':'Timber gate') : spanNames[id as TimberSpan] : plotName(id)
      push({key:'map-focus',at:kind==='wall'?spanAnchor(id as TimberSpan):anchor(id,1.1),icon:'post',
        text:name,detail:id==='hearth'?`Enter · ${watchLabel}`:'Enter inspect',tone:'order'})
    }
    if (!editing() && inspected?.kind==='wall' && plan) {
      const id=inspected.id as TimberSpan, center=spanAnchor(id)
      const name=!raised?railName(id):id===gate?(stoneGate?'Stone gatehouse':'Timber gate'):spanNames[id]
      push({key:'span-name',at:center,icon:!raised?'rails':id===gate?'gate':'fence',text:name,
        detail:damage.includes(id)?'Damaged':id===gate?open?'Open':'Barred':!raised && site.yard.lastFenceApproach===id?'Last approach':undefined,tone:'work'})
      if (!active() && damage.includes(id)) work('repair-span',center,'hammer','Repair',()=>repair(id))
      if (!active() && !raised) push({key:'raise',at:center,icon:'raise',text:'Raise fence',cost:palisadePrice,action:()=>raise(id),tone:'work',near:'below'})
      else if (!active()) {
        if (id===gate) {
          if (!site.yard.forcedOpen) work('toggle-gate',center,'gate',open?'Bar gate':'Open gate',openGate,undefined,'below')
          if (!stoneGate) work('stonegate',center,'stone','Build gatehouse',()=>chooseSpan('stonegate',id))
        } else if (!gate) work('span-gate',center,'gate','Fit timber gate',()=>beginSpanChoice('gate'))
        if (!stone.includes(id) && site.completed.includes('mason')) work('stonewall',center,'stone','Rebuild in stone',()=>chooseSpan('stonewall',id),undefined,'below')
      }
    }
    if (!editing() && inspected?.kind==='plot') {
      const {id}=inspected
      const center=anchor(id,id==='hold'?3.4:id==='common'?3.6:2.4)
      const owner=isCottage(id)?homeowner(id):undefined
      const assigned=id==='yard' ? site.assignedYard : []
      const crew=id==='yard' ? Array.from(new Set([...site.expectedIncome().yard,...assigned])) : []
      const jobs=site.yardJobs
      const guardQuote=id==='guard-tent' ? site.army.quote('garrison') : undefined
      const guardIssue=guardQuote ? site.recruitIssue('garrison',true) : undefined
      const detail=id==='yard' ? crew.length ? crew.map(worker=>{
        const state=site.state(worker)
        return state.resting ? `${worker} resting` : `${worker} +1${state.station!=='yard'?' scheduled':state.moving?' on the way':''}`
      }).join(' · ')+ (crew.length<jobs?' · 1 job open':'') : `${jobs===1?'One job':'Two jobs'} · +1 gold each ${payWhen()}`
        : id==='common' && site.shelterStage==='hall' ? `Two work yard jobs · +1 gold each ${payWhen()}`
        : isCottage(id) ? owner ? cottageJob(owner) : `Paid bed · Arrival ${payWhen()}`
        : id==='lookout' ? site.staffed ? `${site.staffed} on lookout`:'Post a resident here for earlier warning'
        : id==='cart' ? `${site.raid.sacks} grain sacks`
        : id==='stores' ? `${site.account.reserve}/2 reserve sacks`
        : guardQuote ? `${site.army.count('garrison')}/${guardQuote.capacity} shared military berths${guardIssue?` · ${guardIssue}`:''}`
        : id==='hold' && refuge.fitted ? `Protected ${refuge.reserve}/1 sack · Water secured` : undefined
      if (!inspected.followUpHire)
        push({key:'object-name',at:center,icon:id==='hold'?'tower':id==='yard'?'hammer':'post',text:plotName(id),detail,tone:'work'})
      if (guardQuote && !active() && !buildOpen)
        push({key:'hire-guard',at:center,icon:'people',text:'Hire guard',cost:guardQuote.count?guardQuote.price:undefined,
          action:()=>recruitArmy('garrison',true),fixed:true,disabled:!!guardIssue})
      if (id==='common' && !active() && site.shelterStage!=='hall') {
        const upgrade=site.shelterStage==='tent'?'rough':'hall'
        work('hall-upgrade',center,'house',campProjects[upgrade].name,()=>beginBuilding(upgrade),undefined,'below')
      }
      if (id==='hold' && !active()) {
        if (refuge.stage==='hold') {
          work('refuge-tower',center,'tower','Great tower',()=>refugeWork('tower'),undefined,'below')
          work('refuge-shell',center,'stone','Shell keep',()=>refugeWork('shell'),undefined,'below')
        } else if (!refuge.fitted) work('refuge-fit',center,'water','Fit out refuge',()=>refugeWork('ready'),undefined,'below')
      }
      if (id==='mason' && raised && !active() && stone.length<spanIds.length)
        work('masonry',center,'stone','Choose curtain span',()=>beginSpanChoice('stonewall'))
      const vacancy=id==='yard' ? site.secondYardJob(selected) : undefined
      if (vacancy)
        work('work-yard',center,'hammer',`Put ${vacancy.id} to work`,()=>send('yard',vacancy.id,true),
          vacancy.cottage ? '+1 yard wage · Gives up +1 cottage wage' : vacancy.post
            ? `+1 ${payWhen()} · Leaves current post` : `+1 ${payWhen()} once at the yard`,'below')
      else if (id==='yard' && selected && site.role(selected)==='Villager' && !assigned.includes(selected) && assigned.length<jobs)
        work('work-yard',center,'hammer',`Send ${selected} to work`,()=>send('yard'),undefined,'below')
      if (id==='common' && site.shelterStage==='hall' && site.completed.includes('yard') && !active())
        work('inspect-yard',center,'hammer','Inspect work yard',()=>{ revealFocus(anchor('yard',1.1)); inspect({kind:'plot',id:'yard'}) },undefined,'below')
      if (lowFence && (id==='yard' || id==='common' && site.shelterStage==='hall'))
        work('inspect-fence',center,'fence',`Inspect ${railName(lowFence)}`,()=>inspectRails(lowFence))
      if (owner && site.state(owner).assigned) work('cottage-work',center,'hammer',`Return ${owner} to cottage work`,()=>send('home',owner),undefined,'below')
      if (id==='lookout' && selected) work('staff-lookout',center,'post',site.staffed===selected?'Lookout staffed':'Post at lookout',()=>send('lookout'),undefined,'below')
    }
    if (!editing() && selected) {
      const state=site.state(selected)
      push({key:'resident',at:site.labelAt,icon:'people',text:selected,action:()=>select(),tone:'order',
        detail:state.resting?'Resting · No work income this encounter':state.station==='yard'?(state.moving?'Walking to the work yard':`Working at the yard · +1 ${payWhen()}`)
          : state.shelter ? state.moving?'Walking to shelter':'Inside shelter'
            : state.assigned ? state.moving?'Moving to post':state.span?`Holding ${spanNames[state.span].toLowerCase()}`:'On guard'
              : state.house ? cottageJob(selected) : site.role(selected)})
      if (!site.army.selected && !alert && (active() || site.raid.phase==='ready'))
        work('cart-post',cart,'post',`Guard grain with ${selected}`,()=>send('cart'),undefined,'below')
    }
    if (!editing() && units.length) {
      const leader=units[0], roles=[...new Set(units.map(unit=>unit.role))]
      const role=roles.length===1 && roles[0]==='Guard'
        ? units.length===1?'Hired guard':'Hired guards' : roles.join(', ')
      const destination=units.every(unit=>unit.destination===leader.destination) ? leader.destination : undefined
      const moving=units.some(unit=>unit.moving)
      if (!active() || destination!=='field') push({key:'selected-soldiers',at:at(leader.at,leader.at.y+1.65),icon:'crest',tone:'order',
        text:`${role} · ${soldiers(units.length)}`,detail:destination?`${moving?'Marching to':'Posted at'} ${postName(destination)}`
          : moving?'Marching':units.some(unit=>unit.destination)?'Holding separate posts':'Awaiting orders'})
      keepClear.push(...units.map(unit=>at(unit.at,unit.at.y+1)))
      if (offerGrain)
        work('guard-grain',cart,'grain','Guard grain',postGrainGuards,undefined,'below')
    }
    if (active()) {
      if (guardWarning) {
        const {warning:order,seconds,status,span}=guardWarning
        const name=plan ? raised ? spanNames[order.id] : railName(order.id)
          : order.id==='track'?'Track approach':'Meadow approach'
        const deadline=seconds<1?'<1':String(Math.floor(seconds))
        push({key:'threat',at:site.warningAt,icon:'danger',text:name,tone:'warning',
          detail:status==='ready'?`${span?'Post guards here':'Guard grain with selected guard'}${coarse?'':' (F)'} · ${deadline}s left`
            : status==='posted'?'Guard ordered':status==='covering'?'Guard covers this approach'
              : status==='late'?'Too late to post this guard':'No reachable guard post',
          action:status==='ready'?postNightGuards:undefined})
      } else if (!site.army.selected && alert && canAnswerAlert()) {
        const {order,at:threatAt}=alert
        const name=plan ? raised ? spanNames[order.id] : railName(order.id)
          : order.id==='track'?'Track approach':'Meadow approach'
        const remaining=alert.deadline-watchElapsed
        push({key:'threat',at:threatAt,icon:'danger',text:name,
          detail:`${raised?'Send Maud':'Guard grain with Maud'}${coarse?'':' (F)'} · ${remaining<1?'<1':Math.floor(remaining)}s left`,
          action:()=>postWarning(),tone:'warning'})
      }
      const actual=site.firstSight
      if (actual) {
        push({key:'first-sight',at:at(actual.at,actual.at.y+.55),icon:'eye',text:'',
          label:`${actual.id} spotted the approach${actual.moving?' en route':''}`,tone:'order'})
      } else if (witness && witness!=='Guard' && watchPhase==='approach') {
        push({key:'sighting',at:personAnchor(witness),icon:'eye',text:`${witness} calls out`,tone:'order'})
      }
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
    const priority=(pin:Pin)=>pin.key==='field-army'?2:Number(pin.key==='threat'||pin.key.startsWith('siege-'))
    pins=site.army.challenging && !editing() ? [] : next.sort((a,b)=>priority(b)-priority(a))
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
          let lastHire=-Infinity
          if (pin.key==='hire-guard') node.addEventListener('keydown',event=>{
            if (event.repeat && (event.key==='Enter' || event.key===' ')) event.preventDefault()
          })
          node.addEventListener('click',event=>{
            const current=pips.get(pin.key)?.spec
            if (!current) return
            if (pin.key==='hire-guard') {
              if (lastHire!==-Infinity && (event.detail>1 || event.timeStamp-lastHire<300)) return
              lastHire=event.timeStamp
            } else if (current.fixed && event.detail>1) return
            actionKey=editing()?actionKey:pin.key
            if (event.detail===0) focusKey=pin.key
            current.action?.()
            focusKey=undefined
          })
        }
        pip={node,spec:pin,markup:'',width:44,height:34}
        pips.set(pin.key,pip)
      }
      const layer=pin.fixed?tentControls:pin.dock?facingLayer:pinLayer
      if (pip.node.parentElement!==layer) layer.append(pip.node)
      if (pin.dock || pin.fixed) { pip.node.hidden=false; pip.node.style.transform='' }
      if (pip.node instanceof HTMLButtonElement) pip.node.disabled=!!pin.disabled
      pip.spec=pin
      if (pin.label) pip.node.setAttribute('aria-label',pin.label)
      if (pin.label && !pin.text) {
        pip.node.setAttribute('role','img')
        pip.node.title=pin.label
      }
      const markup=`${glyph(pin.icon)}${pin.text||pin.detail?`<span><b>${pin.text}</b>${pin.detail?`<small>${pin.detail}</small>`:''}</span>`:''}${pin.cost===undefined?'':`<strong class="alder-cost">${glyph('gold')}${money(pin.cost)}</strong>`}`
      if (pip.markup!==markup) {
        pip.markup=markup
        pip.node.innerHTML=markup
        pip.node.className=`alder-pin tone-${pin.tone??'work'}${pin.fixed?' alder-tent-action':''}${!pin.text?' pip-only':''}`
        pip.width=pip.node.offsetWidth || 44
        pip.height=pip.node.offsetHeight || 34
      }
      if (pin.key===focusKey) pip.node.focus({preventScroll:true})
    }
  }

  function hud(project:Projection,width:number,height:number) {
    layout={project,width,height}
    const bounds:{left:number;right:number;top:number;bottom:number}[]=[]
    const floor=height-68, ceiling=width<570?104:72
    if (!roster.hidden) {
      const panel=roster.getBoundingClientRect(), field=world.getBoundingClientRect()
      bounds.push({left:panel.left-field.left,right:panel.right-field.left,top:panel.top-field.top,bottom:panel.bottom-field.top})
    }
    if (buildOpen) {
      const panel=buildMenu.getBoundingClientRect(), field=world.getBoundingClientRect()
      const top=buildPreview.hidden?panel.top:buildPreview.getBoundingClientRect().top
      bounds.push({left:panel.left-field.left,right:panel.right-field.left,top:top-field.top,bottom:panel.bottom-field.top})
    }
    if (tentControls.firstElementChild) {
      const button=tentControls.firstElementChild.getBoundingClientRect(), field=world.getBoundingClientRect()
      bounds.push({left:button.left-field.left,right:button.right-field.left,top:button.top-field.top,bottom:button.bottom-field.top})
    }
    if (notice.classList.contains('shown')) {
      const receipt=notice.getBoundingClientRect(), field=world.getBoundingClientRect()
      bounds.push({left:receipt.left-field.left,right:receipt.right-field.left,top:receipt.top-field.top,bottom:receipt.bottom-field.top})
    }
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
      if (pin.dock || pin.fixed) continue
      const item=pips.get(pin.key)!
      const p=project(pin.at)
      const visible=p.visible && (pin.key==='threat' || pin.key.startsWith('siege-') || p.x>-30 && p.x<width+30 && p.y>-18 && p.y<height+20)
      item.node.hidden=!visible
      if (!visible) continue
      const w=item.width,h=item.height
      const direction=pin.near==='below'?1:-1
      const dx=Math.min(Math.max(p.x,w/2+8),width-w/2-8)
      const distance=!pin.text ? 17 : 24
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

  const view=createScene(world,{group:site.group,hud,authored:true,
    get dusk(){return active() && !site.raid.firstLight},
    get firstLight(){return sunriseRemaining>0 || site.raid.firstLight && (site.raid.phase==='ready' || active() && watchElapsed<4)},
    update(delta) {
      if (active()) watchElapsed+=delta
      const sunriseBefore=sunriseRemaining
      sunriseRemaining=Math.max(0,sunriseRemaining-delta)
      const changed=site.update(delta)
      if (phase!=='finished' && site.raid.phase==='finished' && !site.raid.day) sunriseRemaining=5
      hudDirty ||= changed || sunriseBefore>0 && sunriseRemaining===0
      refresh+=delta
      if (phase!==site.raid.phase || hudDirty && refresh>=.18) {
        refresh=0
        hudDirty=false
        refreshHud()
      }
      site.showWarningCue(warningActionable())
      return changed
    },
  })
  void loadCampArt(art=>{ site.useArt(art); view.useArt(art) }).catch(error=>console.warn('Bramblewick is using fallback art.',error))
  if (world.clientWidth<650) view.focus({x:-2.6,z:3.8},1.31)
  view.canvas.tabIndex=0
  view.canvas.setAttribute('aria-label',mapLabel(true))
  watchButton.addEventListener('click',event=>{ if (event.detail<=1) watch() })
  function toggleBuild(keyboard:boolean) {
    if (active()) return
    buildOpen=!buildOpen
    if (buildOpen) {
      inspected=keyboardTarget=undefined
      rosterOpen=false
      receipt.hidden=true
      goldButton.setAttribute('aria-expanded','false')
    }
    refreshHud()
    if (keyboard && buildOpen)
      buildMenu.querySelector<HTMLButtonElement>(`[data-build-category="${buildCategory}"]`)?.focus({preventScroll:true})
    else buildButton.focus({preventScroll:true})
  }
  buildButton.addEventListener('click',event=>toggleBuild(event.detail===0))
  const projectTile = (target:EventTarget|null) => (target as Element|null)?.closest<HTMLButtonElement>('[data-build-project]')
  const tileProject = (tile?:HTMLButtonElement|null) => tile?.dataset.buildProject as BuildProject|undefined
  buildMenu.addEventListener('pointerover',event=>{
    const id=tileProject(projectTile(event.target))
    if (id && event.pointerType!=='touch' && (id!==previewed || !pointerPreview)) showBuildPreview(id,false,true)
  })
  buildMenu.addEventListener('pointerleave',()=>{
    if (pointerPreview) showBuildPreview(tileProject(buildList.querySelector<HTMLButtonElement>(':focus-visible')))
  })
  buildMenu.addEventListener('focusin',event=>{
    const tile=projectTile(event.target)
    if (tile?.matches(':focus-visible')) showBuildPreview(tileProject(tile))
    else if (!tile && event.target!==buildAction && !pointerPreview) showBuildPreview()
  })
  buildMenu.addEventListener('focusout',event=>{
    if (!pointerPreview && !buildMenu.contains(event.relatedTarget as Node|null)) showBuildPreview()
  })
  function startBuild(id:BuildProject,keyboard:boolean) {
    const offer=buildOffer(id)
    if (!buildOpen || active() || buildState(offer)!=='ready') return
    buildOpen=false
    clearPreview()
    actionKey='build-menu'
    focusKey=keyboard?'build-menu':undefined
    offer.start()
    if (!quote || !keyboard) view.canvas.focus({preventScroll:true})
    focusKey=undefined
  }
  buildMenu.addEventListener('click',event=>{
    const button=(event.target as Element).closest('button')
    if (!button || !buildOpen || active()) return
    if (button.dataset.buildCategory) {
      showBuildPreview()
      buildCategory=button.dataset.buildCategory as BuildCategory
      updateBuildMenu()
    } else if (button.dataset.buildProject) {
      const id=button.dataset.buildProject as BuildProject
      const pointer=event instanceof PointerEvent?event.pointerType:''
      if (event.detail>0 && (pointer==='touch' || !pointer && coarse)) showBuildPreview(id,true)
      else startBuild(id,event.detail===0)
    }
    else if (button===buildAction && previewed && touchPreview) startBuild(previewed,event.detail===0)
  })
  garrisonButton.addEventListener('click',()=>{
    buildOpen=false
    rosterOpen=!rosterOpen
    receipt.hidden=true
    goldButton.setAttribute('aria-expanded','false')
    refreshHud()
  })
  roster.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest('button')
    if (!button) return
    const {squad,recruit}=button.dataset
    if (button.hasAttribute('data-close-garrison')) { rosterOpen=false; updateRoster(); garrisonButton.focus() }
    else if (button.hasAttribute('data-muster-all')) musterAll()
    else if (button.hasAttribute('data-field-all')) formBattleLine(true)
    else if (button.hasAttribute('data-escort')) select(site.selected==='Maud'?undefined:'Maud',true)
    else if (squad) selectSquad(squad,event.shiftKey)
    else if (recruit) recruitArmy(recruit as MusterHall)
  })
  goldButton.addEventListener('click',()=>{
    buildOpen=rosterOpen=false
    receipt.hidden=!receipt.hidden
    goldButton.setAttribute('aria-expanded',String(!receipt.hidden))
    refreshHud()
  })
  function orderDestination(target:Target|undefined,point?:Point,surface?:Vector3):Destination|undefined {
    if (target?.kind==='wall') return {kind:'wall',id:target.id as TimberSpan,at:surface}
    if (target?.kind==='plot') {
      if (target.id==='hold') return 'refuge'
      if (target.id==='yard'||target.id==='cart'||target.id==='lookout') return target.id
      if (target.id==='common' || isCottage(target.id) && site.selected===homeowner(target.id)) return 'home'
    }
    if (!target) return point
  }
  function inspect(target:Target|undefined,point?:Point) {
    keyboardTarget=undefined
    if (target?.kind==='wall' && site.yard.plan) { prepareSpan(target.id as TimberSpan,point); return }
    if (target?.kind==='plot') {
      if (musterHalls.includes(target.id as MusterHall)) { inspected=undefined; rosterOpen=true; refreshHud(); return }
      if (target.id==='hearth' && !active()) { watch(); return }
      if (target.id==='hold' && active()) shelterAllFocus=true
      if (active() && (target.id==='common' || isCottage(target.id) || target.id==='hold')) {
        const occupants=site.residents.filter(id=>{
          const state=site.state(id)
          return !state.visible && (target.id==='hold' ? state.station==='refuge'
            : isCottage(target.id)?state.shelter==='cottage' && state.house===target.id:state.shelter==='common'||state.shelter==='rough'||state.shelter==='hall')
        })
        if (occupants.length) cycle(1,occupants)
      }
      inspected=inspected?.kind==='plot' && inspected.id===target.id && !inspected.followUpHire ? undefined : {kind:'plot',id:target.id}
    } else inspected=undefined
    refreshHud()
  }

  let pointer:PointerEvent|undefined
  world.addEventListener('contextmenu',event=>event.preventDefault())
  view.canvas.addEventListener('pointerdown',event=>{ pointer=event.isPrimary ? event : undefined })
  view.canvas.addEventListener('pointercancel',()=>{pointer=undefined})
  view.canvas.addEventListener('pointermove',event=>{
    if (pointer && Math.hypot(event.clientX-pointer.clientX,event.clientY-pointer.clientY)>6) pointer=undefined
    if (event.buttons || event.pointerType==='touch') return
    const picked=view.pointer(event.clientX,event.clientY,false,false,{fence:!placing(),warning:warningActionable()})
    const target=picked.target
    const warning=target?.kind==='plot' && target.id==='watch-warning'
    const nextHover=!placing() && !warning && (target?.kind==='plot'||target?.kind==='wall') ? {kind:target.kind,id:target.id} as Inspection : undefined
    view.canvas.classList.toggle('pick',!!nextHover || target?.kind==='person' || warning && warningActionable())
    if (hovered?.id!==nextHover?.id) { hovered=nextHover; refreshHud() }
    if (building && picked.point) {
      if (building.locked) pointFacing(picked.point)
      else {
        const sitePoint=building.id==='hold' && picked.target?.kind==='plot' && picked.target.id==='refuge-shelf' ? raisedRefuge : site.snapSite(picked.point)
        site.previewProject(building.id,sitePoint,false)
      }
    }
  })
  view.canvas.addEventListener('pointerleave',()=>{
    if (hovered) { hovered=undefined; refreshHud() }
  })
  view.canvas.addEventListener('pointerup',event=>{
    const click=pointer?.pointerId===event.pointerId && event.button===pointer.button &&
      Math.hypot(event.clientX-pointer.clientX,event.clientY-pointer.clientY)<=6
    pointer=undefined
    if (!click || (event.button!==0 && event.button!==2)) return
    if (buildOpen) {
      buildOpen=false
      refreshHud()
      if (editing()) return
    }
    const touch=event.pointerType==='touch', secondary=event.button===2
    const {target,point,surface}=view.pointer(event.clientX,event.clientY,touch && !building?.locked,!editing() && secondary,
      secondary ? undefined : {fence:!placing() && (!!inspected || !!quote || !touch || !site.selected),warning:warningActionable()})
    const existing=target?.kind==='person' || target?.kind==='wall' || target?.kind==='plot' &&
      !target.id.startsWith('site-') && !['build-guides','refuge-shelf'].includes(target.id)
    const switching=!secondary && (placing() ? !!building?.locked && existing : !!(quote || inspected && !inspected.followUpHire))
    if (switching && quote) {
      clearPreview()
      actionKey=undefined
    }
    if (placing()) {
      if (secondary) return
      if (building && point) {
        if (building.locked) {
          const first=building.lockClick
          if (first && event.timeStamp-first.time<280 && Math.hypot(first.x-event.clientX,first.y-event.clientY)<7) return
          pointFacing(point)
          commit()
          return
        }
        const chosen=target?.kind==='plot' && target.id.startsWith('site-') ? building.sites[Number(target.id.slice(5))]
          : building.id==='hold' && target?.kind==='plot' && target.id==='refuge-shelf' ? raisedRefuge : site.snapSite(point)
        if (chosen) {
          lockSite(chosen)
          building.lockClick={x:event.clientX,y:event.clientY,time:event.timeStamp}
        }
      }
      else if (choosingFence && point) {
        const line=site.pickPlan(point)
        if (line) chooseLine(line)
      } else if (choosingSpan && target?.kind==='wall') chooseSpan(choosingSpan,target.id as TimberSpan)
      return
    }
    if (quote && secondary) return
    if (target?.kind==='plot' && (target.id==='watch-warning' || target.id.startsWith('siege-'))) {
      postWarning(target.id.startsWith('siege-')?target.id.slice(6) as TimberSpan:undefined)
    } else if (!secondary && target?.kind==='person' && target.id.startsWith('soldier-')) {
      selectSquad(target.id,event.shiftKey)
    } else if (!secondary && target?.kind==='person' && site.residents.includes(target.id as Camper)) {
      const id=target.id as Camper
      select(!switching && id===site.selected?undefined:id,event.shiftKey)
    } else if (!secondary && target?.kind==='plot' && target.id==='guard-tent') {
      inspect(target)
    }
    else if (site.army.selected && (secondary || touch && !switching)) {
      if (target?.kind==='wall') postArmy(target.id as TimberSpan,surface)
      else if (point) {
        const moved=site.army.moveGround(point)
        const resident=site.selected, joined=resident && site.order(resident,point)
        if (joined && resident==='Maud') readAlert()
        announce(moved?`${soldiers(moved)}${joined?' and '+resident:''} ordered to ground`:'Choose reachable open ground.')
        refreshHud()
      }
    }
    else if (site.selected && (secondary || touch && !switching)) {
      const where=orderDestination(target,point,surface)
      if (where) send(where)
      else announce('Choose open ground or a reachable post.')
    } else if (!secondary) {
      if (!target && (site.selected || site.army.selected)) {
        if (active()) announce('Selection cleared · Right-click to post a resident')
        select()
      }
      else inspect(target,surface??point)
    }
  })

  app.addEventListener('keydown',event=>{
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key=event.key.toLowerCase()
    if (key==='b' && !event.repeat) {
      toggleBuild(true)
      event.preventDefault()
      return
    }
    if (key==='escape') {
      if (buildOpen && previewed) showBuildPreview()
      else if (buildOpen) toggleBuild(false)
      else if (editing()) back()
      else if (!receipt.hidden) { receipt.hidden=true; goldButton.setAttribute('aria-expanded','false'); updateResources(); goldButton.focus() }
      else if (inspected || keyboardTarget) { inspected=undefined; keyboardTarget=undefined; refreshHud() }
      else if (site.selected || site.army.selected) select()
      else if (rosterOpen) { rosterOpen=false; updateRoster(); garrisonButton.focus() }
      event.preventDefault()
      return
    }
    if (!editing() && key==='m' && !event.repeat && site.army.soldiers) { musterAll(); event.preventDefault(); return }
    if (!editing() && key==='f' && (site.raid.siege || site.army.selected || event.target===view.canvas && canAnswerAlert())) {
      event.preventDefault()
      if (!event.repeat) postWarning()
      return
    }
    if (event.target!==view.canvas) return
    if (key==='arrowleft' || key==='arrowright') view.turn(key==='arrowleft'?-.25:.25)
    else if (key==='+' || key==='=' || key==='-') view.zoom(key==='-'?1/1.15:1.15)
    else if (buildOpen) return
    else if (editing()) {
      if (key==='enter' && !event.repeat) {
        if (quote) commit()
        else if (building?.cursor) lockSite(building.cursor)
        else buildChoices()[choiceIndex??0]?.choose()
      } else if (building?.locked && key==='backspace') changeSite()
      else if (building?.locked && (key==='['||key===']'||key==='a'||key==='d'))
        rotateFacing(key==='['||key==='a'?-1:1)
      else if (!quote && (key==='['||key===']')) {
        if (building) building.cursor=undefined
        focusChoice(key==='['?-1:1)
      } else if (building && !quote && ['w','a','s','d'].includes(key)) {
        const {x,z}=building.cursor??building.sites[choiceIndex??0]??campProjects[building.id].preferred
        building.cursor={x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')}
        site.previewProject(building.id,building.cursor,false)
        revealFocus(at(building.cursor))
      } else return
    } else if (key==='[' || key===']') cycleObject(key==='['?-1:1)
    else if (key==='enter' && keyboardTarget && !event.repeat) {
      focusKey='map-focus'
      inspect(keyboardTarget)
      if (!editing()) {
        const options=['hire-guard','hall-upgrade','repair-span','raise','span-gate','toggle-gate','stonegate','stonewall','refuge-tower','refuge-fit','masonry','work-yard','inspect-yard','inspect-fence','cottage-work','staff-lookout']
        options.map(key=>pips.get(key)?.node).find(Boolean)?.focus({preventScroll:true})
      }
      focusKey=undefined
    }
    else if (key===' ' && !active() && !event.repeat) watch()
    else if (key==='q'||key==='e') cycle(key==='q'?-1:1)
    else if (key==='h') send('home')
    else if (key==='c' && !site.army.selected) send('cart')
    else if (key==='c' && !active()) postGrainGuards()
    else if (key==='g' && site.yard.gate) send('gate')
    else if (key==='l' && site.account.lookout) send('lookout')
    else if (key==='r' && site.refuge.built) {
      if (event.shiftKey) shelterAll()
      else send('refuge')
    } else if (site.selected && ['w','a','s','d'].includes(key)) {
      const {x,z}=site.state(site.selected).goal
      send({x:x+Number(key==='d')-Number(key==='a'),z:z+Number(key==='s')-Number(key==='w')})
    } else return
    event.preventDefault()
  })
  refreshHud()
}
try { play() } catch (error) {
  app.querySelector('.alder-notice')!.classList.add('shown')
  app.querySelector('.alder-notice')!.textContent='Bramblewick needs WebGL 2 and hardware acceleration.'
  console.error(error)
}
