import {refuges,refugeAt,type Refuge} from './manor-refuge.ts'
import {interrupt,type villageLife} from './manor-life.ts'
import type {Person,Building,Point} from './manor-sim.ts'

const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
type Place={site:Refuge;at:Point}

export function shelterPlan(buildings:Building[],people:Person[],life:ReturnType<typeof villageLife>){
  let sites:Refuge[]=[],stamp='',dirty=true
  const waitingReason=new Map<Person,string>()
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
    waitingReason.clear()
    for(const p of people)release(p)
  }
  // Reserve places locally in recall order. A preview can stop at its
  // resident without interrupting anyone's current journey.
  function* allocations(){
    const free=sites.map(site=>({site,places:site.spots?.slice()??Array<Point>(site.capacity).fill(site.at)}))
    const waiting:Person[]=[]
    const displaced=new Set<Person>()
    // Honour existing reservations across save/load and mid-alarm hiring.
    for(const p of people){
      if(p.job==='guard')continue
      const room=p.refuge?free.find(r=>r.site.id===p.refuge):undefined
      const slot=room?.places.findIndex(at=>!p.refugeSpot||distance(at,p.refugeSpot)<.01)??-1
      if(room&&slot>=0){
        const goal=room.places[slot]
        // A reservation survives a reload or a breach, but the route to
        // its particular door can change. Never count a distant arrival.
        const arrived=p.sheltered&&distance(p,goal)<=.75
        if(arrived||life.reachable(p,goal)){
          room.places.splice(slot,1)
          yield {p,place:{site:room.site,at:goal},retained:true,arrived}
          continue
        }
      }
      if(p.refugeSpot&&!room)displaced.add(p)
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
      let place:Place|undefined
      for(const {room,at} of choices){
        const slot=life.reachable(p,at)?room.places.indexOf(at):
          room.site.spots?room.places.findIndex(q=>q!==at&&life.reachable(p,q)):-1
        if(slot<0)continue
        const [goal]=room.places.splice(slot,1)
        place={site:room.site,at:goal}
        break
      }
      const reason=place?undefined:choices.length?'Route blocked':sites.length?'Shelters full':'No safe shelter'
      yield {p,place,reason,retained:false,arrived:false}
    }
  }
  function preview(person:Person,called=false):{place?:Place,reason?:string}{
    if(person.job==='guard')return {}
    layout()
    if(called){
      const site=sites.find(r=>r.id===person.refuge)
      return site?{place:{site,at:person.refugeSpot??site.at}}:{reason:waitingReason.get(person)}
    }
    for(const {p,place,reason} of allocations())if(p===person)return {place,reason}
    return {}
  }
  function assign(){
    layout()
    if(!dirty)return
    waitingReason.clear()
    for(const {p,place,reason,retained,arrived} of allocations()){
      if(retained){p.sheltered=arrived;continue}
      if(p.refuge||p.sheltered)release(p)
      if(!place){if(reason)waitingReason.set(p,reason);continue}
      p.refuge=place.site.id
      if(place.site.spots)p.refugeSpot=place.at
    }
    dirty=false
  }
  function walk(p:Person,dt:number){
    if(p.sheltered)return
    const site=sites.find(s=>s.id===p.refuge)
    if(!site){
      if(p.activity!=='sheltering'){interrupt(p);p.activity='sheltering'}
      p.task=waitingReason.get(p)??'Waiting for shelter'
      return
    }
    p.sheltered=life.shelter(p,p.refugeSpot??site.at,dt)
    p.task=(p.sheltered?'Sheltered · ':'Heading to ')+site.name
    if(p.sheltered)return site
  }
  function status(){
    return layout().map(site=>{
      const assigned=people.filter(p=>p.refuge===site.id)
      return {...site,assigned:assigned.length,arrived:assigned.filter(p=>p.sheltered).length}
    })
  }
  return {assign,preview,walk,release,clear,status,layout,reset(){waitingReason.clear();stamp='';dirty=true}}
}
