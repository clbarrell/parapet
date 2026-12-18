import {bracingAt} from './manor-assault.ts'
import type {Company} from './manor-command.ts'
import type {WallSegment,wardGraph} from './manor-layers.ts'
import type {Enemy,Person,Point} from './manor-sim.ts'

type Graph=ReturnType<typeof wardGraph>
type Ward={id:string,name:string}
export type ReinforcementRequest={
  companyId:string,wardId:string,at:Point,attackers:number,arrived:boolean,
  donorId?:string,guardId?:string,post?:Point,held?:boolean,
  local?:{id:string,post:Point},since:number,last:number,retry:number
}
type Watch={
  people:Person[],companies:()=>Company[],active:(c:Company)=>boolean,
  ready:(p:Person)=>boolean,minimum:(c:Company)=>number,
  clear:(x:number,z:number)=>boolean,reachable:(from:Point,to:Point)=>boolean,
  tell:(message:string)=>void
}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

// A request borrows a post, never a roster slot. The normal ward order
// takes over as soon as the captain releases the guard.
export function createReinforcements(w:Watch){
  let calls:ReinforcementRequest[]=[]
  const company=(id?:string)=>w.companies().find(c=>c.id===id)
  const guard=(id?:string)=>w.people.find(p=>p.id===id)
  const name=(c:Company)=>guard(c.captainId)?.name??c.name
  const loan=(id:string)=>calls.find(r=>r.guardId===id)
  function post(id:string){
    return loan(id)?.post??calls.find(r=>r.local?.id===id)?.local?.post
  }
  const requests=()=>calls.filter(r=>r.last-r.since>=1-1e-6)
  function release(r:ReinforcementRequest){
    const p=guard(r.guardId)
    if(p)p.journey=undefined
    delete r.guardId
    delete r.donorId
    delete r.post
    r.arrived=false
  }
  function holdReinforcements(id:string,hold:boolean){
    const r=calls.find(q=>q.companyId===id)
    if(!r)return 'That request has ended.'
    r.held=hold
    r.retry=0
    if(hold)release(r)
  }
  function override(id:string){
    for(const r of calls)if(r.local?.id===id)delete r.local
    const r=loan(id)
    if(r)holdReinforcements(r.companyId,true)
  }
  function cancel(id:string){
    calls=calls.filter(r=>{
      if(r.companyId===id||r.donorId===id)release(r)
      return r.companyId!==id
    })
  }
  function reset(){
    for(const r of calls)release(r)
    calls=[]
  }
  function restore(saved:ReinforcementRequest[]=[]){
    calls=[]
    for(const r of saved){
      const owner=company(r.companyId),donor=company(r.donorId)
      if(!owner||!w.active(owner)||owner.wardId!==r.wardId||calls.some(q=>q.wardId===r.wardId))continue
      if(r.guardId&&(!donor||!w.active(donor)||!donor.members.includes(r.guardId)||loan(r.guardId)||
        !r.post||!w.ready(guard(r.guardId)!)||donor.captainId===r.guardId))continue
      calls.push({...r})
    }
  }
  function position(graph:Graph,segment:WallSegment,p:Person){
    // Search on the protected side, including wall spans with no gate.
    const c=Math.cos(segment.angle),s=Math.sin(segment.angle)
    for(const depth of [1.8,2.8,3.6])for(const side of [0,-2,2,-1,1]){
      const x=segment.x+side*c-depth*s,z=segment.z-side*s-depth*c
      const at={x,z}
      if(graph.at(at)!==segment.to||!w.clear(x,z))continue
      if(calls.some(r=>r.local&&distance(r.local.post,at)<1||r.post&&distance(r.post,at)<1))continue
      if(w.people.some(q=>q!==p&&q.job==='guard'&&q.hp>0&&distance(q,at)<.85))continue
      if(w.reachable(p,at))return at
    }
  }
  function tick(graph:Graph|undefined,wards:Ward[],enemies:Enemy[],time:number){
    if(!graph||!w.companies().some(w.active)){reset();return}
    const fronts=new Map<WallSegment,number>()
    const threatened=new Set<string>()
    for(const e of enemies){
      const at=e.obstruction
      if(!at||e.hp<=0||e.retreating||distance(e,at)>8)continue
      // Restored enemies carry copies of the segment. Resolve the live
      // secure side again after breaches, including reversed dividers.
      const s=graph.exposed.find(q=>distance(q,at)<.1)
      if(!s)continue
      threatened.add(wards[s.to].id)
      fronts.set(s,(fronts.get(s)??0)+1)
    }
    const available=(c:Company)=>!!c.wardId&&w.active(c)&&
      graph.wards[wards.findIndex(q=>q.id===c.wardId)]?.secure
    const roster=(c:Company)=>w.people.filter(p=>c.members.includes(p.id)&&w.ready(p)&&!loan(p.id))
    const pressure=[...fronts].map(([s,n])=>({s,n,need:n-bracingAt(s,w.people,graph)}))
      .sort((a,b)=>b.need-a.need||b.n-a.n)
    // Hold the commitment while the enemy is still there. Counting the
    // arriving guard against their own request would cause constant recalls.
    calls=calls.filter(r=>{
      const c=company(r.companyId)
      const front=pressure.find(f=>wards[f.s.to].id===r.wardId&&distance(f.s,r.at)<.1)
      if(!c||!available(c)||c.wardId!==r.wardId||(!front&&(time-r.last>=4||r.last-r.since<1-1e-6))){
        release(r)
        return false
      }
      if(front){
        if(front.n<2&&r.last-r.since<1-1e-6)return false
        r.last=time
        if((front.need<=0||front.n<2)&&!r.guardId&&!r.held&&!r.local)return false
      }
      r.attackers=front?.n??0
      if(r.guardId){
        const d=company(r.donorId),p=guard(r.guardId)
        if(!d||!available(d)||d.wardId===r.wardId||threatened.has(d.wardId!)||
          !p||!d.members.includes(p.id)||!w.ready(p)||roster(d).length<w.minimum(d)){
          if(d&&p&&p.hp>0&&threatened.has(d.wardId!))w.tell(name(d)+' calls '+p.name+' back to defend home.')
          release(r)
        }else r.arrived=wards[graph.at(p)]?.id===r.wardId&&distance(p,r.at)<4.5
      }
      return true
    })
    for(const {s,n,need} of pressure){
      const ward=wards[s.to]
      if(n<2||need<=0||calls.some(r=>r.wardId===ward.id))continue
      const c=w.companies().find(q=>q.wardId===ward.id&&available(q))
      if(c)calls.push({wardId:ward.id,companyId:c.id,at:{x:s.x,z:s.z},attackers:n,
        since:time,last:time,retry:0,arrived:false})
    }
    for(const r of requests()){
      const owner=company(r.companyId)!
      if(r.local&&(!owner.members.includes(r.local.id)||!w.ready(guard(r.local.id)!)))delete r.local
      if(r.retry>time||r.attackers<2)continue
      const first=!r.retry
      r.retry=time+1
      const front=pressure.find(f=>distance(f.s,r.at)<.1)!
      // Do not leave an attacked curtain empty while the rest of the
      // company stands at the gates. Keep the captain at their post.
      if(!r.local&&front.s.gate===undefined){
        const spare=roster(owner).filter(p=>p.id!==owner.captainId&&!p.archer&&!p.fighting)
          .sort((a,b)=>distance(a,r.at)-distance(b,r.at))[0]
        if(spare){
          const slot=position(graph,front.s,spare)
          if(slot)r.local={id:spare.id,post:slot}
        }
      }
      if(r.guardId||r.held||front.need<=0)continue
      const candidates=w.companies().flatMap(d=>{
        if(!available(d)||threatened.has(d.wardId!)||calls.some(q=>q.donorId===d.id||q.wardId===d.wardId))return []
        const home=roster(d).filter(p=>wards[graph.at(p)]?.id===d.wardId)
        if(home.length<=w.minimum(d))return []
        return home.filter(p=>p.id!==d.captainId&&!p.archer&&!p.fighting&&!p.onWall)
          .map(p=>({p,d}))
      }).sort((a,b)=>distance(a.p,r.at)-distance(b.p,r.at))
      const captain=name(owner),target=wards[front.s.to].name
      for(const {p,d} of candidates){
        const post=position(graph,front.s,p)
        if(!post)continue
        r.donorId=d.id;r.guardId=p.id;r.post=post
        p.journey=undefined
        w.tell(captain+' calls for help at '+target+'. '+name(d)+' sends '+p.name+'.')
        break
      }
      if(first&&!r.guardId)w.tell(captain+' calls for help at '+target+'. No spare guards.')
    }
  }
  return {tick,loan,post,requests,override,cancel,reset,holdReinforcements,restore,snapshot:()=>calls}
}
