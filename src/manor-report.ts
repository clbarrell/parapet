import {glyph,type HudIcon} from './manor-icons.ts'
import {defencePlan,postedAt,siteName,type DefencePlan} from './manor-briefing.ts'
import type {Manor,Building,Point} from './manor-sim.ts'
import type {button} from './manor-hud.ts'

export type Briefing={
  plan?:DefencePlan
  sites:Building[]
  camp?:Point
  title:string
  icon:HudIcon
  body:string
}
export const siteIcon=(b:Building):HudIcon=>b.kind==='cottage'?'house':b.kind==='farm'?'farm':b.kind==='keep'?'tower':'grain'

export function scoutBriefing(sim:Manor,selected:string[],targetId:string|undefined,atCamp:boolean,
  placing:boolean,ui:{button:typeof button,escape:(text:string)=>string,minutes:(n:number)=>string,canSee:(p:Point)=>boolean}):Briefing{
  const {button,escape,minutes}=ui
  const intel=sim.intel,camp=sim.camp,scout=sim.scoutReport
  const targets=scout?.targets??[]
  const target=targets.find(t=>t.site.id===targetId)??targets[0]
  const sites=targets.map(t=>t.site)
  const fromScout=intel?.source==='scout'
  const source=scout?escape(scout.name)+' · '+minutes(Math.floor(scout.at)):fromScout?'Earlier scout':intel?'Watchtower':'Lookout'
  const from=camp?(camp.z>50?'south':camp.x<0?'west':'east'):sim.raidTarget==='fields'?'the fields':'south'
  const phase=sim.phase
  const icon=fromScout?'scout':intel?'tower':'eye'
  const title=fromScout?'Scout report':intel?'Tower report':'Enemy camp'
  const home=atCamp&&camp
  const visible=sim.enemies.filter(e=>e.hp>0&&ui.canSee(e)).length
  const location=placing?'':home?button('reportHome',target?'Show targets':'Manor',{icon:'crest'}):
    visible?button('threat','Locate · '+visible+' in sight',{icon:'eye',tip:'Find visible raiders.'}):
    phase==='peace'&&camp?button('reportCamp','Camp ›',{icon:'eye',tip:'Locate their camp.'}):
    phase==='peace'?'':'<small>Out of sight</small>'
  const status=phase==='raid'?'Original orders':(phase==='peace'?'Gathering':'Marching')+' · '+minutes(sim.nextRaid-sim.time)+' to raid'
  let body='<div class="mh-summary"><strong>'+source+'</strong>'+location+'</div>'
  if(!intel){
    body+='<p>Camp to the '+from+'. A rider must return before we know their orders.</p>'
    return {title,body,sites,icon,camp:home?camp:undefined}
  }
  body+='<div class="mr-muster"><span>'+intel.count+' from '+from+'</span><span>'+status+'</span></div>'
  if(phase==='peace')body+='<progress aria-label="Muster progress" value="'+intel.progress+'" max="1"></progress>'
  if(!target){
    const rider=sim.people.find(p=>p.job==='guard'&&p.order==='scout')
    const scouting=rider?escape(rider.name)+(rider.returning?' is returning.':' is scouting.'):
      phase==='peace'?'Select a guard and choose Scout for specific targets.':'No detailed orders received.'
    body+='<h3>Likely target · '+intel.intent+'</h3><p>'+scouting+'</p>'
    if(!placing)body+='<div class="mh-actions">'+(rider?button('locate:'+rider.id,'Locate scout',{icon:'horse'}):button('watch','Garrison',{icon:'helm'}))+'</div>'
    return {title,body,sites,icon,camp:home?camp:undefined}
  }
  body+='<div class="mh-rule">'+(phase==='raid'?'Reported targets':'Raid targets')+'</div><div class="mr-sites">'+
    targets.map(t=>{
      const {site,count}=t,posted=postedAt(sim,t).length
      const watch=posted?'<small class="mr-posted" aria-label="'+posted+' posted">'+glyph('pennant')+posted+'</small>':''
      return button('reportSite:'+site.id,
        '<span>'+siteName(sim,site)+'</span>'+watch+'<small>'+count+(count===1?' raider':' raiders')+'</small>',
        {active:!home&&target.site===site,disabled:placing,className:'mh-choice',icon:siteIcon(site),tip:placing?'Finish your plan before moving the camera.':'Show '+siteName(sim,site)+' on the map.'})
    }).join('')+'</div>'
  if(home)return {title,body,sites,icon,camp}
  const plan=defencePlan(sim,target,selected)
  const {house,entry,posts,stationed}=plan
  const family=target.site.kind==='cottage'?sim.household(target.site).residents:[]
  const stakes=family.length?escape(family[0].name)+(family.length===1?' lives here':' + '+(family.length-1)+' live here'):
    target.site.kind==='farm'?'Harvest at risk':target.site.kind==='keep'?'Reserve at risk':'Supplies at risk'
  const inspect=entry?(house?'Gatehouse':entry.name):plan.title
  const nearby=plan.present+(plan.present===1?' guard nearby':' guards nearby')
  body+='<div class="mr-entry"><small>'+(entry?'Likely entry':'Open approach')+'</small>'+
    button('inspectObjective',inspect+' ›',{icon:entry?'gate':siteIcon(target.site),disabled:placing,
      tip:placing?'Finish your plan before inspecting.':entry?'Inspect this crossing. Raiders may change course.':'Inspect this site.'})+'</div>'+
    '<div class="mr-impact"><span>'+stakes+'</span><span>'+nearby+'</span></div>'
  if(stationed.length)body+='<small class="mr-posted">'+glyph('pennant')+stationed.length+' posted here until all clear</small>'
  const count=posts.length
  const action='Post '+count+(plan.manual?' selected':stationed.length?' more':count===1?' guard':' guards')
  const tip=(plan.manual?'Reassign ':'From village patrol · ')+posts.map(p=>p.guard.name+(p.guard.archer?' (archer)':'')).join(', ')+'. Defend the marked ground until the all clear.'
  if(placing)body+='<p>Close to continue your plan.</p>'
  else{
    const post=count?button('postPatrol',action,{icon:'pennant',tip}):''
    if(count&&plan.selectedCount>stationed.length+count)body+='<small>Room for '+count+' more here.</small>'
    if(plan.diverts)body+='<small class="mh-short">This overrides company duty.</small>'
    if(!count&&!stationed.length)body+='<small>'+(plan.manual?'Select available guards or right-click a post.':'No free patrol. Select guards to move.')+'</small>'
    body+='<div class="mh-actions">'+post+button('watch','Garrison',{icon:'helm'})+'</div>'
  }
  return {plan,sites,title,icon,body}
}
