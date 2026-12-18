import {refuges,refugeAt,type Refuge} from './manor-refuge.ts'
import {interrupt,type villageLife} from './manor-life.ts'
import type {Person,Building,Point} from './manor-sim.ts'

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

export function shelterPlan(buildings:Building[],people:Person[],life:ReturnType<typeof villageLife>){
  let sites:Refuge[]=[],stamp='',dirty=true
  // Commissioning a building reserves its pad. Construction ticks and
  // ordinary damage don't move refuge spots, but a breach closes the yard.
  function openings(line:{hp?:number;gateHP?:number[];edgeHP?:number[]}){
    return Number((line.hp??100)>0)+'g'+line.gateHP?.map(v=>Number(v<=0)).join('')+'e'+line.edgeHP?.map(v=>Number(v<=0)).join('')
  }
  function layout(){
    const key=buildings.map(b=>b.id+':'+Number(b.progress===1&&b.hp>0)+':'+(b.kind==='wall'?openings(b)+b.dividers?.map(openings).join('/'):'')).join('/')
    if(key!==stamp){
      stamp=key
      life.refresh()
      sites=refuges(buildings,life.clear)
      dirty=true
    }
    return sites
  }
  function release(p:Person){
    p.sheltered=false
    delete p.refuge
    delete p.refugeSpot
    if(p.activity==='sheltering')interrupt(p)
    dirty=true
  }
  function clear(){
    for(const p of people)release(p)
  }
  function assign(){
    layout()
    if(!dirty)return
    const free=sites.map(site=>({site,places:site.spots?.slice()??Array<Point>(site.capacity).fill(site.at)}))
    const waiting:Person[]=[]
    const displaced=new Set<Person>()
    // Honour existing reservations across save/load and mid-alarm hiring.
    for(const p of people){
      if(p.job==='guard')continue
      const room=free.find(r=>r.site.id===p.refuge)
      const slot=room?.places.findIndex(at=>!p.refugeSpot||distance(at,p.refugeSpot)<.01)??-1
      if(room&&slot>=0){
        const goal=room.places[slot]
        // A reservation survives a reload or a breach, but the route to
        // its particular door can change. Never count a distant arrival.
        if(p.sheltered&&distance(p,goal)>.75)p.sheltered=false
        if(p.sheltered||life.reachable(p,goal)){room.places.splice(slot,1);continue}
      }
      if(p.refugeSpot&&!room)displaced.add(p)
      if(p.refuge||p.sheltered)release(p)
      waiting.push(p)
    }
    // Prefer staying in the same court. For arrivals from outside, use
    // the nearest reachable place. Never reserve a spot behind a sealed path.
    for(const p of waiting){
      const here=refugeAt(sites,p)
      const choices=free.filter(r=>r.places.length).map(room=>{
        const {site,places}=room
        const at=site.spots?places.reduce((a,b)=>distance(p,a)<=distance(p,b)?a:b):site.at
        // Fill surviving yards first. Overflow uses the nearest available
        // indoor door, which may be the keep in another part of the castle.
        const priority=site===here?0:displaced.has(p)&&!site.spots?2:1
        return {room,at,priority,travel:distance(p,at)}
      }).sort((a,b)=>a.priority-b.priority||a.travel-b.travel)
      for(const {room,at} of choices){
        const slot=life.reachable(p,at)?room.places.indexOf(at):
          room.site.spots?room.places.findIndex(q=>life.reachable(p,q)):-1
        if(slot<0)continue
        const [goal]=room.places.splice(slot,1)
        p.refuge=room.site.id
        if(room.site.spots)p.refugeSpot=goal
        break
      }
    }
    dirty=false
  }
  function walk(p:Person,dt:number){
    if(p.sheltered)return
    const site=sites.find(s=>s.id===p.refuge)
    if(!site){
      if(p.activity!=='sheltering'){interrupt(p);p.activity='sheltering'}
      p.task='No reachable shelter'
      return
    }
    p.sheltered=life.shelter(p,p.refugeSpot??site.at,dt)
    p.task=(p.sheltered?'Sheltered · ':'Heading to ')+site.name
  }
  function status(){
    return layout().map(site=>{
      const assigned=people.filter(p=>p.refuge===site.id)
      return {...site,assigned:assigned.length,arrived:assigned.filter(p=>p.sheltered).length}
    })
  }
  return {assign,walk,release,clear,status,layout,reset(){stamp='';dirty=true}}
}
