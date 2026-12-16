import { glyph, type HudIcon } from './camp-hud-icons.ts'
import { horseCost, horseFeed, qualification, saleLots, type Commodity, wages, type Specialty, rank, projects, type Point, type Manor, type Job, type Order, type ProjectKind, type Building, type Person } from './manor-sim.ts'
import { scenarioQuery, estates, landscapes, threats, stages, difficulties, makeScenario, originalScenario, type Scenario } from './manor-scenario.ts'
import './manor.css'

type Controls = {
  canSee: (p:Point) => boolean
  fog: boolean
  toggleFog: () => void
  speed: number
  started: boolean
  selected: string[]
  building?: string
  placing?: ProjectKind
  screen: (p:Point,lift?:number) => {x:number,y:number}
  focus: (x: number, z: number) => void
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
const orders = {scout:'Scouting',attack:'Attacking',assist:'Assisting',village:'Village', fields:'Fields', gate:'Gate', shelter:'Hold yard', move:'On station'}
const specialistRoles = ['archer','arms','mounted'] as const
const benefits={archer:'Ranged attacks',arms:'Stronger melee',mounted:'Faster travel',guard:'Regular duty'}
const roles = {guard:'Guard',archer:'Archer',arms:'Man-at-arms',mounted:'Mounted guard'}
const signed=(value:number)=>(value>0?'+':'')+value.toFixed(1)
const proficiency=(p:Person,role:typeof specialistRoles[number])=>Math.floor(p.practice[role]*100+1e-6)
const projectIcons = {wood:'rails',keep:'tower',yard:'crest',range:'post',stable:'house',dock:'water',cottage:'house',farm:'grain',market:'stores',watch:'eye',wall:'fence',mill:'sun',quarry:'stone',gatehouse:'tower'} as const
const pages = {build:'Build', work:'Work', watch:'Garrison', journal:'Journal'}
const pageIcons = {build:'hammer', work:'people', watch:'crest', journal:'stores'} as const
type Page = keyof typeof pages
const minutes = (seconds:number) => {
  const n = Math.max(0, Math.ceil(seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
function button(action:string, label:string, options:{icon?:HudIcon, title?:string, active?:boolean, disabled?:boolean, className?:string, tip?:string}={}) {
  const {icon, title, active, disabled, className, tip} = options
  return `<button type="button" data-action="${action}" class="${className??''}" ${title?`title="${title}" aria-label="${title}"`:''}
    ${tip?`data-tip="${tip}" aria-description="${tip}"`:''}
    ${disabled?'disabled':''} ${active===undefined?'':`aria-pressed="${active}"`}>${icon?glyph(icon):''}${label}</button>`
}
const projectName = (kind: string) => kind==='hall'?'Manor hall':kind==='store'?'Storehouse':kind==='wood'?'Timber yard':projects[kind as ProjectKind].name
const meter = (value:number) => `<progress value="${value}" max="100"></progress>`
const help = 'WASD or middle-drag to pan · Scroll to zoom · Drag to select · Right-click to move guards · P to pause · Q/E to turn'
const progress = (b:Building) => Math.floor(b.repairing?b.hp:b.progress*100)

export function createHud(sim:Manor, controls:Controls) {
  const hud = document.createElement('div')
  hud.className = 'manor-hud'
  hud.innerHTML = `
    <header>
      ${button('home', '<span>The Manor</span>', {icon:'crest', title:'Return to the manor hall',className:'mh-home'})}
      <div class="mh-stocks"></div>
      <div class="mh-time" title="Time remaining in this season"></div>
    </header>
    <div class="mh-status" aria-live="polite"></div>
    <div class="mh-alert" aria-live="polite"></div>
    <div class="mh-news" role="status"></div>
    <div class="mh-tip" hidden role="tooltip"></div>
    <aside class="mh-sheet" hidden></aside>
    <nav aria-label="Manor commands"></nav>
    <section class="mh-book"></section>`
  document.getElementById('app')!.append(hud)
  const find = (selector:string) => hud.querySelector<HTMLElement>(selector)!
  const sheet=find('aside'), book=find('section'), nav=find('nav'), news=find('.mh-news')
  const status=find('.mh-status'), alert=find('.mh-alert'), time=find('.mh-time'), stores=find('.mh-stocks')
  const tip=find('.mh-tip')
  const speeds=[0,1,2,4]
  time.innerHTML='<span title="Time remaining"></span>'+speeds.map(n=>button('speed:'+n,n?n+'×':'Ⅱ',{title:n?'Speed '+n+'×':'Pause'})).join('')
  const clock=time.querySelector('span')!
  const speedButtons=time.querySelectorAll('button')
  let page: Page|'detail'|undefined
  let selection='', lastLog=sim.log[0], toastUntil=0, redrawAt=0, lastState=''
  let nominee:string|undefined
  let held=false, trainingPage=false
  let filter='All'
  function message(text:string){
    news.textContent=text
    toastUntil=performance.now()+4700
    news.hidden=false
  }
  // Keep focus and scroll position while live counts change.
  const previous = new WeakMap<HTMLElement, string>()
  function show(node:HTMLElement,html:string) {
    if (previous.get(node)===html) return
    const active=node.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.action : undefined
    const guideOpen=node.querySelector('.mh-guide[open]')
    const scroll=node.scrollTop
    const rosterScroll=node.querySelector('.mh-roster')?.scrollTop
    node.innerHTML=html
    if(guideOpen)node.querySelector('.mh-guide')?.setAttribute('open','')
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
    const rows=trades.map(job=>{
      const lock=!caps[job] ? job==='wood'?'Needs a timber yard':job==='fish'?'Needs a dock':job==='stone'?'Needs a quarry':'Needs a farm'
        : jobs[job]>=caps[job]?'All positions filled':!jobs.idle?'Release a worker with − to reassign them.':undefined
      return `<div class="mh-row"><span>${names[job]}${!caps[job]?'<small>'+lock+'</small>':''}</span>
        ${button('less:'+job,'−',{disabled:!jobs[job],title:'Release one of the '+names[job].toLowerCase()})}
        <b>${jobs[job]}<small> / ${caps[job]}</small></b>
        ${button('more:'+job,'+',{disabled:!!lock,tip:lock,title:'Add one of the '+names[job].toLowerCase()})}</div>`
    }).join('')
    return `${housingAlert()}<p>${jobs.idle} available · ${jobs.guard} on watch</p>${rows}
      <p>Net change per minute</p><div class="mh-rates">${stocks.map(k=>`<span class="${rates[k]<0?'mh-short':''}">${glyph(icons[k])} ${k} ${signed(rates[k])}</span>`).join('')}</div>
      ${sim.fodder?`<p>Includes ${sim.fodder.toFixed(1)} food/min for horses.</p>`:''}`
  }
  function construction(){
    const queue=sim.queue.map((b,i)=>{
      const name=(b.repairing?'Repair ':'')+projectName(b.kind)
      const detail=i?'Waiting':sim.recalled?'Suspended':!sim.jobs.build?'Needs builders':
        !sim.buildersOnSite?'On the way':'Building'
      return `<div class="mh-task">${button('site:'+b.id,`<span>${name}</span><small>${detail}</small>`)}
        ${i?button('cancel:'+b.id,'',{icon:'close',title:'Cancel '+name+' and refund cost'}):`<b>${progress(b)}%</b>${meter(progress(b))}`}</div>`
    }).join('')
    const damaged=sim.buildings.filter(b=>b.hp<100 && b.progress>=1 && !b.repairing)
    const priority=(b:Building)=>b.kind==='cottage'&&sim.household(b).displaced?0:!scenario.original&&b.kind==='farm'&&b.hp<=55?1:2
    const repairs=damaged.sort((a,b)=>priority(a)-priority(b)||a.hp-b.hp).map(b=>{
      const home=b.kind==='cottage'?sim.household(b):undefined
      const effect=home?.displaced?home.residents.length+' displaced'+(home.grace>0?' · may leave in '+minutes(home.grace):''):
        !scenario.original&&b.kind==='farm'&&b.hp<=55?'No harvest':''
      return button('repair:'+b.id,`Repair ${projectName(b.kind)} · ${Math.floor(b.hp)}% · ${sim.repairCost(b.id)} timber`+
        (effect?'<small>'+effect+'</small>':''),{icon:'hammer',className:'mh-repair mh-damage'})
    }).join('')
    const defence:ProjectKind[]=['wall','gatehouse','keep','range','yard','stable','watch']
    const tabs=['All','Village','Defence']
    if(repairs||sim.queue.some(b=>b.repairing))tabs.push('Repairs')
    if(!tabs.includes(filter))filter='All'
    const browse='<div class="mh-actions mh-filter">'+tabs.map(tab=>button('filter:'+tab,tab,{active:tab===filter})).join('')+'</div>'
    if(filter==='Repairs')return browse+queue+repairs
    const cards=(Object.keys(projects) as ProjectKind[]).filter(kind=>kind!=='wood'||!sim.buildings.some(b=>b.kind==='wood')).filter(kind=>kind!=='keep'||sim.secondSeason)
      .filter(kind=>filter==='All'||defence.includes(kind)===(filter==='Defence')).map(kind=>{
      const project=projects[kind], lock=sim.lock(kind)
      const cost=stocks.filter(k=>project[k]).map(k=>`<span aria-label="${project[k]} ${k}" class="${project[k]>sim.resources[k]?'mh-short':''}">${glyph(icons[k])}${project[k]}</span>`).join('')
      const label=kind==='gatehouse'?'Gatehouse':kind==='range'?'Archery range':project.name
      return button('build:'+kind,`<strong>${label}</strong>
        <span class="mh-cost">${cost}</span>`,{icon:projectIcons[kind],className:'mh-project',disabled:!!lock,
          tip:project.description+(lock?' '+lock:'')})
    }).join('')
    return browse+queue+(filter==='All'?repairs:'')+`<div class="mh-projects">${cards}</div>`
  }
  function condition(person:Person){
    if(person.hp<=0 || person.woundedUntil>sim.time)
      return 'Wounded'+(person.woundedUntil>sim.time?' · '+minutes(person.woundedUntil-sim.time):'')
    if(person.job==='guard' && person.order==='scout')return person.returning?'Returning':'Scouting'
    if(person.shakenUntil>sim.time)return 'Resting · '+minutes(person.shakenUntil-sim.time)
    return person.sheltered?'Sheltered':person.trainingNow?'Training':person.job==='guard'?orders[person.order]:jobs[person.job]
  }
  const guards=()=>sim.people.filter(p=>p.job==='guard')
  function losses(stock=sim.losses){
    const list=stocks.filter(k=>stock[k]>0).map(k=>Math.ceil(stock[k])+' '+k)
    return list.length?list.join(', ')+' taken':'No supplies lost'
  }
  const alarm=()=>button('recall',sim.phase==='raid'?sim.sheltered+' sheltered':sim.recalled?'All clear':'Call everyone in',{disabled:sim.phase==='raid'})
  function ordersFor(ids:string[]){
    const group=guards().filter(p=>ids.includes(p.id))
    const tips={
      village:'Patrol the village. Right-click a moving raider to pursue, or a person to assist.',
      gate:'Guard the gate. Right-click open ground for a custom post.',
      fields:'Patrol the farms. Right-click a moving raider to pursue.',
      shelter:'Protect people and supplies inside the enclosure. Trained archers use the walls.',
    }
    const posts=(['village','fields','gate','shelter'] as const).map(o=>button('order:'+o,orders[o],{
      tip:tips[o], disabled:!group.length, active:!!group.length&&group.every(p=>p.order===o)
    })).join('')
    return `<div class="mh-actions mh-orders">${posts}</div>`
  }
  function scout(ids:string[]){
    const lock=sim.scoutLock(ids)
    return button('order:scout','Scout',{icon:'eye',disabled:!!lock,
      tip:lock??'Send one selected guard to find the camp and report its size.'})
  }
  function scoutStatus(ids:string[]){
    const rider=guards().find(p=>p.order==='scout' && p.hp>0)
    if(rider){
      const action=rider.returning?'returning':'riding out'
      return button('locate:'+rider.id,rider.name+' · '+action+(controls.speed===0?' · paused':''),{
        icon:'eye',className:'mh-scout',tip:'Centre the map on '+rider.name+'.'})
    }
    const reason=sim.scoutLock(ids)
    return reason?'<p class="mh-scout">'+reason+'</p>':''
  }
  function roleName(p:Person){
    return p.specialty!=='guard' && p.practice[p.specialty]<qualification ? roles[p.specialty]+' in training' : roles[p.specialty]
  }
  function practiceStatus(p:Person){
    const status=sim.practiceStatus(p)
    return controls.speed===0 && status!=='Mastered'?'Game paused':status
  }
  function practiceRow(p:Person,role:typeof specialistRoles[number]){
    const progress=proficiency(p,role)
    return `<div class="mh-skill"><span>${role==='archer'?'Archery':role==='mounted'?'Riding':'Arms'}</span>${meter(progress)}<small>${progress}%</small></div>`
  }
  function specialties(p:Person){
    const skills=specialistRoles.filter(role=>p.practice[role]>0 || p.specialty===role)
      .map(role=>practiceRow(p,role)).join('')
    if(p.job!=='guard')return skills
    const choices=(['guard',...specialistRoles] as const).map(role=>{
      const lock=sim.specialtyLock(p.id,role)
      const effect=sim.rates.gold+sim.wage(p)-wages[role]
      return button('specialise:'+role, roles[role],{active:p.specialty===role,disabled:!!lock,
        tip:lock??`${benefits[role]} · ${wages[role]} gold/min · Net ${signed(effect)}/min after assignment.`})
    }).join('')
    const horse=sim.horses.find(h=>h.riderId===p.id)
    return `<div class="mh-actions mh-roles">${choices}</div>${skills}
      ${p.specialty==='guard'?'':'<p>'+practiceStatus(p)+' · '+benefits[p.specialty]+'</p>'}
      ${horse?`<p>${p.mounted?'Riding':'Assigned horse'} · ${horse.name}</p>`:''}`
  }
  function training(company:Person[]){
    const rows=specialistRoles.map(role=>{
      const enrolled=company.filter(p=>p.specialty===role)
      const less=sim.allocationLock(role,-1), more=sim.allocationLock(role,1)
      const name=role==='archer'?'Archers':role==='mounted'?'Mounted guards':'Men-at-arms'
      return `<div class="mh-row"><span>${name}<small>${benefits[role]} · ${wages[role]} gold/min</small></span>
        ${button('reduce:'+role,'−',{disabled:!!less,title:'Remove one from '+name,tip:less??'Return a specialist to regular guard duty.'})}
        <b>${enrolled.length}</b>
        ${button('train:'+role,'+',{disabled:!!more,title:'Add one to '+name,tip:more??'Assign a guard. Net '+signed(sim.rates.gold+wages.guard-wages[role])+' gold/min.'})}</div>`
    }).join('')
    const stable=sim.buildings.find(b=>b.kind==='stable' && b.progress===1)
    const regular=company.filter(p=>p.specialty==='guard').length
    return `<div class="mh-roster mh-training">
      <p>${regular} regular guards · ${wages.guard} gold/min each</p>${rows}
      ${stable?button('site:'+stable.id,`Stable · ${sim.horses.filter(h=>!h.riderId).length} free of ${sim.horses.length} horses`,{className:'mh-repair',tip:'View horses and purchase another.'}):''}
      <p>${sim.phase!=='peace'||sim.recalled?'Training suspended during alerts.':'+ assigns a guard. − returns one to regular duty. Each 30s turn adds 20%. The first qualifies them. One guard stays on duty.'}</p>
      ${company.map(p=>button('profile:'+p.id,
        `<strong>${p.name}<small>${roles[p.specialty]}</small></strong><span>${p.specialty==='guard'?condition(p):practiceStatus(p)}</span>`+
        (p.specialty==='guard'?'':`<small>${proficiency(p,p.specialty)}%</small>${meter(proficiency(p,p.specialty))}`),
        {className:'mh-trainee',tip:'Open '+p.name+'’s profile to assign a role.'})).join('')}</div>`
  }
  function watch(){
    const company=guards()
    const selected=company.filter(p=>controls.selected.includes(p.id))
    const ids=selected.map(p=>p.id)
    const hire=sim.hireLock
    const standDown=sim.allocationLock('guard',-1)
    const roster=company.map(p=>{
      const active=controls.selected.includes(p.id)
      const role=roleName(p)
      return button('unit:'+p.id,`<strong>${sim.knight===p?'✦ ':''}${p.name}<small>${roles[p.specialty]}</small></strong><span>${condition(p)}</span><span>${Math.ceil(p.hp)}</span><span>${Math.floor(p.xp)}</span>`,
        {className:'mh-unit',active,tip:`${role} · Age ${p.age} · ${p.permanent?'Household guard':'Previously '+jobs[p.previousJob]}`})
    }).join('')
    const header=`<div class="mh-pay">
      <span>${glyph('gold')} Pay/min <b>${sim.payroll.toFixed(1)}</b></span>
      <span>Net <b>${signed(sim.rates.gold)}</b></span>
      <span>After hire <b>${hire?'—':signed(sim.hireForecast)}</b></span>
    </div><div class="mh-watch-actions">
      <div class="mh-actions">${button('enlist','Hire guard',{disabled:!!hire,tip:'Move an available resident or the least experienced worker onto the watch. First enlistment costs 5 gold and 4 food. Rates in gold per minute.'+(hire?' '+hire:'')})}
        ${button('release','Stand down',{disabled:!!standDown,tip:standDown??'Send a temporary guard back to their previous job. The three household guards stay in service.'})}</div>
      <div class="mh-actions">${button('roster','Roster',{active:!trainingPage})}
        ${button('training','Training',{active:trainingPage})}</div></div>`
    if(trainingPage)return header+training(company)
    return header+`<div class="mh-duty">
      <div class="mh-actions">${button('muster','Select all')}${alarm()}${scout(ids)}</div>
      ${ordersFor(ids)}${scoutStatus(ids)}
      <div class="mh-unit mh-columns"><span>${company.length}/${sim.guardLimit} guards</span><span>Duty</span><span>HP</span><span>XP</span></div>
      </div><div class="mh-roster">${roster}</div>`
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
  function profile(p:Person){
    const history=p.jobsHeld.filter(job=>job!=='idle')
    const experience=history.map(job=>{
      const value=Math.floor(p.experience[job])
      return `<div class="mh-skill"><span>${jobs[job]}</span>${meter(value)}<small>${value} XP</small></div>`
    }).join('')
    const caption=p.job==='guard'?condition(p):p.sheltered||p.shakenUntil>sim.time?condition(p):''
    const duties=p.job==='guard'?`${ordersFor([p.id])}<div class="mh-actions">${scout([p.id])}</div>${scoutStatus([p.id])}`:''
    const switches=p.permanent?'':(['guard',...trades,'idle'] as Job[]).map(job=>{
      const lock=sim.jobLock(p.id,job)
      const label=job==='idle'?'Release':jobs[job]
      return button('job:'+job,label,{active:p.job===job,disabled:p.job===job||!!lock,
        tip:lock??(job==='guard'?'First enlistment costs 5 gold and 4 food.':'Assign '+p.name+' to '+label.toLowerCase()+' duties.')})
    }).join('')
    const role=p.job==='guard'?' · '+roleName(p)+' · '+sim.wage(p)+' gold/min':''
    return `<p>Age ${p.age} · ${Math.ceil(p.hp)} health${caption?' · '+caption:''}</p>
      ${sim.isDisplaced(p)?housingAlert():''}<h3>${rank(p)}${role}</h3>${experience}${specialties(p)}${duties}${honour(p)}
      ${switches?'<div class="mh-jobs">'+switches+'</div>':''}`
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
    const current=assigned.find(p=>p.trainingNow)??assigned.find(p=>p.practice[role]<1)
    const status=sim.phase!=='peace'||sim.recalled?'Suspended during alert':current?current.name+' · '+practiceStatus(current):assigned.length?'Mastered':'No practice in progress'
    return `${b.kind==='stable'?stable():''}<p>${assigned.length} assigned · ${status}</p>
      ${current?practiceRow(current,role):''}
      ${button('training','Manage training',{className:'mh-gold'})}`
  }
  function keepOffer(){
    if(!sim.secondSeason || sim.buildings.some(b=>b.kind==='keep'))return ''
    const cost=projects.keep
    const lock=sim.lock('keep')
    return `<p>Stone keep · ${cost.timber} timber · ${cost.stone} stone · ${cost.gold} gold</p>`+
      button('build:keep','Raise stone keep',{className:'mh-gold',disabled:!!lock,tip:lock??cost.description})
  }
  const scenario=sim.scenario
  const display=(choices:readonly {id:string,name:string}[],id:string)=>choices.find(o=>o.id===id)?.name
  let configuring=false, loadError=''
  function inheritance(){
    const {original,seed,tutorial}=scenario
    const select=(label:string,key:'stage'|'landscape'|'estate'|'threat'|'difficulty',items:readonly {id:string,name:string}[],any=false)=>
      `<label>${label}<select name="${key}">${any?'<option value="">From seed</option>':''}${items.map(item=>
        `<option value="${item.id}" ${item.id===scenario[key]?'selected':''}>${item.name}</option>`).join('')}</select></label>`
    if(configuring)return `<div class="mh-title"><h2>Game settings</h2>${button('settings','',{icon:'close',title:'Back to preview'})}</div>
      <form class="mh-options">
        ${select('Starting stage','stage',stages)}
        ${select('Inheritance','estate',estates,true)}
        ${select('Landscape','landscape',landscapes,true)}
        ${select('Threat','threat',threats,true)}
        ${select('Difficulty','difficulty',difficulties)}
        <label>Seed<input name="seed" inputmode="numeric" type="number" min="0" max="4294967295" required value="${seed}"></label>
        <label class="mh-check"><input name="tutorial" type="checkbox" ${scenario.stage!=='manor'?'disabled':''} ${!original&&tutorial?'checked':''}>Two-raider tutorial · Manor start only</label>
        <button type="submit" class="mh-gold">Preview inheritance</button>
      </form>
      <div class="mh-actions mh-extras">${button('benchmark','Original Bramblewick')}
      ${controls.previous?button('previous','Last inheritance'):''}</div>`
    const details=original?'Original Bramblewick':[
      display(estates,scenario.estate),display(landscapes,scenario.landscape),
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
      ${loadError?'<p role="alert">'+escapeText(loadError)+'</p>':''}`
  }
  book.addEventListener('submit',event=>{
    event.preventDefault()
    const data=new FormData(event.target as HTMLFormElement)
    const field=(key:string)=>String(data.get(key)??'')
    controls.preview(makeScenario(Number(field('seed')),{
      stage:field('stage'),landscape:field('landscape'),estate:field('estate'),threat:field('threat'),
      difficulty:field('difficulty'),tutorial:data.has('tutorial'),
    }))
  })
  book.addEventListener('input',event=>{
    const input=event.target
    // An entered seed reproduces its own starting conditions unless explicitly overridden.
    if(input instanceof HTMLInputElement && input.name==='seed'){
      for(const select of book.querySelectorAll('select')){
        if(!select.dataset.changed && ['estate','landscape','threat'].includes(select.name))select.value=''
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
  })
  function merchant(){
    const trader=sim.merchant
    if(!trader)return ''
    return `<p>${trader.description}</p><p>One exchange · Leaves in ${minutes(trader.remaining)}</p>`+
      trader.offers.map((o,i)=>`<div class="mh-actions">${button('offer:'+i,o.label,{icon:'gold',disabled:!!o.reason,tip:o.reason})}</div>`).join('')
  }
  function household(b:Building){
    if(b.progress<1)return ''
    if(!scenario.original && b.kind==='farm' && b.hp<=55)return '<p class="mh-short">No harvest until repaired above 55%.</p>'
    if(b.kind!=='cottage')return ''
    const home=sim.household(b)
    const names=home.residents.map(p=>p.name).join(', ')||'Unoccupied'
    return `<p>${names}</p>`+(home.displaced?`<p class="mh-short">Displaced · Repair above 55%.${home.grace>0?' One resident may leave after '+minutes(home.grace)+' of peace.':''}</p>`:'')
  }
  function detail(){
    if(controls.building==='merchant')return merchant()
    const b=sim.buildings.find(b=>b.id===controls.building)
    if(b){
      const ongoing=b.progress<1 || b.repairing, value=ongoing?progress(b):b.hp
      return `<p>${b.repairing?'Repair':ongoing?'Construction':'Condition'} · ${Math.floor(value)}%</p>${meter(value)}
        <p>${projects[b.kind as ProjectKind]?.description??({hall:'The household gathers here during an alarm.',wood:'Woodcutters supply timber for construction and repairs.',store:'The settlement keeps provisions here.'} as Record<string,string>)[b.kind]}</p>
        ${household(b)}${b.progress===1 && b.hp>0?(b.kind==='hall'?keepOffer():b.kind==='market'?market():b.kind==='gatehouse'?honours():school(b)):''}
        ${!ongoing && b.hp<100?button('repair:'+b.id,`Repair · ${sim.repairCost(b.id)} timber`,{className:'mh-gold'}):''}
        ${sim.queue.indexOf(b)>0?button('cancel:'+b.id,'Cancel and refund'):''}`
    }
    const selected=sim.people.filter(p=>controls.selected.includes(p.id))
    if(selected.length===1)return profile(selected[0])
    const ids=selected.filter(p=>p.job==='guard').map(p=>p.id)
    return (ids.length?ordersFor(ids)+scout(ids)+scoutStatus(ids):'')+
      selected.map(p=>button('profile:'+p.id,p.name+' · '+condition(p),{className:'mh-person'})).join('')
  }
  function raidReport(){
    const raid=sim.aftermath
    if(!raid)return housingAlert()
    const effects=[
      raid.sheltered+' sheltered',raid.wounded+' wounded',raid.shaken+' shaken',
      raid.displaced&&raid.displaced+' displaced',raid.ruinedFarms&&raid.ruinedFarms+(raid.ruinedFarms===1?' farm idle':' farms idle')
    ].filter(Boolean)
    const repair=sim.buildings.some(b=>b.progress===1&&b.hp<100)
    return `<h3>Last raid · ${minutes(raid.at)}</h3>
      <p>${effects.join(' · ')}<br>${losses(raid.taken)}</p>
      ${housingAlert()||(repair?button('repairs','Review repairs',{icon:'hammer',className:'mh-repair'}):'')}`
  }
  function journal(){
    const camp=sim.phase==='peace'?sim.preparation:undefined
    return `<h3>${escapeText(scenario.name)}</h3>
      <p>${scenario.original?'Original benchmark':'Seed '+scenario.seed+' · '+display(stages,scenario.stage)}</p>
      <div class="mh-actions">${button('save','Save game')}${button('load','Load game',{disabled:!controls.saved})}</div>
      ${controls.saved?'<p>Saved · '+escapeText(controls.saved)+'</p>':''}
      <div class="mh-actions">${button('random','New inheritance')}${button('replay','Replay')}</div>
      <div class="mh-actions">${button('fog','Fog of war · '+(controls.fog?'On':'Off'),{active:controls.fog,icon:'eye',tip:'Toggle map visibility. A watchtower extends your view.'})}${button('copySeed','Copy replay link',{tip:'Same seed, difficulty, tutorial and starting conditions.'})}</div>
      ${raidReport()}
      ${camp?button('threat',`Camp · ${camp.count} raiders · ${camp.intent} · ${Math.floor(camp.progress*100)}% ready`,{icon:'eye',className:'mh-repair'}):''}
      ${sim.merchant?button('merchant','Visit '+sim.merchant.name,{icon:'gold',className:'mh-repair'}):''}
      <p>${sim.completed} of ${sim.raidCount} raids resolved · ${losses()}${sim.departed?' · '+sim.departed+' moved away':''}</p>
      <details class="mh-guide"><summary>Manor guide & controls</summary>
      <p>Fog hides distant raiders. A watchtower extends sight and gives earlier reports. Send a scout to learn the next target sooner. Select the warning to see the approach.</p>
      <p>Call residents in before a raid to avoid lost work. Repair homes and farms above 55% in Build → Repairs. Only peaceful time counts toward departures.</p>
      <p>Raise a palisade, commission a quarry and assign quarriers to fund a stone gatehouse.</p><p>${help}</p>
      <p>Open the market to sell surplus goods. A stone gatehouse lets you confer knighthood on one guard with 25 XP.</p>
      <p>Choose a resident to change their job. Experience stays with each trade. Each 25 XP earns a rank.</p>
      <p>Open Garrison → Training to assign specialists. Each school trains one guard at a time for 30 seconds. Assign Village, Fields, Gate or Hold yard to join the rotation. Custom posts pause training. Progress stays with each person.</p>
      <p>Select a guard, then right-click a raider to pursue or a villager to assist. Hold yard keeps guards inside. The stable comes with one horse. A mounted guard reserves a horse and can scout on it. Other scouts need a free horse.</p>
      </details>`+
      sim.log.map(line=>`<div class="mh-person">${line}</div>`).join('')
  }
  function anchor(){
    if(page!=='detail')return
    if(controls.building==='merchant')return sim.merchant
    if(controls.building)return sim.buildings.find(b=>b.id===controls.building)
    if(controls.selected.length===1)return sim.people.find(p=>p.id===controls.selected[0])
  }
  function position(){
    if(!sheet.classList.contains('mh-anchor') || sheet.hidden || held || sheet.matches(':hover'))return
    const target=anchor()
    if(!target)return
    const point=controls.screen(target,controls.building?2:1)
    const width=sheet.offsetWidth, height=sheet.offsetHeight
    const gap=controls.building?48:25
    const above=point.y-height-gap
    const roomRight=innerWidth-point.x>width+gap+8
    const roomLeft=point.x>width+gap+8
    let x=point.x-width/2,y=above>78?above:point.y+gap
    if(roomRight || roomLeft){
      x=roomRight?point.x+gap:point.x-width-gap
      y=point.y-height/2
    }
    x=Math.max(8,Math.min(innerWidth-width-8,x))
    y=Math.max(innerWidth<600?108:74,Math.min(innerHeight-height-86,y))
    sheet.style.transform=`translate(${Math.round(x)}px, ${Math.round(y)}px)`
  }
  function update(){
    const now=performance.now(), ended=sim.phase==='finished'
    if(controls.building==='merchant' && !sim.merchant){clearSelection();page=undefined}
    if(controls.selected.some(id=>!sim.people.some(p=>p.id===id))){
      controls.selected=controls.selected.filter(id=>sim.people.some(p=>p.id===id))
    }
    const current=[controls.building,...controls.selected].join('|')
    const state=[current,controls.speed,controls.started,controls.placing,sim.phase].join('/')
    if(held || (state===lastState && now<redrawAt))return
    lastState=state
    redrawAt=now+200
    if(current!==selection){
      nominee=undefined
      selection=current
      if(current) page='detail'
      else if(page==='detail') page=undefined
    }
    const starting=!controls.started
    hud.classList.toggle('mh-intro',starting || ended)
    book.hidden=!starting&&!ended
    if(starting){
      show(book,inheritance())
    } else if(ended){
      show(book,`<div class="mh-kicker">The Manor &nbsp; / &nbsp; Season’s end</div><h1>${escapeText(scenario.name)}</h1>
        <p>${sim.summary}</p><p>${sim.completed} raids resolved · ${losses()} · ${sim.buildings.filter(b=>b.progress>=1).length} buildings</p>
        ${sim.canContinue?`<p>Keep your village for 15 more minutes. Expand the farms, raise a stone keep and face larger raids.</p>
        ${button('continue','Continue to season two',{className:'mh-gold'})}`:''}
        <div class="mh-actions mh-extras">${button('random','New inheritance')}${button('replay','Replay')}</div>`)
    }
    show(stores,stocks.map(k=>{
      const rate=sim.rates[k]
      return button('work',`<span>${Math.floor(sim.resources[k])}</span>`,{icon:icons[k],tip:`${k[0].toUpperCase()+k.slice(1)} · ${rate>0?'+':''}${rate.toFixed(1)} per minute`+(k==='gold'?` · Income ${(rate+sim.payroll).toFixed(1)} less ${sim.payroll.toFixed(1)} wages.`:'')})
    }).join('')+button('work',`<span>${sim.people.length}/${sim.beds}</span>`,{icon:'people',className:sim.displaced?'mh-short':'',tip:sim.displaced?sim.displaced+' displaced · Repair cottages.':'Residents / beds. Build cottages to attract new workers.'}))
    clock.textContent=minutes(sim.duration-sim.time)
    speedButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(speeds[i]===controls.speed)))
    if(starting||ended){tip.hidden=true;return}
    if(lastLog!==sim.log[0]){
      lastLog=sim.log[0]
      if(lastLog)message(lastLog)
    }
    news.hidden=now>=toastUntil
    show(nav,controls.placing?`<span>${controls.placing==='dock'?'Choose a riverbank for the dock':'Place '+projectName(controls.placing)+' on clear ground'}</span>${button('stop','Cancel',{icon:'close'})}`:
      (Object.keys(pages) as Page[]).map(key=>button(key,pages[key],{icon:pageIcons[key],active:key===page})).join(''))
    status.hidden=controls.speed!==0 && !sim.recalled
    show(status,controls.speed===0?button('speed:1','Paused · Resume'):button(sim.phase==='raid'?'watch':'recall',sim.phase==='raid'?'Garrison':'Resume work'))
    alert.hidden=sim.phase!=='warning'&&sim.phase!=='raid'&&!sim.intel
    if(!alert.hidden){
      const visible=sim.enemies.filter(e=>controls.canSee(e))
      const count=sim.phase==='raid'?visible.length:sim.intel?.count??visible.length
      const company=!count?sim.phase==='raid'?'Raiders out of sight':sim.raidTarget==='fields'?'West fields':'South lane':
        count+(count===1?' raider':' raiders')+(controls.fog&&(sim.phase==='raid'||!sim.intel)?' in sight':'')
      const spoils=stocks.map(k=>{
        const n=visible.reduce((sum,e)=>sum+e.cargo[k],0)
        return n>0?Math.ceil(n)+' '+k:''
      }).filter(Boolean).join(', ')
      const when=sim.phase==='warning'?' · '+minutes(sim.nextRaid-sim.time):''
      const report=sim.intel
      const target=spoils?' · Carrying '+spoils:report?' · '+report.intent+
        (sim.phase==='peace'?' · '+Math.floor(report.progress*100)+'% ready':''):''
      show(alert,`${button('threat',`${company}${when}${target}`,{icon:'danger',tip:sim.phase==='peace'?'View camp and preparations.':'View raiders. Select guards and right-click a raider to pursue.'})}${alarm()}`)
    }
    sheet.hidden=!page
    const subject=anchor()
    sheet.classList.toggle('mh-anchor',!!subject)
    sheet.classList.toggle('mh-watch',page==='watch')
    sheet.classList.toggle('mh-work',page==='work')
    if(!subject)sheet.style.transform=''
    if(page){
      const body={work:labor,build:construction,watch,journal,detail}[page]()
      const title=subject?('kind' in subject?projectName(subject.kind):subject.name):page==='detail'?'Selection':pages[page]
      show(sheet,`<div class="mh-title"><h2>${title}</h2>${button('close','',{icon:'close',title:'Close panel'})}</div>${body}`)
      position()
    }
  }
  function clearSelection(){
    controls.selected=[]
    controls.building=undefined
    selection=''
  }
  function command(action:string){
    const [key,value]=action.split(':')
    tip.hidden=true
    let reason: string|undefined
    if(action in pages) {
      controls.placing=undefined
      if(key==='build'||key==='work')clearSelection()
      if(key==='watch')trainingPage=false
      page=page===key?undefined:key as Page
    } else switch(key){
      case 'start':controls.started=true;controls.speed=1;page='build';break
      case 'continue':
        if(sim.canContinue){
          sim.continueSeason()
          clearSelection()
          controls.speed=1
          controls.placing=undefined
          page=undefined
        }
        break
      case 'fog':controls.toggleFog();break
      case 'repairs':clearSelection();page='build';filter='Repairs';sheet.scrollTop=0;break
      case 'filter':filter=value;sheet.scrollTop=0;break
      case 'buyHorse':reason=sim.buyHorse();break
      case 'settings':configuring=!configuring;book.scrollTop=0;break
      case 'benchmark':controls.preview(originalScenario);return
      case 'previous':if(controls.previous)controls.preview(controls.previous);return
      case 'skipTutorial':controls.preview({...scenario,tutorial:false});return
      case 'random':case 'replay':case 'load':
        if(controls.started && sim.phase!=='finished' && !window.confirm('Leave this run? Unsaved progress will be lost.'))return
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
      case 'close':if(page==='detail') clearSelection();page=undefined;break
      case 'more':case 'less':reason=sim.assign(value as Job,key==='more'?1:-1);break
      case 'training':case 'roster':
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
          clearSelection()
          controls.selected=[value]
          controls.focus(person.x,person.z)
        }
        break
      }
      case 'job':reason=sim.setJob(controls.selected[0],value as Job);break
      case 'build':{
        const kind=value as ProjectKind
        if(kind==='wall'||kind==='gatehouse'||kind==='keep'){
          reason=sim.build(kind)
          if(!reason)controls.focus(0,kind==='keep'?-10:-3)
        } else {
          clearSelection()
          controls.placing=kind
          if(kind==='dock')controls.focus(19,13)
          page=undefined
        }
        break
      }
      case 'stop':controls.placing=undefined;page='build';break
      case 'cancel':
        reason=sim.cancel(value)
        if(!reason&&controls.building===value){clearSelection();page='build'}
        break
      case 'site':{
        const b=sim.buildings.find(b=>b.id===value)
        if(b){clearSelection();controls.building=value;controls.focus(b.x,b.z)}
        break
      }
      case 'repair':reason=sim.repair(value);break
      case 'recall':reason=sim.recall();break
      case 'threat':{
        controls.placing=undefined
        const visible=sim.enemies.filter(e=>controls.canSee(e))
        const target=visible.find(e=>stocks.some(k=>e.cargo[k]>0))??visible[0]??sim.camp??
          (sim.raidTarget==='fields'?{x:-30,z:11}:{x:0,z:30})
        controls.focus(target.x,target.z)
        page=undefined
        break
      }
      case 'muster':case 'unit':{
        clearSelection()
        const group=guards().filter(p=>key==='muster'||p.id===value)
        controls.selected=group.map(p=>p.id)
        selection=['',...controls.selected].join('|')
        if(key==='unit'&&group.length)controls.focus(group[0].x,group[0].z)
        page='watch'
        break
      }
      case 'locate':{
        const rider=guards().find(p=>p.id===value)
        if(rider) controls.focus(rider.x,rider.z)
        break
      }
      case 'order':reason=sim.order(guards().filter(p=>controls.selected.includes(p.id)).map(p=>p.id),value as Order);break
    }
    if(reason)message(reason)
    if(action in pages) sheet.scrollTop=0
    redrawAt=0
    update()
  }
  function describe(event:Event){
    const target=(event.target as Element).closest<HTMLElement>('[data-tip]')
    if(event.type==='focusin' && !target?.matches(':focus-visible'))return
    tip.hidden=!target
    if(!target)return
    tip.textContent=target.dataset.tip!
    const row=target.getBoundingClientRect(), side=sheet.getBoundingClientRect().right+8
    const fits=sheet.contains(target)&&side+tip.offsetWidth<innerWidth
    const y=fits?row.top:row.top>tip.offsetHeight+8?row.top-tip.offsetHeight-4:row.bottom+6
    tip.style.left=(fits?side:Math.max(8,Math.min(innerWidth-tip.offsetWidth-8,row.left)))+'px'
    tip.style.top=Math.max(4,Math.min(innerHeight-tip.offsetHeight-4,y))+'px'
  }
  for(const surface of [sheet,stores,alert,nav]){
    surface.addEventListener('pointerover',describe)
    surface.addEventListener('focusin',describe)
    surface.addEventListener('pointerleave',()=>{tip.hidden=true})
    surface.addEventListener('focusout',()=>{tip.hidden=true})
  }
  sheet.addEventListener('scroll',()=>{tip.hidden=true})
  // Dismiss before the map processes a selection, without swallowing that click.
  window.addEventListener('pointerdown',event=>{
    if(event.button!==0 || !page || page==='detail')return
    const target=event.target as Node
    if(sheet.contains(target) || nav.contains(target) || stores.contains(target) || book.contains(target))return
    page=undefined
    tip.hidden=true
    redrawAt=0
    update()
  },true)
  hud.addEventListener('pointerdown',()=>{held=true})
  window.addEventListener('pointerup',()=>{held=false})
  window.addEventListener('pointercancel',()=>{held=false})
  hud.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('button[data-action]')
    if(button)command(button.dataset.action!)
  })
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape'){configuring=false;controls.placing=undefined;page=undefined;redrawAt=0}
  })
  update()
  return {update,message,position}
}
