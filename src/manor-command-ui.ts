import type {Manor,Person,Point} from './manor-sim.ts'
import type {Company,NamedWard} from './manor-command.ts'
import type {button} from './manor-hud.ts'
import {glyph} from './manor-icons.ts'
import './manor-command.css'

type Tab='companies'|'wards'
type Editor='form'|'members'|'renameCompany'|'renameWard'|'disband'|'posting'|'assign'
type Options={
  button:typeof button
  condition:(p:Person)=>string
  escape:(value:string)=>string
  focus:(x:number,z:number)=>void
  select:(c:Company)=>void
  message:(value:string)=>void
  projectName:(kind:string)=>string
}
const insignia={guard:'helm',archer:'archer',mounted:'horse',arms:'arms'} as const

export function commandBook(sim:Manor,{button,condition,escape,focus,select,message,projectName}:Options){
  let tab:Tab='companies',id='',editor:Editor|undefined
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
      const serving=group.filter(p=>ready(p)&&p.order==='ward').length
      return serving+'/'+group.length+' on duty · '+posting(home)
    }
    const duties=new Set(group.map(condition))
    return group.length?group.filter(ready).length+'/'+group.length+' ready · '+(duties.size>1?'Mixed orders':condition(group[0])):'No guards'
  }
  function row(c:Company){
    const group=roster(c),slot=sim.companies.indexOf(c)+1
    return '<div class="mc-row">'+act('company:'+c.id,
      glyph('crest')+'<span>'+escape(c.name)+'<small>'+duty(c,group)+'</small></span>›',{className:'mc-entry'})+
      act('select:'+c.id,'Select',{disabled:!group.length,className:'mc-select',tip:'Select the whole company for direct orders.'+(slot<=9?' Shift + '+slot:'')})+'</div>'
  }
  function header(name:string,back:Tab,rename:Editor){
    return '<div class="mc-head">'+act(back,'‹',{title:'Back to '+back})+'<h3>'+escape(name)+'</h3>'+act(rename,'Rename')+'</div>'
  }
  function entry(w:NamedWard,post=false){
    const status=w.secure?'Secure':'Breached'
    return act((post?'post:':'ward:')+w.id,glyph('gate')+'<span>'+escape(w.name)+
      '<small class="'+(w.secure?'':'mh-short')+'">'+status+' · '+w.residents.length+' residents · '+w.guards.length+' guards here</small></span>›',{className:'mc-entry'})
  }
  const needWall='<p>Complete a palisade to establish a ward. Keep an inner wall when you expand to create another.</p>'
  function wardView(w:NamedWard){
    const fallback=ward(w.fallbackId)
    const posted=sim.companies.filter(c=>c.wardId===w.id)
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
      '<div class="mh-summary"><strong class="'+(w.secure?'':'mh-short')+'">'+(w.secure?'Secure':'Breached')+'</strong>'+act('locateWard','Locate',{icon:'eye'})+'</div>'+
      (fallback?'<p>Fallback · '+escape(fallback.name)+'</p>':'')+
      '<div class="mc-stats"><span>Residents<b>'+w.residents.length+'</b></span><span>In shelter<b>'+w.sheltered.length+' / '+w.capacity+'</b></span><span>Guards here<b>'+w.guards.length+'</b></span></div>'+
      '<div class="mh-roster">'+damage+'<p>'+ (contents||'Open ground')+'</p>'+posted.map(row).join('')+'</div>'+
      '<div class="mh-actions">'+act('assign','Assign company',{icon:'crest'})+'</div>'
  }
  function companyView(c:Company){
    const group=roster(c),home=ward(c.wardId)
    const members=group.map(p=>button('unit:'+p.id,
      glyph(insignia[p.specialty])+'<span>'+escape(p.name)+'</span><small>'+condition(p)+'</small>',{className:'mc-entry'})).join('')
    return header(c.name,'companies','renameCompany')+
      '<div class="mh-summary"><strong>'+group.filter(ready).length+' / '+group.length+' ready</strong>'+act('locateCompany','Locate',{icon:'eye',disabled:!group.length})+'</div>'+
      (home?act('ward:'+home.id,duty(c,group)+' ›',{className:'mh-link'}):'')+
      '<div class="mh-actions">'+act('select:'+id,'Select guards',{disabled:!group.length,icon:'crest'})+act('posting',home?'Change ward':'Defend ward',{icon:'gate'})+'</div>'+
      '<div class="mh-roster">'+(members||'<p>Edit members to add guards.</p>')+'</div>'+
      '<div class="mh-actions">'+act('members','Edit members')+act('disband','Disband')+'</div>'
  }
  function edit(){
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
    const list=guards().map(p=>{
      const previous=owner(p.id),selected=chosen.has(p.id)
      const other=previous&&previous.id!==id
      if(selected&&other)transfers++
      return act('toggle:'+p.id,glyph(insignia[p.specialty])+'<span>'+escape(p.name)+'</span><small>'+
        (other?(selected?'From ':'')+escape(previous.name):condition(p))+'</small><b>'+(selected?'✓':'+')+'</b>',{active:selected,className:'mc-entry'})
    }).join('')
    return '<div class="mh-summary"><h3>'+title+'</h3>'+chosen.size+' selected</div>'+
      (tab==='wards'?'<p>Defend '+escape(ward(id)!.name)+'</p>':'')+name+
      '<div class="mh-roster">'+(list||'<p>Hire guards in Roster first.</p>')+'</div>'+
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
      (sim.companies.map(row).join('')||'<p>Group guards for shared orders or give them a ward to defend.</p>')+'</div>'
  }
  function show(key:Tab,target=''){
    tab=key;id=target;editor=undefined
  }
  function run(key:string,value:string,selection:string[]){
    const c=company(id),w=ward(id)
    switch(key){
      case 'companies':case 'wards':show(key);break
      case 'company':show('companies',value);break
      case 'ward':show('wards',value);if(ward(value))locate(ward(value)!.center);break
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
      case 'cancel':editor=undefined;break
      case 'posting':case 'disband':case 'assign':editor=key;break
      case 'recall':{
        const unit=company(value),home=ward(unit?.wardId)
        if(!home||!unit)return 'Choose a ward first.'
        const group=roster(unit).filter(p=>selection.includes(p.id)&&fit(p)&&p.order!=='scout')
        if(!group.length)return 'No available guards. Scouts finish their patrol first.'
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
    const exact=c&&c.members.length===ids.length&&ids.every(p=>c.members.includes(p))
    if(c&&(exact||ids.length===1)){
      const home=ward(c.wardId)
      const link=act('company:'+c.id,escape(c.name)+' ›',{className:'mc-entry',icon:'crest'})
      const diverted=home&&guards().some(p=>ids.includes(p.id)&&fit(p)&&p.order!=='ward'&&p.order!=='scout')
      const recall=diverted?act('recall:'+c.id,'Return to '+escape(home.name),{
        className:'mh-link',tip:'Resume ward duty. Scouts finish their patrol first.'}):''
      return '<div class="mc-row">'+link+'</div>'+recall
    }
    return act('form','Form company ›',{className:'mh-link',icon:'crest'})
  }
  return {render,run,selectionLink,get tab(){return tab},get editing(){return !!editor},
    get highlight(){return highlight},
    get draft(){return draft},set draft(value:string){draft=value}}
}
