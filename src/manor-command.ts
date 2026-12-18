import {createReinforcements,type ReinforcementRequest} from './manor-reinforcements.ts'
import {wallParts} from './manor-wall-parts.ts'
import {contains,type Enclosure} from './manor-enclosure.ts'
import {wardGraph} from './manor-layers.ts'
import type {Refuge} from './manor-refuge.ts'
import type {Building,Order,Person,Point,Enemy} from './manor-sim.ts'
import {interrupt} from './manor-life.ts'

type Place={id:string,name:string,center:Point}
export type NamedWard=Place & {
  points:Point[],secure:boolean,fallbackId?:string,capacity:number,
  damaged:ReturnType<typeof wallParts>
  buildings:string[],residents:string[],guards:string[],sheltered:string[]
}
export type Company={
  id:string,name:string,members:string[],wardId?:string,captainId?:string,delegated?:boolean
  declinedRelief?:string[]
}
type Ledger={places:Place[],companies:Company[],wardSerial:number,companySerial:number,support?:ReinforcementRequest[]}
const title=(value:string)=>value.trim().replace(/\s+/g,' ')
function nameError(value:string,others:{id:string,name:string}[],id?:string){
  if(!value||value.length>32||/[<>"&\x00-\x1f]/.test(value))return 'Choose a name of 1–32 characters without special punctuation.'
  if(others.some(o=>o.id!==id&&o.name.toLowerCase()===value.toLowerCase()))return 'That name is already in use.'
}

// An interior anchor survives reordered edges and changes to graph indices.
// The mean of the vertices can lie outside a concave yard.
function anchor(points:Point[]){
  const center={x:0,z:0}
  for(const p of points){center.x+=p.x/points.length;center.z+=p.z/points.length}
  if(contains(points,center))return center
  for(const [i,a] of points.entries()){
    const b=points[(i+1)%points.length]
    const angle=Math.atan2(b.z-a.z,b.x-a.x)
    for(const d of [.5,-.5,.05,-.05]){
      const p={x:(a.x+b.x)/2+d*Math.sin(angle),z:(a.z+b.z)/2-d*Math.cos(angle)}
      if(contains(points,p))return p
    }
  }
  return center
}

export function commandLedger(people:Person[],buildings:Building[],circuit:()=>Building|undefined,
  shelters:()=>Refuge[],clear:(x:number,z:number)=>boolean,training:(p:Person)=>boolean,reachable:(a:Point,b:Point)=>boolean,tell:(message:string)=>void){
  let places:Place[]=[],companies:Company[]=[],wardSerial=0,companySerial=0
  let previous:ReturnType<typeof wardGraph>|undefined
  const perimeters=new Map<number,Enclosure>()
  function sync(){
    const wall=circuit(),graph=wall&&wardGraph(wall)
    if(previous===graph&&(graph||!places.length))return graph
    previous=graph
    perimeters.clear()
    const before=places,usedNames=new Set(before.map(w=>w.name.toLowerCase()))
    places=graph?.wards.map(({points,id})=>{
      const old=before.find(p=>contains(points,p.center))
      if(old)return old
      const serial=++wardSerial
      let name=id===0?'Hall ward':'Outer ward '+(serial-1)
      let suffix=serial
      while(usedNames.has(name.toLowerCase()))name='Ward '+(++suffix)
      usedNames.add(name.toLowerCase())
      return {id:'ward-'+serial,name,center:anchor(points)}
    })??[]
    // A merge retains the older (inner) name and absorbs both companies.
    for(const c of companies)if(c.wardId){
      const old=before.find(w=>w.id===c.wardId)
      c.wardId=old&&graph?places[graph.at(old.center)]?.id:undefined
      if(!c.wardId)stopDelegating(c)
      if(!c.wardId)for(const id of c.members){
        const p=guard(id)
        if(p)duty(p,false)
      }
    }
    return graph
  }
  function fallback(i:number){
    const g=previous!
    if(g.wards[i].secure)return i
    const near=g.segments.find(s=>s.from===i&&g.wards[s.to]?.secure||s.to===i&&g.wards[s.from]?.secure)
    if(near)return near.from===i?near.to:near.from
    return g.wards.findIndex(w=>w.secure)
  }
  function wards():NamedWard[]{
    const graph=sync()
    if(!graph)return []
    const sites=shelters()
    const damaged=wallParts(circuit()!).filter(p=>p.hp<100).sort((a,b)=>a.hp-b.hp)
    return graph.wards.map(({id,points,secure})=>{
      const lots=buildings.filter(b=>b.kind!=='wall'&&!b.masonry&&graph.at(b)===id).map(b=>b.id)
      const refuge=sites.filter(s=>s.kind==='courtyard'?s.id==='yard-'+id:lots.includes(s.id))
      return {...places[id],points,secure,fallbackId:secure?undefined:places[fallback(id)]?.id,
        damaged:damaged.filter(p=>graph.segments.some(s=>(s.from===id||s.to===id)&&s.divider===p.index&&
          p.part===(s.gate===undefined?'edge-'+s.edge:'gate-'+s.gate))),
        buildings:lots,capacity:refuge.reduce((n,s)=>n+s.capacity,0),
        residents:people.filter(p=>lots.includes(p.homeId)).map(p=>p.id),
        sheltered:people.filter(p=>p.sheltered&&refuge.some(s=>s.id===p.refuge)).map(p=>p.id),
        guards:people.filter(p=>p.job==='guard'&&p.hp>0&&graph.at(p)===id).map(p=>p.id)}
    })
  }
  function refugeName(site:Refuge){
    if(site.kind!=='courtyard')return site.name
    sync()
    return places[Number(site.id.slice(5))]?.name??site.name
  }
  function renameWard(id:string,name:string){
    sync()
    const w=places.find(w=>w.id===id)
    if(!w)return 'Choose an existing ward.'
    const error=nameError(title(name),places,id)
    if(error)return error
    w.name=title(name)
  }
  const company=(id:string)=>companies.find(c=>c.id===id)
  const guard=(id:string)=>people.find(p=>p.id===id&&p.job==='guard')
  const membership=(id:string)=>companies.find(c=>c.members.includes(id))
  function duty(p:Person,posted:boolean){
    if(p.order==='scout'||p.order==='assist'||p.order==='attack'){
      if(posted||p.standing==='ward')p.standing=posted?'ward':'village'
      return
    }
    if(p.standing==='ward')p.standing=undefined
    if(!posted&&p.order!=='ward')return
    interrupt(p)
    p.station=undefined;p.targetId=undefined;p.march=undefined
    p.order=posted?'ward':'village'
  }
  const fit=(p:Person)=>p.hp>0&&!p.woundedUntil
  const leader=(c:Company)=>c.captainId?guard(c.captainId):undefined
  function captainLock(id:string,personId:string){
    const c=company(id),p=guard(personId)
    if(!c)return 'Choose an existing company.'
    if(!p||!c.members.includes(personId))return 'Choose a guard in this company.'
    if(!fit(p))return 'Wait for recovery.'
    if(p.order==='scout')return 'Wait for the scout to return.'
    if(p.xp<25)return 'Needs 25 guard XP.'
  }
  function pause(c:Company){
    const captain=leader(c)
    if(!captain)return 'Appoint a captain.'
    if(!c.wardId)return 'Assign a ward.'
    if(!c.delegated)return 'Manual command.'
    if(!fit(captain))return 'Captain wounded.'
    if(captain.order==='scout')return 'Captain scouting.'
    if(captain.order!=='ward')return 'Captain on other orders.'
  }
  const minimum=(c:Company)=>Math.ceil(c.members.length/2)
  const members=(c:Company)=>people.filter(p=>c.members.includes(p.id))
  const onPost=(p:Person)=>fit(p)&&p.order==='ward'&&!training(p)
  const support=createReinforcements({people,companies:()=>companies,active:c=>!pause(c),
    minimum,ready:onPost,clear,reachable,tell})
  function coordinate(enemies:Enemy[],time:number){
    support.tick(sync(),places,enemies,time)
  }
  function commandStatus(id:string){
    const c=company(id)
    const reason=c?pause(c):'Choose an existing company.'
    const roster=c?members(c):[]
    return {active:!reason,reason,minimum:c?minimum(c):0,onDuty:roster.filter(p=>onPost(p)&&!support.loan(p.id)).length,
      trainees:roster.filter(training).map(p=>p.id),reliefId:people.find(p=>p.reliefFor===id)?.id}
  }
  const needsRelief=(c:Company)=>!pause(c)&&members(c).some(p=>!fit(p)||p.order==='scout')
  function releaseRelief(p:Person,order?:Order){
    // A direct order must not let another captain borrow the same guard
    // on the next watch tick. Each refusal expires with its own shortage.
    if(order&&(order==='village'||p.reliefFor)){
      for(const c of companies){
        if(needsRelief(c)&&!c.declinedRelief?.includes(p.id))(c.declinedRelief??=[]).push(p.id)
      }
    }
    if(!p.reliefFor)return
    delete p.reliefFor
    duty(p,false)
  }
  function clearRelief(c:Company){
    for(const p of people)if(p.reliefFor===c.id)releaseRelief(p)
    delete c.declinedRelief
  }
  function stopDelegating(c:Company){
    support.cancel(c.id)
    delete c.delegated
    clearRelief(c)
  }
  function appointCaptain(id:string,personId?:string){
    const c=company(id)
    if(!c)return 'Choose an existing company.'
    if(personId!==undefined){
      const error=captainLock(id,personId)
      if(error)return error
    }
    if(c.captainId===personId)return
    stopDelegating(c)
    c.captainId=personId
  }
  function delegate(id:string,enabled:boolean){
    sync()
    const c=company(id)
    if(!c)return 'Choose an existing company.'
    if(!enabled){stopDelegating(c);return}
    if(!c.captainId)return 'Appoint a captain.'
    if(!c.wardId)return 'Assign a ward.'
    c.delegated=true
    for(const p of members(c)){
      if(p.order!=='scout')p.order='ward'
      duty(p,true)
    }
  }
  const village=(p:Person)=>p.job==='guard'&&fit(p)&&p.order==='village'&&!training(p)
  function relief(){
    for(const c of companies){
      if(!c.delegated)continue
      if(!needsRelief(c)){
        if(c.declinedRelief||people.some(p=>p.reliefFor===c.id))clearRelief(c)
        continue
      }
      const helping=people.find(p=>p.reliefFor===c.id)
      if(helping){
        if(fit(helping)&&helping.order==='ward'&&people.some(village))continue
        releaseRelief(helping)
      }
      const patrol=people.filter(village)
      if(patrol.length<=1)continue
      const spare=patrol.find(p=>!membership(p.id)&&!p.fighting&&!c.declinedRelief?.includes(p.id))
      if(spare){
        spare.reliefFor=c.id
        duty(spare,true)
      }
    }
  }
  function mayTrain(p:Person){
    if(p.reliefFor)return false
    if(p.order==='village'&&people.some(q=>q.reliefFor)&&!people.some(q=>q!==p&&village(q)))return false
    if(p.order!=='ward')return true
    const c=membership(p.id)
    return !c||!!pause(c)||members(c).filter(q=>q!==p&&onPost(q)).length>=minimum(c)
  }
  function detach(id:string){
    support.override(id)
    const c=membership(id)
    if(c?.captainId===id)appointCaptain(c.id)
    if(c)c.members=c.members.filter(member=>member!==id)
    const p=guard(id)
    if(p){releaseRelief(p);duty(p,false)}
  }
  function setCompanyMembers(id:string,ids:string[]){
    const c=company(id)
    if(!c)return 'Choose an existing company.'
    const members=[...new Set(ids)]
    if(members.some(id=>!guard(id)))return 'Only guards can join a company.'
    for(const old of c.members)if(!members.includes(old))detach(old)
    for(const member of members)if(!c.members.includes(member)){
      detach(member)
      if(c.wardId)duty(guard(member)!,true)
    }
    c.members=members
  }
  function createCompany(name:string,ids:string[]){
    const error=nameError(title(name),companies)
    if(error)return error
    if(!ids.length||ids.some(id=>!guard(id)))return 'Choose at least one guard.'
    const id='company-'+(++companySerial)
    companies.push({id,name:title(name),members:[]})
    return setCompanyMembers(id,ids)
  }
  function renameCompany(id:string,name:string){
    const c=company(id)
    if(!c)return 'Choose an existing company.'
    const error=nameError(title(name),companies,id)
    if(error)return error
    c.name=title(name)
  }
  function disbandCompany(id:string){
    const error=setCompanyMembers(id,[])
    if(error)return error
    companies.splice(companies.findIndex(c=>c.id===id),1)
  }
  function defendWard(id:string,wardId?:string){
    sync()
    const c=company(id)
    if(!c)return 'Choose an existing company.'
    if(wardId!==undefined&&!places.some(w=>w.id===wardId))return 'Choose an existing ward.'
    if(c.wardId!==wardId)support.cancel(id)
    if(!wardId)stopDelegating(c)
    c.wardId=wardId
    for(const member of c.members)duty(guard(member)!,!!wardId)
  }
  function wardIndex(p:Person){
    const id=(p.reliefFor?company(p.reliefFor):membership(p.id))?.wardId
    return places.findIndex(w=>w.id===id)
  }
  // Assign openings in guard order once per tick. Companies sharing a ward,
  // including a retreating company, draw from the same set of free posts.
  const ranks=new Map<number,{bows:number,foot:number,taken:Point[]}>()
  function beginWatch(){ranks.clear()}
  function post(p:Person,wallPosts:(yard:Enclosure)=>(Point & {deck?:number})[]){
    const reinforcement=support.post(p.id)
    if(reinforcement)return reinforcement
    const graph=sync(),home=wardIndex(p)
    if(!graph||home<0)return
    // If every ward is overrun, make a last stand in the hall ward.
    const index=Math.max(0,fallback(home))
    let rank=ranks.get(index)
    if(!rank){rank={bows:0,foot:0,taken:[]};ranks.set(index,rank)}
    const gates=graph.segments.filter(s=>s.gate!==undefined&&(s.to===index||s.from===index))
    if(p.archer&&graph.wards[index].secure&&gates.length){
      let perimeter=perimeters.get(index)
      if(!perimeter){
        perimeter={points:graph.wards[index].points,gates,timber:0,gold:0,work:0}
        perimeters.set(index,perimeter)
      }
      const bows=wallPosts(perimeter)
      if(rank.bows<bows.length)return bows[rank.bows++]
    }
    // Cover the exposed entrances before gates between secure courtyards.
    const front=gates.filter(s=>!graph.wards[s.to===index?s.from:s.to]?.secure)
    const openings=front.length?front:gates
    const target=places[index].center
    const gap=p.mounted?2.4:1
    const free=(pt:Point)=>graph.at(pt)===index&&clear(pt.x,pt.z)&&rank.taken.every(q=>Math.hypot(q.x-pt.x,q.z-pt.z)>=gap)
    for(let attempt=0;attempt<24*openings.length;attempt++){
      const slot=rank.foot++,at=openings[slot%openings.length]
      const n=Math.floor(slot/openings.length)
      const c=Math.cos(at.angle),s=Math.sin(at.angle)
      const side=(n%2?1:-1)*(1.25+Math.floor(n%6/2)*1.1)
      const depth=(at.to===index?-1:1)*(1.4+Math.floor(n/6)*1.2)
      const pt={x:at.x+side*c+depth*s,z:at.z-side*s+depth*c}
      if(free(pt)){
        rank.taken.push(pt)
        return pt
      }
    }
    // Narrow wards or crowded gates can leave no room for another rank.
    for(let r=1;r<=8;r++)for(let n=0;n<6*r;n++){
      const angle=n*Math.PI/(3*r)
      const pt={x:target.x+r*Math.sin(angle),z:target.z+r*Math.cos(angle)}
      if(free(pt)){
        rank.taken.push(pt)
        return pt
      }
    }
    return target
  }
  function canEngage(at:Point,target:Point){
    const g=previous
    if(!g)return true
    const index=g.at(at)
    return !g.wards[index]?.secure || index===g.at(target)
  }
  function snapshot():Ledger{
    sync()
    return {places,companies,wardSerial,companySerial,support:support.snapshot()}
  }
  function restore(data?:Ledger){
    previous=undefined
    if(data){
      const valid=(list:{id:string,name:string}[],prefix:string,serial:number)=>{
        const ids=new Set<string>()
        if(!Number.isSafeInteger(serial)||serial<0)throw Error('Invalid command serial')
        for(const item of list){
          const n=Number(item.id.slice(prefix.length))
          if(!Number.isInteger(n)||n<1||n>serial||item.id!==prefix+n||ids.has(item.id)||
            nameError(title(item.name),list,item.id))throw Error('Invalid command record')
          ids.add(item.id)
        }
      }
      valid(data.places,'ward-',data.wardSerial)
      valid(data.companies,'company-',data.companySerial)
    }
    places=data?.places.map(w=>({...w}))??[]
    companies=data?.companies.map(c=>({...c,members:c.members.slice()}))??[]
    wardSerial=data?.wardSerial??0
    companySerial=data?.companySerial??0
    const seen=new Set<string>()
    for(const c of companies){
      c.members=c.members.filter(id=>{
        if(!guard(id)||seen.has(id))return false
        seen.add(id);return true
      })
      if(!c.captainId||!c.members.includes(c.captainId)||leader(c)!.xp<25)delete c.captainId
      if(!c.captainId||!c.wardId||c.delegated!==true)delete c.delegated
      if(c.delegated&&Array.isArray(c.declinedRelief))c.declinedRelief=c.declinedRelief.filter(id=>guard(id))
      else delete c.declinedRelief
    }
    sync()
    support.restore(data?.support)
    const covered=new Set<string>()
    for(const p of people)if(p.reliefFor){
      if(!company(p.reliefFor)?.delegated||seen.has(p.id)||p.job!=='guard'||p.order!=='ward'||covered.has(p.reliefFor))
        delete p.reliefFor
      else covered.add(p.reliefFor)
    }
    for(const p of people)if(!p.reliefFor&&(p.order==='ward'||p.standing==='ward')&&!membership(p.id)?.wardId)duty(p,false)
  }
  return {support,coordinate,beginWatch,wards,refugeName,mayTrain,relief,releaseRelief,companies:()=>{sync();return companies},post,canEngage,snapshot,restore,detach,membership,
    actions:{holdReinforcements:support.holdReinforcements,captainLock,appointCaptain,delegate,commandStatus,createCompany,renameCompany,setCompanyMembers,disbandCompany,defendWard,renameWard}}
}
