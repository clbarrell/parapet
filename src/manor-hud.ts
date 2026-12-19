import type {StreetEditor} from './manor-street-editor.ts'
import {duration,neighbourhood,type Landmark} from './manor-neighbourhood.ts'
import type {WalkRecord} from './manor-journeys.ts'
import {postPatrol,siteName} from './manor-briefing.ts'
import {scoutBriefing,siteIcon,type Briefing} from './manor-report.ts'
import {villageRepairs,queueVillageRepairs} from './manor-recovery.ts'
import {commandBook} from './manor-command-ui.ts'
import {scoutLabels} from './manor-rider.ts'
import {keepForecast,keepProtection,type KeepPlan} from './manor-keep-preview.ts'
import type {TowerTarget} from './manor-tower-tool.ts'
import {partHP,wallParts} from './manor-wall-parts.ts'
import {baseYard} from './manor-extension.ts'
import type {Enclosure} from './manor-enclosure.ts'
import type { Survey } from './manor-survey.ts'
import {geography} from './manor-terrain.ts'
import { glyph, type HudIcon } from './manor-icons.ts'
import { canRotate, footprint, horseCost, horseFeed, storeyCost, qualification, saleLots, type Commodity, wages, type Specialty, rank, projects, type Point, type Manor, type Job, type Order, type ProjectKind, type Building, type Person } from './manor-sim.ts'
import { waterways,needsRiver,scenarioQuery, estates, landscapes, threats, stages, difficulties, makeScenario, originalScenario, type Scenario } from './manor-scenario.ts'
import './manor.css'
import './manor-ledgers.css'

type Controls = {
  keepPlan?:KeepPlan
  tower?:TowerTarget
  survey:Survey
  divider?:number
  wallPart?:string
  monitor:{readonly enabled:boolean;toggle():boolean;reset():void}
  following?:string
  canSee: (p:Point) => boolean
  fog: boolean
  toggleFog: () => void
  speed: number
  started: boolean
  selected: string[]
  building?: string
  placing?: ProjectKind|'street'
  street:StreetEditor
  rotate: () => void
  screen: (p:Point,lift?:number) => {x:number,y:number}
  focus: (x: number, z: number) => void
  frameExtension?: () => void
  frameWall?: (points:Point[],card:DOMRect) => void
  preview: (scenario:Scenario) => void
  random: () => void
  replay: () => void
  save: () => string
  load: () => string | undefined
  saved?: string
  previous?: Scenario
  tutorialDue: boolean
}

const escapeText=(text:string)=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const stocks = ['food', 'timber', 'gold', 'stone'] as const
const icons = {food:'grain', timber:'rails', gold:'gold', stone:'stone'} as const
const names = {fish:'Fishers',farm:'Farmers', wood:'Woodcutters', build:'Builders', trade:'Traders', stone:'Quarriers', guard:'Guards', idle:'Available'}
const trades = ['farm','wood','build','trade','stone','fish'] as const
const jobs = {farm:'Farmer',wood:'Woodcutter',build:'Builder',trade:'Trader',stone:'Quarrier',guard:'Guard',fish:'Fisher',idle:'Available'}
const orders = {ward:'Ward duty',scout:'Scouting',attack:'Attacking',assist:'Assisting',village:'Village', fields:'Fields', gate:'Gate', shelter:'Hold yard', move:'On station'}
const specialistRoles = ['archer','arms','mounted'] as const
const benefits={archer:'Ranged attacks',arms:'Stronger melee',mounted:'Faster travel',guard:'Regular duty'}
const roles = {guard:'Guard',archer:'Archer',arms:'Man-at-arms',mounted:'Mounted guard'}
const signed=(value:number)=>(value>0?'+':'')+value.toFixed(1)
const proficiency=(p:Person,role:typeof specialistRoles[number])=>Math.floor(p.practice[role]*100+1e-6)
const projectIcons = {square:'square',wood:'rails',keep:'tower',yard:'yard',range:'archer',stable:'stable',dock:'dock',cottage:'house',chapel:'chapel',farm:'farm',market:'market',watch:'tower',wall:'fence',mill:'mill',quarry:'mine',gatehouse:'tower'} as const
const pages = {build:'Build', work:'Work', watch:'Garrison', journal:'Journal'}
const pageIcons = {build:'hammer', work:'people', watch:'crest', journal:'book'} as const
type Page = keyof typeof pages
const minutes = (seconds:number) => {
  const n = Math.max(0, Math.ceil(seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function elapsed(seconds:number){
  const hours=Math.floor(seconds/3600)
  const stamp=minutes(Math.floor(seconds%3600))
  return hours?hours+':'+stamp.padStart(5,'0'):stamp
}
export function button(action:string, label:string, options:{icon?:HudIcon, title?:string, active?:boolean, disabled?:boolean, className?:string, tip?:string}={}) {
  const {icon, title, active, disabled, className, tip} = options
  const labelText=title??(!label?tip:undefined)
  return `<button type="button" data-action="${action}" class="${className??''}" ${title&&!tip?`title="${title}"`:''} ${labelText?`aria-label="${labelText}"`:''}
    ${tip?`data-tip="${tip}" aria-description="${tip}"`:''}
    ${disabled?'disabled':''} ${active===undefined?'':`aria-pressed="${active}"`}>${icon?glyph(icon):''}${label}</button>`
}
const projectName = (kind: string) => kind==='hall'?'Great Hall':kind==='store'?'Storehouse':kind==='wood'?'Timber yard':projects[kind as ProjectKind].name
const buildingName=(b:Building)=>b.upper?'Townhouse':projectName(b.kind)
const meter = (value:number) => `<progress value="${value}" max="100"></progress>`
const help = 'WASD or middle-drag to pan · Scroll to zoom · Drag to select · Comma selects all guards · Right-click to move guards · P to pause · Q/E to turn'
const conditionAt=(b:Building,i?:number)=>i===undefined?b.hp:(b.dividers?.[i]?.hp??100)
const wallName=(i?:number)=>i===undefined?'Outer wall':'Inner wall '+(i+1)
// The facing of the actual span, even around a bend in the perimeter.
function wallFacing({points}:Enclosure,edge:number){
  const end=(i:number)=>points[(i+1)%points.length]
  const sign=Math.sign(points.reduce((sum,p,i)=>sum+p.x*end(i).z-p.z*end(i).x,0))
  const a=points[edge],b=end(edge)
  const angle=Math.atan2((a.x-b.x)*sign,(b.z-a.z)*sign)
  return ['East','SE','South','SW','West','NW','North','NE'][(Math.round(4*angle/Math.PI)+8)%8]
}
const damagedSite=(b:Building)=>b.progress===1&&(b.hp<100||b.dividers?.some(d=>(d.hp??100)<100))
const progress = (b:Building) => Math.floor(b.repairing?
  (b.repairPart?partHP(b,b.repairDivider,b.repairPart):conditionAt(b,b.repairDivider)):(b.upperWork??b.progress)*100)
const repairAction=(b:Building,i?:number,part?:string)=>['repair',b.id,i??'',part??''].join(':')

export function createHud(sim:Manor, controls:Controls) {
  const {hasRiver,side}=geography(sim.scenario)
  const riverLabel=hasRiver?(side===1?'Eastern river':'Western river'):'No river'
  const occupations=trades.filter(job=>job!=='fish'||hasRiver)
  const hud = document.createElement('div')
  hud.className = 'manor-hud'
  hud.classList.toggle('mh-west',side<0)
  hud.innerHTML = `
    <header>
      ${button('home', '', {icon:'crest', title:'Return to the manor',className:'mh-home'})}
      <div class="mh-stocks"></div>
      <div class="mh-time"></div>
    </header>
    <div class="mh-status" aria-live="polite"></div>
    <div class="mh-alert" aria-live="polite"></div>
    <div class="mh-complete" hidden></div>
    <form class="mh-charter" hidden aria-label="Castle charter">
      <div>${glyph('crest')}<h2 aria-live="polite"></h2>${button('dismissCharter','',{icon:'close',title:'Dismiss'})}</div>
      <div class="mh-invitation"><span></span>${button('renameCastle','Rename ›',{className:'mh-link'})}</div>
      <div class="mh-name" hidden>
        <input maxlength="32" placeholder="Castle name" aria-label="Castle name" autocomplete="off">
        <button type="submit">Save</button>
      </div>
      <small role="alert"></small>
    </form>
    <div class="mh-news" role="status"></div>
    <div class="mh-tip" hidden role="tooltip"></div>
    <aside class="mh-sheet" hidden></aside>
    <nav aria-label="Manor commands"></nav>
    <section class="mh-book"></section>`
  document.getElementById('app')!.append(hud)
  const find = (selector:string) => hud.querySelector<HTMLElement>(selector)!
  const sheet=find('aside'), book=find('section'), nav=find('nav'), news=find('.mh-news')
  const status=find('.mh-status'), alert=find('.mh-alert'), time=find('.mh-time'), stores=find('.mh-stocks')
  const tip=find('.mh-tip'),complete=find('.mh-complete')
  // This form lives outside the live sheet so a simulation tick cannot replace the input.
  const charter=find('.mh-charter') as HTMLFormElement
  const castleName=charter.querySelector('input')!
  const charterError=charter.querySelector('small')!
  let naming=false
  function updateCharter(){
    charter.hidden=!controls.started||!sim.castle||!!controls.placing||(!naming&&!sim.castle.pending)
    if(charter.hidden)return
    const title=charter.querySelector('h2')!
    const label=naming?'Name your castle':'Your manor is now a castle'
    if(title.textContent!==label)title.textContent=label
    const suggested=find('.mh-invitation span')
    if(sim.castle&&suggested.textContent!==sim.castle.name)suggested.textContent=sim.castle.name
    find('.mh-invitation').hidden=naming
    find('.mh-name').hidden=!naming
  }
  function finishCharter(name:string){
    const error=sim.nameCastle(name)
    charterError.textContent=error??''
    if(error){castleName.focus();return}
    naming=false
    castleName.blur()
    redrawAt=0
    update()
  }
  charter.addEventListener('submit',event=>{
    event.preventDefault()
    if(naming)finishCharter(castleName.value.trim())
  })
  charter.addEventListener('keydown',event=>{
    event.stopPropagation()
    if(event.key==='Escape'&&!event.isComposing)finishCharter('')
  })
  const palisade=()=>sim.buildings.find(b=>b.kind==='wall'&&!b.extension&&!b.masonry)
  const lotName=(b:Building)=>b.kind==='farm'||b.kind==='cottage'?siteName(sim,b):buildingName(b)
  let lastDividers=palisade()?.dividers?.length??0
  let pendingReview=false
  let wallReview:'remove'|'stone'|undefined
  let stoneEdges:number[]|undefined
  let anchorBounds:Point[]|undefined
  const speeds=[0,1,2,4]
  time.innerHTML='<span role="timer" aria-label="Elapsed game time" title="Elapsed game time"></span>'+speeds.map(n=>button('speed:'+n,n?n+'×':'Ⅱ',{title:n?'Speed '+n+'×':'Pause'})).join('')
  const clock=time.querySelector('span')!
  const speedButtons=time.querySelectorAll('button')
  let page: Page|'detail'|'report'|undefined
  let previousPage:Page|'detail'|undefined
  let briefing:Briefing|undefined
  let targetId:string|undefined,atCamp=false
  let reviewed:(ReturnType<typeof villageRepairs>&{focus?:Building})|undefined
  let selection='', lastLog=sim.log[0], toastUntil=0, redrawAt=0, lastState=''
  let nominee:string|undefined
  let held=false, trainingPage=false,commandPage=false
  let panel='', journalView='log', returnRoster=false, rosterTop=0
  let returnSite:Building|undefined
  let looking='',places:Record<string,Landmark|undefined>={}
  let streetWalk:{person:Person;site?:Building;pin:Landmark}|undefined
  let reviewingStreet=false
  let lastBell=sim.recalled
  let reportOpen=false
  let seenRaid=sim.completed
  let filter='Village'
  let routineToast=false,bellToast=false
  function message(text:string,fromJournal=false){
    const routine=fromJournal&&sim.phase==='peace'&&!sim.recalled&&!sim.intel&&
      sim.resources.food>0&&sim.resources.gold>0&&!sim.displaced
    if(routine&&controls.placing)return
    news.textContent=text
    bellToast=false
    routineToast=routine
    toastUntil=performance.now()+4700
    news.hidden=false
  }
  // Keep focus and scroll position while live counts change.
  const previous = new WeakMap<HTMLElement, string>()
  function show(node:HTMLElement,html:string) {
    if (previous.get(node)===html) return
    const active=node.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined
    const scroll=node.scrollTop
    const rosterScroll=node.querySelector('.mh-roster')?.scrollTop
    const input=node.querySelector<HTMLInputElement>('.mc-name')
    const typing=input===document.activeElement
    node.innerHTML=html
    const field=node.querySelector<HTMLInputElement>('.mc-name')
    if(field){
      field.value=commands.draft
      if(typing||!input){
        field.focus({preventScroll:true})
        if(input)field.setSelectionRange(input.selectionStart,input.selectionEnd)
        else field.select()
      }
    }
    node.scrollTop=scroll
    if(rosterScroll)node.querySelector('.mh-roster')?.scrollTo(0,rosterScroll)
    if(active) node.querySelector<HTMLElement>(`[data-action="${active}"]`)?.focus({preventScroll:true})
    previous.set(node,html)
  }
  function housingAlert(){
    return sim.displaced?button('repairs',sim.displaced+' displaced · View repairs',{
      icon:'house',className:'mh-repair',tip:'Displaced workers produce 75%. Builders and guards are unaffected. Repair homes above 55%.'
    }):''
  }
  function labor(){
    const jobs=sim.jobs, caps=sim.jobCaps, rates=sim.rates
    const symbols={farm:'farm',wood:'rails',build:'hammer',trade:'market',stone:'mine',fish:'dock'} as const
    const rows=occupations.map(job=>{
      const waiting=Math.max(0,jobs[job]-caps[job])
      const lock=waiting ? waiting+' waiting for repairs' : !caps[job] ? job==='wood'?'Needs a timber yard':job==='fish'?'Needs a dock':job==='stone'?'Needs a quarry':'Needs a farm'
        : jobs[job]>=caps[job]?'All positions filled':!jobs.idle?'Release a worker with − to reassign them.':undefined
      return `<div class="mh-row mh-trade">${glyph(symbols[job])}<span>${names[job]}${waiting||!caps[job]?'<small>'+lock+'</small>':''}</span>
        ${button('less:'+job,'−',{disabled:!jobs[job],title:'Release one of the '+names[job].toLowerCase()})}
        <b>${jobs[job]}<small> / ${caps[job]}</small></b>
        ${button('more:'+job,'+',{disabled:!!lock,tip:lock,title:'Add one of the '+names[job].toLowerCase()})}</div>`
    }).join('')
    const delivery=scenario.original?'':' Food, timber and stone arrive on delivery.'
    const fodder=sim.fodder?' Includes '+sim.fodder.toFixed(1)+' food per minute for horses.':''
    return `${housingAlert()}<div class="mh-labour">${glyph('people')}<b>${jobs.idle}</b> available
      ${button('watch',jobs.guard+' on watch',{icon:'helm',tip:'Open garrison'})}</div>${rows}
      <div class="mh-rule">Net per minute</div>
      <div class="mh-yield">${stocks.map(k=>`<span tabindex="0" data-tip="${k[0].toUpperCase()+k.slice(1)} · ${signed(rates[k])} per minute.${k==='food'?fodder:''}${k==='gold'?'':delivery}" class="${rates[k]<0?'mh-short':''}">${glyph(icons[k])}${signed(rates[k])}</span>`).join('')}</div>`
  }
  function price(cost:Record<typeof stocks[number],number>,refund=false){
    const keys=stocks.filter(k=>cost[k])
    const text=keys.map(k=>cost[k]+' '+k).join(' and ')
    const items=keys.map(k=>`<span aria-label="${cost[k]} ${k}" class="${!refund&&cost[k]>sim.resources[k]?'mh-short':''}">${glyph(icons[k])}${cost[k]}</span>`).join('')
    return {text,html:'<span class="mh-price">'+items+'</span>'}
  }
  function repairPrice(b:Building,index?:number,part?:string){
    return price({food:0,gold:0,...sim.repairMaterials(b.id,index,part)})
  }
  function repairButton(b:Building,index?:number,part?:string,label?:string,effect?:string){
    const price=repairPrice(b,index,part)
    const reason=b.upperWork!==undefined?(sim.queue[0]!==b?'Finish or cancel the upper storey first. ':b.hp<=55?'Stop the extension first. ':'Finish the upper storey first. '):
      b.repairing?'Finish the current wall repair first. ':''
    return button(repairAction(b,index,part),(label??'Repair')+' · '+price.html+(effect?'<small>'+effect+'</small>':''),{
      icon:label?'hammer':undefined,className:label?'mh-repair mh-damage':'mh-gold',disabled:!!reason,
      tip:reason+'Repair costs '+price.text+'.'})
  }
  function refundTip(b:Building){
    if(b.upperWork!==undefined)return 'Keep the cottage and refund '+price(storeyCost).text+'.'
    return b.repairing?'Refund '+repairPrice(b,b.repairDivider,b.repairPart).text+'.':undefined
  }
  function taskStatus(b:Building,i:number){
    const hauling=sim.people.some(p=>p.assignment===b.id && (p.cargoKind||p.activity==='loading'))
    return sim.recalled?'Suspended':hauling?'Delivering supplies':i?(b.supplied?'Supplied':'Waiting'):
      !sim.jobs.build?'Needs builders':!sim.buildersOnSite?'On the way':b.repairing?'Repairing':'Building'
  }
  function villageEstimate(){
    const quote=villageRepairs(sim)
    if(!reviewed&&quote.sites.length<2)return ''
    const total=price({gold:0,food:0,...quote})
    if(!reviewed)return button('reviewVillage','Repair village · '+quote.sites.length+' sites '+total.html+' ›',{
      icon:'hammer',className:'mh-repair',tip:'Review civilian repairs together. Fortifications and training sites stay separate.'})
    const rows=reviewed.sites.map((b,i)=>{
      const home=b.kind==='cottage'?sim.household(b):undefined
      const label=lotName(b)
      const effect=home?.displaced?home.residents.length+' displaced':b.kind==='farm'&&b.hp<=55&&!scenario.original?'No harvest':Math.ceil(b.hp)+'%'
      const active=reviewed?.focus===b
      return button('repairFocus:'+b.id,`<span>${i+1}. ${label}</span><small>${effect} ›</small>`,{
        className:'mh-person',active,tip:active?'Show all repairs.':'Locate '+label+' on the map.'})
    }).join('')
    const changed=quote.sites.length!==reviewed.sites.length||quote.sites.some((b,i)=>b.id!==reviewed!.sites[i].id)||
      quote.timber!==reviewed.timber||quote.stone!==reviewed.stone
    return '<div class="mh-summary"><strong>Village repairs</strong>'+price({gold:0,food:0,...reviewed}).html+'</div>'+
      '<small>Added after current orders. Walls and military sites stay separate.</small>'+
      (reviewed.skipped?'<small> '+reviewed.skipped+' busy.</small>':'')+
      '<div class="mr-sites">'+rows+'</div>'+
      (changed?'<p class="mh-short">Work changed. Review the new price.</p>':quote.reason?'<p class="mh-short">'+quote.reason+'</p>':'')+
      '<div class="mh-actions">'+button('backRepairs','Back')+(changed?button('reviewVillage','Refresh'):
        button('queueVillage','Queue '+quote.sites.length+' repairs',{icon:'hammer',disabled:!!quote.reason}))+'</div>'
  }
  function construction(){
    const tasks=sim.queue.map((b,i)=>{
      const segment=b.repairPart?wallParts(b).find(p=>p.index===b.repairDivider&&p.part===b.repairPart):undefined
      const job=b.masonry
      const name=job?(job.kind==='stone'?'Parapet':'Tower')+' · '+(job.index===undefined?'Outer':'Inner '+(job.index+1))+' span '+(Number(job.part.slice(5))+1):
        segment?'Repair '+segment.name.toLowerCase():b.extension?'Palisade extension':
        b.upperWork!==undefined?'Upper storey':b.repairing&&b.dividers?.length?'Repair '+wallName(b.repairDivider).toLowerCase():(b.repairing?'Repair ':'')+lotName(b)
      const detail=taskStatus(b,i)
      return `<div class="mh-task">${button('site:'+b.id,`<span>${name}</span><small>${detail}</small>`)}
        ${i?button('cancel:'+b.id,'',{icon:'close',title:'Cancel '+name+' and refund cost',tip:refundTip(b)}):`<b>${progress(b)}%</b>${meter(progress(b))}`}</div>`
    })
    const queue=tasks.length?tasks[0]+(tasks.length>1?
      (filter==='Queue'?tasks.slice(1).join(''):button('filter:Queue',`View queue · ${tasks.length-1} waiting ›`,{className:'mh-pending'})):''):''
    const damaged=sim.buildings.filter(damagedSite).flatMap(b=>{
      const parts=b.kind==='wall'?wallParts(b):[{index:undefined,part:undefined,hp:b.hp,name:lotName(b)}]
      return parts.filter(p=>p.hp<100&&!(p.part&&sim.gatehouseFor(p.index,p.part))&&(!b.repairing||b.repairDivider!==p.index||b.repairPart!==p.part))
        .map(p=>({b,i:p.index,part:p.part,hp:p.hp,name:p.name}))
    })
    const priority=(b:Building)=>b.kind==='cottage'&&sim.household(b).displaced?0:!scenario.original&&b.kind==='farm'&&b.hp<=55?1:2
    const repairs=damaged.sort((a,b)=>priority(a.b)-priority(b.b)||a.hp-b.hp).map(({b,i,hp,part,name})=>{
      const home=b.kind==='cottage'?sim.household(b):undefined
      const effect=b.repairing?'Finish the current wall repair first':home?.displaced?home.residents.length+' displaced'+(home.grace>0?' · may leave in '+minutes(home.grace):''):
        !scenario.original&&b.kind==='farm'&&b.hp<=55?'No harvest':''
      return repairButton(b,i,part,`Repair ${name} · ${b.kind==='wall'&&hp<=0?'Breached':Math.floor(hp)+'%'}`,effect)
    }).join('')
    const defence:ProjectKind[]=['wall','gatehouse','keep','range','yard','stable','watch']
    const tabs=['Village','Defence']
    if(tasks.length>1)tabs.push('Queue')
    if(repairs||sim.queue.some(b=>b.repairing))tabs.push('Repairs')
    if(!tabs.includes(filter))filter='Village'
    const browse='<div class="mh-tabs mh-catalog-tabs">'+tabs.map(tab=>button('filter:'+tab,tab,{active:tab===filter})).join('')+'</div>'
    if(filter==='Queue')return browse+queue
    if(filter==='Repairs')return browse+(reviewed?villageEstimate():queue+villageEstimate()+repairs)
    const village:ProjectKind[]=['cottage','farm','wood','square','market','dock','mill','quarry','chapel']
    const kinds=filter==='Defence'?defence:village
    const items=kinds
      .filter(kind=>kind!=='dock'||hasRiver).map(kind=>{
        const project=projects[kind]
        const lock=kind==='wall' && !sim.buildings.some(b=>b.kind==='wall')?undefined:sim.lock(kind)
        const label=kind==='gatehouse'?'Gatehouse':project.name
        const site=lock==='Already built.'?sim.buildings.find(b=>b.kind===kind):undefined
        if(site?.kind==='wall' && site.progress===1){
          const upgrades=button('site:'+site.id+':perimeter','<strong>Walls &amp; towers</strong><span class="mh-price">Manage ›</span>',
            {icon:'tower',className:'mh-plan',tip:'Upgrade a whole wall, place a tower or manage inner walls.'})
          if(sim.extensionLock())return upgrades
          return upgrades+button('extend','<strong>Extend wall</strong><span class="mh-price">Draw ›</span>',
            {icon:'fence',className:'mh-plan',tip:'Pull one or more adjoining sides outwards. The old wall stays as an inner wall.'})
        }
        if(kind==='keep'&&!site)return keepOffer()
        const status=site?(site.repairing?'Repairing':site.progress<1?'In queue':damagedSite(site)?'Damaged':'Built'):''
        const cost=price(project)
        const note=site?status+' ›':kind==='wall'?'Draw ›':cost.text?'':'Free'
        return button(site?'site:'+site.id:'build:'+kind,`<strong>${label}</strong>`+
          (note?'<span class="mh-price">'+note+'</span>':cost.html),{icon:projectIcons[kind],className:'mh-plan',disabled:!!lock&&!site,
            tip:site?'Locate '+label+'. '+project.description:kind==='wall'?'Draw a timber enclosure. Cost depends on length and gates.':((lock?lock+' ':'')+project.description)})
      }).join('')
    const streets=filter==='Village'?button('streets','<strong>Draw street</strong><span class="mh-price">Plan ›</span>',
      {icon:'cobbles',className:'mh-plan',tip:'Draw or reshape a street. The town paves its main roads for free as it grows.'}):''
    return browse+queue+streets+items
  }
  function streetBar(){
    const d=controls.street,{stone,reason,at}=d.quote
    const editing=d.index!==undefined
    const paid=d.index!==undefined&&sim.streets.lines[d.index]?.paved
    const info=(text:string)=>'<div class="mh-survey-info"><strong>'+glyph('cobbles')+' Streets</strong><span>'+text+'</span></div>'
    const close=button('stop',streetWalk?'Back to '+streetWalk.person.name:'Done',{tip:'Leave the street tool (Esc). Unfinished changes are discarded.'})
    if(d.removing)return info(paid?'Remove this street? Paving stone is not recovered.':'Remove this street?')+
      '<div class="mh-actions">'+button('streetRemove','Keep')+button('streetConfirm','Remove street',{className:'mh-remove'})+'</div>'
    if(d.picking)return info('Select a highlighted street to reshape or pave it.')+
      '<div class="mh-actions">'+button('streetNew','Draw instead')+close+'</div>'
    const hint=paid&&!d.paved?'Remove paid cobbles without a refund?':editing?'Drag a dot to move or add a bend.':d.count>1?'Press Enter to build to the last dot':
      d.count?'Click to add a bend or end point.':'Click to start · Hold Shift to ignore snapping'
    const warning=reason&&(at||d.count>1)
    const price=d.count>1?(d.paved?stone?glyph('stone')+' '+stone+' stone':'No extra stone':'Free'):''
    return info((warning?'<small class="mh-short">'+reason+'</small>':hint)+(price?'<b>'+price+'</b>':''))+
      '<div class="mh-actions mh-streets">'+
      button('surface:dirt','Auto',{active:!d.paved,tip:'Lay a free dirt lane. Cobbles spread from the centre to homes and public buildings as the town grows.'})+
      button('surface:cobbles','Pave now',{active:d.paved,tip:'Pave the remaining dirt for one stone per three lengths. Villagers favour cobbles.'})+
      (editing?button('streetRemove','Remove…'):!d.count&&sim.streets.lines.length?button('streetPick','Edit street'):'')+
      (d.count?button('streetUndo','Undo',{disabled:!d.canUndo,tip:'Undo the last bend or drag (right-click).'}):'')+
      (d.count>1?button('streetConfirm',editing?'Apply':'Lay street',{disabled:!!reason,tip:reason??'Commit this route (Enter).',className:'mh-gold'}):'')+
      (d.count?button('streetNew','Cancel'):close)+'</div>'
  }
  function surveyBar(){
    const s=controls.survey,{points,closed}=s.draft
    const {plan,error,enclosed}=s.result
    const quote=points.length>=3&&plan.timber>0
    const block=closed?s.lock():undefined
    const expanding=!!s.base
    const sides=s.draft.sides?.length??0
    const natural=!!plan.natural?.length
    const rimStart=!expanding&&points.length&&s.rimAt(points[0],.02)
    const canAdd=expanding&&closed&&s.canAddSide
    const hint=expanding&&!closed?
      (!points.length?'Click or drag a gold arrow. For a custom outline, start on the wall.':
        points.length===1?'Place a corner outside the yard.':'Add corners or click the old wall to finish.'):
      expanding&&closed&&!block&&!s.gates?(canAdd?'Add a side with a gold arrow. Drag green arrows to resize.':
        sides?'Drag a green arrow to resize, or move a corner.':'Drag corners or click the new wall to add one.'):
      natural&&closed&&!block&&!s.gates?'Protected by terrain · No timber on the blue edge.':
      closed?(block??(s.gates?'Click a wall to add a gate or an extra gate to remove it.':'Drag stakes or click a wall to add a corner.')):
      rimStart?'Draw around the hall and stores. Finish on the same blue line.':
      !points.length&&s.rims.length?'Start and finish on one blue line to use it as a defence.':
      !points.length?'Set stakes around the hall and stores, or start with a yard.':
      points.length<3?'Click to add corners. Gates appear on roads.':'Return to the first stake or choose Close loop.'
    const conflicts=s.feedback().blocked
    const count=plan.gates.length
    const gain=expanding&&!enclosed?'Open ground':(expanding?'+':'')+enclosed+' building'+(enclosed===1?'':'s')+
      (s.residents?' · '+s.residents+' residents':'')
    return `<div class="mh-survey-info"><strong>${glyph('fence')} ${expanding?'Extend wall'+(sides>1?' · '+sides+' sides':''):'Palisade'}</strong>
      ${quote?`<span>${glyph('rails')}${plan.timber}</span><span>${glyph('gold')}${plan.gold}</span>`:''}
      ${conflicts.length?'<small class="mh-short">Hover × for details</small>':!error?`<small>${count} gate${count===1?'':'s'} · ${gain}</small>`:''}</div>
      <small class="${block?'mh-short':''}">${error&&closed&&conflicts.length&&error.startsWith('Leave room around the ')?'Move the red sections clear of buildings.':hint}${block&&canAdd?' <small>Gold arrows add sides.</small>':''}</small>
      <div class="mh-actions">
      ${expanding&&!closed?'':!points.length?button('yardPlan','Starter yard',{tip:'Place an editable outline around the hall and stores.'})+
        (s.hasCliffPlan?button('cliffPlan','Cliff yard',{tip:'Use the cliff as one side of an editable enclosure.'}):'')+
        (s.hasRiverPlan?button('riverPlan','River yard',{tip:'Use the riverbank as one side. Keep the bridge road clear.'}):''):
        closed?button('extraGate',s.gates?'Edit walls':'Add gate',{active:s.gates,icon:'gate',tip:'Road gates are automatic. Click a span for an additional gate.'}):
        button('closeLoop','Close loop',{disabled:points.length<3})}
      ${button('undoStake','Undo',{disabled:!s.canUndo,tip:'Undo the last change (right-click).'})}
      ${button('stop','Cancel')}
      ${closed?button('commission',sim.queue.length?'Queue':'Build',{disabled:!!block,tip:block??(expanding?'Keep the old wall as an inner wall. You can remove it once the new wall stands.':'Commit the plan and reserve materials.'),icon:'hammer'}):''}</div>`
  }
  function condition(person:Person){
    if(person.hp<=0 || person.woundedUntil>sim.time)
      return 'Wounded'+(person.woundedUntil>sim.time?' · '+minutes(person.woundedUntil-sim.time):'')
    if(person.job==='guard' && person.order==='scout')return person.observeUntil?'Observing camp':scoutLabels[person.scoutStage??(person.returning?'return':'outbound')]
    if(person.reliefFor)return 'Relief duty'
    const aid=sim.reinforcements.find(r=>r.guardId===person.id)
    if(aid)return aid.arrived?'Assisting':'Reinforcing'
    if(person.order==='move'&&person.station?.defendId)return person.fighting?'Fighting':Math.hypot(person.x-person.station.x,person.z-person.station.z)<1?'Defending':'To post'
    if(sim.recalled && person.job!=='guard'){
      const destination=sim.refuges.find(r=>r.id===person.refuge)
      if(destination)return (person.sheltered?'In ':'To ')+destination.name
      if(sim.waitingForShelter)return sim.refugeFor(person).reason??'Waiting for shelter'
    }
    if(person.shakenUntil>sim.time)return 'Resting · '+minutes(person.shakenUntil-sim.time)
    return person.sheltered?'Sheltered':person.mountProgress!==undefined?'Mounting':person.trainingNow?(person.mounted?'Riding':'Training'):person.job==='guard'?(person.activity==='watching'?'On lookout':orders[person.order]):person.task??jobs[person.job]
  }
  const guards=()=>sim.people.filter(p=>p.job==='guard')
  function losses(stock=sim.losses){
    const list=stocks.filter(k=>stock[k]>0).map(k=>Math.ceil(stock[k])+' '+k)
    return list.length?list.join(', ')+' taken':'No supplies lost'
  }
  const civilians=()=>sim.people.length-guards().length
  function alarm(personal=false){
    if(sim.phase==='raid')return button('shelters','View shelters',{icon:'house'})
    return button('recall',sim.recalled?(personal?'Send everyone back to work':'Resume work'):'Call everyone in',{
      tip:sim.recalled?'End the recall and return to work.':'Send workers to shelter now. Building and trade stop. Guard pay continues at '+sim.payroll.toFixed(1)+' gold/min.'})
  }
  function shelterProgress(){
    const total=civilians(),waiting=sim.waitingForShelter
    const travelling=Math.max(0,total-sim.sheltered-waiting)
    const detail=travelling+' en route · '+waiting+' without a refuge'
    return button('shelters',`<span>${sim.sheltered}/${total}<span class="mh-wide"> sheltered</span></span>`+
      (waiting?` <span class="mh-short">${waiting}<span class="mh-wide"> left out</span></span>`:travelling?` <small>${travelling} en route</small>`:''),
      {className:'mh-progress',icon:'house',title:sim.sheltered+' of '+total+' sheltered',tip:detail+'. View shelters in the Journal.'})
  }
  function shelterList(){
    const refuges=sim.refuges
    const total=refuges.reduce((sum,r)=>sum+r.capacity,0)
    const population=civilians(),short=Math.max(0,population-total)
    const heading=sim.recalled?'Sheltered':'Shelter space'
    const places=sim.recalled?sim.sheltered+' / '+population:total+' places · '+population+' civilians'
    const rows=refuges.map((r,i)=>{
      const travel=r.assigned-r.arrived
      return button('refuge:'+i,`<span>${escapeText(r.name)}</span>`+
        (sim.recalled&&travel>0?`<small>${travel} en route</small>`:'')+
        `<b>${sim.recalled?r.arrived+' / ':''}${r.capacity}</b>`,
        {className:'mh-refuge',icon:r.kind==='courtyard'?'fence':r.kind==='keep'?'tower':'house',
         tip:'Show the gathering point. '+r.capacity+' places.'})
    }).join('')
    const missing=sim.recalled?sim.waitingForShelter:short
    const advice=missing>short?'Check routes to the gates and hall.':'Expand the palisade or leave more open yard space.'
    return `<div class="mh-summary"><strong>${heading}</strong><span>${places}</span></div>`+rows+
      (missing?`<p class="mh-short">${missing} without a place · ${advice}</p>`:'')
  }
  function gateDuty(b:Building){
    const posted=sim.gateStaff(b),pressure=sim.gatePressure,relief=sim.gateRelief()
    return `<div class="mh-summary"><strong>Gate duty · ${posted.length}</strong>${button('watch','Garrison ›')}</div>`+
      (pressure?`<p class="${pressure.defenders?'':'mh-short'}">At gate · ${pressure.defenders} ${pressure.defenders===1?'guard':'guards'} · ${pressure.attackers} ${pressure.attackers===1?'raider':'raiders'}</p>`:'')+
      (relief.length?button('reinforceGate','Reinforce · '+relief.length+' from village',{className:'mh-gold',tip:'Send '+relief.map(p=>p.name).join(' and ')+' inside the gate until the all clear.'}):'')+
      (posted.length?posted.map(p=>button('profile:'+p.id,escapeText(p.name),{icon:insignia[p.specialty]})).join(''):'<p>Select guards and choose Gate to cover the entrances.</p>')
  }
  const insignia={guard:'helm',archer:'archer',mounted:'horse',arms:'arms'} as const
  const postIcons={village:'house',fields:'grain',gate:'gate',shelter:'tower'} as const
  function ordersFor(ids:string[]){
    const group=guards().filter(p=>ids.includes(p.id))
    const tips={
      village:'Patrol the village. Right-click a raider to pursue or a resident to assist.',
      gate:'Guard the gate. Right-click the ground for a custom post.',
      fields:'Patrol the farms.',
      shelter:'Stay in the enclosure. Trained archers use the walls.',
    }
    const posts=(['village','fields','gate','shelter'] as const).map(o=>button('order:'+o,orders[o],{
      icon:postIcons[o],tip:tips[o],active:group.every(p=>p.order===o)
    })).join('')
    const lock=sim.scoutLock(ids)
    const rider=guards().find(p=>p.order==='scout' && p.hp>0)
    const candidate=sim.scoutCandidate(ids)
    const captain=candidate&&sim.companies.some(c=>c.captainId===candidate.id&&c.delegated)
    const scout=sim.intel?.detailed?button('report','Report',{icon:'scout',tip:'Review likely targets and post guards (I).'}):
      rider?button('locate:'+rider.id,'Locate',{icon:'eye',tip:rider.name+' · '+condition(rider)}):
      button('order:scout','Scout',{icon:'scout',disabled:!!lock,tip:lock??(candidate?.name+' will ride out and report targets on return.'+(captain?' This pauses their command.':''))})
    return `<div class="mh-orders">${posts}${scout}</div>`
  }
  function roleName(p:Person){
    return p.specialty!=='guard' && p.practice[p.specialty]<qualification ? roles[p.specialty]+' in training' : roles[p.specialty]
  }
  function practiceRow(p:Person,role:typeof specialistRoles[number]){
    const progress=proficiency(p,role)
    return `<div class="mh-skill"><span>${role==='archer'?'Archery':role==='mounted'?'Riding':'Arms'}</span>${meter(progress)}<small>${progress}%</small></div>`
  }
  function specialties(p:Person){
    const choices=(['guard',...specialistRoles] as const).map(role=>{
      const lock=sim.specialtyLock(p.id,role)
      const effect=sim.rates.gold+sim.wage(p)-wages[role]
      const status=role==='guard'?benefits.guard:proficiency(p,role)+'%'
      return button('specialise:'+role,`<span>${roles[role]}</span><small>${lock?glyph('lock'):status}</small>${wages[role]} ${glyph('gold')}`,{
        className:'mh-choice',icon:insignia[role],active:p.specialty===role,disabled:!!lock,
        tip:lock??`${benefits[role]} · ${wages[role]} gold/min · Net ${signed(effect)}/min after assignment.`})
    }).join('')
    const horse=sim.horses.find(h=>h.riderId===p.id)
    return '<div class="mh-caption">Specialisation<span>Gold / min</span></div>'+choices+(p.specialty==='guard'?'':`<p>${sim.practiceStatus(p)} · ${benefits[p.specialty]}${horse?' · '+horse.name:''}</p>`)
  }
  function trainingRow(role:typeof specialistRoles[number],count:number){
    const less=sim.allocationLock(role,-1), more=sim.allocationLock(role,1)
    const name=role==='archer'?'Archers':role==='mounted'?'Mounted guards':'Men-at-arms'
    return `<div class="mh-row">${glyph(insignia[role])}<span>${name}<small>${wages[role]} gold/min</small></span>
      ${button('reduce:'+role,'−',{disabled:!!less,title:'Remove one from '+name,tip:less??'Return a specialist to regular duty.'})}
      <b>${count}</b>
      ${button('train:'+role,'+',{disabled:!!more,title:'Add one to '+name,tip:more??benefits[role]+'. Assign a guard. Net '+signed(sim.rates.gold+wages.guard-wages[role])+' gold/min.'})}</div>`
  }
  function training(company:Person[]){
    const rows=specialistRoles.map(role=>trainingRow(role,company.filter(p=>p.specialty===role).length)).join('')
    const stable=sim.buildings.find(b=>b.kind==='stable' && b.progress===1)
    const regular=company.filter(p=>p.specialty==='guard').length
    const trainees=company.filter(p=>p.specialty!=='guard').sort((a,b)=>Number(b.trainingNow)-Number(a.trainingNow))
    const active=trainees.filter(p=>p.specialty!=='guard' && p.practice[p.specialty]<1)
    const paused=sim.phase!=='peace'||sim.recalled
    const free=sim.horses.filter(h=>!h.riderId).length
    return `<div class="mh-summary"><span>${regular} regular guard${regular===1?'':'s'}</span>${stable?button('site:'+stable.id,free+(free===1?' free horse':' free horses'),{icon:'horse',tip:'Visit the stable'}):''}</div>
      ${rows}<div class="mh-caption">${paused?'Suspended during alert':controls.speed===0?'Rotation paused':'Rotation · 30s per turn'}<span>${trainees.length-active.length} mastered</span></div>
      <div class="mh-roster">${active.map(p=>p.specialty==='guard'?'':button('unit:'+p.id,
        `<span>${p.name}</span><small>${sim.practiceStatus(p)}</small><small>${proficiency(p,p.specialty)}%</small>${meter(proficiency(p,p.specialty))}`,
        {icon:insignia[p.specialty],className:'mh-trainee',tip:roleName(p)+' · View training'})).join('')}
        ${!trainees.length?'<p>Assign a regular guard with + to begin training.</p>':''}</div>`
  }
  const tabs=(items:[string,string][],active:string)=>'<div class="mh-tabs">'+items.map(([key,label])=>button(key,label,{active:key===active})).join('')+'</div>'
  const commands=commandBook(sim,{button,roleName,condition,escape:escapeText,focus:(x,z)=>controls.focus(x,z),message,projectName,
    select(c){
      const active=guards().filter(p=>c.members.includes(p.id))
      if(!active.length){message('This company has no guards.');return}
      clearSelection()
      controls.selected=active.map(p=>p.id)
      selection=['',...controls.selected].join('|')
      returnRoster=true
      panel='panel:orders'
      page='detail'
      sheet.scrollTop=0
      message(c.name+' · '+active.length+' selected')
    }
  })
  function watch(){
    const company=guards()
    const header=tabs([['roster','Roster'],['cmd:companies','Companies'],['cmd:wards','Wards'],['training','Training']],commandPage?'cmd:'+commands.tab:trainingPage?'training':'roster')
    if(commandPage)return header+commands.render()
    if(trainingPage)return header+training(company)
    const hire=sim.hireLock,standDown=sim.allocationLock('guard',-1)
    const recruit=sim.nextRecruit
    const hireTip=recruit?`${recruit.name} · ${jobs[recruit.job]}. ${recruit.trainedGuard?'Already trained.':'Training costs 5 gold and 4 food.'} Net ${signed(sim.hireForecast)} gold/min after hire.`:undefined
    const officers=new Set(sim.companies.map(c=>c.captainId))
    const roster=company.map(p=>button('unit:'+p.id,
      `<strong>${glyph(insignia[p.specialty])}${sim.knight===p?'✦ ':''}${p.name}${officers.has(p.id)?glyph('pennant'):''}</strong><span>${condition(p)}</span><span class="${p.hp<50?'mh-short':''}">${Math.ceil(p.hp)}</span><span>${Math.floor(p.xp)}</span>`,
      {className:'mh-unit',title:p.name+' · '+roleName(p)+' · '+condition(p),active:controls.selected.includes(p.id),tip:`${officers.has(p.id)?'Captain · ':''}${roleName(p)} · ${rank(p)} · ${sim.wage(p)} gold/min. View orders and training.`})).join('')
    return header+`<div class="mh-summary"><strong>${company.length} guard${company.length===1?'':'s'}</strong><span>${glyph('gold')} ${sim.payroll.toFixed(1)}/min · Net ${signed(sim.rates.gold)}</span></div>
      <div class="mh-actions mh-enlist">${button('enlist','Hire guard',{disabled:!!hire,tip:hire??hireTip})}
      ${button('release','Stand down',{disabled:!!standDown,tip:standDown??'Return a hired guard to their previous job.'})}</div>
      <div class="mh-unit mh-columns"><span>Guard</span><span>Duty</span><span>HP</span><span>XP</span></div>
      <div class="mh-roster">${roster}</div>
      <div class="mh-actions mh-muster">${button('muster','Select all',{icon:'crest',disabled:!company.length,tip:'Select all guards (comma).'})}${alarm()}</div>`
  }
  function honour(p:Person){
    if(sim.knight===p)return '<h3>Knight of the Manor</h3>'
    if(sim.knight || p.job!=='guard' || sim.knighthoodLock(p.id))return ''
    if(nominee!==p.id)return button('nominate:'+p.id,'Offer knighthood',{icon:'crest',className:'mh-gold'})
    return `<p>Only one knight per household. ${p.name} keeps their current role and pay.</p>
      <div class="mh-actions">${button('nominate','Cancel')}${button('honour:'+p.id,'Knight '+p.name,{icon:'crest'})}</div>`
  }
  function honours(){
    if(sim.knight)return button('profile:'+sim.knight.id,sim.knight.name+' · Knight of the Manor',{icon:'crest'})
    const eligible=guards().filter(p=>!sim.knighthoodLock(p.id))
    return '<p>You may knight one guard with 25 XP during peacetime.'+(eligible.length?' Choose a name to view their profile.':' No guards available yet.')+'</p>'+
      eligible.map(p=>button('profile:'+p.id,p.name,{icon:'crest'})).join('')
  }
  function crewLinks(crew:Person[]){
    if(!crew.length)return ''
    return '<div class="mh-residents">'+crew.map(p=>button('profile:'+p.id,escapeText(p.name),{
      tip:escapeText(condition(p))+' · Inspect '+escapeText(p.name)
    })).join('')+'</div>'
  }
  function squareDetails(b:Building){
    const nearby=sim.people.filter(p=>p.hp>0&&!p.sheltered&&Math.max(Math.abs(p.x-b.x),Math.abs(p.z-b.z))<3).length
    const wagon=sim.merchant
    const jobs=sim.jobs,capacity=sim.jobCaps.trade
    const assign=jobs.trade<capacity&&jobs.idle?
      button('more:trade','Assign trader',{className:'mh-link',tip:'Give an available resident a trading job.'}):
      button('work','Manage work ›',{className:'mh-link'})
    return '<div class="mh-summary"><strong>Traders '+jobs.trade+' / '+capacity+'</strong>'+assign+'</div>'+
      crewLinks(sim.people.filter(p=>p.job==='trade'))+
      '<small>'+nearby+(nearby===1?' person':' people')+' in the square</small>'+market()+
      (wagon?button('merchant','Visit '+wagon.name+' ›',{icon:'gold',className:'mh-repair'}):'')
  }
  function market(){
    const lots=(Object.keys(saleLots) as Commodity[]).map(good=>{
      const {units,gold}=saleLots[good]
      const remaining=Math.floor(sim.resources[good])-units
      const reason=sim.saleLock(good)
      return button('sell:'+good,`<span>Sell ${units} ${good}</span><small>${remaining>=0?remaining+' left':'Need '+(-remaining)}</small>+${gold} ${glyph('gold')}`,
        {icon:icons[good],className:'mh-sale',disabled:!!reason,tip:reason??'Exchange one lot for '+gold+' gold.'})
    }).join('')
    return '<h3>Sell goods</h3>'+lots+(sim.recalled?'<p>Market closed during recall.</p>':!sim.jobs.trade?'<p>Assign a trader in Work.</p>':'')
  }
  function address(key:string,icon:HudIcon,label:string,missing:string,tip:string,warn=false){
    const pin=places[key]
    const value=escapeText(pin?.label??missing)
    return button('journey:'+key,'<small>'+label+'</small><span>'+value+'</span>'+(pin?'›':''),{
      icon,className:'mh-address'+(warn?' mh-risk':''),disabled:!pin,active:key===looking,tip})
  }
  function routeEntry(key:string,walk:WalkRecord){
    const pin=places[key]!,slow=places[key+'Traffic']
    const previous=walk.previous
    const delta=(previous??walk.seconds)-walk.seconds
    const compare=previous===undefined?'':Math.abs(delta)<.05?' · Same time':
      ' · <em class="'+(delta>0?'mh-quicker':'mh-short')+'">'+duration(Math.abs(delta))+(delta>0?' faster':' slower')+'</em>'
    const tip=key==='delivery'?'Time carrying a load, excluding work, loading and unloading. Compare the last two walks between the same places.':'Time on the way to the last refuge reached.'
    const journey=button('journey:'+key,
      '<span><small>'+(key==='delivery'?'Last delivery':'Last recall')+compare+'</small>'+escapeText(pin.label)+'</span><b>'+duration(walk.seconds)+'</b> ›',
      {className:'mh-walk',active:key===looking,tip:(previous===undefined?'':'Previous walk '+duration(previous)+'. ')+'Show the path taken. '+tip})
    const queue=walk.queued>=.5?' · '+duration(walk.queued)+' queued':''
    const trouble=slow?button('journey:'+key+'Traffic',
      '<span>'+duration(walk.traffic)+' in traffic'+queue+'</span><strong>'+escapeText(slow.label)+'</strong> ›',
      {className:'mh-traffic',active:looking===key+'Traffic',tip:'Time spent giving way, including near-standstills in a crowd. Locate the busiest spot on this walk.'}):''
    return '<div class="mh-logbook">'+journey+trouble+'</div>'
  }
  function journeys(p:Person){
    const {pins,reason}=neighbourhood(sim,p,lotName)
    places=pins
    if(!places[looking])looking=''
    const displaced=sim.isDisplaced(p)
    const duty=sim.recalled?(p.refuge?p.sheltered?'Sheltered':'Heading to shelter':'Waiting for shelter'):condition(p)
    const now=p.trip&&(!sim.recalled||p.activity==='sheltering')?duration(p.trip.seconds):''
    const status='<div class="mh-duty"><strong>'+rank(p)+'</strong><span>'+escapeText(duty)+'</span><b>'+now+'</b></div>'
    const refuge=places.refuge?address('refuge','crest',sim.recalled?'Refuge':'If called','',
      sim.recalled?'Locate the assigned refuge.':'Refuge if the bell rings now. Places depend on distance, space and an open route.'):
      button('shelters','<small>Refuge</small><span>'+(reason??'No safe place')+'</span> ›',
        {icon:'danger',className:'mh-address mh-risk',tip:'Review shelter space and routes.'})
    const links=address('home','house',displaced?'Displaced':'Home','No home',displaced?'Locate the damaged home. Repair it above 55% to house this family.':'Locate this household.',displaced)+
      address('work','hammer','Work site',p.job==='idle'?'Available':'No active site','Locate the current workplace. Builders wait at the stores between projects.')+refuge
    const delivery=p.lastDelivery?routeEntry('delivery',p.lastDelivery):''
    const escape=p.lastEscape?routeEntry('escape',p.lastEscape):''
    const entries=sim.recalled?escape+delivery:delivery+escape
    const action=looking==='refuge'?alarm(true):places[looking]?.trace&&!sim.recalled?
      button('walkStreets','Shape streets',{icon:'cobbles',tip:'Keep this walk on the map as you draw or reshape a street.'}):''
    return status+links+entries+(action?'<div class="mh-actions">'+action+'</div>':'')
  }
  function profile(p:Person){
    const guard=p.job==='guard'
    const views:[string,string][]=[]
    if(guard)views.push(['panel:orders','Orders'],['panel:training','Training'])
    else views.push(['panel:journeys','Journeys'])
    if(!p.permanent)views.push(['panel:work','Work'])
    views.push(['panel:record','Record'])
    const active=views.some(([key])=>key===panel)?panel:p.job==='idle'&&!p.assignment&&!sim.recalled?'panel:work':views[0][0]
    const menu=tabs(views,active)
    if(active==='panel:journeys')return menu+journeys(p)
    const identity=guard?(sim.companies.some(c=>c.captainId===p.id)?'Captain · ':'')+roleName(p):rank(p)
    const activity=condition(p)
    const head=`<div class="mh-summary"><strong>${glyph(guard?insignia[p.specialty]:'people')}${identity}</strong><span>${activity===identity?'':escapeText(activity)}</span></div>`
    if(active==='panel:orders')return head+commands.selectionLink([p.id])+ordersFor([p.id])+menu
    if(active==='panel:training')return head+specialties(p)+menu
    if(active==='panel:work'){
      const choices=(['guard',...occupations,'idle'] as Job[]).map(job=>{
        const lock=sim.jobLock(p.id,job)
        const label=job==='idle'?'Release':jobs[job]
        return button('job:'+job,label,{active:p.job===job,disabled:p.job===job||!!lock,
          tip:lock??(job==='guard'?'First enlistment costs 5 gold and 4 food.':job==='idle'?'Release from current duties.':'Assign '+p.name+' to '+label.toLowerCase()+' duties.')})
      }).join('')
      return (guard?'':menu)+head+'<div class="mh-jobs">'+choices+'</div>'+ (sim.isDisplaced(p)?housingAlert():'')+(guard?menu:'')
    }
    const experience=p.jobsHeld.filter(job=>job!=='idle').map(job=>{
      const value=Math.floor(p.experience[job])
      return `<div class="mh-skill"><span>${jobs[job]}</span>${meter(value)}<small>${value} XP</small></div>`
    }).join('')
    const skills=specialistRoles.filter(role=>p.practice[role]>0).map(role=>practiceRow(p,role)).join('')
    if(guard)places=neighbourhood(sim,p,lotName).pins
    const home=guard?address('home','house','Home','No home','Locate this household.'):''
    return (guard?'':menu)+head+`<p>Age ${p.age}${guard?' · '+rank(p)+' · '+sim.wage(p)+' gold/min':''}${p.deliveries?' · '+p.deliveries+' delivered':''}</p>
      ${home}${experience}${skills}${honour(p)}`+(guard?menu:'')
  }
  function stable(){
    const horses=sim.horses, reason=sim.horseLock
    const list=horses.map(h=>{
      const rider=sim.people.find(p=>p.id===h.riderId)
      return rider?button('profile:'+rider.id,`<strong>${h.name}</strong> ${rider.name} · ${condition(rider)}`,{className:'mh-horse',tip:'View '+rider.name}):
        `<div class="mh-horse"><strong>${h.name}</strong>Available</div>`
    }).join('')
    return `<h3>Horses · ${horses.length} / ${sim.horseLimit}</h3>${list}
      <p>Fodder · ${sim.fodder.toFixed(1)} food/min</p>
      <div class="mh-actions">${button('buyHorse',`Buy horse · ${horseCost.gold} ${glyph('gold')} ${horseCost.food} ${glyph('grain')}`,{
        disabled:!!reason,tip:reason??`Each horse eats ${horseFeed} food per minute, even when idle.`})}</div>
      ${reason?'<p>'+reason+'</p>':''}`
  }
  function school(b:Building){
    if(b.kind!=='range' && b.kind!=='yard' && b.kind!=='stable')return ''
    const role=b.kind==='range'?'archer':b.kind==='stable'?'mounted':'arms'
    const assigned=guards().filter(p=>p.specialty===role)
    const current=assigned.find(p=>p.trainingNow || p.mountProgress!==undefined)??assigned.find(p=>p.practice[role]<1)
    const status=sim.phase!=='peace'||sim.recalled?'Suspended during alert':current?current.name+' · '+sim.practiceStatus(current):assigned.length?'Mastered':'No practice in progress'
    return `${trainingRow(role,assigned.length)}<p>${status}</p>${b.kind==='stable'?stable():''}
      ${current?practiceRow(current,role):''}
      ${button('training','View all training ›',{className:'mh-link'})}`
  }
  const forecast=keepForecast(sim)
  function keepBar(plan:KeepPlan){
    const {site,replace}=plan
    const status=keepProtection(sim,site)
    const {now,during,after}=forecast(plan)
    const short=sim.people.length-sim.jobs.guard-during
    const lock=sim.lock('keep')||(!replace?sim.canPlace('keep',site):undefined)
    return `<div class="mh-survey-info"><strong>${replace?'Replace Great Hall':'Keep both buildings'}</strong>
      <span class="${status.secure?'':'mh-short'}">${status.text}</span></div>
      <div>All shelters · ${now} now → ${during} during work → ${after} complete</div>
      ${short>0?`<small class="mh-short">${short} without shelter during construction</small>`:''}
      <div class="mh-actions">
      ${button('confirmKeep',replace?'Confirm replacement':'Build keep',{className:'mh-gold',disabled:!!lock,tip:lock??projects.keep.description})}
      ${replace?'':button('moveKeep','Move site')}${button('stop','Cancel')}</div>`
  }
  function keepOffer(){
    if(sim.buildings.some(b=>b.kind==='keep'))return ''
    const cost=projects.keep
    const lock=sim.lock('keep')
    const price=stocks.filter(k=>cost[k]).map(k=>`<span aria-label="${cost[k]} ${k}" class="${cost[k]>sim.resources[k]?'mh-short':''}">${glyph(icons[k])}${cost[k]}</span>`).join('')
    return `<div class="mh-keep">
      <div class="mh-summary"><strong>${glyph('tower')}Stone keep</strong><span class="mh-price">${price}</span></div>
      <small>3 beds · Faster recovery · Protected stores</small>
      <div class="mh-actions">
        ${button('build:keep','Place separately<small>48 indoors</small>',{disabled:!!lock,tip:lock??'Choose a new site. The Great Hall stays open.'})}
        ${button('rebuild:keep','Replace Great Hall<small>30 indoors</small>',{disabled:!!lock,tip:lock??'Preview the keep on the Great Hall site before committing.'})}
      </div>
    </div>`
  }
  function castleRecord(rename=false){
    const castle=sim.castle
    if(!castle)return `<p>Castle charter · ${escapeText(sim.castleGoal)}</p>`
    return `<div class="mh-summary mh-record"><strong>${glyph('crest')}${escapeText(castle.name||'Castle')}</strong>
      ${rename?button('renameCastle',castle.name?'Rename':'Name castle',{className:'mh-link'}):`<span>Founded ${elapsed(castle.at)}</span>`}</div>`
  }
  function keepDetails(b:Building){
    const residents=sim.household(b).residents
    const household=b.progress===1?`<p>${residents.length} / 3 beds · ${residents.map(p=>escapeText(p.name)).join(', ')||'Unoccupied'}</p>`:'<p>Adds 3 beds.</p>'
    return (b.progress===1?castleRecord(true):'')+household+
      '<p>Shelters 30. Doubles recovery speed in peacetime.</p>'+
      (b.progress<1?'<p>Protects 25 of each resource.</p>':sim.keepSecure?'<p>Reserve secure · 25 of each resource</p>':'<p class="mh-short">Reserve exposed to looting</p>')
  }
  const scenario=sim.scenario
  const display=(choices:readonly {id:string,name:string}[],id:string)=>choices.find(o=>o.id===id)?.name
  let configuring=false, loadError=''
  function inheritance(){
    const {original,seed,tutorial}=scenario
    const select=(label:string,key:'stage'|'landscape'|'estate'|'threat'|'difficulty'|'water',items:readonly {id:string,name:string}[],any=false)=>
      `<label>${label}<select name="${key}">${any?'<option value="">From seed</option>':''}${items.map(item=>
        `<option value="${item.id}" ${item.id==='dry'&&needsRiver(scenario.estate,scenario.landscape)?'disabled':''} ${item.id===scenario[key]?'selected':''}>${item.name}</option>`).join('')}</select></label>`
    if(configuring)return `<div class="mh-title"><h2>Game settings</h2>${button('settings','',{icon:'close',title:'Back to preview'})}</div>
      <form class="mh-options">
        ${select('Starting stage','stage',stages)}
        ${select('Inheritance','estate',estates,true)}
        ${select('Landscape','landscape',landscapes,true)}
        ${select('River','water',waterways,true)}
        ${select('Threat','threat',threats,true)}
        ${select('Difficulty','difficulty',difficulties)}
        <label>Seed<input name="seed" inputmode="numeric" type="number" min="0" max="4294967295" required value="${seed}"></label>
        <label class="mh-check"><input name="tutorial" type="checkbox" ${scenario.stage!=='manor'?'disabled':''} ${!original&&tutorial?'checked':''}>Two-raider tutorial · Manor start only</label>
        <button type="submit" class="mh-gold">Preview inheritance</button>
      </form>
      <div class="mh-actions mh-extras">${button('benchmark','Original Bramblewick')}
      ${controls.previous?button('previous','Last inheritance'):''}</div>`
    const details=original?'Original Bramblewick':[
      display(estates,scenario.estate),display(landscapes,scenario.landscape),riverLabel,
      scenario.stage!=='manor'&&display(stages,scenario.stage),
      scenario.difficulty!=='standard'&&display(difficulties,scenario.difficulty),
    ].filter(Boolean).join(' · ')
    return `<div class="mh-intro-line"><div class="mh-kicker">${glyph('crest')} The Manor</div>
      <span class="mh-seed">${original?'Benchmark':'Seed '+seed}</span></div>
      <h1>${escapeText(scenario.name)}</h1>
      <div class="mh-place">${details}</div>
      <p>${escapeText(scenario.description)}</p>
      <div class="mh-household"><span>${glyph('people')}${sim.people.length} residents</span>
        <span>${glyph('crest')}${sim.jobs.guard} guards</span><span>${glyph('gold')}${Math.floor(sim.resources.gold)} gold</span></div>
      ${!original&&tutorial?'<div class="mh-lesson">Two-raider tutorial '+button('skipTutorial','Skip tutorial')+'</div>':''}
      ${button('start','Take possession',{className:'mh-gold'})}
      <div class="mh-actions mh-extras">${button('random','Another inheritance')}${button('settings','Settings')}</div>
      ${controls.saved?button('load','Resume · '+escapeText(controls.saved),{className:'mh-again'}):''}
      ${loadError?'<p role="alert">'+escapeText(loadError)+'</p>':''}
      <div class="mh-other-games"><a href="?camp">Canvas camp</a><span aria-hidden="true">·</span><a href="?village">Play as a villager</a></div>`
  }
  book.addEventListener('submit',event=>{
    event.preventDefault()
    const data=new FormData(event.target as HTMLFormElement)
    const field=(key:string)=>String(data.get(key)??'')
    controls.preview(makeScenario(Number(field('seed')),{
      stage:field('stage'),landscape:field('landscape'),estate:field('estate'),threat:field('threat'),
      difficulty:field('difficulty'),water:field('water'),tutorial:data.has('tutorial'),
    }))
  })
  book.addEventListener('input',event=>{
    const input=event.target
    // An entered seed reproduces its own starting conditions unless explicitly overridden.
    if(input instanceof HTMLInputElement && input.name==='seed'){
      for(const select of book.querySelectorAll('select')){
        if(!select.dataset.changed && ['estate','landscape','threat','water'].includes(select.name))select.value=''
      }
    }
    if(input instanceof HTMLSelectElement){
      input.dataset.changed='true'
      if(input.name==='stage'){
        const tutorial=book.querySelector<HTMLInputElement>('[name="tutorial"]')!
        tutorial.disabled=input.value!=='manor'
        if(tutorial.disabled)tutorial.checked=false
      }
    }
    const form=book.querySelector<HTMLFormElement>('.mh-options')
    if(form){
      const fields=new FormData(form)
      const defaults=makeScenario(Number(fields.get('seed')))
      const requires=needsRiver(String(fields.get('estate')||defaults.estate),String(fields.get('landscape')||defaults.landscape))
      const water=form.querySelector<HTMLSelectElement>('select[name=water]')!
      water.querySelector<HTMLOptionElement>('option[value=dry]')!.disabled=requires
      if(requires && water.value==='dry')water.value=''
    }
  })
  function merchant(){
    const trader=sim.merchant
    if(!trader)return ''
    return `<p>${trader.description}</p><p>One exchange · Leaves in ${minutes(trader.remaining)}</p>`+
      trader.offers.map((o,i)=>`<div class="mh-actions">${button('offer:'+i,o.label,{icon:'gold',disabled:!!o.reason,tip:o.reason})}</div>`).join('')
  }
  function storey(b:Building){
    if(b.upper)return ''
    if(b.upperWork!==undefined){
      const pos=sim.queue.indexOf(b)
      const status=pos>0?'Queued · #'+(pos+1):taskStatus(b,pos)+' · '+progress(b)+'%'
      let stop=''
      if(pos===0&&b.hp<=55){
        const unused=1-b.upperWork
        const refund=price({food:0,stone:0,timber:Math.floor(storeyCost.timber*unused),gold:Math.floor(storeyCost.gold*unused)},true)
        stop=button('cancel:'+b.id,'Stop extension'+(refund.text?' · +'+refund.html:''),{
          className:'mh-link',icon:'close',tip:'Stop work to allow repairs. '+(refund.text?'Recover '+refund.text+'.':'No materials remain.')})
      }
      return `<div class="mh-summary"><strong>Upper storey</strong><span>${status}</span></div>`+
        (pos>0?'':meter(progress(b)))+stop
    }
    const lock=sim.storeyLock(b.id),cost=price(storeyCost)
    return button('storey:'+b.id,'<strong>Add storey <small>+2 beds</small></strong>'+cost.html,{
      icon:'storey',className:'mh-plan',disabled:!!lock,
      tip:(lock?lock+' ':'')+'Build upstairs for '+cost.text+'. Residents stay in their home while builders work.'})
  }
  function household(b:Building){
    if(b.progress<1)return ''
    if(b.kind==='gatehouse')return gateDuty(b)+shelterList()
    if(b.kind==='hall'||b.kind==='keep'||b.kind==='wall'&&!b.extension&&!b.masonry){
      return (b.kind==='keep'?crewLinks(sim.household(b).residents):'')+(sim.wards.length?button('cmd:wards','Inspect wards ›',{className:'mh-link',icon:'gate'}):'')+shelterList()+(b.kind==='wall'?'':'<div class="mh-actions">'+alarm()+'</div>')
    }
    if(!scenario.original && b.kind==='farm' && b.hp<=55)return '<p class="mh-short">No harvest until repaired above 55%.</p>'
    if(b.kind==='farm'){
      const crew=sim.people.filter(p=>p.job==='farm'&&sim.workplace(p)===b)
      return '<div class="mh-summary"><strong>Farmers · '+crew.length+'</strong>'+button('work','Manage work ›')+'</div>'+
        (crewLinks(crew)||'<small>No farmers working here.</small>')
    }
    if(b.kind==='wood' && b.hp>0){
      const crew=sim.people.filter(p=>p.job==='wood'&&sim.workplace(p)===b)
      return '<div class="mh-summary"><strong>Woodcutters · '+crew.length+' / 6</strong>'+button('work','Manage work ›')+'</div>'+crewLinks(crew)
    }
    if(b.kind==='quarry'||b.kind==='dock'||b.kind==='market')
      return crewLinks(sim.people.filter(p=>sim.workplace(p)===b))
    if(b.kind!=='cottage')return ''
    const home=sim.household(b)
    const residents=home.residents.map(p=>button('profile:'+p.id,escapeText(p.name),{
      title:'Inspect '+escapeText(p.name),tip:jobs[p.job]+' · View profile'})).join('')
    return `<div class="mh-summary"><strong>${glyph('people')}${home.residents.length} / ${home.capacity} residents</strong></div>
      <div class="mh-residents">${residents||'Keep 20 food in store to attract settlers.'}</div>`+
      (home.displaced?`<p class="mh-short">Displaced · Repair above 55%.${home.grace>0?' One resident may leave after '+minutes(home.grace)+' of peace.':''}</p>`:'')+
      storey(b)
  }
  function masonryDetails(index:number|undefined,part:string){
    const built=sim.masonryAt(index,part)
    const job=sim.queue.find(b=>b.masonry?.part===part&&b.masonry.index===index)
    if(job?.masonry){
      const pos=sim.queue.indexOf(job)
      const name=job.masonry.kind==='stone'?'Stone parapet':'Stone tower'
      const status=pos?'Queued · #'+(pos+1):sim.recalled?'Suspended':!sim.jobs.build?'Needs builders':progress(job)+'%'
      return `<div class="mh-summary"><strong>${name}</strong><span>${status}</span></div>`+
        (pos?button('cancel:'+job.id,'Cancel and refund',{className:'mh-link'}):meter(progress(job)))
    }
    return (['stone','tower'] as const).filter(kind=>!built[kind]).map(kind=>{
      const q=sim.masonryQuote(index,part,kind)
      const stone=kind==='stone'
      return button('upgrade:'+kind,`<strong>${stone?'Stone parapet':'Place tower'}</strong>${price({food:0,...q}).html}`,{
        className:'mh-plan',icon:stone?'stone':'tower',disabled:!!q.error,
        tip:q.error??(stone?'Replace just this span with a stone wall and battlements.':'Choose a point on this wall or either corner. Archers shoot farther from towers.')})
    }).join('')
  }

  function stoneReview(index?:number){
    const quote=sim.stonePlan(index)
    stoneEdges=quote.edges
    const label=quote.count+' span'+(quote.count===1?'':'s')
    return `<div class="mh-summary"><strong>${glyph('stone')}Stone parapets</strong>${price({food:0,...quote}).html}</div>
      <p>${label} highlighted${quote.skipped?' · '+quote.skipped+' skipped':''}. Gates stay as they are.</p>
      ${quote.skipped?'<small>Only intact timber spans without work queued are included.</small>':''}
      ${quote.reason?'<p class="mh-short">'+quote.reason+'</p>':'<p>Wall extensions and removals wait until the work is done.</p>'}
      <div class="mh-actions">${button('cancelWallReview','Cancel')}${button('stoneAll','Queue '+label,{disabled:!!quote.reason,icon:'hammer',tip:quote.reason??'Reserve materials and queue each highlighted span.'})}</div>`
  }

  function removalReview(index:number,d:Enclosure){
    const lock=sim.dividerLock(index)
    const towers=d.towerEdges?.length??0,gates=d.gates.length
    const losses=[gates&&gates+' gate'+(gates===1?'':'s'),towers&&towers+' tower'+(towers===1?'':'s')].filter(Boolean)
    return `<div class="mh-summary"><strong>Remove this whole wall?</strong><span>+${d.timber} ${glyph('rails')}</span></div>
      <p>The highlighted inner wall${losses.length?' and '+losses.join(' and '):''} will be lost. The outer wall stays.</p>
      ${lock?'<p class="mh-short">'+lock+'</p>':'<small>The courtyards will merge. Only timber is recovered.</small>'}
      <div class="mh-actions">${button('cancelWallReview','Keep wall')}${button('removeDivider','Remove wall',{className:'mh-remove',disabled:!!lock,tip:lock??'Permanently remove this entire inner wall.'})}</div>`
  }

  function wallDetails(b:Building){
    if(b.extension)return '<p>The old wall becomes an inner wall when the new yard is complete.</p>'
    if(b.progress<1)return ''
    const walls=b.dividers??[],index=controls.divider
    if(wallReview==='stone')return stoneReview(index)
    if(wallReview==='remove'&&index!==undefined&&walls[index])return removalReview(index,walls[index])
    const parts=wallParts(b).filter(p=>p.index===index)
    const line=index===undefined?baseYard(b):walls[index]
    const spans=parts.filter(p=>p.part.startsWith('edge-'))
    const gates=parts.length-spans.length
    const selected=parts.find(p=>p.part===controls.wallPart)
    const timber=spans.filter(p=>!sim.masonryAt(index,p.part).stone)
    const damaged=parts.filter(p=>p.hp<100).sort((a,b)=>a.hp-b.hp)
    const status=(hp:number)=>hp<=0?'<span class="mh-short">Breached</span>':Math.ceil(hp)+'%'
    const outer=index===undefined
    const locked=sim.extensionLock()
    const span=selected?.part.startsWith('edge-')
    const extend=button(span?'extend:'+selected?.part:'extend',span?'Extend here':'Extend wall',{
      icon:'fence',disabled:!!locked,tip:locked??'Pull this side and adjoining sides outwards. The old wall becomes an inner wall.'})
    const queued=sim.queue.filter(b=>b.masonry?.kind==='stone'&&b.masonry.index===index).length
    const bulk=queued&&queued===timber.length?button('wallQueue',queued+' queued ›',{icon:'hammer',tip:'Check the build queue.'}):
      timber.length&&(!selected||spans.length>1)?button('reviewStone','All to stone ›',{icon:'stone',tip:'Review the cost of upgrading all eligible spans of '+wallName(index).toLowerCase()+'.'}):''
    const actions=outer||bulk?'<div class="mh-actions">'+(outer?extend:'')+bulk+'</div>':''
    const blocked=index===undefined?undefined:sim.dividerLock(index)
    const remove=blocked?'<small>'+blocked+'</small>':button('reviewRemoval','Remove entire inner wall ›',{className:'mh-link mh-remove',tip:'Review the wall, gates and towers that would be removed.'})
    if(selected){
      const house=sim.gatehouseFor(index,selected.part)
      const repairing=b.repairing&&b.repairDivider===index&&b.repairPart===selected.part
      const built=sim.masonryAt(index,selected.part)
      const material=house?'Gatehouse':(span&&built.stone?'Stone':'Timber')+(span&&built.tower?' · Tower':'')
      const number=(p:typeof selected)=>Number(p.part.slice(5))
      const edge=(p:typeof selected)=>p.part.startsWith('edge-')?number(p):line.gates[number(p)].edge
      const label=(span?'Span ':'Gate ')+(number(selected)+1)
      const i=edge(selected)
      anchorBounds=span?[line.points[i],line.points[(i+1)%line.points.length]]:[selected.at]
      const name=outer?wallFacing(line,i)+' '+label.toLowerCase():label
      const repair=repairing&&sim.queue.indexOf(b)>0?button('cancel:'+b.id,'Cancel and refund',{className:'mh-link',tip:refundTip(b)}):
        !repairing&&selected.hp<100&&!house?repairButton(b,index,selected.part):''
      // Follow the line around the map, including its gates.
      parts.sort((a,b)=>edge(a)-edge(b))
      const step=(n:number)=>button('section:'+parts[(parts.indexOf(selected)+n+parts.length)%parts.length].part,n<0?'‹':'›',
        {title:(n<0?'Previous':'Next')+' section'})
      return `<div class="mh-summary mh-section"><strong>${name} · ${material}</strong><span>${repairing?'Repairing · ':''}${status(selected.hp)}</span></div>
        ${selected.hp<100?meter(selected.hp)+repair:''}
        ${house?button('site:'+house.id,'Manage gatehouse ›',{className:'mh-link',icon:'gate'}):span&&selected.hp===100?masonryDetails(index,selected.part):''}
        ${actions}
        <div class="mh-wall-links">${button('wallOverview','‹ '+wallName(index)+' overview',{className:'mh-link'})}
        ${parts.length>1?'<span>'+step(-1)+step(1)+'</span>':''}</div>`
    }
    const focus=damaged[0]??timber[0]??spans[0]??parts[0]
    const inspect=focus?button('section:'+focus.part,damaged.length?'<span>'+damaged.length+' damaged · '+focus.name+'</span><span>'+status(focus.hp)+' ›</span>':'<span>Inspect sections</span><span>›</span>',{
      className:'mh-person',tip:damaged.length?'Inspect the most damaged section first.':'Select a section on the map or browse from here.'}):''
    const summary=`<div class="mh-summary"><strong>${glyph('fence')}${timber.length} timber · ${spans.length-timber.length} stone</strong>
      <span>${gates} gate${gates===1?'':'s'}</span></div>`
    if(!outer)return button('showWall','‹ All walls',{className:'mh-link'})+summary+actions+inspect+
      '<p>Kept as a separate courtyard.</p>'+remove
    const inner=walls.map((d,i)=>button('divider:'+i,`<span>${wallName(i)}</span><span>${b.repairing&&b.repairDivider===i?'Repairing · ':''}${(d.hp??100)<100?status(d.hp??100):d.gates.length+' gate'+(d.gates.length===1?'':'s')} ›</span>`,{
      className:'mh-person',tip:'Highlight this inner wall, upgrade it or review removal.'})).join('')
    return summary+actions+inspect+(inner?'<div class="mh-rule">Inner walls</div>'+inner:'')+
      '<div class="mh-wall-links">'+button('cmd:wards','Wards ›',{className:'mh-link',icon:'gate'})+
      button('shelters','Shelters ›',{className:'mh-link',icon:'house'})+'</div>'
  }
  function detail(){
    if(controls.building==='merchant')return merchant()
    const b=sim.buildings.find(b=>b.id===controls.building)
    if(b){
      if(b.kind==='wall'&&b.progress===1&&!b.extension)return wallDetails(b)
      const repairing=b.repairing&&b.repairDivider===undefined,ongoing=b.progress<1||repairing,value=ongoing?progress(b):b.hp
      const schoolSite=['range','yard','stable'].includes(b.kind)
      return `<div class="mh-skill"><span>${repairing?'Repair':ongoing?'Building':b.dividers?.length?'Outer wall':'Condition'}</span>${meter(value)}<small>${Math.floor(value)}%</small></div>
        ${b.kind==='wall'?wallDetails(b):(schoolSite&&!ongoing||['cottage','square'].includes(b.kind)&&b.progress===1)?'':b.kind==='keep'?keepDetails(b):`
        <p>${projects[b.kind as ProjectKind]?.description??({hall:'Shelters 18 during raids.',wood:'Woodcutters supply timber for construction and repairs.',store:'The settlement keeps provisions here.'} as Record<string,string>)[b.kind]}</p>`}
        ${household(b)}${b.progress===1 && b.hp>0?(b.kind==='hall'?keepOffer():b.kind==='square'?squareDetails(b):b.kind==='market'?market():b.kind==='gatehouse'?honours():school(b)):''}
        ${!ongoing && !b.repairing && b.hp<100?repairButton(b):''}
        ${b.repairDivider===undefined&&sim.queue.indexOf(b)>0?button('cancel:'+b.id,'Cancel and refund',{className:'mh-link',icon:'close',tip:refundTip(b)}):''}`
    }
    const selected=sim.people.filter(p=>controls.selected.includes(p.id))
    if(selected.length===1)return profile(selected[0])
    const ids=selected.filter(p=>p.job==='guard').map(p=>p.id)
    return (ids.length?tabs([['panel:orders','Orders'],['panel:members','Members']],panel||'panel:orders'):'')+
      (ids.length && panel!=='panel:members'?commands.selectionLink(ids)+ordersFor(ids):selected.map(p=>button('profile:'+p.id,p.name+' · '+condition(p),{className:'mh-person'})).join(''))
  }
  function raidReport(){
    const raid=sim.aftermath
    if(!raid)return housingAlert()
    const effects=[
      raid.sheltered+' sheltered',raid.wounded+' wounded',raid.shaken+' shaken',
      raid.displaced&&raid.displaced+' displaced',raid.ruinedFarms&&raid.ruinedFarms+(raid.ruinedFarms===1?' farm idle':' farms idle')
    ].filter(Boolean)
    const repair=sim.buildings.some(damagedSite)
    const results=raid.scout?.targets.map(({id,hit})=>{
      const site=sim.buildings.find(b=>b.id===id)
      if(!site)return ''
      const family=site.kind==='cottage'?sim.household(site):undefined
      const resident=family?.residents[0]
      const name=resident?escapeText(resident.name)+'’s home':siteName(sim,site)
      return button('site:'+site.id,'<span>'+name+'</span><small class="'+(hit?'mh-short':'')+'">'+
        (hit?'Struck':'Untouched')+' ›</small>',{className:'mh-choice',icon:siteIcon(site),tip:'Inspect '+siteName(sim,site)+' after the raid.'})
    }).join('')
    return `<h3>Last raid · ${elapsed(raid.at)}</h3>
      <p>${effects.join(' · ')}<br>${losses(raid.taken)}</p>
      ${results?'<div class="mh-rule">Reported by '+escapeText(raid.scout!.name)+'</div><div class="mr-sites">'+results+'</div>':''}
      ${raid.refuges.length||raid.exposed.length||raid.damaged.length?button('roll',reportOpen?'Hide household report ▴':'Household report ▾',{className:'mh-link'}):''}
      ${reportOpen?raid.refuges.filter(r=>r.residents.length).map(r=>
        `<p><b>${escapeText(r.name)} · ${r.residents.length}</b><br>${r.residents.map(escapeText).join(', ')}</p>`).join('')+
        (raid.exposed.length?`<p><b class="mh-short">Caught outside during the raid</b><br>${raid.exposed.map(escapeText).join(', ')}</p>`:'')+
        (raid.damaged.length?`<p><b>Damaged</b><br>${raid.damaged.map(escapeText).join(', ')}</p>`:''):''}
      ${housingAlert()||(repair?button('repairs','Review repairs',{icon:'hammer',className:'mh-repair'}):'')}`
  }
  function journal(){
    const camp=sim.intel
    const header=tabs([['journalTab:log','Chronicle'],['journalTab:game','Game'],['journalTab:guide','Guide']],'journalTab:'+(journalView==='shelters'?'log':journalView))
    if(journalView==='game')return header+`<h3>${escapeText(scenario.name)}</h3>
      <p>${scenario.original?'Original benchmark':'Seed '+scenario.seed+' · '+display(stages,scenario.stage)+' · '+riverLabel}</p>
      <div class="mh-actions">${button('save','Save game')}${button('load','Load game',{disabled:!controls.saved})}</div>
      ${controls.saved?'<p>Saved · '+escapeText(controls.saved)+'</p>':''}
      <div class="mh-actions">${button('random','New inheritance')}${button('replay','Replay')}</div>
      <div class="mh-actions">${button('fog','Fog of war · '+(controls.fog?'On':'Off'),{active:controls.fog,icon:'eye',tip:'Toggle map visibility. A watchtower extends your view.'})}${button('copySeed','Copy replay link',{tip:'Same seed, difficulty, tutorial and starting conditions.'})}</div>
      <div class="mh-actions">${button('fps','FPS monitor · '+(controls.monitor.enabled?'On':'Off'),{active:controls.monitor.enabled,tip:'F3 toggles frame timing and rendering statistics.'})}${controls.monitor.enabled?button('resetFps','Reset stats'):''}</div>
`
    if(journalView==='guide')return header+`      <h3>Manor guide</h3>
      <p>Fog hides distant raiders. The tower reports numbers and a broad aim. Select a guard and choose Scout to learn who is at risk. Press I or click the report to review their orders and post guards. Their likely entry may change as your defences change.</p>
      <p>Call everyone in before the raid. Workers stop producing while they travel to the hall, keep or a finished courtyard. Select the shelter count to see arrivals and find anyone left outside.</p>
      <p>Form a company from selected guards or open Garrison → Companies. Shift + 1–9 selects a company in list order. Assign a ward to defend its entrances and wall walks. Direct orders override duty until you send guards back.</p>
      <p>C opens Companies or the selected guard’s company. Shift + C opens captain appointments. Choose a member with 25 guard XP. Assign a ward, then delegate rotations and relief. R returns selected company guards to ward duty.</p>
      <p>During raids a delegated captain can call for help at an outnumbered gate or wall. Another captain may send one spare guard while keeping at least half the company home. Click the pennant report to locate the attack. Recall pauses that request until you resume it or the threat passes.</p>
      <p>Inspect the hall or open Shelters in the wall overview to check shelter space. Chronicle links your scout’s targets to the buildings after a raid. In Build → Repairs, queue a priority repair, then use Repair village for the remaining civilian sites. Homes and farms recover above 55%. Only peaceful time counts toward departures.</p>
      <p>Select an outer span and choose Extend here. Gold arrows add adjoining sides to the same plan. Drag green arrows to resize, or right-click to undo. The old wall stays as an inner wall. Select it in Walls &amp; towers to review removal.</p>
      <p>Choose Stone parapet for one span or All to stone to review a whole wall. Each highlighted span gets its own place in the build queue. Gates and towers stay as they are.</p>
      <p>A cottage houses three people. Add an upper storey for two more beds. Keep 20 food in store to attract settlers.</p>
      <p>Build → Defence lets you replace the Great Hall with a keep for 30, or place it separately to shelter 48 across both. A keep adds three beds, doubles recovery in peace and protects 25 of each resource from raids. Enclose it with a gatehouse, tower or stone span to earn castle status.</p><p>${help}</p>
      <p>In Build → Village, draw a street by clicking each bend. Drag dots to reshape it and right-click to undo. Press Enter to lay the street. Edit street lets you pave, move or remove it. Place a market square on a crossing for two more trader jobs.</p>
      <p>The town paves its main roads for free after you complete a market square, keep or stone defence. Holding 60 stone also starts paving, or just 30 with eight cottages. Cobbles spread from the centre in peacetime.</p>
      <p>Open the square or market hall to sell surplus goods. A stone gatehouse lets you confer knighthood on one guard with 25 XP.</p>
      <p>Choose a resident in a home or workplace. Journeys shows where they work and where they would shelter if called. Click the eye to follow the gold trail. Pan to stop.</p>
      <p>Select a completed delivery or recall to see the walk in blue. Traffic marks where people slowed each other down. Choose Shape streets to try a shortcut, then return to the same resident to compare walks.</p>
      <p>Choose a resident and open Work to change their job. Record shows experience in each trade. Each 25 XP earns a rank.</p>
      <p>Open Garrison → Training to assign specialists. Each school trains one guard at a time for 30 seconds. Each turn adds 20% proficiency. The first qualifies them. Assign Village, Fields, Gate or Hold yard to join the rotation. Custom posts pause training. Progress stays with each person.</p>
      <p>Select a guard, then right-click a raider to pursue or a villager to assist. Hold yard keeps guards inside. The stable comes with one horse. A mounted guard reserves a horse and can scout on it. Other scouts need a free horse.</p>
`
    const outside=sim.recalled?sim.people.filter(p=>p.job!=='guard'&&!p.sheltered)
      .sort((p,q)=>Number(!!p.refuge)-Number(!!q.refuge)):[]
    return header+`
      ${castleRecord()}
      ${sim.recalled?shelterList()+(sim.phase==='peace'?alarm():'')+(outside.length?'<h3>Still travelling or waiting</h3>'+outside.map(p=>button('profile:'+p.id,
        `<span>${escapeText(p.name)}</span><small>${condition(p)}</small>`,{className:'mh-person'})).join(''):''):journalView==='shelters'?shelterList():''}
      ${raidReport()}
      ${camp?button('report',`${camp.source==='scout'?'Scout':'Tower'} · ${camp.count} raiders · ${camp.intent} ›`,{icon:'eye',className:'mh-repair'}):''}
      ${sim.merchant?button('merchant','Visit '+sim.merchant.name,{icon:'gold',className:'mh-repair'}):''}
      <p>${sim.completed} raid${sim.completed===1?'':'s'} resolved · ${losses()}${sim.departed?' · '+sim.departed+' moved away':''}</p>
      `+
      sim.log.map(line=>`<div class="mh-person">${escapeText(line)}</div>`).join('')
  }
  function anchor(){
    if(page!=='detail')return
    if(controls.building==='merchant')return sim.merchant
    if(controls.building)return sim.buildings.find(b=>b.id===controls.building)
    if(controls.selected.length===1)return sim.people.find(p=>p.id===controls.selected[0])
  }
  function position(){
    if(!sheet.classList.contains('mh-anchor') || sheet.hidden || held)return
    const target=anchor()
    if(!target)return
    // A long span and a square both extend well beyond their centre. Keep
    // the card clear of their projected edges as the player zooms or turns.
    const point=controls.screen(anchorBounds?.[0]??target,controls.building?2:1)
    let left=point.x,right=point.x,top=point.y,bottom=point.y
    if(anchorBounds)for(let i=1;i<anchorBounds.length;i++){
      const p=controls.screen(anchorBounds[i],2)
      left=Math.min(left,p.x);right=Math.max(right,p.x)
      top=Math.min(top,p.y);bottom=Math.max(bottom,p.y)
    }
    const width=sheet.offsetWidth, height=sheet.offsetHeight
    const gap=anchorBounds&&anchorBounds.length>1?18:controls.building?48:25
    const above=top-height-gap
    const roomRight=innerWidth-right>width+gap+8
    const roomLeft=left>width+gap+8
    let x=(left+right-width)/2,y=above>78?above:bottom+gap
    if(roomRight || roomLeft){
      const path='job' in target?target.journey:undefined
      const headingRight=path&&path.next<path.points.length&&controls.screen(path.goal).x>right+gap
      x=roomLeft&&(!roomRight||headingRight)?left-width-gap:right+gap
      y=(top+bottom-height)/2
    }
    if(sheet.matches(':hover') && sheet.style.transform){
      const rect=sheet.getBoundingClientRect()
      x=rect.left
      y=rect.top
    }
    x=Math.max(8,Math.min(innerWidth-width-8,x))
    y=Math.max(innerWidth<=660?106:74,Math.min(innerHeight-height-86,y))
    sheet.style.transform=`translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }
  function update(){
    const now=performance.now()
    if(page==='report'&&!sim.camp&&!sim.intel)page=previousPage
    if(page!=='build'||filter!=='Repairs')reviewed=undefined
    if(page!=='journal'&&journalView==='shelters')journalView='log'
    if(page==='journal'&&journalView==='log')seenRaid=sim.completed
    if(!controls.building){controls.divider=undefined;controls.wallPart=undefined}
    if(controls.building==='merchant' && !sim.merchant){clearSelection();page=undefined}
    if(controls.selected.some(id=>!sim.people.some(p=>p.id===id))){
      controls.selected=controls.selected.filter(id=>sim.people.some(p=>p.id===id))
    }
    const wall=palisade(),count=wall?.dividers?.length??0
    if(count>lastDividers)pendingReview=true
    if(count<lastDividers||(wall&&controls.building===wall.id&&!controls.wallPart))pendingReview=false
    lastDividers=count
    const current=[controls.building,...controls.selected].join('|')+(controls.divider===undefined?'':'#'+controls.divider)+(controls.wallPart??'')
    const state=[current,controls.speed,controls.started,controls.placing,!!controls.keepPlan,controls.survey.revision,controls.street.revision,sim.phase].join('/')
    if(held || (state===lastState && now<redrawAt))return
    lastState=state
    redrawAt=now+200
    const bellChanged=lastBell!==sim.recalled
    if(bellChanged){
      if(!sim.recalled||looking!=='refuge')looking=''
      lastBell=sim.recalled
    }
    if(controls.placing!=='street')streetWalk=undefined
    updateCharter()
    complete.hidden=!charter.hidden||!pendingReview||!!controls.placing||!controls.started
    if(!complete.hidden)show(complete,button('divider:'+(count-1),'Yard complete · Inner wall kept ›',{icon:'fence',tip:'Inspect the retained wall or remove it to join the courtyards.'})+button('dismissReview','',{icon:'close',title:'Dismiss'}))
    if(current!==selection){
      looking=''
      reviewingStreet=false
      nominee=undefined
      wallReview=undefined
      panel=''
      returnRoster=false
      returnSite=undefined
      sheet.scrollTop=0
      selection=current
      if(current) page='detail'
      else if(page==='detail') page=undefined
    }
    const starting=!controls.started
    hud.classList.toggle('mh-intro',starting)
    book.hidden=!starting
    if(starting)show(book,inheritance())
    show(stores,stocks.map(k=>{
      const rate=sim.rates[k]
      return button('work',`<span>${Math.floor(sim.resources[k])}</span>`,{icon:icons[k],tip:`${k[0].toUpperCase()+k.slice(1)} · ${rate>0?'+':''}${rate.toFixed(1)} per minute`+(k==='gold'?` · Income ${(rate+sim.payroll).toFixed(1)} less ${sim.payroll.toFixed(1)} wages.`:'')})
    }).join('')+button('work',`<span>${sim.people.length}/${sim.beds}</span>`,{icon:'people',className:sim.displaced?'mh-short':'',tip:sim.displaced?sim.displaced+' displaced · Repair cottages.':'Residents / beds. Build a cottage for 3 beds or select one to add 2 upstairs.'}))
    clock.textContent=elapsed(sim.time)
    speedButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(speeds[i]===controls.speed)))
    if(starting){tip.hidden=true;return}
    if(lastLog!==sim.log[0]){
      lastLog=sim.log[0]
      if(lastLog)message(lastLog,true)
      bellToast=bellChanged&&sim.recalled
    }
    // Keep the drawing surface clear of routine journal updates. Explicit
    // placement errors and raid warnings still appear while editing.
    if(controls.placing&&routineToast)toastUntil=0
    if(bellToast&&(looking||sim.sheltered+sim.waitingForShelter===civilians()))toastUntil=0
    news.hidden=now>=toastUntil
    nav.classList.toggle('mh-survey',controls.placing==='wall'||controls.placing==='street'||!!controls.keepPlan)
    show(nav,controls.placing==='street'?streetBar():controls.keepPlan?keepBar(controls.keepPlan):controls.tower?`<span>Place tower · Click the gold line or a corner</span>${button('stop','Cancel',{icon:'close'})}`:controls.placing==='wall'?surveyBar():controls.placing?`<span>${controls.placing==='dock'?'Choose a riverbank for the dock':controls.placing==='square'?'Market square · Centre it on a crossing':controls.placing==='keep'?'Click to review a keep site':'Place '+projectName(controls.placing)+' on clear ground'}</span>
      ${canRotate(controls.placing)?button('rotate','Rotate ↻',{tip:'Rotate building (R)'}):''}
      ${button('stop','Cancel',{icon:'close'})}`:
      (Object.keys(pages) as Page[]).map((key,i)=>button(key,pages[key],{icon:pageIcons[key],active:key===page,tip:pages[key]+' · '+(i+1)})).join(''))
    status.hidden=controls.speed!==0 && !sim.recalled
    if(!status.hidden)show(status,(controls.speed===0?button('speed:1',sim.recalled?'▶':'Paused · Resume',{title:'Resume game'}):'')+
      (sim.recalled?shelterProgress()+(sim.phase==='peace'?button('recall','Resume work',{className:'mh-wide'}):'') : ''))
    const intel=sim.intel
    const rider=sim.people.find(p=>p.job==='guard'&&p.order==='scout'&&p.hp>0)
    const after=seenRaid<sim.completed&&sim.aftermath&&sim.time-sim.aftermath.at<90
    alert.classList.toggle('mr-quiet',sim.phase==='peace')
    alert.hidden=sim.phase==='peace'&&!intel&&!rider&&!after
    if(!alert.hidden){
      const visible=sim.enemies.filter(e=>e.hp>0&&controls.canSee(e))
      const count=visible.length
      const lane=sim.raidTarget==='fields'?(side<0?'East fields':'West fields'):'South lane'
      const company=!count?sim.phase==='raid'?'Raiders out of sight':lane:
        count+(count===1?' raider':' raiders')+(controls.fog?' in sight':'')
      const spoils=stocks.map(k=>{
        const n=visible.reduce((sum,e)=>sum+e.cargo[k],0)
        return n>0?Math.ceil(n)+' '+k:''
      }).filter(Boolean).join(', ')
      const when=sim.phase==='warning'?' · '+minutes(sim.nextRaid-sim.time):''
      const target=spoils?' · Carrying '+spoils:''
      const calls=sim.reinforcements
      const wards=calls.length?sim.wards:[]
      const reports=calls.map(r=>{
        const name=escapeText(wards.find(w=>w.id===r.wardId)?.name??'Ward')
        const guard=sim.people.find(p=>p.id===r.guardId)
        const report=r.held?'Request paused':!r.attackers?'Pressure easing':guard?
          guard.name+(r.arrived?' arrived':' en route'):'Needs help'
        const locate=button('support:'+r.companyId,'<span>'+name+'</span> · '+report,
          {icon:'pennant',className:'mh-support'+(!guard&&!r.held?' mh-short':''),tip:'Locate the threatened section. Manage reinforcements in Garrison → Companies.'})
        return '<div class="mh-call">'+locate+(r.held?button('resumeSupport:'+r.companyId,'Resume',
          {tip:'Let the captain request a guard again.'}):'')+'</div>'
      }).join('')
      const report=intel?button('report',`${intel.source==='scout'?'Scout':'Tower'} · ${intel.count} raiders · ${intel.intent}${when} ›`,{
        icon:intel.source==='scout'?'scout':'tower',active:page==='report',tip:'View the report (I). '+lane+'. '+(intel.detailed?'Inspect their targets and post guards.':'A returning scout identifies individual targets.')}):''
      if(sim.phase==='peace'&&!intel){
        const raid=sim.aftermath
        const home=sim.buildings.find(b=>b.kind==='cottage'&&sim.household(b).displaced)
        const resident=home&&sim.household(home).residents[0]
        const result=resident?escapeText(resident.name)+' displaced':raid?.ruinedFarms?raid.ruinedFarms+(raid.ruinedFarms===1?' farm idle':' farms idle'):
          raid?.damaged.length?raid.damaged.length+' damaged':raid?.sheltered+' sheltered'
        show(alert,rider?button('locate:'+rider.id,escapeText(rider.name)+' · '+condition(rider)+' ›',{icon:'horse',tip:'Locate the scout.'}):
          button('afterRaid','After the raid · '+result+' ›',{icon:'book',tip:'View the Chronicle and plan repairs.'})+
          button('dismissRaid','',{icon:'close',title:'Dismiss raid summary'}))
      }else if(sim.phase==='raid'){
        show(alert,button('threat',company+target,{icon:'danger',tip:'Locate visible raiders.'})+
          (intel?button('report','',{icon:'scout',title:'Review original orders (I)'}):'')+button('watch','Garrison')+reports)
      }else show(alert,(report||button('threat',company+when,{icon:'danger',tip:'Locate the approach.'}))+alarm())
    }
    briefing=page==='report'?scoutBriefing(sim,controls.selected,targetId,atCamp,!!controls.placing,{button,escape:escapeText,minutes,canSee:controls.canSee}):undefined
    sheet.hidden=!page
    const subject=anchor()
    const person=subject && 'job' in subject?subject:undefined
    anchorBounds=undefined
    if(subject&&'kind' in subject&&subject.kind==='square'){
      const size=footprint('square')
      anchorBounds=[-size.x,size.x].flatMap(x=>[-size.z,size.z].map(z=>({x:subject.x+x,z:subject.z+z})))
    }
    stoneEdges=undefined
    places={}
    const body=page==='report'?briefing!.body:page?{work:labor,build:construction,watch,journal,detail}[page]():''
    if(!places[looking])looking=''
    const docked=person&&(looking||reviewingStreet||sim.recalled||innerWidth<=660)
    const floating=!!subject && person?.job!=='guard' && !docked && (!('kind' in subject && subject.kind==='wall')||!!controls.wallPart&&!wallReview)
    sheet.classList.toggle('mh-anchor',floating)
    sheet.dataset.page=page??''
    sheet.classList.toggle('mh-profile',!!person)
    sheet.classList.toggle('mh-watch',page==='watch')
    sheet.classList.toggle('mh-command',page==='watch'&&commandPage)
    sheet.classList.toggle('mh-work',page==='work')
    if(!floating)sheet.style.transform=''
    if(page){
      const title=page==='report'?briefing!.title:subject?('kind' in subject?(subject.extension?'Palisade extension':subject.kind==='wall'&&subject.progress===1?wallName(controls.divider):lotName(subject)):subject.name):page==='detail'?controls.selected.length+' selected':pages[page]
      const follow=person?button('follow:'+person.id,'',{
        icon:'eye',active:controls.following===person.id,title:'Follow '+person.name,tip:'Follow this resident. Pan to stop.'
      }):''
      const health=person?`<span class="mh-health">${glyph('heart')}${Math.ceil(person.hp)}</span>`:''
      const back=returnSite&&person?button('site:'+returnSite.id,'‹',{title:'Back to '+lotName(returnSite).toLowerCase(),className:'mh-back'}):
        returnRoster && page==='detail'?button('back','‹',{title:'Back to garrison',className:'mh-back'}):''
      const icon=page==='report'?glyph(briefing!.icon):page==='detail'?'':glyph(pageIcons[page])
      show(sheet,`<div class="mh-title">${back}${icon}<h2>${person===sim.knight&&person?'✦ ':''}${title}</h2>${health}${follow}${button('close','',{icon:'close',title:'Close panel'})}</div>${body}`)
      position()
    }
  }
  function clearSelection(){
    looking=''
    reviewingStreet=false
    wallReview=undefined
    returnRoster=false
    returnSite=undefined
    controls.following=undefined
    controls.selected=[]
    controls.building=undefined
    controls.divider=undefined
    controls.wallPart=undefined
    selection=''
  }
  function boundsOf(at:Point,site?:Building){
    const size=site?footprint(site.kind,site.turns):{x:6,z:4}
    return [-1,1].flatMap(dx=>[-1,1].map(dz=>({x:at.x+dx*(size.x+1),z:at.z+dz*(size.z+1)})))
  }
  function showReportLocation(){
    if(!briefing)return
    const objective=briefing.plan?.target
    const at=briefing.camp??objective?.site??{x:0,z:-4}
    controls.focus(at.x,at.z)
    const bounds=boundsOf(at,objective?.site)
    if(objective?.crossing)bounds.push(objective.crossing)
    controls.frameWall?.(bounds,sheet.getBoundingClientRect())
  }
  function command(action:string){
    const [key,value,layer,part]=action.split(':')
    tip.hidden=true
    let reason: string|undefined
    let locateReport=false
    let streetBounds:Point[]|undefined
    if(action in pages && controls.placing==='wall')return
    if(action in pages) {
      controls.following=undefined
      controls.placing=undefined
      clearSelection()
      if(key==='watch')trainingPage=commandPage=false
      page=page===key?undefined:key as Page
    } else switch(key){
      case 'resumeSupport':reason=sim.holdReinforcements(value,false);break
      case 'support':{
        const call=sim.reinforcements.find(r=>r.companyId===value)
        if(call)controls.focus(call.at.x,call.at.z)
        break
      }
      case 'cmd':{
        const ids=controls.selected.slice()
        if(value!=='recall'){
          clearSelection()
          trainingPage=false
          commandPage=true
          page='watch'
        }
        reason=commands.run(value,layer,ids)
        if(value!=='toggle')sheet.scrollTop=0
        break
      }
      case 'start':controls.started=true;controls.speed=1;page=undefined;break
      case 'panel':looking='';reviewingStreet=false;panel=action;nominee=undefined;sheet.scrollTop=0;break
      case 'journey':{
        if(!places[value])break
        toastUntil=0
        reviewingStreet=false
        controls.following=undefined
        looking=looking===value?'':value
        if(!looking){
          const person=sim.people.find(p=>p.id===controls.selected[0])
          if(person)controls.focus(person.x,person.z)
        }
        break
      }
      case 'journalTab':journalView=value;sheet.scrollTop=0;break
      case 'back':
        clearSelection()
        page='watch'
        redrawAt=0
        update()
        sheet.querySelector('.mh-roster')?.scrollTo(0,rosterTop)
        return
      case 'fps':controls.monitor.toggle();break
      case 'resetFps':controls.monitor.reset();break
      case 'fog':controls.toggleFog();break
      case 'reviewVillage':reviewed=villageRepairs(sim);sheet.scrollTop=0;break
      case 'repairFocus':
        if(reviewed)reviewed.focus=reviewed.focus?.id===value?undefined:reviewed.sites.find(b=>b.id===value)
        break
      case 'backRepairs':reviewed=undefined;break
      case 'queueVillage':{
        if(!reviewed||filter!=='Repairs'||page!=='build')break
        reason=queueVillageRepairs(sim,reviewed)
        if(!reason){
          lastLog=sim.log[0]
          message(reviewed.sites.length+' village repairs queued.')
          reviewed=undefined
          filter='Queue'
          sheet.scrollTop=0
        }
        break
      }
      case 'repairs':clearSelection();page='build';filter='Repairs';sheet.scrollTop=0;break
      case 'filter':filter=value;sheet.scrollTop=0;break
      case 'buyHorse':reason=sim.buyHorse();break
      case 'settings':configuring=!configuring;book.scrollTop=0;break
      case 'benchmark':controls.preview(originalScenario);return
      case 'previous':if(controls.previous)controls.preview(controls.previous);return
      case 'skipTutorial':controls.preview({...scenario,tutorial:false});return
      case 'random':case 'replay':case 'load':
        if(controls.started && !window.confirm('Leave this run? Unsaved progress will be lost.'))return
        if(key==='load'){
          loadError=controls.load()??''
          if(loadError)message(loadError)
          break
        }
        if(key==='random')controls.random()
        else controls.replay()
        return
      case 'copySeed':{
        const url=new URL(scenarioQuery(scenario),location.href).href
        const fallback=()=>window.prompt('Copy replay link',url)
        if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>message('Replay link copied.'),fallback)
        else fallback()
        break
      }
      case 'save':message(controls.save());break
      case 'merchant':
        if(sim.merchant){clearSelection();controls.building='merchant';controls.focus(sim.merchant.x,sim.merchant.z)}
        break
      case 'offer':reason=sim.acceptOffer(Number(value));break
      case 'speed':controls.speed=Number(value);break
      case 'home':controls.focus(0,-5);break
      case 'close':
        if(page==='report')page=previousPage
        else {clearSelection();page=undefined}
        break
      case 'more':case 'less':reason=sim.assign(value as Job,key==='more'?1:-1);break
      case 'training':case 'roster':
        clearSelection()
        commandPage=false
        trainingPage=key==='training'
        page='watch'
        sheet.scrollTop=0
        sheet.querySelector('.mh-roster')?.scrollTo(0,0)
        break
      case 'sell':reason=sim.sell(value as Commodity);break
      case 'nominate':nominee=value;break
      case 'honour':
        if(nominee===value && controls.selected[0]===value) reason=sim.conferKnighthood(value)
        nominee=undefined
        break
      case 'specialise':reason=sim.specialise(controls.selected[0],value as Specialty);break
      case 'train':case 'reduce':reason=sim.allocate(value as Specialty,key==='train'?1:-1);break
      case 'enlist':reason=sim.allocate('guard',1);break
      case 'release':reason=sim.allocate('guard',-1);break
      case 'profile':{
        const person=sim.people.find(p=>p.id===value)
        if(person) {
          const origin=sim.buildings.find(b=>b.id===controls.building)
          clearSelection()
          controls.selected=[value]
          if(origin){
            returnSite=origin
            selection='|'+value
            panel=''
          }
          controls.focus(person.x,person.z)
        }
        break
      }
      case 'job':
        reason=sim.setJob(controls.selected[0],value as Job)
        if(!reason)panel=''
        break
      case 'renameCastle':
        if(!sim.castle)break
        naming=true
        charterError.textContent=''
        castleName.value=sim.castle.name
        updateCharter()
        castleName.focus()
        castleName.select()
        break
      case 'dismissCharter':finishCharter('');break
      case 'confirmKeep':{
        const plan=controls.keepPlan
        if(!plan)break
        reason=sim.build('keep',plan.replace?undefined:plan.site)
        if(!reason)controls.placing=undefined
        break
      }
      case 'moveKeep':controls.keepPlan=undefined;break
      case 'rebuild':{
        const hall=sim.buildings.find(b=>b.kind==='hall')
        if(!hall)break
        clearSelection()
        controls.placing='keep'
        controls.keepPlan={site:{x:hall.x,z:hall.z},replace:true}
        controls.focus(hall.x,hall.z)
        page=undefined
        break
      }
      case 'walkStreets':{
        const person=sim.people.find(p=>p.id===controls.selected[0])
        const pin=places[looking]
        if(!person||!pin?.trace)break
        streetWalk={person,site:returnSite,pin}
        clearSelection()
        controls.placing='street'
        page=undefined
        if(sim.streets.lines.length)controls.street.reset(true)
        streetBounds=pin.trace
        break
      }
      case 'streets':
        clearSelection()
        controls.following=undefined
        controls.placing='street'
        page=undefined
        break
      case 'surface':controls.street.surface(value==='cobbles');break
      case 'streetPick':controls.street.reset(true);break
      case 'streetNew':controls.street.reset();break
      case 'streetRemove':controls.street.remove();break
      case 'streetUndo':controls.street.undo();break
      case 'streetConfirm':reason=controls.street.confirm();break
      case 'build':{
        const kind=value as ProjectKind
        if(kind==='gatehouse'){
          reason=sim.build(kind)
          if(!reason){const site=sim.buildings.find(b=>b.kind===kind)!;controls.focus(site.x,site.z)}
        } else {
          clearSelection()
          controls.placing=kind
          if(kind==='wall')controls.focus(0,controls.survey.rims.length?-12:-6)
          if(kind==='dock'){
            const bank=sim.nextSite(kind)
            if(bank)controls.focus(bank.x,bank.z)
          }
          page=undefined
        }
        break
      }
      case 'extend':{
        reason=sim.extensionLock()
        if(reason)break
        const fromMap=!!controls.building
        clearSelection()
        controls.placing='wall'
        controls.survey.reset(true)
        if(value?.startsWith('edge-')){
          reason=controls.survey.suggest(Number(value.slice(5)))
          if(!reason)controls.frameExtension?.()
        }
        if(!fromMap){
          const p=controls.survey.base!.points
          controls.focus(p.reduce((sum,q)=>sum+q.x,0)/p.length,p.reduce((sum,q)=>sum+q.z,0)/p.length)
        }
        page=undefined
        break
      }
      case 'dismissReview':pendingReview=false;break
      case 'divider':{
        const wall=palisade(),d=wall?.dividers?.[Number(value)]
        if(!wall||!d)break
        pendingReview=false
        clearSelection()
        controls.building=wall.id
        controls.divider=Number(value)
        const centre=d.gates[0]??d.points[0]
        controls.focus(centre.x,centre.z)
        break
      }
      case 'upgrade':
        if(!controls.wallPart)break
        if(value==='tower'){
          controls.placing='wall'
          controls.tower={index:controls.divider,part:controls.wallPart}
          clearSelection()
          page=undefined
        }else if(value==='stone')reason=sim.upgradeWall(controls.divider,controls.wallPart,value)
        break
      case 'wardDamage':case 'section':{
        if(key==='wardDamage'){
          clearSelection()
          controls.building=palisade()?.id
          controls.divider=layer?Number(layer):undefined
        }
        const wall=palisade()
        const target=wall&&wallParts(wall).find(p=>p.index===controls.divider&&p.part===value)
        if(target){
          controls.wallPart=value
          controls.focus(target.at.x,target.at.z)
        }
        break
      }
      case 'showWall':controls.divider=undefined;controls.wallPart=undefined;break
      case 'wallOverview':controls.wallPart=undefined;break
      case 'wallQueue':clearSelection();filter='Queue';page='build';sheet.scrollTop=0;break
      case 'cancelWallReview':wallReview=undefined;break
      case 'reviewStone':wallReview='stone';break
      case 'stoneAll':
        if(wallReview!=='stone')break
        reason=sim.upgradePerimeter(controls.divider)
        if(!reason){
          message('Stone parapets queued · '+wallName(controls.divider))
          wallReview=undefined
        }
        break
      case 'reviewRemoval':wallReview='remove';break
      case 'removeDivider':
        if(wallReview!=='remove'||controls.divider===undefined)break
        reason=sim.removeDivider(controls.divider)
        if(!reason){wallReview=undefined;controls.divider=undefined;controls.wallPart=undefined}
        break
      case 'riverPlan':
      case 'cliffPlan':{
        if(key==='riverPlan')controls.survey.riverPlan()
        else controls.survey.cliffPlan()
        const pts=controls.survey.draft.points
        const centre=(values:number[])=>(Math.min(...values)+Math.max(...values))/2
        if(pts.length)controls.focus(centre(pts.map(p=>p.x)),centre(pts.map(p=>p.z)))
        break
      }
      case 'yardPlan':controls.survey.yard();break
      case 'undoStake':controls.survey.undo();break
      case 'extraGate':controls.survey.toggleGates();break
      case 'closeLoop':controls.survey.close();break
      case 'commission':
        reason=controls.survey.confirm()
        if(!reason)controls.placing=undefined
        break
      case 'rotate':controls.rotate();break
      case 'stop':
        page=controls.tower?undefined:'build'
        controls.placing=undefined
        if(streetWalk&&sim.people.includes(streetWalk.person)){
          const {person,site}=streetWalk
          selection='|'+person.id
          controls.selected=[person.id]
          returnSite=site
          page='detail'
          panel='panel:journeys'
          reviewingStreet=true
          streetBounds=[person,...streetWalk.pin.trace??[]]
        }
        break
      case 'storey':reason=sim.raiseStorey(value);break
      case 'cancel':{
        const upstairs=sim.queue.some(b=>b.id===value&&b.upperWork!==undefined)
        reason=sim.cancel(value)
        if(!reason&&!upstairs&&controls.building===value){clearSelection();page='build'}
        break
      }
      case 'site':{
        const b=sim.buildings.find(b=>b.id===value)
        if(b){
          clearSelection()
          if(b.masonry){
            controls.building=palisade()?.id
            controls.divider=b.masonry.index
            controls.wallPart=b.masonry.part
            controls.focus(b.masonry.at.x,b.masonry.at.z)
            break
          }
          controls.building=value
          if(layer!=='perimeter'){
            controls.divider=b.repairDivider
            controls.wallPart=b.repairPart
          }
          const at=wallParts(b).find(p=>p.index===controls.divider&&p.part===controls.wallPart)?.at??b
          controls.focus(at.x,at.z)
        }
        break
      }
      case 'repair':reason=sim.repair(value,layer?Number(layer):undefined,part||undefined);break
      case 'roll':reportOpen=!reportOpen;break
      case 'shelters':
        clearSelection()
        page='journal'
        journalView='shelters'
        sheet.scrollTop=0
        break
      case 'refuge':{
        const r=sim.refuges[Number(value)]
        if(r){clearSelection();controls.focus(r.at.x,r.at.z);page=undefined}
        break
      }
      case 'reinforceGate':reason=sim.reinforceGate();break
      case 'recall':reason=sim.recall();break
      case 'afterRaid':
        seenRaid=sim.completed
        clearSelection()
        page='journal'
        journalView='log'
        sheet.scrollTop=0
        break
      case 'dismissRaid':seenRaid=sim.completed;break
      case 'report':case 'reportCamp':case 'reportHome':case 'reportSite':{
        if(page==='report'&&key==='report'){
          page=previousPage
          break
        }
        if(!sim.intel&&!sim.camp){message('Select a guard and choose Scout to learn their plans.');break}
        if(page!=='report'){
          targetId=undefined
          previousPage=page
          sheet.scrollTop=0
        }
        if(key==='reportSite')targetId=value
        atCamp=key==='reportCamp'||(key==='report'&&!!sim.camp&&sim.phase==='peace'&&!sim.scoutReport)
        page='report'
        locateReport=!controls.placing||key!=='report'
        break
      }
      case 'inspectObjective':{
        const plan=briefing?.plan
        if(!plan||controls.placing)break
        const {entry,house,target}=plan
        if(entry&&!house)command('wardDamage:'+entry.part+':'+(entry.index??''))
        else command('site:'+(house??target.site).id)
        return
      }
      case 'postPatrol':{
        const plan=briefing?.plan
        if(!plan||controls.placing)break
        reason=postPatrol(sim,plan,controls.selected)
        if(!reason)message(plan.posts.map(p=>p.guard.name).join(', ')+' → '+(plan.house?'Gatehouse':plan.entry?.name??plan.title))
        break
      }
      case 'threat':{
        const visible=sim.enemies.filter(e=>e.hp>0&&controls.canSee(e))
        const target=visible.find(e=>stocks.some(k=>e.cargo[k]>0))??visible[0]??sim.camp??
          (sim.raidTarget==='fields'?{x:-30*side,z:11}:{x:0,z:30})
        controls.focus(target.x,target.z)
        page=controls.selected.length||controls.building?'detail':undefined
        break
      }
      case 'muster':case 'unit':{
        clearSelection()
        const group=guards().filter(p=>key==='muster'||p.id===value)
        controls.selected=group.map(p=>p.id)
        rosterTop=sheet.querySelector('.mh-roster')?.scrollTop??0
        returnRoster=true
        nominee=undefined
        panel=key==='unit'&&trainingPage?'panel:training':''
        selection=['',...controls.selected].join('|')
        if(key==='unit'&&group.length)controls.focus(group[0].x,group[0].z)
        page=group.length?'detail':'watch'
        sheet.scrollTop=0
        break
      }
      case 'follow':looking='';reviewingStreet=false;controls.following=controls.following===value?undefined:value;break
      case 'locate':{
        const rider=guards().find(p=>p.id===value)
        if(rider) controls.focus(rider.x,rider.z)
        break
      }
      case 'order':reason=sim.order(guards().filter(p=>controls.selected.includes(p.id)).map(p=>p.id),value as Order);break
    }
    if(reason)message(reason)
    if(action in pages || key==='profile' || key==='site') sheet.scrollTop=0
    redrawAt=0
    update()
    if(streetBounds)controls.frameWall?.(streetBounds,(reviewingStreet?sheet:nav).getBoundingClientRect())
    const pin=places[looking]
    if(key==='journey'&&pin){
      const {at,site,trace}=pin
      controls.focus(at.x,at.z)
      controls.frameWall?.(trace&&!pin.traffic?trace:boundsOf(at,site),sheet.getBoundingClientRect())
    }
    if(locateReport)showReportLocation()
    if((key==='reviewVillage'||key==='repairFocus')&&reviewed?.sites.length){
      const site=reviewed.focus
      if(site)controls.focus(site.x,site.z)
      controls.frameWall?.((site?[site]:reviewed.sites).flatMap(b=>boundsOf(b,b)),sheet.getBoundingClientRect())
    }
    if(key==='reviewStone'||key==='reviewRemoval'){
      const wall=palisade()
      const line=wall&&(controls.divider===undefined?baseYard(wall):wall.dividers?.[controls.divider])
      if(line)controls.frameWall?.(line.points,sheet.getBoundingClientRect())
    }
  }
  function describe(event:Event){
    const target=(event.target as Element).closest<HTMLElement>('[data-tip]')
    if(event.type==='focusin' && !target?.matches(':focus-visible'))return
    tip.hidden=!target
    if(!target)return
    tip.textContent=target.dataset.tip!
    const card=sheet.getBoundingClientRect(),side=card.right+8
    // Keep the household and its highlighted route visible while reading costs.
    const household=sheet.contains(target)&&sheet.querySelector('.mh-residents')
    const row=household?card:target.getBoundingClientRect()
    const fits=!household&&sheet.contains(target)&&side+tip.offsetWidth<innerWidth
    const y=fits?row.top:row.top>tip.offsetHeight+10?row.top-tip.offsetHeight-6:row.bottom+6
    tip.style.left=(fits?side:Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,row.left)))+'px'
    tip.style.top=Math.max(4,Math.min(innerHeight-tip.offsetHeight-4,y))+'px'
  }
  for(const surface of [sheet,stores,alert,nav,status]){
    surface.addEventListener('pointerover',describe)
    surface.addEventListener('focusin',describe)
    surface.addEventListener('pointerleave',()=>{tip.hidden=true})
    surface.addEventListener('focusout',()=>{tip.hidden=true})
  }
  sheet.addEventListener('scroll',()=>{tip.hidden=true},true)
  // Dismiss before the map processes a selection, without swallowing that click.
  window.addEventListener('pointerdown',event=>{
    if(event.button!==0 || !page || page==='detail')return
    const target=event.target as Node
    if(hud.contains(target))return
    page=page==='report'?previousPage:undefined
    tip.hidden=true
    redrawAt=0
    update()
  },true)
  hud.addEventListener('pointerdown',()=>{held=true})
  window.addEventListener('pointerup',()=>{held=false})
  window.addEventListener('pointercancel',()=>{held=false})
  sheet.addEventListener('input',event=>{
    if(event.target instanceof HTMLInputElement&&event.target.classList.contains('mc-name'))commands.draft=event.target.value
  })
  hud.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('button[data-action]')
    if(button)command(button.dataset.action!)
  })
  window.addEventListener('keydown',event=>{
    if(event.isComposing)return
    if(event.key==='Escape'&&page==='watch'&&commandPage&&commands.editing){
      event.stopImmediatePropagation()
      command('cmd:cancel')
      return
    }
    if(event.target instanceof HTMLInputElement){
      if(event.key==='Enter'&&event.target.classList.contains('mc-name'))command('cmd:save')
      return
    }
    if(event.key==='Escape'){
      configuring=false
      if(page==='report'||reviewed){
        event.stopImmediatePropagation()
        command(page==='report'?'close':'backRepairs')
        return
      }
      if(streetWalk&&controls.placing==='street'){
        event.stopImmediatePropagation()
        command('stop')
        return
      }
      if(page==='detail' && wallReview){
        event.stopImmediatePropagation()
        command('cancelWallReview')
        return
      }
      if(page==='detail' && returnSite){
        event.stopImmediatePropagation()
        command('site:'+returnSite.id)
        return
      }
      if(page==='detail' && returnRoster){
        command('back')
        return
      }
      controls.placing=undefined
      page=undefined
      redrawAt=0
    }
    if(controls.started&&!event.repeat&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.code==='KeyI'){
      event.preventDefault()
      command('report')
      return
    }
    if(controls.placing==='street' && !event.repeat){
      if(event.key==='Backspace'||((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z')){
        event.preventDefault()
        command('streetUndo')
      }
      if(event.key==='Enter'&&!controls.street.removing){event.preventDefault();command('streetConfirm')}
      return
    }
    if(controls.placing==='wall' && !event.repeat){
      if(controls.tower)return
      if(event.key==='Backspace'||((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='z')){
        event.preventDefault()
        command('undoStake')
      }
      if(event.key==='Enter'&&!controls.survey.base&&!controls.survey.draft.closed){event.preventDefault();command('closeLoop')}
      return
    }
    if(!controls.started||event.repeat||event.ctrlKey||event.metaKey||event.altKey)return
    if(page==='watch'&&commandPage&&commands.editing)return
    if(event.key===',' && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)){
      event.preventDefault()
      if(!guards().length){message('No guards to select.');return}
      controls.placing=undefined
      command('muster')
      return
    }
    if(event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement)return
    if(!controls.placing){
      const shortcut=event.code==='KeyC'?commands.shortcut(controls.selected,page==='watch'&&commandPage,event.shiftKey):
        event.code==='KeyR'&&!event.shiftKey?commands.returnShortcut(controls.selected):undefined
      if(shortcut){event.preventDefault();command(shortcut);return}
    }
    if(event.shiftKey&&/^Digit[1-9]$/.test(event.code)&&!controls.placing){
      const c=sim.companies[Number(event.code.slice(-1))-1]
      if(c){event.preventDefault();command('cmd:select:'+c.id)}
      return
    }
    const key=(Object.keys(pages) as Page[])[Number(event.key)-1]
    if(key)command(key)
  })
  update()
  return {update,message,position,
    get journey(){return controls.placing==='street'?streetWalk?.pin:page==='detail'?places[looking]:undefined},
    openCamp:()=>command('reportCamp'),
    get briefing(){return briefing},
    get repairs(){return reviewed},
    get ward(){return page==='watch'&&commandPage?commands.highlight:undefined},
    get stoneEdges(){return stoneEdges},
    get removing(){return wallReview==='remove'}}
}
