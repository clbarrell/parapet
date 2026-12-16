import { createRoutes } from './manor-routes.ts'
import { patrolPosts } from './manor-patrol.ts'
import { footprint,localPoint,type Person,type Building,type Point,type Stock,type Commodity } from './manor-sim.ts'
import type {Scenario} from './manor-scenario.ts'

export type Cargo=Commodity|'fish'|'goods'
type Activity='outbound'|'working'|'loading'|'carrying'|'unloading'|'building'|'watching'|'patrol'|'visiting'|'resting'|'sheltering'
export type Routine={
  activity?:Activity; wait?:number; cargoKind?:Cargo; pickup?:Cargo; task?:string
  journey?:{version:number;goal:Point;points:Point[];next:number}
  stop?:number
  assignment?:string
  deliveries?:number
  batch?:number
}
export function interrupt(p:Person){
  p.activity=undefined;p.task=undefined;p.wait=undefined;p.cargoKind=undefined;p.pickup=undefined
  p.journey=undefined;p.assignment=undefined;p.stop=undefined
}
const names={food:'grain',timber:'timber',stone:'stone',fish:'fish',goods:'goods'}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)

export function villageLife(scenario:Scenario,buildings:Building[],store:Building,resources:Stock){
  const route=createRoutes(scenario,buildings)
  let version=0
  const rounds=new Map<string,Point[]>()
  const fields:Building[]=[]
  const workplaces=new Map<Building['kind'],Building>()
  function refresh(){
    // A single pass for the whole workforce, including raid damage changes.
    fields.length=0
    workplaces.clear()
    for(const b of buildings){
      if(b.progress!==1)continue
      if(b.kind==='farm' && (scenario.original||b.hp>55))fields.push(b)
      if(b.hp>0 && !workplaces.has(b.kind))workplaces.set(b.kind,b)
    }
    const next=route.version()
    if(next!==version){version=next;rounds.clear()}
  }
  // Store the remaining journey with the resident so a saved walk resumes
  // at the same bend. Spend any unused movement on the next segment.
  function walk(p:Person,goal:Point,speed:number,dt:number){
    let trip=p.journey
    if(!trip||trip.version!==version||dist(trip.goal,goal)>.01){
      // Only a farmer working a row may enter the plot. Everyone else
      // follows the fence, including a worker leaving for shelter.
      const fieldAt=(at:Point)=>buildings.find(b=>{
        if(b.kind!=='farm'||b.progress!==1)return false
        const d=footprint(b.kind,b.turns)
        return Math.abs(b.x-at.x)<d.x && Math.abs(b.z-at.z)<d.z
      })
      const from=fieldAt(p),to=p.job==='farm'?fieldAt(goal):undefined
      const sameField=from && from===to
      const points=sameField?[goal]:route(from?localPoint(from,4.95,0):p,to?localPoint(to,4.95,0):goal)
      if(!points.length)return false
      if(from&&!sameField)points.unshift(localPoint(from,3.86,0),localPoint(from,4.95,0))
      if(to&&!sameField)points.push(localPoint(to,3.86,0),goal)
      trip=p.journey={goal:{x:goal.x,z:goal.z},version,points,next:0}
    }
    let left=dt*speed
    while(trip.next<trip.points.length){
      const at=trip.points[trip.next],d=dist(p,at)
      if(d>left){
        p.x+=(at.x-p.x)*left/d;p.z+=(at.z-p.z)*left/d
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

  function civilian(p:Person,i:number,time:number,dt:number,home:Point,site?:Building,post?:Point){
    const offset=(i%5-2)*.55
    const stores=localPoint(store,offset,2.1+(i%2)*.55)
    const well={x:1.1,z:5+offset}
    const market=workplaces.get('market')
    const trade=market?localPoint(market,offset,2.38):{x:offset,z:8.6}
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
        supplier=fields[i%fields.length]
        if(supplier){
          const row=(i*3+(p.deliveries??0))%7
          source=localPoint(supplier,2.8-(i%3)*1.36,(row-3)*.78)
          focus=supplier;task='Harvesting grain'
        }
        break
      }
      case 'wood':
        supplier=workplaces.get('wood')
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
        source=stores;destination=trade;kind='goods';task='Packing goods';place=market?'market':'crossroads'
        break
      case 'idle':case 'build':
        if(site&&post){
          source=stores;destination=post;kind=(site.kind==='gatehouse'||site.kind==='keep')&&i%2?'stone':'timber'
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
      const stop=((p.stop??0)+i)%stops.length
      if(p.activity!=='visiting'){interrupt(p);p.activity='visiting'}
      p.task=p.job==='idle'?['Going home','Visiting the well',market?'Visiting the market':'At the crossroads'][stop]:'Waiting for repairs'
      if(walk(p,stops[stop],1.32,dt)){
        p.wait=(p.wait??(7+i%6))-dt
        if(p.wait<=0){p.stop=(p.stop??0)+1;p.wait=undefined}
      }
      return
    }
    const key=site?.id??supplier?.id??market?.id??p.job
    if(p.assignment!==key){
      interrupt(p);p.assignment=key;p.activity='outbound'
      if(p.job==='build' && (site?.supplied || site?.kind==='wood' && !site.repairing))p.activity='building'
    }
    const builder=p.job==='build'
    const speed=builder?3.55:1.84+(p.age%7)*.04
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
    }
    if(p.activity==='carrying'){
      p.task='Taking '+names[kind]+' to the '+place
      if(!walk(p,destination,builder?3.22:speed*.89,dt))return
      p.activity='unloading';p.wait=1.25
    }
    if(p.activity==='unloading'){
      p.task='Unloading '+names[kind]
      const at=site??(kind==='goods'?market??well:store)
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
  return {refresh,walk,patrol,civilian}
}
