import {harvestLane} from './manor-farm.ts'
import {startWalk,watchWalks,type WalkInProgress,type WalkRecord} from './manor-journeys.ts'
import type {StreetMap} from './manor-streets.ts'
import {squareStalls} from './manor-square.ts'
import {personScale} from './manor-scale.ts'
import { createRoutes } from './manor-routes.ts'
import { patrolPosts } from './manor-patrol.ts'
import { footprint,localPoint,type Person,type Building,type Point,type Stock,type Commodity } from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

export type Cargo=Commodity|'fish'|'goods'
export const crossroads={x:0,z:8.6}
type Activity='outbound'|'working'|'loading'|'carrying'|'unloading'|'building'|'watching'|'patrol'|'visiting'|'resting'|'sheltering'
export type Routine={
  activity?:Activity; wait?:number; cargoKind?:Cargo; pickup?:Cargo; task?:string
  journey?:{version:number;streets?:number;goal:Point;points:Point[];next:number;check?:Point & {elapsed:number}}
  stop?:number
  assignment?:string
  deliveries?:number
  trip?:WalkInProgress
  lastDelivery?:WalkRecord
  lastEscape?:WalkRecord
  batch?:number
}
export function interrupt(p:Person){
  p.activity=undefined;p.task=undefined;p.wait=undefined;p.cargoKind=undefined;p.pickup=undefined
  p.journey=undefined;p.assignment=undefined;p.stop=undefined;p.trip=undefined
}
const names={food:'grain',timber:'timber',stone:'stone',fish:'fish',goods:'goods'}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

export function villageLife(scenario:Scenario,buildings:Building[],store:Building,resources:Stock,people:Person[],streets?:StreetMap){
  const route=createRoutes(scenario,buildings,'village',streets)
  const walks=watchWalks()
  let passing=false
  let version=0
  const rounds=new Map<string,Point[]>()
  const fields:Building[]=[]
  const chapels:Building[]=[]
  let plaza:Building|undefined,stalls:Point[]=[]
  const workplaces=new Map<Building['kind'],Building>()
  function refresh(){
    // A single pass for the whole workforce, including raid damage changes.
    fields.length=chapels.length=0
    workplaces.clear()
    for(const b of buildings){
      if(b.progress!==1)continue
      if(b.kind==='chapel'&&b.hp>0)chapels.push(b)
      if(b.kind==='farm' && (scenario.original||b.hp>55))fields.push(b)
      if(b.hp>0 && !workplaces.has(b.kind))workplaces.set(b.kind,b)
    }
    const open=workplaces.get('square')
    if(plaza!==open){
      plaza=open
      stalls=plaza?squareStalls(plaza):[]
    }
    route.prepare()
    const next=route.version()
    if(next!==version){version=next;rounds.clear()}
  }
  const space=.76*personScale+.05 // a little clearance for carried loads
  const visible=(p:Person)=>(!p.sheltered||!!p.refugeSpot)&&!p.onWall&&p.hp>0
  // Look down the next stretch of road. Bias a square meeting to the
  // walker's right so people travelling opposite ways choose opposite lanes.
  function avoid(p:Person,ux:number,uz:number,step:number){
    let ahead=1.35,side=0
    for(const other of people){
      const x=other.x-p.x,z=other.z-p.z
      if(Math.abs(x)>1.6||Math.abs(z)>1.6||other===p||!visible(other))continue
      const next=other.journey?.points[other.journey.next]
      if(next&&p.activity!=='sheltering'&&(next.x-other.x)*ux+(next.z-other.z)*uz>0)continue
      const along=x*ux+z*uz,lateral=z*ux-x*uz
      if(along<=0||along>=ahead||Math.abs(lateral)>=space)continue
      ahead=along
      side=lateral>.05?-1:1
    }
    if(!side)return false
    for(let attempt=0;attempt<(p.activity==='sheltering'?2:1);attempt++){
      const dx=(ux*.64-uz*side*.76)*step,dz=(uz*.64+ux*side*.76)*step
      if(route.clear(p.x+dx,p.z+dz)){p.x+=dx;p.z+=dz;passing=true;return true}
      side=-side
    }
    return false
  }

  // Resolve contact at shared destinations and crowded corners. Allow
  // motion along a wall if the full displacement would enter a blocked cell.
  function yieldSpace(p:Person,x:number,z:number){
    if(p.job==='guard'||p.sheltered)return false
    const inField=p.job==='farm'&&fields.some(b=>{
      const d=footprint('farm',b.turns)
      return Math.max(Math.abs(p.x-b.x),Math.abs(p.x+x-b.x))<d.x && Math.max(Math.abs(p.z-b.z),Math.abs(p.z+z-b.z))<d.z
    })
    if(inField||route.clear(p.x+x,p.z+z)){p.x+=x;p.z+=z;return true}
    if(x&&route.clear(p.x+x,p.z)){p.x+=x;return true}
    if(z&&route.clear(p.x,p.z+z)){p.z+=z;return true}
    return false
  }
  function separate(){
    for(let pass=0;pass<5;pass++){
      let changed=false
      for(let i=0;i<people.length;i++){
        const p=people[i]
        if(!visible(p))continue
        for(let j=i+1;j<people.length;j++){
          const q=people[j],dx=q.x-p.x,dz=q.z-p.z
          if(Math.abs(dx)>=space||Math.abs(dz)>=space||!visible(q)||p.job==='guard'&&q.job==='guard')continue
          const d=Math.hypot(dx,dz)
          if(d>=space-.001)continue
          const half=(space-d)/2,x=d?dx*half/d:half,z=d?dz*half/d:0
          const a=yieldSpace(p,-x,-z),b=yieldSpace(q,x,z)
          if(!a&&b)yieldSpace(q,x,z)
          if(!b&&a)yieldSpace(p,-x,-z)
          changed ||= a||b
        }
      }
      if(!changed)break
    }
    walks.afterContacts()
  }

  const fieldAt=(at:Point)=>buildings.find(b=>{
    if(b.kind!=='farm'||b.progress!==1)return false
    const d=footprint(b.kind,b.turns)
    return Math.abs(b.x-at.x)<d.x && Math.abs(b.z-at.z)<d.z
  })
  // A* normally snaps a blocked destination to the nearest lane. That
  // works for visiting a workplace, but mustn't count as entering a refuge
  // when the nearest lane is several cells away or beyond its wall.
  function reachable(from:Point,goal:Point){
    const farm=fieldAt(from)
    const end=route(farm?localPoint(farm,4.95,0):from,goal).at(-1)
    return !!end && dist(end,goal)<=.75
  }
  function shelter(p:Person,goal:Point,dt:number){
    if(p.activity!=='sheltering'){
      interrupt(p)
      p.activity='sheltering'
      p.task='Heading to shelter'
    }
    // A legacy save may already be halfway to the refuge.
    if(p.refuge&&(p.trip?p.trip.to!==p.refuge:!p.journey))startWalk(p,'alarm',p.refuge)
    const {x,z}=p
    const done=walk(p,goal,3.65,dt)
    const safe=done&&dist(p,goal)<=.75
    walks.step(p,x,z,dt,passing,safe)
    if(!done){
      const trip=p.journey
      if(trip&&!fieldAt(p)){
        const check=trip.check??={x:p.x,z:p.z,elapsed:0}
        check.elapsed+=dt
        if(check.elapsed>=1){
          if(dist(p,check)<.65){
            const blockers=people.filter(q=>q!==p&&visible(q)&&dist(q,p)<2)
            if(blockers.length){
              const path=route(p,goal,blockers)
              if(path.length){trip.points=path;trip.next=0}
            }
          }
          trip.check=undefined
        }
      }
      return false
    }
    if(safe)return true
    p.journey=undefined
    return false
  }

  // Store the remaining journey with the resident so a saved walk resumes
  // at the same bend. Spend any unused movement on the next segment.
  function walk(p:Person,goal:Point,speed:number,dt:number,via?:Point){
    passing=false
    let trip=p.journey
    if(!trip||trip.version!==version||dist(trip.goal,goal)>.01){
      // Only a farmer working a row may enter the plot. Everyone else
      // follows the fence, including a worker leaving for shelter.
      const from=fieldAt(p),to=p.job==='farm'?fieldAt(goal):undefined
      const sameField=from && from===to
      const scout=p.order==='scout'
      const points=sameField?[goal]:route(from?localPoint(from,4.95,0):p,via??(to?localPoint(to,4.95,0):goal),undefined,scout)
      if(!points.length){p.journey=undefined;return false}
      if(via){
        const last=route(points[points.length-1],goal,undefined,scout)
        if(!last.length){p.journey=undefined;return false}
        points.push(...last)
      }
      if(from&&!sameField)points.unshift(localPoint(from,3.86,0),localPoint(from,4.95,0))
      if(to&&!sameField)points.push(localPoint(to,3.86,0),goal)
      trip=p.journey={goal:{x:goal.x,z:goal.z},version,streets:streets?.version,points,next:0}
    }
    let left=dt*speed
    while(trip.next<trip.points.length){
      const at=trip.points[trip.next],d=dist(p,at)
      if(d>left){
        // During a rush keep to the bends around solid walls, but allow
        // walkers to pass side by side at a shared door or field exit.
        const escaping=p.activity==='sheltering'
        const final=trip.next===trip.points.length-1
        const tolerance=final ? (escaping ? (p.refugeSpot ? .2 : .7) : .46) : (escaping && d<.78 && !fieldAt(p) ? .12 : .78)
        if(p.job!=='guard'&&d<tolerance&&people.some(q=>q!==p&&visible(q)&&dist(q,at)<space)){
          trip.next++
          if(trip.next===trip.points.length)return true
          continue
        }
        if(p.job!=='guard'&&d>.8&&avoid(p,(at.x-p.x)/d,(at.z-p.z)/d,left))return false
        const x=p.x+(at.x-p.x)*left/d,z=p.z+(at.z-p.z)*left/d
        // Shoulder room at a busy bend can push someone off the original
        // line. Replan from that side of the wall instead of cutting across.
        if(escaping&&route.clear(p.x,p.z)&&!route.clear(x,z)&&!fieldAt(p)){
          p.journey=undefined
          return false
        }
        p.x=x;p.z=z
        return false
      }
      left-=d
      p.x=at.x;p.z=at.z
      trip.next++
    }
    return true
  }
  function patrol(p:Person,slot:number,dt:number){
    const key=p.order+slot+Number(p.mounted)
    let posts=rounds.get(key)
    if(!posts){posts=patrolPosts(p,slot,buildings,scenario);rounds.set(key,posts)}
    if(!posts.length)return
    if(p.assignment!==key){interrupt(p);p.assignment=key}
    const i=(p.stop??0)%posts.length
    if(p.activity==='watching'){
      const next=posts[(i+1)%posts.length]
      p.aim={x:next.x,z:next.z}
      p.wait=(p.wait??0)-dt
      if(p.wait<=0){p.stop=i+1;p.activity='patrol'}
      return
    }
    p.activity='patrol'
    if(walk(p,posts[i],p.mounted?3.35:1.85,dt)){
      p.activity='watching';p.wait=1.9+((slot+p.age+i)%4)*.72
    }
  }

  function civilian(p:Person,i:number,time:number,dt:number,home:Point,site?:Building,post?:Point,timberYard?:Building,farmRank=0){
    const offset=(i%5-2)*.55
    const stores=localPoint(store,offset,2.1+(i%2)*.55)
    const well={x:1.1,z:5+offset}
    const market=workplaces.get('market')
    const stall=plaza&&stalls[i%stalls.length]
    const trade=plaza&&stall?{x:stall.x+offset*.28,z:stall.z+Math.sign(plaza.z-stall.z)*1.12}:
      market?localPoint(market,offset,2.38):{x:crossroads.x+offset,z:crossroads.z}
    if(time<p.shakenUntil){
      if(p.activity!=='resting')interrupt(p)
      p.activity='resting';p.task='Resting after the raid'
      walk(p,home,1.75,dt)
      return
    }
    let source=home,destination=stores,focus:Point=store,kind:Cargo='food',task='',place='stores'
    let supplier:Building|undefined
    switch(p.job){
      case 'farm':{
        // Rotate by farming roster, independent of unrelated hires and jobs.
        supplier=farmRank<fields.length*4?fields[farmRank%fields.length]:undefined
        if(p.cargoKind==='food' && p.assignment!==supplier?.id)
          supplier=buildings.find(b=>b.id===p.assignment)??supplier
        if(supplier){
          const row=(i*3+(p.deliveries??0))%7
          source=localPoint(supplier,harvestLane(i),(row-3)*.78)
          focus=supplier;task='Harvesting grain'
        }
        break
      }
      case 'wood':
        // Finish an existing delivery before rotating to a newly opened yard.
        supplier=p.cargoKind==='timber' && p.assignment!==timberYard?.id
          ? buildings.find(b=>b.id===p.assignment)??timberYard : timberYard
        if(supplier){
          source=localPoint(supplier,offset,2.15)
          focus=supplier;kind='timber';task='Bundling timber'
        }
        break
      case 'stone':
        supplier=workplaces.get('quarry')
        if(supplier){
          source=localPoint(supplier,offset,footprint('quarry').z+.35)
          focus=supplier;kind='stone';task='Sorting stone'
        }
        break
      case 'fish':
        supplier=workplaces.get('dock')
        if(supplier){
          source=localPoint(supplier,.4+offset,.15)
          focus=localPoint(supplier,3,0);kind='fish';task='Fishing'
        }
        break
      case 'trade':
        source=stores;destination=trade;kind='goods';task='Packing goods';place=plaza?'market square':market?'market':'crossroads'
        break
      case 'idle':case 'build':
        if(site&&post){
          source=stores;destination=post
          const stone=site.repairing?site.repairStock?.stone&&(!site.repairStock.timber||i%2):
            (site.kind==='gatehouse'||site.kind==='keep'||site.kind==='chapel'||site.kind==='square'||site.masonry)&&i%2
          kind=stone?'stone':'timber'
          task='Collecting supplies';place=site.repairing?'repair site':'building site'
        }
    }
    if(p.job==='build'&&!site){
      if(p.activity!=='visiting')interrupt(p)
      p.activity='visiting';p.task='Waiting at the stores'
      if(walk(p,stores,1.95,dt))p.aim={x:store.x,z:store.z}
      return
    }
    if(!task){
      // Between assignments, visit the well and market and return home.
      const stops=[home,well,trade]
      const chapel=chapels.reduce<Building|undefined>((nearest,c)=>
        !nearest||dist(c,p.home)<dist(nearest,p.home)?c:nearest,undefined)
      if(chapel&&p.job==='idle')stops.push(localPoint(chapel,offset,3.35))
      const stop=((p.stop??0)+i)%stops.length
      if(p.activity!=='visiting'){interrupt(p);p.activity='visiting'}
      p.task=p.job==='idle'?['Going home','Visiting the well',plaza?'Visiting the square':market?'Visiting the market':'At the crossroads','Visiting the chapel'][stop]:'Waiting for repairs'
      if(walk(p,stops[stop],1.32,dt)){
        if(stop===2&&stall)p.aim=stall
        p.wait=(p.wait??(7+i%6))-dt
        if(p.wait<=0){p.stop=(p.stop??0)+1;p.wait=undefined}
      }
      return
    }
    const key=site?.id??supplier?.id??(p.job==='trade'?plaza?.id:undefined)??market?.id??p.job
    if(p.assignment!==key){
      interrupt(p);p.assignment=key;p.activity='outbound'
      if(p.job==='build' && (site?.supplied || site?.kind==='wood' && !site.repairing))p.activity='building'
    }
    const builder=p.job==='build'
    const speed=builder?3.55:site?2.15:1.84+(p.age%7)*.04
    if(p.activity==='building'){
      p.task=site?.repairing?'Repairing':'Building'
      if(walk(p,destination,speed,dt))p.aim=site
      return
    }
    if(p.activity==='outbound'){
      p.task=site||p.job==='trade'?'Collecting supplies':'Walking to work'
      if(!walk(p,source,speed,dt))return
      p.pickup=kind
      p.activity=site?'loading':'working'
      p.wait=site?1.25:4+((i*7+p.age+(p.deliveries??0))%9)
    }
    if(p.activity==='working'||p.activity==='loading'){
      p.aim={x:focus.x,z:focus.z}
      p.task=p.activity==='working'?task:'Picking up '+names[kind]
      p.wait=(p.wait??0)-dt
      if(p.wait>0)return
      if(p.activity==='working'){p.activity='loading';p.wait=1.25;return}
      p.cargoKind=kind;p.pickup=undefined;p.activity='carrying';p.aim=undefined
      startWalk(p,supplier?.id??store.id,site?.id??(kind==='goods'?plaza?.id??market?.id??'crossroads':store.id))
    }
    if(p.activity==='carrying'){
      p.task='Taking '+names[kind]+' to the '+place
      const {x,z}=p
      const done=walk(p,destination,builder?3.22:speed*.89,dt)
      walks.step(p,x,z,dt,passing,done)
      if(!done)return
      p.activity='unloading';p.wait=1.25
    }
    if(p.activity==='unloading'){
      p.task='Unloading '+names[kind]
      const at=site??(kind==='goods'?stall??market??well:store)
      p.aim={x:at.x,z:at.z}
      p.wait=(p.wait??0)-dt
      if(p.wait>0)return
      if(site)site.supplied=true
      if(!site && kind!=='goods'){
        resources[kind==='fish'?'food':kind]+=p.batch??0
        if(kind==='timber'&&supplier&&scenario.landscape==='forest'&&!scenario.legacyLand){
          supplier.loads=(supplier.loads??0)+1
        }
        p.batch=0
      }
      p.deliveries=(p.deliveries??0)+1
      p.cargoKind=undefined;p.activity=builder?'building':'outbound'
      if(!builder)p.assignment=undefined
    }
  }
  return {refresh,walk,patrol,civilian,separate,reachable,shelter,clear:route.clear,rideable:route.rideable}
}
