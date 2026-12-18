import type {Manor,Person,Point} from './manor-sim.ts'
import type {Company,NamedWard} from './manor-command.ts'
import type {button} from './manor-hud.ts'
import {glyph} from './manor-icons.ts'
import './manor-command.css'

type Request=Manor['reinforcements'][number]
type Tab='companies'|'wards'
type Editor='captains'|'appoint'|'dismiss'|'handoff'|'form'|'members'|'renameCompany'|'renameWard'|'disband'|'posting'|'assign'
type Options={
  button:typeof button
  roleName:(p:Person)=>string
  condition:(p:Person)=>string
  escape:(value:string)=>string
  focus:(x:number,z:number)=>void
  select:(c:Company)=>void
  message:(value:string)=>void
  projectName:(kind:string)=>string
}
const insignia={guard:'helm',archer:'archer',mounted:'horse',arms:'arms'} as const

export function commandBook(sim:Manor,{button,roleName,condition,escape,focus,select,message,projectName}:Options){
  let tab:Tab='companies',id='',editor:Editor|undefined
  let nominee=''
  let chosen=new Set<string>(),draft=''
  const act=(key:string,text:string,options?:Parameters<typeof button>[2])=>button('cmd:'+key,text,options)
  const company=(key:string)=>sim.companies.find(c=>c.id===key)
  const owner=(p:string)=>sim.companies.find(c=>c.members.includes(p))
  const guards=()=>sim.people.filter(p=>p.job==='guard')
  const roster=(c:Company)=>guards().filter(p=>c.members.includes(p.id))
  const ward=(key?:string)=>key?sim.wards.find(w=>w.id===key):undefined
  const locate=(p:Point)=>focus(p.x,p.z)
  const fit=(p:Person)=>p.hp>0&&p.woundedUntil<=sim.time
  const ready=(p:Person)=>fit(p)&&!p.trainingNow&&p.mountProgress===undefined&&p.order!=='scout'
  function posting(w:NamedWard){
    if(w.secure)return escape(w.name)
    const fallback=ward(w.fallbackId)
    return escape(w.name)+' breached · '+(fallback?'Fall back to '+escape(fallback.name):'Last stand at hall')
  }
  function duty(c:Company,group:Person[]){
    const home=ward(c.wardId)
    if(home){
      const {onDuty:serving,reliefId}=sim.commandStatus(c.id),helper=person(reliefId)
      return serving+'/'+group.length+' on duty'+(helper?' + '+escape(helper.name):'')+' · '+posting(home)
    }
    const duties=new Set(group.map(condition))
    return group.length?group.filter(ready).length+'/'+group.length+' ready · '+(duties.size>1?'Mixed orders':condition(group[0])):'No guards'
  }
  const person=(key?:string)=>sim.people.find(p=>p.id===key)
  const captain=(c:Company)=>person(c.captainId)
  const support=(c:Company)=>sim.reinforcements.find(r=>r.companyId===c.id||r.donorId===c.id)
  const diverted=(p:Person)=>fit(p)&&p.order!=='scout'&&(p.order!=='ward'||sim.reinforcements.some(r=>r.guardId===p.id))
  function dispatch(r:Request,outgoing=false){
    const guard=person(r.guardId)
    if(r.held)return 'Request paused'
    if(!r.attackers)return 'Pressure easing'
    if(!guard)return 'Requesting help · No spare yet'
    if(outgoing)return escape(guard.name)+(r.arrived?' defending ':' → ')+escape(ward(r.wardId)?.name??'another ward')
    const donor=r.donorId&&company(r.donorId)
    const from=donor?' from '+escape(donor.name):''
    return escape(guard.name)+from+(r.arrived?' · Arrived':' · En route')
  }
  function supportLine(r:Request,outgoing=false){
    const tip='Locate '+escape(ward(r.wardId)?.name??'the ward')+(r.attackers?' · '+r.attackers+' raider'+(r.attackers===1?'':'s'):'')
    return '<div class="mc-aid">'+act('locateHelp:'+r.companyId,dispatch(r,outgoing),{
      icon:'eye',className:'mc-dispatch'+(r.guardId?'':' mc-request'),tip})+
      act((r.held?'resumeHelp:':'holdHelp:')+r.companyId,r.held?'Resume':r.guardId?'Recall':'Pause request',{
        className:'mc-select',tip:r.held?'Ask other captains for help again.':
          (r.guardId?'Send the guard home and pause':'Pause')+' this request. Resume from the threatened ward.'})+'</div>'
  }
  function authority(c:Company,nested=false){
    const leader=captain(c)
    if(!leader)return ''
    if(!c.delegated)return 'You lead'
    const status=sim.commandStatus(c.id)
    if(!status.active)return escape(status.reason??'Command paused')
    const r=support(c)
    return escape(leader.name)+(r&&!nested?' · '+dispatch(r,r.donorId===c.id):' leads')
  }
  function commandLine(c:Company){
    const leader=captain(c)
    const manage=act('captains:'+c.id,leader?'Captain '+escape(leader.name)+' ›':'Appoint captain ›',{
      icon:'pennant',className:'mc-officer',tip:'Choose or relieve a captain · Shift + C'})
    if(!leader)return '<div class="mc-command">'+manage+'</div>'
    const status=sim.commandStatus(c.id)
    const r=support(c)
    const relief=person(status.reliefId)
    const short=status.minimum-status.onDuty-(relief?1:0)
    const detail=short>0?'Short '+short+' on watch':
      relief?'Relief on duty':
      status.trainees.length>2?status.trainees.length+' training':
      status.trainees.length?status.trainees.map(key=>escape(person(key)?.name??'')).join(' and ')+' training':
      'Keeping '+status.minimum+' on watch'
    const action=c.delegated?act('resume','Take command',{className:'mc-select',tip:'End rotations, relief and reinforcement orders. Keep the captain and ward.'}):
      c.wardId?act('handoff','Delegate',{className:'mc-select',tip:'Review the handover of ward defence.'}):
      act('posting','Choose ward',{className:'mc-select',tip:'Assign a ward before delegating.'})
    const report=r&&status.active?supportLine(r,r.donorId===c.id):
      '<div class="mc-authority'+(c.delegated&&!status.active?' mc-paused':'')+'">'+
        (c.delegated&&!status.active?'Command paused · ':'')+authority(c)+(status.active?' · '+detail:'')+'</div>'
    return '<div class="mc-command">'+manage+action+'</div>'+report+
      (c.delegated&&fit(leader)&&leader.order!=='ward'&&leader.order!=='scout'?
        act('returnCompany:'+c.id,'Resume ward duty',{className:'mh-link',tip:'Recall all diverted members. Scouts finish their patrol.'}):'')
  }
  function captainEditor(c:Company){
    const leader=captain(c),candidate=person(nominee)
    const cancel=act('cancel','Cancel')
    const actions=(next:string)=>'<div class="mh-actions">'+cancel+next+'</div>'
    const heading='<h3>'+glyph('pennant')+escape(c.name)+'</h3>'
    if(editor==='handoff'&&leader){
      const status=sim.commandStatus(c.id)
      return heading+'<p>'+escape(leader.name)+' will call guards back to '+escape(ward(c.wardId)?.name??'the ward')+
        (c.members.length===1?'. A lone captain stays on watch and cannot train.':
          ' and stagger training to keep '+status.minimum+' of '+c.members.length+' on watch.')+'</p>'+
        '<p>Scouts finish their patrol. Village guards can cover for scouts and wounded guards.</p>'+
        '<p>During raids, captains can request help or send a spare guard to another ward. Your orders take priority.</p>'+
        actions(act('delegate','Delegate to '+escape(leader.name),{className:'mc-confirm'}))
    }
    if(editor==='dismiss'&&leader)return heading+'<p>Relieve '+escape(leader.name)+' of command? They stay with the company as a guard. You take command.</p>'+
      actions(act('dismissNow','Relieve captain'))
    if(editor==='appoint'&&candidate){
      const lock=sim.captainLock(id,nominee)
      return heading+'<p>Appoint '+escape(candidate.name)+' as captain'+(leader?' in place of '+escape(leader.name):'')+
        '? You keep command until you delegate.</p>'+(lock?'<p class="mh-short">'+escape(lock)+'</p>':'')+
        actions(act('appointNow','Appoint '+escape(candidate.name),{disabled:!!lock,className:'mc-confirm'}))
    }
    const candidates=roster(c).map(p=>{
      const current=leader===p,reason=current?'Captain':sim.captainLock(id,p.id)
      return act('nominate:'+p.id,glyph(current?'pennant':insignia[p.specialty])+'<span>'+escape(p.name)+
        '<small>'+roleName(p)+' · '+Math.floor(p.xp)+' XP</small></span>'+
        (reason?'<small>'+escape(reason)+'</small>':'›'),{className:'mc-entry',disabled:!!reason})
    }).join('')
    return heading+'<p>Choose a '+(leader?'new ':'')+'captain with at least 25 guard XP.</p><div class="mh-roster">'+
      (candidates||'<p>Add guards to this company first.</p>')+'</div>'+actions(leader?act('dismiss','Relieve captain…'):'')
  }
  function row(c:Company,nested=false){
    const group=roster(c),slot=sim.companies.indexOf(c)+1
    return '<div class="mc-row">'+act('company:'+c.id,
      glyph('crest')+'<span>'+escape(c.name)+(c.captainId?'<small>'+glyph('pennant')+authority(c,nested)+'</small>':'')+'<small>'+duty(c,group)+'</small></span>›',{className:'mc-entry'})+
      act('select:'+c.id,'Select',{disabled:!group.length,className:'mc-select',tip:'Select the whole company for direct orders.'+(slot<=9?' Shift + '+slot:'')})+'</div>'
  }
  function header(name:string,back:Tab,rename:Editor){
    return '<div class="mc-head">'+act(back,'‹',{title:'Back to '+back})+'<h3>'+escape(name)+'</h3>'+act(rename,'Rename')+'</div>'
  }
  function wardStatus(w:NamedWard){
    const r=sim.reinforcements.find(r=>r.wardId===w.id)
    return !w.secure?'Breached':r?.attackers?'Under attack · '+r.attackers+' raider'+(r.attackers===1?'':'s'):'Secure'
  }
  function entry(w:NamedWard,post=false){
    const status=wardStatus(w)
    return act((post?'post:':'ward:')+w.id,glyph('gate')+'<span>'+escape(w.name)+
      '<small class="'+(status==='Secure'?'':'mh-short')+'">'+status+' · '+(status==='Secure'?w.residents.length+' residents · ':'')+w.guards.length+' guards here</small></span>›',{className:'mc-entry'})
  }
  const needWall='<p>Complete a palisade to establish a ward. Keep an inner wall when you expand to create another.</p>'
  function wardView(w:NamedWard){
    const fallback=ward(w.fallbackId)
    const status=wardStatus(w)
    const posted=sim.companies.filter(c=>c.wardId===w.id)
    const help=sim.reinforcements.filter(r=>r.wardId===w.id||posted.some(c=>c.id===r.donorId))
      .map(r=>supportLine(r,r.wardId!==w.id)).join('')
    const sites=new Map<string,number>()
    for(const b of sim.buildings)if(w.buildings.includes(b.id)){
      const name=projectName(b.kind)
      sites.set(name,(sites.get(name)??0)+1)
    }
    const damage=w.damaged.map(p=>button('wardDamage:'+p.part+':'+(p.index??''),
      '<span>'+p.name+'</span><span class="mh-short">'+(p.hp?Math.ceil(p.hp)+'%':'Breach')+' ›</span>',
      {className:'mh-person',tip:'Inspect damage and repairs.'})).join('')
    const contents=[...sites].map(([name,n])=>(n>1?n+' × ':'')+name).join(' · ')
    return header(w.name,'wards','renameWard')+
      '<div class="mh-summary"><strong class="'+(status==='Secure'?'':'mh-short')+'">'+status+'</strong>'+act('locateWard','Locate',{icon:'eye'})+'</div>'+
      (fallback?'<p>Fallback · '+escape(fallback.name)+'</p>':'')+
      '<div class="mc-stats"><span>Residents<b>'+w.residents.length+'</b></span><span>In shelter<b>'+w.sheltered.length+' / '+w.capacity+'</b></span><span>Guards here<b>'+w.guards.length+'</b></span></div>'+
      '<div class="mh-roster">'+help+damage+'<p>'+ (contents||'Open ground')+'</p>'+posted.map(c=>row(c,true)).join('')+'</div>'+
      '<div class="mh-actions">'+act('assign','Assign company',{icon:'crest'})+'</div>'
  }
  function companyView(c:Company){
    const group=roster(c),home=ward(c.wardId)
    const training=sim.commandStatus(c.id).trainees
    const available=group.filter(p=>ready(p)&&!training.includes(p.id))
    const members=group.map(p=>button('unit:'+p.id,
      glyph(insignia[p.specialty])+'<span>'+escape(p.name)+(c.captainId===p.id?glyph('pennant'):'')+'</span><small>'+(training.includes(p.id)&&!p.trainingNow&&p.mountProgress===undefined?'To training':condition(p))+'</small>',{className:'mc-entry'})).join('')
    return header(c.name,'companies','renameCompany')+commandLine(c)+
      '<div class="mh-summary">'+(home?act('ward:'+home.id,duty(c,group)+' ›',{className:'mc-post'}):
        '<strong>'+available.length+' / '+group.length+' ready</strong>')+
        act('locateCompany','Locate',{icon:'eye',disabled:!group.length})+'</div>'+
      '<div class="mh-actions">'+act('select:'+id,'Select guards',{disabled:!group.length,icon:'crest'})+act('posting',home?'Change ward':'Defend ward',{icon:'gate'})+'</div>'+
      '<div class="mh-roster">'+(members||'<p>Edit members to add guards.</p>')+'</div>'+
      '<div class="mh-actions">'+act('members','Edit members')+act('disband','Disband')+'</div>'
  }
  function edit(){
    const current=company(id)
    if(current&&(editor==='captains'||editor==='appoint'||editor==='dismiss'||editor==='handoff'))return captainEditor(current)
    const picking=editor==='form'||editor==='members'
    const cancel=act('cancel','Cancel')
    const actions=(label:string,disabled=false)=>'<div class="mh-actions">'+cancel+act('save',label,{disabled})+'</div>'
    if(editor==='disband')return '<h3>Disband '+escape(company(id)?.name??'')+'?</h3><p>Members stay in the garrison.</p>'+actions('Disband')
    if(editor==='posting')return '<h3>Defend a ward</h3><div class="mh-roster">'+(sim.wards.map(w=>entry(w,true)).join('')||needWall)+'</div><div class="mh-actions">'+cancel+(company(id)?.wardId?act('release','Release duty'):'')+'</div>'
    if(editor==='assign')return '<h3>Defend '+escape(ward(id)?.name??'')+'</h3><div class="mh-roster">'+
      (sim.companies.map(c=>act('assignTo:'+c.id,'<span>'+escape(c.name)+'<small>'+duty(c,roster(c))+'</small></span>›',{className:'mc-entry',disabled:!c.members.length})).join('')||'<p>Form a company to post guards here.</p>')+
      '</div><div class="mh-actions">'+cancel+act('formHere','Form company')+'</div>'
    const title=editor==='form'?'Form company':editor==='members'?'Edit members':editor==='renameWard'?'Rename ward':'Rename company'
    const name=editor==='members'?'':'<input class="mc-name" placeholder="'+(editor==='renameWard'?'Ward':'Company')+' name" maxlength="32" autocomplete="off" aria-label="'+(editor==='renameWard'?'Ward':'Company')+' name">'
    if(!picking)return '<h3>'+title+'</h3>'+name+actions('Save name')
    let transfers=0
    const removed:string[]=[]
    const list=guards().map(p=>{
      const previous=owner(p.id),selected=chosen.has(p.id)
      const other=previous&&previous.id!==id
      if(selected&&other)transfers++
      if(previous?.captainId===p.id && (other?selected:!selected))removed.push(escape(p.name))
      return act('toggle:'+p.id,glyph(insignia[p.specialty])+'<span>'+escape(p.name)+'</span><small>'+
        (other?(selected?'From ':'')+escape(previous.name):condition(p))+'</small><b>'+(selected?'✓':'+')+'</b>',{active:selected,className:'mc-entry'})
    }).join('')
    return '<div class="mh-summary"><h3>'+title+'</h3>'+chosen.size+' selected</div>'+
      (tab==='wards'?'<p>Defend '+escape(ward(id)!.name)+'</p>':'')+name+
      '<div class="mh-roster">'+(list||'<p>Hire guards in Roster first.</p>')+'</div>'+
      (removed.length?'<p class="mh-short">'+removed.join(', ')+' will lose command.</p>':'')+
      (transfers?'<p class="mh-short">Moves '+transfers+' from other companies.</p>':'')+
      actions(editor==='form'?(tab==='wards'?'Form & defend':'Form company'):'Save roster',!chosen.size&&editor==='form')
  }
  let highlight:NamedWard|undefined
  function render(){
    const c=tab==='companies'&&company(id),w=tab==='wards'&&ward(id)
    highlight=w||(c?ward(c.wardId):undefined)
    if(id&&!c&&!w){id='';editor=undefined}
    if(editor)return edit()
    if(w)return wardView(w)
    if(c)return companyView(c)
    if(tab==='wards')return '<div class="mh-roster">'+(sim.wards.map(w=>entry(w)).join('')||needWall)+'</div>'
    return '<div class="mh-actions">'+act('form','Form company',{icon:'crest'})+'</div><div class="mh-roster">'+
      (sim.companies.map(c=>row(c)).join('')||'<p>Group guards for shared orders or give them a ward to defend.</p>')+'</div>'
  }
  function show(key:Tab,target=''){
    tab=key;id=target;editor=undefined
  }
  function run(key:string,value:string,selection:string[]){
    const c=company(id),w=ward(id)
    switch(key){
      case 'captains':
        if(company(value)){show('companies',value);editor='captains'}
        break
      case 'nominate':nominee=value;editor='appoint';break
      case 'dismiss':case 'handoff':editor=key;break
      case 'appointNow':case 'dismissNow':{
        if(!c)return
        const error=sim.appointCaptain(id,key==='appointNow'?nominee:undefined)
        if(error)return error
        editor=undefined
        message(captain(c)?captain(c)!.name+' appointed captain of '+c.name:'Captain relieved · You lead '+c.name)
        break
      }
      case 'delegate':case 'resume':{
        if(!c)return
        const error=sim.delegate(id,key==='delegate')
        if(error)return error
        editor=undefined
        message(key==='delegate'?'Ward command delegated to '+captain(c)?.name:'You lead '+c.name)
        break
      }
      case 'companies':case 'wards':show(key);break
      case 'company':show('companies',value);break
      case 'ward':show('wards',value);if(ward(value))locate(ward(value)!.center);break
      case 'locateHelp':case 'holdHelp':case 'resumeHelp':{
        const r=sim.reinforcements.find(q=>q.companyId===value)
        if(!r)return 'This request has ended.'
        if(key==='locateHelp'){locate(r.at);break}
        const recall=!!r.guardId
        const error=sim.holdReinforcements(value,key==='holdHelp')
        if(error)return error
        message((recall?'Guard recalled · Resume in ':key==='holdHelp'?'Request paused · ':'Request resumed · ')+(ward(r.wardId)?.name??''))
        break
      }
      case 'locateWard':if(w)locate(w.center);break
      case 'locateCompany':if(c){const group=roster(c),p=group.find(ready)??group[0];if(p)locate(p)}break
      case 'select':{
        const group=company(value)
        if(group){show('companies');select(group)}
        break
      }
      case 'form':case 'formHere':
        if(key==='form')show('companies')
        chosen=new Set(selection.filter(p=>guards().some(g=>g.id===p)))
        draft='';editor='form';break
      case 'members':chosen=new Set(c?.members);editor='members';break
      case 'toggle':if(!chosen.delete(value))chosen.add(value);break
      case 'renameWard':case 'renameCompany':draft=w?.name??c?.name??'';editor=key;break
      case 'cancel':editor=editor==='appoint'||editor==='dismiss'?'captains':undefined;break
      case 'posting':case 'disband':case 'assign':editor=key;break
      case 'returnCompany':case 'recall':{
        const unit=company(value),home=ward(unit?.wardId)
        if(!home||!unit)return 'Choose a ward first.'
        const group=roster(unit).filter(p=>(key==='returnCompany'||selection.includes(p.id))&&diverted(p))
        if(!group.length)return 'No guards to recall. Scouts finish their patrol first.'
        const error=sim.order(group.map(p=>p.id),'ward')
        if(error)return error
        locate(home.center)
        message(unit.name+' · Returning to ward duty')
        break
      }
      case 'post':case 'release':case 'assignTo':{
        const unit=key==='assignTo'?company(value):c
        if(!unit)return
        const target=key==='post'?value:key==='assignTo'?id:undefined
        const reason=sim.defendWard(unit.id,target)
        if(reason)return reason
        const site=ward(target)
        if(site){locate(site.center);message(unit.name+' · Defend '+site.name)}
        editor=undefined
        break
      }
      case 'save':{
        if(!editor)return
        const reason=editor==='form'?sim.createCompany(draft,[...chosen]):
          editor==='members'?sim.setCompanyMembers(id,[...chosen]):
          editor==='disband'?sim.disbandCompany(id):editor==='renameWard'?sim.renameWard(id,draft):sim.renameCompany(id,draft)
        if(reason)return reason
        if(editor==='form'){
          const created=sim.companies.at(-1)!
          if(w){
            const error=sim.defendWard(created.id,w.id)
            if(error){show('companies',created.id);return error}
          }
          show('companies',created.id)
        }
        if(editor==='disband'){show('companies');message('Company disbanded · Guards retained')}
        if(editor==='renameCompany'||editor==='renameWard')message((editor==='renameCompany'?'Company':'Ward')+' renamed to '+draft.trim())
        editor=undefined
        break
      }
    }
  }
  function selectionLink(ids:string[]){
    const c=owner(ids[0])
    if(c&&ids.every(p=>c.members.includes(p))){
      const home=ward(c.wardId)
      const link=act('company:'+c.id,'<span>'+escape(c.name)+(c.captainId?'<small>'+authority(c)+'</small>':'')+'</span>›',
        {className:'mc-entry',icon:c.captainId?'pennant':'crest',tip:'Open company · C'})
      const recall=home&&guards().some(p=>ids.includes(p.id)&&diverted(p))?act('recall:'+c.id,'Return to '+escape(home.name),{
        className:'mh-link',tip:'Resume ward duty · R. Recalling a reinforcement pauses the request. Scouts finish their patrol first.'}):''
      return '<div class="mc-row">'+link+'</div>'+recall
    }
    return act('form','Form company ›',{className:'mh-link',icon:'crest'})
  }
  function returnShortcut(ids:string[]){
    const c=owner(ids[0])
    if(c?.wardId&&ids.every(key=>c.members.includes(key)))return 'cmd:recall:'+c.id
  }
  function shortcut(ids:string[],inBook:boolean,manage:boolean){
    const selected=owner(ids[0])
    const c=inBook?company(id):ids.length&&selected&&ids.every(key=>selected.members.includes(key))?selected:undefined
    if(!c)return 'cmd:companies'
    return 'cmd:'+(manage?'captains:':'company:')+c.id
  }
  return {render,run,selectionLink,shortcut,returnShortcut,get tab(){return tab},get editing(){return !!editor},
    get highlight(){return highlight},
    get draft(){return draft},set draft(value:string){draft=value}}
}
