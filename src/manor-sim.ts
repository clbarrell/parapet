import {createStreets,onStreet} from './manor-streets.ts'
import {mainRoadX} from './manor-roads.ts'
import {squareStalls} from './manor-square.ts'
import {commandLedger} from './manor-command.ts'
import {assaultPlace,assaultRoute,attackingAt,bracingAt,defendersAt,exposedPrize} from './manor-assault.ts'
import {keepSecure} from './manor-keep-security.ts'
import {entrance} from './manor-paths.ts'
import {firingZ,targetZ} from './manor-range.ts'
import {stanceZ,dummyX,dummyZ} from './manor-yard.ts'
import {ride,mountHorse,dismount,horsePost,stallEntrance,type Course} from './manor-riding.ts'
import {manorRadius} from './manor-bounds.ts'
import {cottageScale} from './manor-scale.ts'
import {siteYield} from './manor-landuse.ts'
import {barriers,hitsCliff} from './manor-barriers.ts'
import {towerPoint,edgeGap,wallParts,partHP,setPartHP,remapParts} from './manor-wall-parts.ts'
import {activeYard,wardGraph,type WallSegment} from './manor-layers.ts'
import {shelterPlan} from './manor-shelter.ts'
import { originalScenario, raidSchedule, nextRaidPlan, randomStream, stages, type Scenario, type RaidPlan } from './manor-scenario.ts'
import { villageLayout } from './manor-layout.ts'
import { geography, river as riverAt, steepSite } from './manor-terrain.ts'
import { crossroads,villageLife,interrupt,type Routine } from './manor-life.ts'
import {contains,hitsWall,survey,traceTerrain,type Enclosure,type Gate,type Stake} from './manor-enclosure.ts'
import {baseYard,surveyExtension,hitsChain,type Extension} from './manor-extension.ts'
import {createRoutes} from './manor-routes.ts'
import { createVisitors } from './manor-visitors.ts'
export type Point = { x: number; z: number; turns?: number }
export type Job = 'idle' | 'farm' | 'fish' | 'wood' | 'trade' | 'build' | 'stone' | 'guard'
export type Order = 'ward' | 'village' | 'fields' | 'gate' | 'move' | 'shelter' | 'scout' | 'attack' | 'assist'
export const wages = {guard:1.1,archer:1.5,arms:2.5,mounted:2.2}
export type Specialty = keyof typeof wages
type Discipline = Exclude<Specialty,'guard'>
const schools = {archer:'range',arms:'yard',mounted:'stable'} as const
const sessions = 5
export const qualification = 1/sessions
const sessionSeconds = 30
export type Stock = Record<'food' | 'timber' | 'gold' | 'stone', number>

export const saleLots = {
  food: {units: 15, gold: 2},
  timber: {units: 10, gold: 3},
  stone: {units: 6, gold: 4},
} as const
export type Commodity = keyof typeof saleLots

export const storeyCost:Stock={timber:16,gold:4,food:0,stone:0}
export const projects = {
  chapel: { name: 'Chapel', food: 0, timber: 18, gold: 6, stone: 6, work: 92, description: 'A bell tower for the town skyline. Residents visit in their free time.' },
  wood: { name: 'Timber yard', food: 0, timber: 0, gold: 0, stone: 0, work: 80, description: 'Clear a yard for up to six woodcutters. The crew uses timber from the site.' },
  cottage: { name: 'Cottage', food: 0, timber: 14, gold: 3, stone: 0, work: 66, description: 'Room for three new workers. Keep 20 food in store to attract settlers.' },
  farm: { name: 'Farm', food: 8, timber: 18, gold: 2, stone: 0, work: 86, description: 'Four farming jobs. Three working farms give a 15% harvest bonus.' },
  dock: { name: 'Fishing dock', food: 0, timber: 20, gold: 4, stone: 0, work: 80, description: 'Opens three fishing jobs on the river. Each fisher brings in 6 food a minute.' },
  range: { name: 'Archery range', food: 0, timber: 26, gold: 8, stone: 0, work: 110, description: 'Assign archers in Garrison. They practise in 30-second turns.' },
  yard: { name: 'Training yard', food: 0, timber: 30, gold: 10, stone: 0, work: 120, description: 'Assign men-at-arms in Garrison. They practise in 30-second turns.' },
  stable: { name: 'Stable', food: 8, timber: 28, gold: 10, stone: 0, work: 115, description: 'Includes a horse for scouting or mounted service. Riders train here.' },
  square: { name: 'Market square', food: 0, timber: 22, gold: 8, stone: 12, work: 100, description: 'Set out stalls around an open crossing. Adds two trader jobs and lets you sell surplus goods.' },
  market: { name: 'Market hall', food: 0, timber: 28, gold: 8, stone: 0, work: 130, description: 'Raises trade income and capacity. Sell surplus goods here.' },
  watch: { name: 'Watchtower', food: 0, timber: 22, gold: 5, stone: 0, work: 95, description: 'Spots raid plans early, gives a minute of warning and extends guard response range.' },
  wall: { name: 'Palisade', food: 0, timber: 58, gold: 12, stone: 0, work: 205, description: 'Enclose the hall and stores behind a timber gate.' },
  mill: { name: 'Windmill', food: 0, timber: 37, gold: 12, stone: 0, work: 160, description: 'Mill the harvest to feed 40% more people with the same fields.' },
  quarry: { name: 'Quarry', food: 0, timber: 36, gold: 16, stone: 0, work: 145, description: 'Opens four stone jobs. Assign workers to supply the masons.' },
  keep: { name: 'Stone keep', food: 0, timber: 60, gold: 70, stone: 80, work: 520, description: 'House three residents, shelter 30 and safeguard 25 of each resource. Wounded guards recover twice as fast during peace.' },
  gatehouse: { name: 'Stone gatehouse', food: 0, timber: 42, gold: 42, stone: 36, work: 295, description: 'Reinforces the entrance and unlocks knighthood.' },
}
export type ProjectKind = keyof typeof projects
export type BuildingKind = ProjectKind | 'hall' | 'store' | 'wood'
export type Masonry={index?:number;part:string;kind:'stone'|'tower';at:Point;angle:number;timber:number;gold:number;stone:number;work:number}
export type Building = Point & { upper?:boolean; upperWork?:number; paved?:boolean; masonry?:Masonry; enclosure?:Enclosure; extension?:Extension; dividers?:Enclosure[]; edgeHP?:number[]; gateHP?:number[]; repairStock?:Pick<Stock,'timber'|'stone'>; repairPart?:string; repairDivider?:number; gateAngle?:number; id: string; kind: BuildingKind; progress: number; hp: number; repairing: boolean; supplied?:boolean; loads?:number; grace?: number }
type March={goal:Point;closed:boolean;points:Point[];next:number;at:Point}
type Actor = Point & { meleeId?:string; facing?:number; struckAt?:number; hitAt?:number; march?:March; id: string; hp: number; fighting: boolean; cooldown: number }
export type Horse = {id:string; name:string; riderId?:string}
export const horseCost = {gold:12,food:8}
export const horseFeed = 1.5
const horseNames = ['Briar','Sorrel','Ash','Clover']
export type Person = Actor & Routine & {
  readonly mounted:boolean
  mountProgress?:number; course?:Course; reliefFor?:string
  scoutStage?:'approach'|'mount'|'outbound'|'return'|'turn'|'dismount'; turnProgress?:number; observeUntil?:number
  specialty:Specialty; practice:Record<Discipline,number>; readonly archer:boolean; trainingNow:boolean; onWall:boolean; wallHeight?:number; aim?:Point; targetId?:string; returning?:boolean
  name: string; job: Job; xp: number; order: Order; sheltered: boolean; refuge?:string; refugeSpot?:Point
  age: number; previousJob: Job; jobsHeld: Job[]; experience: Record<Job,number>; trainedGuard: boolean
  station?: Point & {defendId?:string}; standing?: Order; home: Point; homeId: string; exposed?:boolean; permanent: boolean; shakenUntil: number; woundedUntil: number
}
export type Enemy = Actor & { assaultSlot?:number; cargo:Stock; objective: Building; approach: Point; exit: Point; retreating: boolean; loot: number; checkedGateAt?: number; diverted?:boolean; obstruction?:WallSegment; gateIndex?:number }
export type ScoutTarget = {site:Building; count:number; approach:Point; crossing?:WallSegment}
export type ScoutReport = {name:string; id:string; at:number; targets:ScoutTarget[]}
type ScoutDebrief = {name:string; targets:{id:string; count:number; hit:boolean}[]}
type Phase = 'peace' | 'warning' | 'raid'
const point = (x: number, z: number): Point => ({x,z})
export function river(z:number) {
  return riverAt(z)
}
const titles:Record<Job,string[]> = {
  idle:['Available'],
  farm:['Farmhand','Farmer','Experienced farmer','Head farmer','Steward'],
  fish:['Deckhand','Fisher','Experienced fisher','Skipper','Master fisher'],
  wood:['Woodcutter','Woodsman','Forester','Head forester','Master forester'],
  trade:['Peddler','Trader','Merchant','Guild merchant','Master trader'],
  build:['Labourer','Carpenter','Builder','Foreman','Master builder'],
  stone:['Stoneworker','Stonecutter','Mason','Foreman','Master mason'],
  guard:['Recruit','Guard','Veteran','Sergeant','Master sergeant'],
}
export function rank(p:Person) {
  if(p.permanent && p.job==='guard' && p.xp<25) return 'Household guard'
  return titles[p.job][Math.floor(p.xp/25)]
}
const productivity=(p:Person)=>1+Math.floor(p.xp/25)*.1
const footprints: Record<BuildingKind, Point> = {
  // Reserve the stone foundations from day one. Eaves can overhang the pad.
  keep: point(4.2,3.2), hall: point(3.45,2.8), store: point(2,1.7), wood: point(3.3,1.7),
  square: point(3,3), chapel: point(2.45,3), cottage: point(1.8,1.65), farm: point(4.4,3.75), market: point(2.2,1.9),
  mill: point(3,2.5), quarry: point(3.6,3.6), watch: point(1.45,1.45),
  wall: point(10,6.5), gatehouse: point(4,1.5),
  dock: point(2.5,1.8), yard: point(3.8,3.1), range: point(3.8,3.1), stable: point(3.3,2.6),
}
export function canRotate(kind:BuildingKind) {
  return !['dock','wall','keep','gatehouse','hall','store','square'].includes(kind)
}
const quarterTurns=(turns=0)=>((turns%4)+4)%4
export function footprint(kind:BuildingKind,turns=0): Point {
  const size=footprints[kind]
  return canRotate(kind) && turns%2 ? point(size.z,size.x) : size
}
// Local offsets follow the same positive Y rotation as the building model.
export function localPoint(b:Point,x:number,z:number):Point {
  switch(quarterTurns(b.turns)){
    case 1:return point(b.x+z,b.z-x)
    case 2:return point(b.x-x,b.z-z)
    case 3:return point(b.x-z,b.z+x)
    default:return point(b.x+x,b.z+z)
  }
}
const sites: Record<BuildingKind, Point[]> = {
  keep: [point(0,-10)], hall: [point(0,-10)], store: [point(6,-8)], wood: [point(-17,-10)],
  square: [point(0,8),point(.25,8),point(-.25,8),point(0,8.5),point(.5,8),point(-.5,8)], chapel: [point(-11,6),point(12,12)],
  cottage: [1,6,11].flatMap(z=>[point(-5,z),point(5,z)]).concat([15,20].flatMap(z=>[point(-10,z),point(10,z)]),[16,21].flatMap(z=>[point(-5,z),point(5,z)])),
  farm: [point(-16,3),point(-16,13),point(-18,23),point(-25.5,11)],
  watch: [point(-7,-7)], wall: [point(0,-9.5)], gatehouse: [point(0,-3)],
  mill: [point(19,1)], market: [point(10,5)], quarry: [point(15,-12)],
  dock: [point(river(15)-3,15)], yard: [point(16,24)], range: [point(16,15)], stable: [point(8,24)],
}
const names = ['Maud','Rowan','Oswin','Nell','Bram','Alys','Hugh','Wren','Tess','Kit','Edith','Martin','Agnes','Will','Eda','Ralph','Tom','Ivo','Hilda','Ruth','Piers','Alice','Guy','Joan','Bess','Thomas','Odo','Emme','Anselm','Mabel',
  'Gilbert','Rose','Hamon','Matilda','Ada','Warin','Ellen','Alan','Beatrice','Miles','Cecily','Simon']
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.z-b.z)
const gate = point(0,-3)
function gatePoint(g:Gate,along:number,out:number){
  const c=Math.cos(g.angle),s=Math.sin(g.angle)
  return point(g.x+along*c+out*s,g.z-along*s+out*c)
}
// Gatehouse flanks are 2.7 from centre, plus a 1.2 turret and 1.7 tower radius.
const gatehouseClearance=5.6
const openingRaids = [
  {at:90, size:2, fields:true},
  {at:340, size:5, fields:true},
  {at:690, size:12, fields:false},
]
const laterRaids = [
  {at:1080, size:14, fields:true},
  {at:1360, size:18, fields:false},
  {at:1605, size:22, fields:true},
]
const emptyStock = (): Stock => ({food:0,timber:0,gold:0,stone:0})
const surnames=['Brook','Hale','Reed','Wood','Hill','Dale','Field','Ash','Ford','Marsh','Stone','Wells','Vale','West','Shaw','Moss']
const stockKeys = ['timber','gold','stone','food'] as const

export function createManor(scenario:Scenario=originalScenario,{truce=0}={}) {
  const {river,height,side:bank,hasRiver}=geography(scenario)
  const cliffs=barriers(scenario)
  const starterEast=hasRiver && bank===1?22:29
  const fieldDirection=bank<0?'eastern':'western'
  const noRiver='There is no river on this estate.'
  // Work in signed distances so movement and construction use the same
  // inland bank whether the river is on the left or the right.
  const shore=(z:number)=>river(z)-bank*3
  const inland=(x:number,z:number)=>hasRiver && bank*(x-shore(z))>0?shore(z):x
  const plan=scenario.original||scenario.legacyLand?undefined:villageLayout(scenario)
  const roads=plan??villageLayout(scenario)
  const random=randomStream(scenario.seed^0x37169807)
  const stage=stages.findIndex(s=>s.id===scenario.stage)
  const {estate,original}=scenario
  const raids=original?[...openingRaids,...laterRaids]:raidSchedule(scenario)
  const schedule:RaidPlan[]=truce?raids.map(raid=>({...raid,at:raid.at+truce})):raids
  // Keep only the upcoming raid. Later plans are seeded from its index
  // and the previous raid, so save size is independent of elapsed time.
  let upcoming=schedule[0],previousRaidAt:number|null=null
  const buildings: Building[] = []
  const enclosure=()=>buildings.find(b=>b.enclosure)?.enclosure
  const circuit=()=>buildings.find(b=>b.kind==='wall'&&!b.extension&&b.progress===1)
  // Station the watch on the boundary between a lost yard and a safe
  // neighbour. Keep the same polygon object while that post is in use.
  const postsByOpening=new WeakMap<WallSegment,Enclosure>()
  function defendedYard(){
    const wall=circuit()
    if(!wall)return
    const graph=wardGraph(wall)
    const inner=graph.exposed.filter(s=>s.from!==-1 && s.gate!==undefined)
    const attacked=phase==='raid'?enemies.find(e=>e.fighting&&e.obstruction&&
      distance(e,e.obstruction)<3)?.obstruction:undefined
    const contact=attacked&&graph.exposed.find(s=>distance(s,attacked)<.01)
    if(!inner.length&&!contact)return wall.enclosure?activeYard(wall):undefined
    const focus=phase==='raid'?lastBreach??enemies.find(e=>e.obstruction)?.obstruction:undefined
    const score=(s:WallSegment)=>(focus&&focus.to!==s.from?100:0)+(focus?distance(focus,s):0)
    const post=contact??inner.reduce((a,b)=>score(a)<=score(b)?a:b)
    let yard=postsByOpening.get(post)
    if(!yard){
      yard={points:graph.wards[post.to].points,gates:[post],timber:0,gold:0,work:0}
      postsByOpening.set(post,yard)
    }
    return yard
  }
  function insideYard(p:Point){
    const wall=circuit()
    if(wall){
      const graph=wardGraph(wall)
      return !!graph.wards[graph.at(p)]?.secure
    }
    return !enclosure() && Math.abs(p.x)<10 && p.z< -3 && p.z> -16
  }
  const people: Person[] = []
  const enemies: Enemy[] = []
  const log: string[] = []
  let castle:{name:string;at:number;pending:boolean}|undefined
  function castleGoal(){
    const keep=ready('keep')
    if(!keep)return 'Complete a stone keep.'
    const wall=ready('wall')
    if(!wall)return 'Finish a perimeter and close any breaches.'
    const line=baseYard(wall)
    if(!contains(line.points,keep))return 'Extend the outer wall around the keep.'
    if(!ready('gatehouse')&&![line,...wall.dividers??[]].some(d=>d.stoneEdges?.length||d.towerEdges?.length))
      return 'Build a stone gatehouse, tower or parapet.'
    return ''
  }
  function recogniseCastle(inherited=false){
    if(castle||castleGoal())return
    castle={name:scenario.name+' Castle',at:time,pending:!inherited}
    if(!inherited)tell('Your fortified household is recognised as a castle.')
  }
  function nameCastle(name:string){
    if(!castle)return 'The household has yet to earn its charter.'
    const title=name.trim().replace(/\s+/g,' ')
    if(title.length>32||/[<>"&\x00-\x1f]/.test(title))return 'Use up to 32 characters. Omit double quotes, ampersands and angle brackets.'
    if(title&&title!==castle.name){
      castle.name=title
      tell('The household has named its castle '+title+'.')
    }
    castle.pending=false
  }
  const resources: Stock = {food:65, timber:54, gold:26, stone:0}
  let time = 0, completed = 0, recalled = false, arrival = 0, withdrawAt = 0
  let damaged:string[]=[]
  let lastBreach:WallSegment|undefined
  let aftermath:{refuges:{name:string;residents:string[]}[]; exposed:string[]; damaged:string[]; sheltered:number; wounded:number; shaken:number; taken:Stock; displaced:number; ruinedFarms:number; at:number; scout?:ScoutDebrief}|undefined
  let departed=0
  let phase: Phase = 'peace'
  const queue: Building[] = []
  // Record the original damage so a later raid can't change a reserved refund.
  const repairDamage = new Map<Building,number>()
  const serial = new Map<BuildingKind,number>()
  let work = 0, hungry = false, unpaid = false, scouted = -1, reported = -1
  // Indexed by raider, independent of the force left alive on the map.
  let raidSites:string[]|undefined
  let scoutRecord:Omit<ScoutReport,'targets'>|undefined
  let raidHits:string[]=[]
  const losses=emptyStock()
  let raidLoss=emptyStock(),raidCasualties=0
  function tell(message: string) {
    log.unshift(message)
    log.length = Math.min(20,log.length)
  }
  function count(kind: BuildingKind) {
    return buildings.filter(b=>b.kind===kind).length
  }
  function ready(kind: BuildingKind) {
    return buildings.find(b=>b.kind===kind && b.progress===1 && b.hp>0)
  }
  function reachedLimit(kind:ProjectKind){
    return kind!=='wood' && kind!=='farm' && kind!=='cottage' && kind!=='chapel' && count(kind)>0
  }
  const herd:Horse[]=[]
  function addHorse() {
    const horse={id:'horse-'+herd.length,name:horseNames[herd.length]}
    herd.push(horse)
    return horse
  }
  function horses() {
    // The first completed stable includes a horse. Repairs never replace the herd.
    if(!herd.length && ready('stable')) addHorse()
    return herd
  }
  const fodder=()=>horses().length*horseFeed
  const availableHorse=()=>horses().find(h=>!h.riderId)
  function releaseHorse(p:Person) {
    p.mountProgress=undefined;p.course=undefined
    const horse=herd.find(h=>h.riderId===p.id)
    if(horse) horse.riderId=undefined
  }
  function horseLock(){
    if(!ready('stable')) return 'Needs a working stable.'
    if(horses().length>=horseNames.length) return 'The stable is full.'
    if(phase!=='peace' || recalled) return 'Buy horses between raids.'
    if(resources.gold<horseCost.gold || resources.food<horseCost.food) return 'Needs '+horseCost.gold+' gold and '+horseCost.food+' food.'
  }
  function buyHorse(){
    const reason=horseLock()
    if(reason)return reason
    resources.gold-=horseCost.gold
    resources.food-=horseCost.food
    tell(addHorse().name+' has arrived at the stable.')
  }
  function place(kind: BuildingKind, at=sites[kind][count(kind)], progress = 1) {
    const i = serial.get(kind)??0
    serial.set(kind,i+1)
    const turns=kind==='dock' && bank<0?2:canRotate(kind)?quarterTurns(at.turns):0
    const b:Building = {x:at.x,z:at.z,...(turns?{turns}:{}),kind, id:kind+'-'+i, progress, hp:100, repairing:false}
    const gateAngle=kind==='gatehouse'?enclosure()?.gates[0].angle:undefined
    if(gateAngle!==undefined)b.gateAngle=gateAngle
    buildings.push(b)
    return b
  }
  // The inner ward remains fixed. Streets and initial lots follow the land.
  // Outlying lots and work sites change while respecting the same clearance as player builds.
  place(stage===4?'keep':'hall')
  const store=place('store')
  const streets=createStreets(scenario,buildings,resources)
  const life=villageLife(scenario,buildings,store,resources,people,streets)
  const shelter=shelterPlan(buildings,people,life)
  const trainees=new Map<Discipline,Person>()
  const command=commandLedger(people,buildings,circuit,shelter.layout,life.clear,
    p=>p.specialty!=='guard'&&trainees.get(p.specialty)===p,life.reachable,tell)
  let inheriting=true
  const namesForRun=names.slice()
  let crew:Partial<Record<Job,number>>={guard:3,farm:6,wood:4,trade:2,build:2,idle:1}
  if(original){
    place('wood')
    for(let i=0;i<6;i++) place('cottage')
    place('farm'); place('farm')
  } else {
    for(let i=namesForRun.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[namesForRun[i],namesForRun[j]]=[namesForRun[j],namesForRun[i]]
    }
    const buildExisting=(kind:ProjectKind,preferred?:Point)=>{
      const at=preferred&&!canPlace(kind,preferred)?preferred:nextSite(kind)
      if(!at)throw new Error('Missing inherited lot for '+kind)
      return place(kind,at)
    }
    const own=(kind:ProjectKind,at?:Point)=>ready(kind)??buildExisting(kind,at)
    const huts=stage?[0,8,9,10,10][stage]:estate==='woodland'?5:estate==='crossing'?7:6
    if(stage || estate!=='breadbasket')own('wood')
    if(estate==='crossing'||stage>=1)own('market')
    for(let i=0;i<huts;i++)buildExisting('cottage')
    const farms=stage>=2 || estate==='breadbasket'?3:stage===0&&['woodland','crossing','quarry'].includes(estate)?1:2
    for(let i=0;i<farms;i++)buildExisting('farm')
    const stock:Record<string,[number,number,number,number]>={
      breadbasket:[115,26,32,0], woodland:[46,95,26,0], crossing:[62,32,51,0],
      fallen:[49,52,17,4], quarry:[42,38,26,25], border:[70,42,14,0],
    }
    const [food,timber,gold,stone]=stock[estate]
    Object.assign(resources,{food:food+stage*30,timber:timber+stage*25,gold:gold+stage*20,stone:stone+Math.max(stage-1,0)*20})
    if(estate==='crossing'){
      own('dock')
    }
    if(estate==='fallen'){
      own('wall').hp=54
      for(const b of buildings.filter(b=>b.kind==='cottage').slice(0,3)){
        b.hp=40+Math.floor(random()*25)
        if(b.hp<=55)b.grace=180 // Give inherited damage an extra minute.
      }
    }
    if(estate==='quarry')own('quarry')
    if(estate==='border'){own('stable'); own('watch')}
    if(stage>=1)own('mill')
    if(stage>=2){own('wall'); own('range'); own('stable')}
    if(stage>=3){own('quarry'); own('yard'); own('watch'); own('gatehouse')}
    if(ready('stable')){horses();addHorse()}
    const jobsByEstate:Record<string,Partial<Record<Job,number>>>={
      breadbasket:{guard:3,farm:8,build:3,trade:2},
      woodland:{guard:3,farm:4,wood:4,build:2,trade:1},
      crossing:{guard:2,farm:4,fish:3,wood:4,build:3,trade:4},
      fallen:{guard:3,farm:5,wood:4,build:3,trade:2},
      quarry:{guard:3,farm:4,wood:4,stone:2,build:2,trade:2},
      border:{guard:5,farm:6,wood:3,build:2,trade:1},
    }
    crew=stage?{guard:[0,4,6,8,10][stage],farm:7,wood:4,trade:3,build:3,stone:stage>=3?2:0}:jobsByEstate[estate]
    crew.idle=beds()-Object.values(crew).reduce((total,n)=>total+n,0)
  }
  inheriting=false
  streets.restore()
  recogniseCastle(true)
  function residence(b:Building){return b.progress===1&&(b.kind==='cottage'||b.kind==='keep')}
  function capacity(b:Building){return b.kind==='cottage'&&b.upper?5:3}
  function beds() {
    return buildings.reduce((n,b)=>n+(residence(b)?capacity(b):0),0)
  }
  const uninhabitable=(b:Building)=>b.kind==='cottage' && b.progress===1 && b.hp<=55
  // Occupied cottages persist through raids and repairs. Read their live
  // condition directly instead of searching all lots for each worker.
  const homes=new Map<string,Building>()
  function isDisplaced(p:Person){
    const home=homes.get(p.homeId)
    return !!home && uninhabitable(home)
  }
  const output=(p:Person)=>productivity(p)*(p.job!=='build' && isDisplaced(p) ? .75 : 1)
  // The original benchmark keeps proportional yields and its fixed population rules.
  const failedFarm=(b:Building)=>!original && b.kind==='farm' && b.progress===1 && b.hp<=55
  function household(b:Building) {
    const residents=people.filter(p=>p.homeId===b.id)
    const displaced=uninhabitable(b)
    const grace=!original && displaced && residents.some(p=>p.job!=='guard' && p!==knight) ? b.grace??120 : 0
    return {residents,displaced,grace,capacity:capacity(b)}
  }
  function updateHomes(dt:number) {
    for(const b of buildings) {
      if(!uninhabitable(b)) {
        if(b.grace!==undefined) {
          delete b.grace
          tell('A cottage is safe again. Its residents have returned home.')
        }
        continue
      }
      const {residents,grace}=household(b)
      if(b.grace===undefined) {
        b.grace=120
        tell(residents.length+' displaced. Repair the cottage above 55%.'+(grace?' A worker may leave in two minutes.':''))
      }
      if(!grace || phase!=='peace') continue
      b.grace=Math.max(0,grace-dt)
      if(b.grace>1e-8) continue
      b.grace=0
      // Only one departure per displacement. Keep the watch and a recovery crew.
      const civilian=residents.find(p=>p!==knight && p.job==='idle')??residents.find(p=>p!==knight && p.job!=='guard')
      if(!civilian || people.length-jobs().guard<=4) continue
      people.splice(people.indexOf(civilian),1)
      lastPractice.delete(civilian)
      for(const [role,p] of trainees) if(p===civilian) trainees.delete(role)
      departed++
      tell(civilian.name+' moved away after waiting for a home.')
    }
  }
  function vacancy() {
    const occupancy=new Map<string,number>()
    for(const p of people)occupancy.set(p.homeId,(occupancy.get(p.homeId)??0)+1)
    return buildings.find(b=>residence(b) && b.hp>0 && !uninhabitable(b) && (occupancy.get(b.id)??0)<capacity(b))
  }
  function residentName(i:number){
    if(i<namesForRun.length)return namesForRun[i]
    const family=Math.floor(i/namesForRun.length)-1
    const suffix=Math.floor(family/surnames.length)
    return namesForRun[i%namesForRun.length]+' '+surnames[family%surnames.length]+(suffix?' '+(suffix+1):'')
  }
  function addPerson(job:Job,lot:Building) {
    homes.set(lot.id,lot)
    const i=people.length+departed
    // Leave the vegetable bed to the right of the front step clear.
    const steps=lot.kind==='keep'?[0,-.75,.75].map(x=>localPoint(entrance(lot,0)![1],x,0)):
      [-.59,-1.15,-.03].map(x=>localPoint(lot,x*cottageScale,1.7*cottageScale))
    if(lot.upper)for(const x of [-.9,-.3])steps.push(localPoint(lot,x*cottageScale,2.18*cottageScale))
    const home=steps
      .find(at=>!people.some(p=>p.homeId===lot.id && p.home.x===at.x && p.home.z===at.z))!
    const name=residentName(i)
    const order: Order = i===0?'fields':i===1?'gate':'village'
    const p: Person = {...home,id:'person-'+i,name,home,homeId:lot.id,job,order,hp:100,
      age:18+(original?(i*13+11)%38:Math.floor(randomStream(scenario.seed^0x25a300^i)()*38)),previousJob:'idle',jobsHeld:[job],trainedGuard:job==='guard',
      experience:{idle:0,farm:0,fish:0,wood:0,trade:0,build:0,stone:0,guard:0},
      get xp(){return this.experience[this.job]},
      set xp(value:number){this.experience[this.job]=Math.min(100,Math.max(0,value))},
      specialty:'guard',practice:{archer:0,arms:0,mounted:0},
      get mounted(){
        return this.job==='guard' && this.hp>0 && (this.order==='scout'
          ? this.scoutStage==='outbound'||this.scoutStage==='return'||this.scoutStage==='turn' :
          this.specialty==='mounted' && (this.trainingNow || this.practice.mounted>=qualification))
      },
      get archer(){return this.job==='guard' && this.specialty==='archer' && this.practice.archer>=qualification},
      trainingNow:false,onWall:false,
      permanent:job==='guard',shakenUntil:0,woundedUntil:0,cooldown:0,fighting:false,sheltered:false}
    people.push(p)
    return p
  }
  const startingHomes=buildings.filter(residence).flatMap(b=>Array<Building>(capacity(b)).fill(b))
  for (const [role,n] of Object.entries(crew)) {
    for (let i=0;i<n;i++) addPerson(role as Job,startingHomes[people.length])
  }
  // Start the building crew at the storeyard, ready for the first commission.
  people.forEach((p,i)=>{
    if(p.job==='build')Object.assign(p,localPoint(store,(i%5-2)*.55,2.1+(i%2)*.55))
  })
  if(!original){
    const trade:Record<string,Job>={breadbasket:'farm',woodland:'wood',crossing:'trade',fallen:'build',quarry:'stone',border:'guard'}
    for(const p of people){
      if(p.job==='idle')continue
      p.xp=Math.floor(random()*26)
      if(p.job===trade[estate])p.xp+=25
      if(p.job==='guard'){
        p.xp+=stage*8
        if(people.indexOf(p)>=3){
          p.permanent=false
          p.previousJob='idle'
        }
      }
      if(p.xp>=40)p.age=Math.max(p.age,30)
    }
    const veteran=people.filter(p=>p.job!=='guard'&&p.job!=='idle')[Math.floor(random()*7)]
    veteran.trainedGuard=true
    veteran.jobsHeld.unshift('guard')
    veteran.experience.guard=25+Math.floor(random()*40)
    veteran.age=Math.max(veteran.age,32)
    veteran.practice.archer=.4
    const specialists:Discipline[]=[]
    if(ready('stable'))specialists.push('mounted')
    if(ready('range'))specialists.push('archer','archer')
    if(ready('yard'))specialists.push('arms','arms')
    specialists.forEach((role,i)=>{
      const p=people[i]
      specialise(p.id,role)
      p.practice[role]=.4
    })
  }
  tell(original?'The household is ready. Choose your first works.':scenario.description)
  const yardCapacity=6
  const timberYards=()=>buildings.filter(b=>b.kind==='wood' && b.progress===1 && b.hp>0)
  // Rotate through yards in roster order. The same order survives save/load.
  function yardFor(yards:Building[],rank:number){
    return rank<yards.length*yardCapacity ? yards[rank%yards.length] : undefined
  }
  function woodCrew(b:Building){
    const yards=timberYards()
    let rank=0
    return people.filter(p=>p.job==='wood' && yardFor(yards,rank++)===b)
  }
  const siteRates=new WeakMap<Building,number>()
  function yieldAt(b:Building|undefined){
    if(!b||b.kind!=='farm'&&b.kind!=='quarry')return 1
    let rate=siteRates.get(b)
    if(rate===undefined){
      rate=siteYield(scenario,b.kind,b,footprint(b.kind,b.turns))
      siteRates.set(b,rate)
    }
    return rate
  }
  function jobs(working=false) {
    const fields=working?buildings.filter(workingFarm):[]
    let farmer=0
    let slots=working?timberYards().length*yardCapacity:0
    const result: Record<Job,number>={idle:0,farm:0,fish:0,wood:0,trade:0,build:0,stone:0,guard:0}
    for(const p of people) {
      if(!working) result[p.job]++
      else if(p.job==='farm'){
        // Match villageLife's round-robin assignments, including absent staff.
        const rank=farmer++
        if(rank<fields.length*4 && time>=p.shakenUntil && p.hp>0)
          result.farm+=output(p)*yieldAt(fields[rank%fields.length])
      }
      else if(p.job==='wood' && slots--<=0)continue
      else if(p.job==='guard') result.guard++
      else if(time>=p.shakenUntil && p.hp>0) result[p.job]+=output(p)
    }
    return result
  }
  function caps(): Record<Job,number> {
    return {
      idle:people.length, farm:readyFarmCount()*4, fish:ready('dock')?3:0,
      wood:timberYards().length*yardCapacity, trade:(ready('market')?6:3)+(ready('square')?2:0), build:6, stone:ready('quarry')?4:0, guard:people.length,
    }
  }
  const workingFarm=(b:Building)=>b.kind==='farm' && b.progress===1 && !failedFarm(b)
  // Use the current supplier until a loaded worker finishes. Between trips
  // and during recall, use the same roster order as the next dispatch.
  function workplace(p:Person){
    if(p.job==='trade')return ready('square')??ready('market')
    if(p.job==='stone')return ready('quarry')
    if(p.job==='fish')return ready('dock')
    if(p.job==='build')return queue[0]??store
    if(p.job==='idle')return queue.find(b=>b.id===p.assignment)
    if(p.job==='guard')return
    if(p.cargoKind&&p.assignment){
      const supplier=buildings.find(b=>b.id===p.assignment)
      if(supplier)return supplier
    }
    const rank=people.filter(q=>q.job===p.job).indexOf(p)
    if(p.job==='wood')return yardFor(timberYards(),rank)
    const fields=buildings.filter(workingFarm)
    return rank<fields.length*4?fields[rank%fields.length]:undefined
  }
  function refugeFor(p:Person){
    const {place,reason}=shelter.preview(p,recalled)
    return {place:place&&{id:place.site.id,name:command.refugeName(place.site),at:place.at},reason}
  }
  function workLocation(p:Person){
    const site=workplace(p)
    if(site)return {site,at:site.kind==='wall'?builderPost(site,people.indexOf(p)):site}
    if(p.job==='trade')return {at:crossroads}
  }
  function readyFarmCount() {
    return buildings.filter(workingFarm).length
  }
  const wage=(p:Person)=>p.job==='guard'?wages[p.specialty]:0
  const payroll=()=>people.reduce((total,p)=>total+wage(p),0)
  function grainRate(fields=buildings.filter(workingFarm)){
    if(!fields.length)return 0
    const condition=fields.reduce((sum,b)=>sum+b.hp/100,0)/fields.length
    return condition*5*(fields.length>=3?1.15:1)*(ready('mill')?1.4:1)
  }
  const goldRate=(traders:number,production:number)=>
    (traders*(ready('market')?6:4)+people.length*.2)*production-payroll()
  function rates(recruit?:Person): Stock {
    const labour=jobs(true)
    if(recruit?.job==='trade' && time>=recruit.shakenUntil) labour.trade-=output(recruit)
    const production=recalled?0:hungry?.5:1
    const grain=labour.farm*grainRate()
    const catchOfDay=ready('dock')?labour.fish*6:0
    return {
      food: (recalled?0:grain+catchOfDay)-people.length*1.3-fodder(),
      timber: labour.wood*5*production,
      gold: goldRate(labour.trade,production)-(recruit?wages.guard:0),
      stone: ready('quarry')?labour.stone*4*production*yieldAt(ready('quarry')):0,
    }
  }
  function jobLock(id:string,job:Job) {
    const p=people.find(person=>person.id===id)
    if(!p) return 'Select a resident.'
    if(job===p.job) return
    if(p.hp<=0 || p.woundedUntil) return 'Wait for recovery.'
    if(p.permanent) return 'Household guards stay in service.'
    if(p.job==='guard' && (phase==='raid' || p.fighting)) return 'Stand down after the raid.'
    if(job==='wood' && !ready('wood')) return 'Build a timber yard first.'
    if(job==='fish' && !ready('dock')) return hasRiver?'Build a fishing dock first.':noRiver
    if(job==='stone' && !ready('quarry')) return 'Build a quarry first.'
    if(job!=='guard' && jobs()[job]>=caps()[job]) return 'All positions are filled.'
    if(job==='guard' && !p.trainedGuard && (resources.gold<5 || resources.food<4)) {
      return 'Training costs 5 gold and 4 food.'
    }
  }
  function setJob(id:string,job:Job) {
    const reason=jobLock(id,job)
    if(reason) return reason
    const p=people.find(person=>person.id===id)!
    if(p.job===job) return
    if(job==='guard') {
      if(!p.trainedGuard) {
        resources.gold-=5
        resources.food-=4
        p.trainedGuard=true
      }
      p.previousJob=p.job
      p.order='village'
      p.sheltered=false
      tell(p.name+' joined the village watch.')
    } else if(p.job==='guard') {
      command.detach(p.id)
      if(p.order==='scout')endScout(p)
      releaseHorse(p)
      p.specialty='guard'
      p.station=undefined
      p.standing=undefined
      p.onWall=false
      p.trainingNow=false
      p.returning=false
      p.targetId=undefined
      p.aim=undefined
      tell(p.name+' returned to civilian work.')
    }
    // A reassignment hands outstanding produce back to the household.
    if(p.batch){
      resources[p.job==='wood'?'timber':p.job==='stone'?'stone':'food']+=p.batch
      p.batch=0
    }
    interrupt(p)
    p.job=job
    if(recalled){
      shelter.release(p)
      shelter.assign()
    }
    if(!p.jobsHeld.includes(job)) p.jobsHeld.push(job)
  }
  function candidate() {
    const workers=people.filter(p=>p.job!=='guard' && p.hp>0 && !p.woundedUntil)
      .sort((a,b)=>Number(b.job==='idle')-Number(a.job==='idle') ||
        Number(b.trainedGuard)-Number(a.trainedGuard) || a.xp-b.xp)
    return workers.find(p=>!jobLock(p.id,'guard'))??workers[0]
  }
  function hireLock() {
    const p=candidate()
    return p?jobLock(p.id,'guard'):'No workers are available.'
  }
  function hireGuard() {
    const p=candidate()
    return p?setJob(p.id,'guard'):'No workers are available.'
  }
  function standDownCandidate() {
    const assigned=(p:Person)=>Number(!!(p.reliefFor||command.membership(p.id)))
    return people.filter(p=>p.job==='guard' && !p.permanent && p.hp>0 && !p.fighting &&
      p.order!=='scout' && command.membership(p.id)?.captainId!==p.id)
      .sort((a,b)=>assigned(a)-assigned(b) || Number(a.specialty!=='guard')-Number(b.specialty!=='guard') || a.xp-b.xp)[0]
  }
  function militia(delta: number) {
    if(delta>0) return hireGuard()
    const p=standDownCandidate()
    if(!p) return 'Only healthy hired guards can stand down.'
    return setJob(p.id,jobLock(p.id,p.previousJob)?'idle':p.previousJob)
  }
  function specialtyLock(id:string, specialty:Specialty) {
    const p=people.find(p=>p.id===id)
    if(!p || p.job!=='guard') return 'Select a guard first.'
    if(p.specialty===specialty) return
    if(phase!=='peace') return 'Change specialisations between raids.'
    if(p.hp<=0 || p.woundedUntil) return 'Wait for recovery.'
    if(p.order==='scout') return 'Wait for the scout to return.'
    if(specialty!=='guard' && !ready(schools[specialty]))
      return {archer:'Needs an archery range.',arms:'Needs a training yard.',mounted:'Needs a working stable.'}[specialty]
    if(specialty==='mounted' && !availableHorse()) return 'No free horse. Buy one at the stable or release a rider.'
  }
  function specialise(id:string,specialty:Specialty) {
    const reason=specialtyLock(id,specialty)
    if(reason) return reason
    const p=people.find(p=>p.id===id)!
    if(p.specialty===specialty) return
    if(specialty==='mounted') availableHorse()!.riderId=p.id
    else if(p.specialty==='mounted') releaseHorse(p)
    p.specialty=specialty
    p.trainingNow=false
    p.aim=undefined
    p.onWall=false
  }
  function chooseSpecialist(role:Discipline,delta:1|-1) {
    const to=delta>0?role:'guard'
    const pool=people.filter(p=>p.job==='guard' && p.specialty===(delta>0?'guard':role))
      .sort((a,b)=>delta*(b.practice[role]-a.practice[role] || b.xp-a.xp))
    return pool.find(p=>!specialtyLock(p.id,to))??pool[0]
  }
  function allocationLock(role:Specialty,delta:1|-1) {
    if(role==='guard') {
      if(delta>0) return hireLock()
      const p=standDownCandidate()
      return p?jobLock(p.id,'idle'):'No hired guards can stand down.'
    }
    const p=chooseSpecialist(role,delta)
    if(!p) return delta>0?'Hire a guard or release another specialist.':'None assigned.'
    return specialtyLock(p.id,delta>0?role:'guard')
  }
  function allocate(role:Specialty,delta:1|-1) {
    const reason=allocationLock(role,delta)
    if(reason) return reason
    if(role==='guard') return militia(delta)
    return specialise(chooseSpecialist(role,delta)!.id,delta>0?role:'guard')
  }
  function assign(job: Job, delta: number) {
    if(job==='guard') return militia(delta)
    if(job==='idle'||!delta) return
    const p=people.find(p=>p.job===(delta>0?'idle':job))
    if(!p) return delta>0?'Free a worker from another job first.':'No workers in that job.'
    return setJob(p.id,delta>0?job:'idle')
  }
  function scoutAssignment(ids:string[]) {
    if(phase==='warning') return 'Raiders are marching. Scout between raids.'
    if(phase==='raid') return 'Wait for the raid to end.'
    if(reported===completed&&scoutRecord) return 'Camp surveyed · '+upcoming.size+' raiders.'
    const rider=people.find(p=>p.job==='guard' && p.order==='scout' && p.hp>0)
    if(rider) return rider.name+(rider.observeUntil?' is observing the camp.':rider.scoutStage==='approach'?' is walking to the stable.':
      rider.scoutStage==='mount'?' is mounting.':rider.returning?' is returning with a report.':' is riding to the camp.')
    if(!ready('stable')) {
      const stable=buildings.find(b=>b.kind==='stable')
      if(!stable) return 'Build a stable to scout.'
      return stable.progress<1?'Finish the stable to scout.':'Repair the stable to scout.'
    }
    if(!ids.length) return 'Select a guard to scout.'
    const selected=people.filter(p=>ids.includes(p.id) && p.job==='guard' && p.hp>0 && !p.woundedUntil)
    if(!selected.length) return 'Select a healthy guard to scout.'
    const riderWithHorse=selected.find(p=>p.specialty==='mounted')
    if(riderWithHorse)return riderWithHorse
    if(!availableHorse())return 'No free horse. Select a mounted guard to scout.'
    return selected[0]
  }
  function scoutLock(ids:string[]) {
    const choice=scoutAssignment(ids)
    if(typeof choice==='string')return choice
  }
  function scoutCandidate(ids:string[]) {
    const choice=scoutAssignment(ids)
    if(typeof choice!=='string')return choice
  }
  function endScout(p:Person) {
    if(p.specialty!=='mounted') releaseHorse(p)
    p.scoutStage=undefined;p.turnProgress=undefined;p.mountProgress=undefined;p.observeUntil=undefined
    p.journey=undefined;p.aim=undefined
    p.returning=false
    p.order=p.standing??'village'
  }
  function scoutTrip(p:Person,speed:number,dt:number) {
    const stable=ready('stable')
    const index=herd.findIndex(h=>h.riderId===p.id)
    function abort(){
      endScout(p)
      tell(p.name+' stopped scouting. Check the stable and access route.')
    }
    if(!stable||index<0)return abort()
    if(p.scoutStage==='approach'||p.scoutStage==='mount'){
      const step=mountHorse(p,stable,index,dt,life.walk)
      if(step==='blocked')return abort()
      p.scoutStage=step==='seated'?'outbound':step
      return
    }
    if(p.scoutStage==='turn'||p.scoutStage==='dismount'){
      if(!dismount(p,stable,index,dt))return
    }else{
      const post=horsePost(stable,index)
      const camp=campLocation()
      const goal=p.returning?post:upcoming.fields?point(camp.x+bank*4,camp.z):point(camp.x,camp.z-4)
      // The camp lies outside the walking grid. Use village paths and gates
      // up to the map edge, and the same stall aisle on the trip home.
      const via=p.returning||distance(p,post)<.01?stallEntrance(stable,index):undefined
      if(!p.observeUntil&&!life.walk(p,goal,speed,dt,via)){
        if(!p.journey)abort()
        return
      }
      if(distance(p,goal)>.01)return abort()
      p.journey=undefined
      if(!p.returning){
        // Observe from the village side of the camp, outside the fire and tents.
        p.aim=camp
        p.observeUntil??=time+1
        if(time+1e-9<p.observeUntil)return
        p.observeUntil=undefined
        scouted=completed
        raidSites??=planRaid()
        p.returning=true
        p.scoutStage='return'
        return
      }
      if(p.specialty!=='mounted'||p.practice.mounted<qualification){
        p.scoutStage='turn'
        p.turnProgress=0
        p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},0,-1)
        return
      }
    }
    reported=completed
    scoutRecord={name:p.name,id:p.id,at:time}
    endScout(p)
    tell(p.name+' reports '+upcoming.size+' raiders at the '+(upcoming.fields?fieldDirection:'southern')+' camp. Target · '+raidIntent()+'.')
  }
  function order(ids:string[],order:Order,at?:Point & {id?:string;defendId?:string}) {
    if(order==='move' && !at) return 'Choose a destination.'
    const company=people.filter(p=>ids.includes(p.id) && p.job==='guard' && p.hp>0)
    if(order==='ward'&&company.some(p=>!command.membership(p.id)?.wardId))return 'Assign a ward to the company first.'
    if(order==='scout') {
      const scout=scoutCandidate(ids)
      if(!scout)return scoutLock(ids)
      if(scout.specialty!=='mounted') availableHorse()!.riderId=scout.id
      company.splice(0,company.length,scout)
      tell(scout.name+(scout.mounted?' is riding out to scout.':' is heading to the stable to scout.'))
    }
    if(!company.length) return 'Select an able guard first.'
    if(order==='attack' && !enemies.some(e=>e.id===at?.id && e.hp>0)) return 'Choose a raider to pursue.'
    if(order==='assist' && !people.some(p=>p.id===at?.id && p.hp>0)) return 'Choose a resident to protect.'
    const spacing=company.some(p=>p.mounted)?2.65:1
    const columns=Math.min(company.length,Math.max(3,Math.ceil(Math.sqrt(company.length))))
    company.forEach((p,i)=>{
      if(order==='assist' && p.id===at?.id) return
      command.support.override(p.id)
      const unit=command.membership(p.id)
      if(unit?.captainId===p.id&&order!=='ward')command.support.cancel(unit.id)
      command.releaseRelief(p,order)
      if(p.order==='scout') endScout(p)
      if(order==='scout')p.scoutStage=p.mounted?'outbound':'approach'
      interrupt(p)
      if(!['move','attack','assist','scout'].includes(p.order)) p.standing=p.order
      p.targetId=order==='attack' || order==='assist' ? at?.id : undefined
      p.returning=false; p.trainingNow=false; p.onWall=false
      p.mountProgress=undefined;p.course=undefined;p.aim=undefined
      p.order=order
      p.station=undefined
      if(order==='move' && at){
        const x=at.x+spacing*(i%columns-(columns-1)*.5)
        const z=Math.max(-55,Math.min(55,at.z+spacing*Math.floor(i/columns)))
        const bounded=Math.max(-55,Math.min(55,x))
        p.station=point(inland(bounded,z),z)
        if(at.defendId)p.station.defendId=at.defendId
      }
    })
  }
  function snapSite(kind:ProjectKind, at:Point):Point {
    if(kind==='dock'){
      if(!hasRiver)return point(at.x,at.z)
      const pier=point(shore(at.z),at.z)
      if(bank<0)pier.turns=2
      return pier
    }
    if(kind==='gatehouse'){
      const entrance=enclosure()?.gates[0]??gate
      return point(entrance.x,entrance.z)
    }
    if(kind==='square' && distance(at,sites.square[0])<=2.1){
      const crossing=sites.square.find(q=>!canPlace('square',q))
      if(crossing)return {...crossing}
    }
    if(kind==='wall')return {...sites.wall[0]}
    if(kind==='keep')return point(at.x,at.z)
    return at
  }
  function terraceCut(at:Point,size:Point){
    const pad=height(at.x,at.z)
    let cut=0
    for(const x of [at.x-size.x,at.x+size.x])for(const z of [at.z-size.z,at.z+size.z]){
      cut=Math.max(cut,Math.abs(height(x,z)-pad))
    }
    return cut
  }
  function canPlace(kind:ProjectKind, at:Point, gradeTerrace=false) {
    if(kind==='dock' && !hasRiver)return noRiver
    if(reachedLimit(kind)) return 'Already built.'
    if(!Number.isInteger(at.turns??0)) return 'Rotate by a whole quarter turn.'
    if(!Number.isFinite(at.x)||!Number.isFinite(at.z)) return 'Choose land inside the manor.'
    if(kind==='gatehouse'&&towerSites().some(t=>distance(t,at)<gatehouseClearance))return 'Leave room for the stone tower.'
    if(kind==='keep'&&at.turns)return 'The keep entrance faces south.'
    if(kind==='wall'||kind==='gatehouse') {
      return distance(at,snapSite(kind,at))<.01 ? undefined : 'The entrance belongs at the manor gate.'
    }
    const size=footprint(kind,at.turns)
    const west=at.x-size.x, east=at.x+size.x, north=at.z-size.z, south=at.z+size.z
    // Keep the seeded village compact. Once founded, all plots use
    // the estate boundary and the actual bank at this latitude.
    const outside=inheriting
      ? (kind!=='dock'&&(west< -30||east>starterEast))||north< -30||south>29
      : Math.max(-west,east,-north,south)>manorRadius
    if(outside)return 'Keep the whole site on manor land.'
    if(kind==='square'){
      const stalls=squareStalls(at)
      if(stalls.some(s=>s.z>=7.5&&Math.abs(s.x-mainRoadX(scenario,s.z))<1.5))return 'Keep the wagon lane between the stalls.'
      if(stalls.some(s=>roads.onRoad(s,{x:.8,z:.58},.25)||onStreet(streets.lines,s,{x:.59,z:.48})))return 'Centre the crossing between the stalls.'
    }else if(onStreet(streets.lines,at,size))return 'Leave the street open.'
    if(kind==='dock' && Math.abs(at.x-shore(at.z))>.01) return 'Place the dock on the riverbank.'
    if(cliffs.length && hitsCliff(scenario,at,size))return 'Leave the cliff edge clear.'
    if(plan || !inheriting){
      if(hasRiver && kind!=='dock'){
        const edge=bank<0?west:east
        for(let z=north;z<=south+.5;z+=.5)if(bank*(shore(Math.min(south,z))-edge)<.2)return 'Leave room for the riverbank.'
      }
      if(kind!=='square'&&(plan||Math.max(-west,east,-north,south)>29)&&roads.onRoad(at,size))return 'Leave the road open.'
      // Keep the original seed layout of inherited, pre-graded terraces.
      if(inheriting && !gradeTerrace && kind!=='dock' && (scenario.landscape==='valley'||scenario.landscape==='hill')){
        if(terraceCut(at,size)>3.1)return 'Too steep here. Choose a gentler slope.'
      }
    }
    if(!plan && east>19 && south>4.5 && north<8) return 'Leave the bridge approach clear.'
    if(kind!=='square' && !plan && east> -1.65 && west<1.65 && south> -3) return 'Leave the main lane open.'
    if(kind!=='square' && Math.abs(at.x-2.45)<size.x+1.1 && Math.abs(at.z-5)<size.z+1.1) return 'Leave room for the village well.'
    const inYard=west> -9.5 && east<9.5 && north> -15.5 && south< -4
    const wall=buildings.find(b=>b.kind==='wall'&&!b.extension)
    const yard=wall&&baseYard(wall)
    if(yard && towerSites().some(t=>overlapsTower(t,at,size,kind)))return "Leave the tower clear."
    if(yard && hitsWall(yard,at,size))return 'Leave the palisade and its gates clear.'
    if(buildings.some(b=>b.extension && (hitsChain(b.extension.addition,at,size)||hitsChain(b.extension.divider,at,size))))return 'Leave the extension clear.'
    if(buildings.some(b=>b.dividers?.some(d=>hitsChain(d,at,size))))return 'Leave the inner wall clear.'
    // Reserve the starter circuit only while generating inherited estates.
    // Once play starts the hall door and road need access, not a phantom wall.
    if(!yard && !inheriting && west<1.35 && east> -1.35 && south> -8 && north< -3)return 'Leave the hall entrance open.'
    if(inheriting && !yard && west<10.75 && east> -10.75 && north< -2.3 && south> -16.75 && !(kind==='watch' && inYard)) {
      return 'Keep the hall enclosure and gate clear.'
    }
    for(const b of buildings) {
      if(b.kind==='wall') continue
      const other=footprint(b.kind,b.turns)
      const margin=(kind==='square'||b.kind==='square') ? .04 : .55
      if(Math.abs(at.x-b.x)<size.x+other.x+margin && Math.abs(at.z-b.z)<size.z+other.z+margin) {
        return 'Leave space between buildings.'
      }
    }
    // Check terrain last to keep the search for a free lot inexpensive.
    if(!inheriting && kind!=='dock' && steepSite(height,at,size)){
      return 'Too steep for foundations. Try flatter ground.'
    }
  }
  function nextSite(kind:ProjectKind):Point|undefined {
    if(kind==='dock' && !hasRiver)return
    if(reachedLimit(kind)) return
    if(kind==='gatehouse')return snapSite(kind,gate)
    const preferred=plan?.hints[kind]?.find(at=>!canPlace(kind,at))??sites[kind].find(at=>!canPlace(kind,at))
    if(preferred) return {...preferred}
    if(kind==='dock') {
      for(let i=0;i<=(inheriting?52:2*manorRadius);i++) {
        const z=plan||i>52?(i%2?-1:1)*Math.ceil(i/2):i-26
        const at=snapSite(kind,point(0,z))
        if(!canPlace(kind,at)) return at
      }
      return
    }
    // A custom lot may have occupied a later project's usual site.
    for(let z=1;z<=57;z+=2) for(let x=plan?-22:-24;x<=starterEast-2;x+=2) {
      const at=point(x,z<29?z:28-z)
      if(plan && kind==='farm' && x>0)at.turns=2
      if(!canPlace(kind,at)) return at
    }
    // Crowded inherited towns can leave narrow spaces between terraces.
    if(plan)for(let z=-26;z<=26;z++)for(let x=-25;x<=starterEast-2;x++)for(const turns of [0,1]){
      const at={x,z,turns}
      if(!canPlace(kind,at))return at
    }
    // As a last resort grade the gentlest available terrace for an inherited
    // lot. The cliff itself, roads and existing buildings are still off limits.
    if(plan && inheriting && cliffs.length){
      let best:Point|undefined,least=Infinity
      for(let z=-27;z<=27;z+=.5)for(let x=-28;x<=starterEast-2;x+=.5)for(const turns of [0,1]){
        const at={x,z,turns}
        if(canPlace(kind,at,true))continue
        const cut=terraceCut(at,footprint(kind,turns))
        if(cut<least){best=at;least=cut}
      }
      return best
    }
    // Search the wider holding only after the village lots are taken.
    if(!inheriting)for(let r=26;r<manorRadius;r++)for(let t=-r;t<r;t++){
      for(const [x,z] of [[t,-r],[r,t],[-t,r],[-r,-t]])for(const turns of [0,1]){
        const at={x,z,turns}
        if(!canPlace(kind,at))return at
      }
    }
  }
  function lock(kind:ProjectKind,cost:Stock=projects[kind]) {
    if(kind==='dock' && !hasRiver)return noRiver
    if(reachedLimit(kind)) return 'Already built.'
    if(kind==='gatehouse' && !ready('wall')) return 'Needs a sound palisade.'
    if(kind==='gatehouse' && !ready('quarry')) return 'Needs a quarry.'
    if(kind==='gatehouse' && buildings.some(b=>b.extension))return 'Finish extending the palisade first.'
    return constructionCost(cost)
  }
  function constructionCost(cost:Stock){
    if(!jobs().build) return 'Assign a builder first.'
    const missing = stockKeys.filter(k=>resources[k]<cost[k]).map(k=>Math.ceil(cost[k]-resources[k])+' '+k)
    if(missing.length) return 'Needs '+missing.join(', ')+'.'
  }
  function masonryPlan(index?:number){
    const wall=circuit()
    return wall && (index===undefined?baseYard(wall):wall.dividers?.[index])
  }
  function masonryAt(index:number|undefined,part:string){
    const plan=masonryPlan(index),edge=Number(part.slice(5))
    return {stone:!!plan?.stoneEdges?.includes(edge),tower:!!plan?.towerEdges?.includes(edge)}
  }
  function towerSites(){
    const wall=circuit()
    const sites=queue.flatMap(b=>b.masonry?.kind==='tower'?[b.masonry.at]:[])
    if(wall)for(const line of [baseYard(wall),...wall.dividers??[]]){
      for(const edge of line.towerEdges??[])sites.push(towerPoint(line,edge)!)
    }
    return sites
  }
  function overlapsTower(at:Point,centre:Point,size:Point,kind:BuildingKind){
    // The drum is 1.56 wide from centre at ground level. Its crown clears farm fences.
    return Math.hypot(Math.max(0,Math.abs(at.x-centre.x)-size.x),Math.max(0,Math.abs(at.z-centre.z)-size.z))<(kind==='farm'?1.6:1.85)
  }
  function masonryTerms(index:number|undefined,part:string,kind:Masonry['kind'],site?:Point){
    const wall=circuit(),plan=masonryPlan(index),edge=Number(part.slice(5))
    const invalid={timber:0,stone:0,gold:0,work:0,error:'Select a timber or stone span.'}
    if(!wall||!plan||!/^edge-(0|[1-9]\d*)$/.test(part)||edge>=plan.points.length-Number(index!==undefined))return invalid
    const gap=edgeGap(plan,edge)
    if(!gap)return invalid
    const at=site??gap
    const a=plan.points[edge],b=plan.points[(edge+1)%plan.points.length]
    const units=(distance(a,b)-3.3*plan.gates.filter(g=>g.edge===edge).length)/9
    const cost=kind==='tower'?{timber:18,stone:38,gold:18,work:155}:
      {timber:Math.ceil(6*units),stone:Math.ceil(22*units),gold:Math.ceil(8*units),work:Math.ceil(100*units)}
    const blocked=()=>{
      if(masonryAt(index,part)[kind])return 'Already built.'
      if(queue.some(b=>b.masonry?.part===part&&b.masonry.index===index))return 'Work already scheduled here.'
      if(queue.some(b=>b.extension))return 'Finish extending the palisade first.'
      if(phase!=='peace'||recalled)return 'Wait until the village is at peace.'
      if(partHP(wall,index,part)<100)return 'Repair this span first.'
      if(kind==='tower'&&site){
        if(!Number.isFinite(at.x+at.z)||Math.abs(distance(a,at)+distance(b,at)-distance(a,b))>1e-6)return 'Choose a position on this span.'
        const joint=Math.min(distance(a,at),distance(b,at))
        if(joint>.001&&joint<1.85)return 'Place on the corner or further along the wall.'
        if([baseYard(wall),...wall.dividers??[]].some(line=>line.gates.some(g=>distance(g,at)<3.55)))return 'Leave the gate clear.'
        const occupied=buildings.find(lot=>lot.kind==='gatehouse'?distance(at,lot)<gatehouseClearance:
          lot.kind!=='wall'&&overlapsTower(at,lot,footprint(lot.kind,lot.turns),lot.kind))
        if(occupied)return 'Leave room for the '+(projects[occupied.kind as ProjectKind]?.name??occupied.kind).toLowerCase()+'.'
        if(towerSites().some(t=>distance(t,at)<3.7))return 'Too close to another tower.'
      }
    }
    return {...cost,error:blocked()}
  }
  function masonryQuote(index:number|undefined,part:string,kind:Masonry['kind'],site?:Point){
    const terms=masonryTerms(index,part,kind,site)
    return {...terms,error:terms.error??constructionCost({...terms,food:0})}
  }
  // The survey prices every eligible span even if stores would only cover
  // some of them. Only reserve materials once the whole order can go ahead.
  function stonePlan(index?:number){
    const wall=circuit(),edges:number[]=[]
    const cost={timber:0,stone:0,gold:0}
    let skipped=0,reason:string|undefined
    if(wall && masonryPlan(index)){
      const spans=wardGraph(wall).segments
      for(const p of wallParts(wall)){
        if(p.index!==index||!p.part.startsWith('edge-'))continue
        const edge=Number(p.part.slice(5))
        const terms=masonryTerms(index,p.part,'stone')
        if(terms.error||!spans.some(s=>s.divider===index&&s.edge===edge&&s.gate===undefined)){
          skipped++
          continue
        }
        edges.push(edge)
        cost.timber+=terms.timber
        cost.stone+=terms.stone
        cost.gold+=terms.gold
      }
    }
    if(!edges.length)reason=!wall?'Finish the palisade first.':
      queue.some(b=>b.extension)?'Finish extending the palisade first.':
      phase!=='peace'||recalled?'Wait until the village is at peace.':
      'No sound, unassigned timber sections here.'
    else reason=constructionCost({...cost,food:0})
    return {...cost,edges,count:edges.length,skipped,reason}
  }
  function upgradePerimeter(index?:number){
    const {edges,reason}=stonePlan(index)
    if(reason)return reason
    for(const edge of edges)upgradeWall(index,'edge-'+edge,'stone')
  }
  function upgradeWall(index:number|undefined,part:string,kind:Masonry['kind'],site?:Point){
    const edge=Number(part.slice(5))
    const plan=masonryPlan(index)
    const gap=plan&&plan.points[edge]?edgeGap(plan,edge):undefined
    const at=kind==='tower'&&site?point(site.x,site.z):gap
    const {error,...cost}=masonryQuote(index,part,kind,at)
    if(error||!at)return error??'Choose a wall span.'
    const span=wardGraph(circuit()!).segments.find(s=>s.divider===index&&s.edge===edge&&s.gate===undefined)
    if(!span)return 'Choose an accessible wall span.'
    resources.timber-=cost.timber
    resources.stone-=cost.stone
    resources.gold-=cost.gold
    const project=place('wall',at,0)
    project.masonry={index,part,kind,at,angle:span.angle,...cost}
    enqueue(project)
  }
  function finishMasonry(project:Building,job:Masonry){
    const wall=circuit()!,line=masonryPlan(job.index)!
    const key=job.kind==='stone'?'stoneEdges':'towerEdges'
    const upgraded={...line,[key]:[...line[key]??[],Number(job.part.slice(5))]}
    if(job.kind==='tower')upgraded.towerSites=[...line.towerSites??[],{edge:Number(job.part.slice(5)),x:job.at.x,z:job.at.z}]
    // The circuit identity invalidates both the rendered wall and the ward graph.
    if(job.index===undefined)wall.enclosure=upgraded
    else {
      wall.dividers![job.index]=upgraded
      wall.enclosure={...baseYard(wall)}
    }
    buildings.splice(buildings.indexOf(project),1)
  }
  // Improvements retain the original lot, access, damage and occupants.
  // The upper floor has its own progress so the ground floor stays in use.
  function cottageLock(b?:Building){
    if(!b||b.kind!=='cottage'||b.progress!==1)return 'Choose a finished cottage.'
    if(b.repairing||b.hp<=55)return 'Repair the cottage first.'
  }
  function storeyLock(id:string){
    const b=buildings.find(lot=>lot.id===id)
    return cottageLock(b)??(b?.upper?'Already a townhouse.':b?.upperWork!==undefined?'Upper storey already ordered.':constructionCost(storeyCost))
  }
  function raiseStorey(id:string){
    const reason=storeyLock(id)
    if(reason)return reason
    const b=buildings.find(lot=>lot.id===id)!
    for(const k of stockKeys)resources[k]-=storeyCost[k]
    b.upperWork=0
    enqueue(b)
  }
  function workRequired(b:Building) {
    if(b.upperWork!==undefined)return 88
    if(b.repairing)return Math.max(10,repairDamage.get(b)!*.65)
    return b.masonry?.work??b.extension?.addition.work??b.enclosure?.work??projects[b.kind as ProjectKind].work
  }
  function enqueue(b:Building) {
    queue.push(b)
    if(queue.length===1) work=workRequired(b)
    const subject=b.masonry?(b.masonry.kind==='tower'?'stone tower':'stone parapet'):b.extension?'extension':b.kind
    const action=b.upperWork!==undefined?'Upper storey':(b.repairing?'Repairs to the ':'Construction of the ')+subject
    tell(action+(queue.length===1?' started.':' queued.'))
  }
  function buildEnclosure(points:Stake[],extras:Stake[]=[]){
    const {plan:yard,error}=survey(scenario,buildings,points,extras,streets.lines)
    if(error)return error
    const short=lock('wall',{timber:yard.timber,gold:yard.gold,food:0,stone:0})
    if(short)return short
    resources.timber-=yard.timber
    resources.gold-=yard.gold
    const wall=place('wall',yard.gates[0],0)
    wall.enclosure=yard
    enqueue(wall)
  }
  function extensionLock(cost?:{timber:number;gold:number}){
    if(queue.some(b=>b.masonry))return 'Finish wall upgrades first.'
    if(!ready('wall')||circuit()?.repairing)return 'Finish or repair the palisade first.'
    if(buildings.some(b=>b.extension))return 'An extension is already under way.'
    if(buildings.some(b=>b.kind==='gatehouse' && b.progress<1))return 'Finish the gatehouse first.'
    if(cost)return constructionCost({timber:cost.timber,gold:cost.gold,food:0,stone:0})
  }
  function extendWall(chain:Stake[],extras:Stake[]=[]){
    const blocked=extensionLock()
    if(blocked)return blocked
    const {error,extension}=surveyExtension(scenario,buildings,chain,extras,streets.lines)
    if(error||!extension)return error??'Choose a valid extension.'
    const {addition}=extension
    const short=extensionLock(addition)
    if(short)return short
    resources.timber-=addition.timber
    resources.gold-=addition.gold
    // Anchor the work site on the new span, away from the old entrance.
    const at=addition.gates[0]??addition.points[Math.floor(addition.points.length/2)]
    const project=place('wall',at,0)
    project.extension=extension
    enqueue(project)
  }
  function dividerLock(index:number){
    if(queue.some(b=>b.masonry))return 'Finish wall upgrades first.'
    if(phase!=='peace')return 'Wait until the village is at peace.'
    if(circuit()?.repairDivider!==undefined)return 'Finish the inner wall repair first.'
    const divider=buildings.find(b=>b.dividers)?.dividers?.[index]
    if(!Number.isInteger(index)||!divider)return 'Choose an inner wall.'
    const stone=buildings.find(b=>b.kind==='gatehouse')
    if(stone && divider.gates.some(g=>distance(g,stone)<.1))return 'This wall supports the stone gatehouse.'
  }
  function removeDivider(index:number){
    const reason=dividerLock(index)
    if(reason)return reason
    const [divider]=buildings.find(b=>b.dividers)!.dividers!.splice(index,1)
    resources.timber+=divider.timber
    for(const actor of [...people,...enemies])delete actor.march
    tell('Inner wall removed. Recovered '+divider.timber+' timber.')
  }
  function finishExtension(project:Building,extension:Extension){
    const wall=buildings.find(b=>b.kind==='wall' && b!==project)!
    const {outer,divider,salvage}=extension
    const old=wallParts(wall)
    wall.enclosure=outer
    wall.x=outer.gates[0].x
    wall.z=outer.gates[0].z
    ;(wall.dividers??=[]).push({...divider,timber:salvage,hp:100})
    remapParts(wall,old)
    buildings.splice(buildings.indexOf(project),1)
    // Journey grids re-key themselves from the new shape. Tactical movement
    // also needs to reacquire its entrance when gate indices change.
    for(const actor of [...people,...enemies])delete actor.march
    for(const enemy of enemies){delete enemy.gateIndex;delete enemy.obstruction}
  }
  function build(kind:ProjectKind, site?:Point) {
    // Only the explicit hall rebuild can reuse an occupied footprint.
    const rebuild=kind==='keep'&&!site
    const at=rebuild?ready('hall'):site??nextSite(kind)
    const reason=lock(kind)
    if(reason) return reason
    if(!at) return 'Choose a free site.'
    const blocked=!rebuild&&canPlace(kind,at)
    if(blocked) return blocked
    for(const k of stockKeys) resources[k]-=projects[kind][k]
    enqueue(place(kind,at,0))
  }
  function saleLock(good:Commodity) {
    if(!ready('market')&&!ready('square')) return 'Needs a market hall or square.'
    if(recalled || phase==='raid') return 'Reopen the market after the all clear.'
    if(!jobs(true).trade) return 'Assign a trader in Work.'
    if(resources[good]<saleLots[good].units) return 'Not enough '+good+' for a lot.'
  }
  function sell(good:Commodity) {
    const reason=saleLock(good)
    if(reason) return reason
    const {units,gold}=saleLots[good]
    resources[good]-=units
    resources.gold+=gold
    tell('Sold '+units+' '+good+' for '+gold+' gold.')
  }

  // A personal honour, independent of employment, specialist pay and command.
  let knight:Person|undefined
  function knighthoodLock(id:string) {
    if(knight) return knight.name+' already holds the honour.'
    if(!ready('gatehouse')) return 'Complete the stone gatehouse first.'
    if(phase!=='peace' || recalled) return 'Wait until the village is at peace.'
    const p=people.find(person=>person.id===id)
    if(!p || p.job!=='guard' || p.hp<=0 || p.order==='scout') return 'Choose a fit guard at home.'
    if(p.experience.guard<25) return 'Requires 25 guard XP.'
  }
  function conferKnighthood(id:string) {
    const reason=knighthoodLock(id)
    if(reason) return reason
    knight=people.find(p=>p.id===id)!
    tell(knight.name+' was named Knight of the Manor.')
  }
  function conditionTarget(b:Building,index?:number){
    return index===undefined?b:b.dividers?.[index]
  }
  function repairCost(id:string,index?:number,part?:string) {
    const b=buildings.find(b=>b.id===id)
    if(!b)return 0
    const reserved=b.repairDivider===index&&(!part||b.repairPart===part)?repairDamage.get(b):undefined
    const hp=part?partHP(b,index,part):conditionTarget(b,index)?.hp??100
    return Math.ceil((reserved??(100-hp))*.15)
  }
  function repairMaterials(id:string,index?:number,part?:string){
    const b=buildings.find(b=>b.id===id)
    const cost=repairCost(id,index,part)
    if(!b||!cost)return {timber:0,stone:0}
    if(b.repairing&&b.repairDivider===index&&(!part||b.repairPart===part)){
      // Older saves reserved timber for every repair.
      return b.repairStock??{timber:cost,stone:0}
    }
    if(b.kind==='keep'||b.kind==='gatehouse')return {timber:0,stone:cost}
    if(b.kind==='wall'){
      const target=part??wallParts(b).filter(p=>p.index===index&&p.hp<100).sort((a,b)=>a.hp-b.hp)[0]?.part
      if(target&&gatehouseFor(index,target))return {timber:0,stone:cost}
      if(target?.startsWith('edge-')){
        const built=masonryAt(index,target)
        // A repair queued behind an interrupted upgrade works on the finished span.
        const pending=queue.find(q=>q.masonry?.part===target&&q.masonry.index===index)?.masonry?.kind
        if(built.stone||pending==='stone')return {timber:0,stone:cost}
        if(built.tower||pending==='tower')return {timber:Math.max(1,Math.floor(cost/2)),stone:Math.ceil(cost/2)}
      }
    }
    return {timber:cost,stone:0}
  }
  function repair(id:string,index?:number,part?:string) {
    const b=buildings.find(b=>b.id===id)
    if(!b||b.progress<1)return 'No repairs needed.'
    if(b.kind==='wall'){
      const candidates=wallParts(b).filter(p=>p.index===index && p.hp<100)
      const chosen=part?candidates.find(p=>p.part===part):candidates.sort((a,b)=>a.hp-b.hp)[0]
      if(!chosen)return 'No repairs needed.'
      part=chosen.part
      const house=gatehouseFor(index,part)
      if(house)return repair(house.id)
    }else if(part||index!==undefined)return 'No repairs needed.'
    const hp=part?partHP(b,index,part):b.hp
    if(hp>=100)return 'No repairs needed.'
    if(b.upperWork!==undefined)return uninhabitable(b)||queue[0]!==b?'Finish or cancel the upper storey first.':'Finish the upper storey first.'
    if(b.repairing) return 'Repairs already scheduled.'
    if(phase==='raid') return 'Repairs need peacetime.'
    if(!jobs().build) return 'Assign a builder first.'
    const materials=repairMaterials(id,index,part)
    const shortage=constructionCost({...materials,food:0,gold:0})
    if(shortage)return shortage
    resources.timber-=materials.timber
    resources.stone-=materials.stone
    b.repairStock=materials
    if(part)b.repairPart=part
    repairDamage.set(b,100-hp)
    if(index!==undefined)b.repairDivider=index
    b.repairing=true
    enqueue(b)
  }
  function cancel(id:string) {
    const index=queue.findIndex(b=>b.id===id)
    const displaced=index===0&&queue[0].upperWork!==undefined&&uninhabitable(queue[0])
    if(index<1&&!displaced)return 'Only waiting work can be cancelled.'
    const [b]=queue.splice(index,1)
    if(b.upperWork!==undefined){
      for(const k of stockKeys)resources[k]+=Math.floor(storeyCost[k]*(1-b.upperWork))
      for(const p of people)if(p.assignment===id)interrupt(p)
      if(displaced)work=queue.length?workRequired(queue[0]):0
      delete b.upperWork
      delete b.supplied
    }else if(b.repairing) {
      const paid=repairMaterials(id,b.repairDivider,b.repairPart)
      resources.timber+=paid.timber
      resources.stone+=paid.stone
      delete b.repairStock
      delete b.repairDivider
      delete b.repairPart
      repairDamage.delete(b)
      b.repairing=false
      delete b.supplied
    } else {
      const survey=b.masonry??b.extension?.addition??b.enclosure
      if(b.masonry)resources.stone+=b.masonry.stone
      if(survey){
        resources.timber+=survey.timber
        resources.gold+=survey.gold
      }else for(const k of stockKeys) resources[k]+=projects[b.kind as ProjectKind][k]
      buildings.splice(buildings.indexOf(b),1)
    }
    tell(displaced?'Upper storey stopped. Unused materials returned.':'Cancelled work on the '+b.kind+'. Materials returned.')
  }
  function builderPost(b:Building,i:number) {
    const offset=(i%4-1.5)*.8
    if(b.kind==='farm')return localPoint(b,4.96,offset)
    if(b.masonry)return gatePoint({...b.masonry.at,angle:b.masonry.angle,edge:0},offset*.65,-1.15)
    if(b.repairPart){
      const at=wardGraph(b).segments.find(s=>s.divider===b.repairDivider &&
        (s.gate===undefined?'edge-'+s.edge:'gate-'+s.gate)===b.repairPart)
      if(at)return gatePoint(at,offset*.65,-1.15)
    }
    if(b.extension||b.repairDivider!==undefined){
      const gate=(b.extension?.addition??b.dividers![b.repairDivider!]).gates[0]
      return gate?gatePoint(gate,offset,-.8):point(b.x+offset*.5,b.z)
    }
    if(b.kind==='wall'||b.kind==='gatehouse'){
      const entrance=b.kind==='gatehouse'?{...b,angle:b.gateAngle??0,edge:0}:enclosure()?.gates[0]
      return entrance?gatePoint(entrance,offset,1.9):point(offset,-1.1)
    }
    if(b.kind==='dock') return localPoint(b,-1.65,offset*.4)
    return localPoint(b,offset,footprint(b.kind).z+.35)
  }
  function buildersOnSite() {
    if(!queue.length || recalled) return []
    return people.filter((p,i)=>p.job==='build' && p.activity==='building' && p.assignment===queue[0].id && p.hp>0 && time>=p.shakenUntil &&
      atWorkPost(p,builderPost(queue[0],i)))
  }
  function atWorkPost(p:Person,post:Point){
    if(distance(p,post)<.6)return true
    // A wall beside the site may move a post to the nearest free cell.
    const trip=p.journey
    const end=trip?.points.at(-1)
    return !!(trip && end && trip.next===trip.points.length && distance(trip.goal,post)<.01 &&
      distance(end,post)<2 && distance(p,end)<1.35)
  }
  function recall() {
    if(phase==='raid') return 'Residents stay under cover until the all clear.'
    recalled=!recalled
    tell(recalled?'The bell rang. Workers are heading for shelter.':'All clear. Work resumes.')
    if(recalled)shelter.assign()
    else shelter.clear()
  }
  function economy(dt:number) {
    // Payroll, trade and meals are continuous. Produce becomes available
    // in batches at the store. The Work panel forecasts the long-run rates.
    if(original){
      const flow=rates()
      // Original Bramblewick remains the continuous-income comparison.
      for(const k of stockKeys)resources[k]=Math.max(0,resources[k]+flow[k]*dt/60)
    }else{
      // Production is credited on delivery below. Only trade and wages
      // need a continuous income calculation here.
      let traders=0
      for(const p of people)if(p.job==='trade' && time>=p.shakenUntil && p.hp>0)traders+=output(p)
      resources.gold=Math.max(0,resources.gold+goldRate(traders,recalled?0:hungry?.5:1)*dt/60)
      resources.food=Math.max(0,resources.food-(people.length*1.3+fodder())*dt/60)
    }
    if((resources.food===0)!==hungry) {
      hungry=!hungry
      if(hungry) tell('Food ran out. Construction and trade have slowed.')
    }
    if((resources.gold===0)!==unpaid) {
      unpaid=!unpaid
      if(unpaid) tell('The watch is unpaid. Trade to restore morale.')
    }
    if(recalled) return
    const fields=buildings.filter(workingFarm),quarry=ready('quarry')
    const grain=grainRate(fields)
    let woodSlots=timberYards().length*yardCapacity,farmer=0
    // One rank per three working minutes. Builders learn only on a live site.
    for(const p of people) {
      const rank=p.job==='farm'?farmer++:0
      if(p.job==='wood' && woodSlots--<=0 || p.job==='farm' && rank>=fields.length*4)continue
      if(p.hp<=0 || time<p.shakenUntil || p.job==='guard' || p.job==='idle' || p.job==='build') continue
      if(p.job==='fish' && !ready('dock') || p.job==='stone' && !quarry) continue
      const rate=p.job==='farm'?grain*yieldAt(fields[rank%fields.length]):p.job==='fish'?6:
        p.job==='wood'?(hungry?2.5:5):p.job==='stone'?(hungry?2:4)*yieldAt(quarry):0
      if(!original && rate)p.batch=(p.batch??0)+rate*output(p)*dt/60
      p.xp+=dt*25/180
    }
    const project=queue[0]
    if(project) {
      const crew=buildersOnSite()
      const labour=crew.reduce((sum,p)=>sum+productivity(p),0)
      const done=Math.min(work,labour*dt*(hungry?.5:1))
      for(const p of crew) p.xp+=done*productivity(p)/labour*.25
      work-=done
      const total=workRequired(project)
      if(project.repairing) {
        const target=conditionTarget(project,project.repairDivider)!
        const gain=repairDamage.get(project)!*done/total
        if(project.repairPart){
          const hp=partHP(project,project.repairDivider,project.repairPart)
          setPartHP(project,project.repairDivider,project.repairPart,hp+gain>99.99999?100:hp+gain)
        }else target.hp=Math.min(100,(target.hp??100)+gain)
        if(project.kind==='gatehouse')syncGatehouse(project)
      } else if(project.upperWork!==undefined)project.upperWork=1-work/total
      else project.progress=1-work/total
      if(work<1e-8) {
        const label=project.upperWork!==undefined?'Upper storey':project.masonry?(project.masonry.kind==='tower'?'Stone tower':'Stone parapet'):project.repairDivider!==undefined?'Inner wall '+(project.repairDivider+1):project.extension?'Palisade extension':project.kind in projects?projects[project.kind as ProjectKind].name:'Storehouse'
        tell(label+(project.repairing?' repaired.':' complete.'))
        const target=conditionTarget(project,project.repairDivider)!
        if((target.hp??0)>99.99999)target.hp=100
        delete project.repairStock
        delete project.repairDivider
        delete project.repairPart
        project.progress=1
        if(project.upperWork!==undefined){project.upper=true;delete project.upperWork}
        if(project.masonry)finishMasonry(project,project.masonry)
        if(project.extension)finishExtension(project,project.extension)
        if(project.kind==='gatehouse')syncGatehouse(project)
        if(project.kind==='stable') horses()
        if(project.kind==='keep' && !project.repairing) {
          const hall=buildings.findIndex(b=>b.kind==='hall'&&distance(b,project)<.01)
          if(hall>=0) buildings.splice(hall,1)
        }
        recogniseCastle()
        delete project.supplied
        project.repairing=false
        repairDamage.delete(project)
        queue.shift()
        work=queue.length?workRequired(queue[0]):0
      }
    }
    updateHomes(dt)
    const lot=people.length<beds() && resources.food>=20 && vacancy()
    if(lot) {
      arrival+=dt
      if(arrival>=30) {
        arrival=0
        const p=addPerson('idle',lot)
        tell(p.name+' settled here and is ready for work.')
      }
    }
  }

  // A separate tactical grid keeps a closed gate impassable during the march.
  // Retain each route between ticks, including when crossing the edge of the map.
  let open:ReturnType<typeof createRoutes>|undefined,sealed:typeof open
  function tactical(actor:Actor,dest:Point,speed:number,dt:number,closed:boolean){
    const route=closed?(sealed??=createRoutes(scenario,buildings,'sealed')):(open??=createRoutes(scenario,buildings,'open'))
    let trip=actor.march
    if(!trip||trip.closed!==closed||distance(trip.goal,dest)>.05||distance(trip.at,actor)>.01){
      trip=actor.march={goal:point(dest.x,dest.z),closed,points:route(actor,dest),next:0,at:point(actor.x,actor.z)}
    }
    const flanker=closed && 'objective' in actor ? actor as Enemy : undefined
    let left=speed*dt
    while(trip.next<trip.points.length){
      const next=trip.points[trip.next],d=distance(actor,next)
      // Leave room for the man ahead when several raiders turn down the
      // same narrow flank. Ignore crossing parties and other destinations.
      if(flanker?.diverted&&flanker.assaultSlot===undefined&&d>.001){
        for(const leader of enemies){
          if(!leader.diverted||leader.retreating||leader===actor||!leader.obstruction||!flanker.obstruction||distance(leader.obstruction,flanker.obstruction)>.1)continue
          const dx=leader.x-actor.x,dz=leader.z-actor.z
          if(dx*dx+dz*dz>1.3)continue
          const ahead=(dx*(next.x-actor.x)+dz*(next.z-actor.z))/d
          if(ahead>0&&distance(leader,dest)<distance(actor,dest)){
            const side2=dx*dx+dz*dz-ahead*ahead
            if(side2<.64)left=Math.min(left,Math.max(0,ahead-Math.sqrt(.64-side2)))
          }
        }
      }
      if(d>left){
        actor.x+=(next.x-actor.x)*left/d
        actor.z+=(next.z-actor.z)*left/d
        break
      }
      actor.x=next.x;actor.z=next.z
      left-=d;trip.next++
    }
    if(hasRiver)actor.x=inland(actor.x,actor.z)
    trip.at.x=actor.x;trip.at.z=actor.z
  }
  // Pass through the yard entrance even when a worker starts beside the wall.
  function move(actor:Actor,destination:Point,speed:number,dt:number) {
    let target=destination
    const wall=buildings.find(b=>b.kind==='wall' && b.progress===1)
    if(wall?.enclosure || wall && 'objective' in actor || cliffs.length || buildings.some(b=>b.kind==='keep'&&b.progress>0)){
      return tactical(actor,destination,speed,dt,'objective' in actor)
    }
    if(wall) {
      const sourceInside=insideYard(actor), targetInside=insideYard(destination)
      if(sourceInside && !targetInside) {
        target=Math.abs(actor.x)>1?point(0,-4):point(0,-2.6)
      } else if(!sourceInside) {
        const front=(p:Point)=>p.z>=-3
        const behind=(p:Point)=>p.z<=-16 && Math.abs(p.x)<10
        const side=(p:Point)=>p.x>=0?10.6:-10.6
        if(targetInside) {
          if(behind(actor)) target=point(side(actor),-16.6)
          else if(!front(actor)) target=point(side(actor),-2.4)
          else target=Math.abs(actor.x)>1?point(0,-2.6):point(0,-3.4)
        } else if(!front(actor) && front(destination)) {
          target=behind(actor)?point(side(actor),-16.6):point(side(actor),-2.4)
        } else if(front(actor) && !front(destination)) {
          if(Math.abs(actor.x)<10 || actor.x*destination.x<0) target=point(side(destination),-2.4)
          else if(behind(destination)) target=point(side(destination),-16.6)
        } else if(!front(actor) && !front(destination)) {
          if(behind(destination) && !behind(actor) && actor.z> -16) target=point(side(actor),-16.6)
          else if(behind(actor) && !behind(destination)) target=point(side(destination),-16.6)
          else if(!behind(actor) && !behind(destination) && actor.x*destination.x<0) target=point(side(actor),-2.4)
        }
      }
    }
    const fraction=Math.min(1,speed*dt/(distance(actor,target)||1))
    actor.x+=(target.x-actor.x)*fraction
    actor.z+=(target.z-actor.z)*fraction
    if(plan && hasRiver)actor.x=inland(actor.x,actor.z)
  }
  type WallPost=Point & {deck?:number}
  const walks=new WeakMap<Enclosure,WallPost[]>()
  function wallPosts(yard:Enclosure){
    const known=walks.get(yard)
    if(known)return known
    // March out from the openings onto usable sections of the wall walk.
    // The same span may hold several gates; share one set of places per edge.
    const positions:WallPost[]=[]
    const gatehouse=ready('gatehouse')
    const crowns:Point[]=[]
    const segments=wardGraph(circuit()!).segments
    const winding=yard.points.reduce((sum,a,i)=>{
      const b=yard.points[(i+1)%yard.points.length]
      return sum+a.x*b.z-b.x*a.z
    },0)>0?1:-1
    for(let i=0;i<yard.points.length;i++){
      if(yard.natural?.includes(i))continue
      const a=yard.points[i],b=yard.points[(i+1)%yard.points.length]
      if((cliffs.length||hasRiver)&&traceTerrain(scenario,[a,b],false).natural.length)continue
      const length=distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length
      // A fallback ward can reverse or renumber the original wall. Match its
      // physical span by the opening used for breaches and tower foundations.
      const span=segments.find(s=>s.gate===undefined && Math.abs(distance(a,s)+distance(s,b)-length)<1e-5)
      const upgrade=span&&masonryAt(span.divider,'edge-'+span.edge)
      const tower=upgrade?.tower&&span&&towerPoint(masonryPlan(span.divider)!,span.edge)
      const inside=(at:Point)=>point(at.x-.7*winding*dz,at.z+.7*winding*dx)
      if(tower){
        crowns.push(tower)
        // Move diagonally into the courtyard at a corner so a guard stands inside both walls.
        const inset=inside(tower)
        const step=distance(tower,a)<.01?.56:distance(tower,b)<.01?-.56:0
        const post=point(inset.x+step*dx,inset.z+step*dz)
        positions.push({...contains(yard.points,post)?post:tower,deck:4.6})
      }
      for(let t=.9;t<=length-.8;t+=1.15){
        const post=inside(point(a.x+dx*t,a.z+dz*t))
        if(gatehouse && distance(gatehouse,post)<4)continue
        if(contains(yard.points,post) && yard.gates.every(g=>distance(post,g)>1.9))
          positions.push({...post,deck:upgrade?.stone?3.2:1.85})
      }
    }
    // A corner tower covers the end of the adjoining walk as well.
    for(let i=positions.length-1;i>=0;i--){
      const post=positions[i]
      if(post.deck!==4.6&&crowns.some(t=>distance(t,post)<1.9))positions.splice(i,1)
    }
    const ordered:WallPost[]=[]
    while(positions.length){
      for(const gate of yard.gates){
        if(!positions.length)break
        const best=positions.reduce((best,p,i)=>distance(p,gate)<distance(positions[best],gate)?i:best,0)
        ordered.push(positions.splice(best,1)[0])
      }
    }
    ordered.sort((a,b)=>(b.deck??0)-(a.deck??0))
    walks.set(yard,ordered)
    return ordered
  }
  function dutyGates(yard:Enclosure){
    const stone=ready('gatehouse')
    const inner=stone&&buildings.find(b=>b.dividers)?.dividers?.flatMap(d=>d.gates).find(g=>distance(g,stone)<.1)
    return inner && circuit()?.hp?[inner,...yard.gates]:yard.gates
  }
  function gatehouseFor(index:number|undefined,part:string){
    if(!part.startsWith('gate-'))return
    const at=masonryPlan(index)?.gates[Number(part.slice(5))]
    if(at)return buildings.find(b=>b.kind==='gatehouse'&&b.progress===1&&distance(b,at)<.1)
  }
  function syncGatehouse(b:Building){
    const wall=circuit()
    if(!wall)return
    const opening=wardGraph(wall).segments.find(s=>s.gate!==undefined&&distance(b,s)<.1)
    if(opening)setPartHP(wall,opening.divider,'gate-'+opening.gate,b.hp)
  }
  function gatePressure(){
    const b=buildings.find(b=>b.kind==='gatehouse'&&b.progress===1)
    if(b)return {attackers:attackingAt(b,enemies).length,defenders:defendersAt(b,people)}
  }
  // Only borrow free village patrols, preserving explicit field and wall orders.
  function gateRelief(){
    const house=ready('gatehouse')
    if(!house||phase==='peace')return []
    return people.filter(p=>p.job==='guard'&&p.hp>0&&p.order==='village'&&!p.fighting&&
      !p.trainingNow&&distance(p,house)>4.5).sort((a,b)=>distance(a,house)-distance(b,house)).slice(0,2)
  }
  function reinforceGate(){
    const house=ready('gatehouse'),relief=gateRelief()
    if(!house||!relief.length)return 'No free village patrols.'
    const inside=gatePoint({...house,angle:house.gateAngle??0,edge:0},0,-1.7)
    const result=order(relief.map(p=>p.id),'move',inside)
    if(!result)tell(relief.map(p=>p.name).join(' and ')+' sent to the gatehouse.')
    return result
  }
  function gateStaff(b:Building){
    if(b.kind!=='gatehouse'||b.progress!==1||b.hp<=0)return []
    const yard=defendedYard()
    if(!yard&&enclosure())return []
    const gates=yard?dutyGates(yard):[gate]
    return people.filter(p=>p.job==='guard'&&p.hp>0&&p.order==='gate')
      .filter((p,i)=>!p.trainingNow&&distance(gates[i%gates.length],b)<.1)
  }
  function station(p:Person,i:number):WallPost {
    if(p.station) return p.station
    if(p.order==='ward'){
      const post=command.post(p,wallPosts)
      if(post)return post
    }
    // Use duty slots rather than a resident's village index as the roster grows.
    const peers=people.filter(q=>q.job==='guard' && q.hp>0 && q.order===p.order)
    const slot=peers.indexOf(p)
    const offset=slot%3-1
    const gap=peers.some(q=>q.mounted)?2.5:1
    const row=Math.floor(slot/3)
    const yard=(p.order==='gate'||p.order==='shelter')?defendedYard():undefined
    if(!yard && lastBreach && phase==='raid' && (p.order==='gate'||p.order==='shelter')){
      return gatePoint(lastBreach,offset*gap,-1.4-row)
    }
    if(yard && (p.order==='gate'||p.order==='shelter')){
      const posts=p.order==='gate'?dutyGates(yard):yard.gates
      const entrance=posts[slot%posts.length]
      const rank=Math.floor(slot/posts.length)
      if(p.order==='gate')return gatePoint(entrance,(rank%3-1)*gap,1.6+Math.floor(rank/3)*gap)
      if(p.archer){
        const positions=wallPosts(yard)
        const index=peers.filter(q=>q.archer).indexOf(p)
        if(positions.length)return positions[index%positions.length]
      }
      // Keep a passage through the arch and the hall approach clear during a retreat.
      const inner=circuit()?.hp===0
        ?gatePoint(entrance,(rank%2?1:-1)*(1.5+Math.floor(rank/2)*1.1),-1.25)
        :gatePoint(entrance,(rank%3-1)*gap,-1.6-Math.floor(rank/3)*gap)
      return contains(yard.points,inner)?inner:gatePoint(entrance,0,-1)
    }
    switch(p.order) {
      case 'fields': return point(bank*(-12+offset*gap-row*1.5),8)
      case 'gate': return point(offset*gap,-1.4+row*gap)
      case 'shelter': {
        if(p.archer && ready('wall')) {
          const peers=people.filter(person=>person.job==='guard' && person.archer && person.hp>0 && person.order==='shelter')
          const slot=peers.indexOf(p)
          const side=slot%2===0?-1:1
          const spacing=Math.min(1.15,5/Math.max(1,Math.floor((peers.length-1)/2)))
          return point(side*(4.2+Math.floor(slot/2)*spacing),-3.25)
        }
        return point(2+offset*gap,-5.2-row*1.4)
      }
      default: return point(offset*Math.max(1.5,gap),6+row*2)
    }
  }
  function strike(actor:Actor,target:Actor,power:number) {
    actor.fighting=true
    if(actor.cooldown>0) return
    actor.cooldown=1.2
    target.hp=Math.max(0,target.hp-power)
  }
  // Keep the search radius generous, but step within blade reach before
  // starting the cut. Followers fan out around an occupied approach.
  function closeForMelee(actor:Person|Enemy,target:Person|Enemy,speed:number,dt:number){
    const mounted=('mounted' in actor&&actor.mounted)||('mounted' in target&&target.mounted)
    const gap=mounted?1.5:.99
    const d=distance(actor,target)
    if(d>2.4){
      move(actor,target,Math.min(speed,(d-gap)/dt),dt)
      return false
    }
    const allies='job' in actor?people:enemies
    const angle=Math.atan2(actor.x-target.x,actor.z-target.z)
    for(const offset of [0,.92,-.92,1.84,-1.84,2.76,-2.76]){
      const spot=point(target.x+gap*Math.sin(angle+offset),target.z+gap*Math.cos(angle+offset))
      if(allies.some(q=>q!==actor&&q.hp>0&&q.meleeId===target.id&&distance(q,spot)<.76))continue
      if(offset===0&&Math.abs(d-gap)<=.06)return true
      move(actor,spot,speed,dt)
      // A runner can move again before our next tick. Let the last step
      // count, but only if routing actually got us into reach.
      return distance(actor,spot)<.06
    }
    return false
  }
  function melee(actor:Actor,target:Actor,power:number){
    if(actor.meleeId!==target.id){
      actor.meleeId=target.id
      const index=Number(actor.id.split('-').at(-1))||0
      actor.cooldown=Math.max(actor.cooldown,'job' in actor ? .43+.11*Math.sin(index*2.4+.6) : .78+.12*Math.cos(index*2.4))
    }
    actor.facing=Math.atan2(target.x-actor.x,target.z-actor.z)
    const hit=actor.cooldown<=0
    strike(actor,target,power)
    if(hit){
      actor.struckAt=target.hitAt=time
    }
    return hit
  }
  // Keep an assigned place during the walk, then rotate the longest-waiting
  // guard in. Even a lone specialist returns to duty between sessions.
  const lastPractice=new Map<Person,number>()
  function practiceStatus(p:Person) {
    const role=p.specialty
    if(p.job!=='guard'||role==='guard')return ''
    if(p.practice[role]>=1)return 'Mastered'
    if(p.woundedUntil||p.hp<=0)return 'Recovering'
    if(phase!=='peace'||recalled)return 'Alert · paused'
    if(p.order==='scout')return 'Scouting'
    if(!ready(schools[role]))return {archer:'Needs range',arms:'Needs yard',mounted:'Needs stable'}[role]
    if(!practicePosts.includes(p.order))return 'Assign a patrol'
    if(p.mountProgress!==undefined)return 'Mounting'
    if(p.trainingNow){
      const fraction=p.practice[role]*sessions%1
      return 'Training · '+Math.ceil((1-fraction)*sessionSeconds)+'s'
    }
    if(trainees.get(role)===p)return 'On the way'
    const duty=sessionSeconds-(time-(lastPractice.get(p)??-Infinity))
    if(duty>0)return 'On duty · '+Math.ceil(duty)+'s'
    if(trainees.has(role))return 'Awaiting turn'
    if(trainees.size>=practiceCapacity()||!command.mayTrain(p))return 'Covering watch'
    return 'Next up'
  }
  const practicePosts:Order[]=['village','fields','gate','shelter','ward']
  const availableForPractice=(p:Person)=>p.job==='guard' && p.hp>0 && p.order!=='scout'
  const practiceCapacity=()=>Math.max(0,people.filter(availableForPractice).length-1)
  function schedulePractice() {
    if(phase!=='peace' || recalled) {trainees.clear();command.relief();return}
    const available=people.filter(availableForPractice)
    const due=available.filter(p=>p.specialty!=='guard' && p.practice[p.specialty]<1 &&
      practicePosts.includes(p.order) && time-(lastPractice.get(p)??-Infinity)>=sessionSeconds)
      .sort((a,b)=>(lastPractice.get(a)??-Infinity)-(lastPractice.get(b)??-Infinity))
    const capacity=Math.max(0,available.length-1)
    for(const [role,p] of trainees) {
      if(p.specialty!==role || !due.includes(p) || !ready(schools[role]) || trainees.size>capacity)
        trainees.delete(role)
    }
    command.relief()
    // A reserved school slot includes the walk to the school. Recall an
    // in-progress turn when another member leaves the ward or is wounded.
    for(const [role,p] of trainees)if(!command.mayTrain(p))trainees.delete(role)
    for(const p of due) {
      if(trainees.size>=capacity) break
      if(!command.mayTrain(p))continue
      if(p.specialty!=='guard' && !trainees.has(p.specialty) && ready(schools[p.specialty]))
        trainees.set(p.specialty,p)
    }
  }
  function practise(p:Person,role:Discipline,dt:number) {
    const school=ready(schools[role])!
    const next=Math.floor(p.practice[role]*sessions)+1
    if(role==='mounted'){
      const index=herd.findIndex(h=>h.riderId===p.id)
      if(!ride(p,school,index,dt,life.walk,life.rideable))return
    }else{
      const side=next%2?dummyX:-dummyX
      const at=role==='arms' ? localPoint(school,side,stanceZ) : localPoint(school,0,firingZ)
      if(distance(p,at)>.001){
        if(!life.walk(p,at,4.4,dt)||distance(p,at)>.001)return
      }
      p.aim=role==='arms' ? localPoint(school,side,dummyZ) : localPoint(school,0,targetZ)
    }
    p.trainingNow=true
    p.practice[role]+=dt/(sessions*sessionSeconds)
    if(p.practice[role]+1e-9>=next/sessions) {
      p.practice[role]=next/sessions
      lastPractice.set(p,time)
      trainees.delete(role)
      p.course=undefined
      p.trainingNow=false
      p.aim=undefined
      if(next===1) tell(p.name+' qualified as '+({archer:'an archer',arms:'a man-at-arms',mounted:'a mounted guard'}[role])+'.')
    }
  }
  function guards(dt:number) {
    const watch=ready('watch'), closedGate=circuit()?wardGraph(circuit()!).exposed.length>0:!enclosure()&&!!ready('gatehouse')
    const fallingBack=!!lastBreach && phase==='raid'
    schedulePractice()
    command.beginWatch()
    life.refresh()
    if(recalled)shelter.assign()
    const yards=timberYards()
    let fields=0,village=0,wood=0,farmers=0
    // Spare hands can stage reserved materials ahead of the building crew.
    const next=queue[1]
    const porter=next && !next.supplied && (next.kind!=='wood'||next.repairing)
      ? people.find(p=>p.job==='idle' && time>=p.shakenUntil) : undefined
    for(const [i,p] of people.entries()) {
      const farmRank=p.job==='farm'?farmers++:0
      const timberYard=p.job==='wood'?yardFor(yards,wood++):undefined
      p.trainingNow=false; p.onWall=false; p.wallHeight=undefined; p.aim=undefined; p.facing=undefined
      if(p.order==='scout'&&(p.hp<=0||p.woundedUntil))endScout(p)
      if(p.order!=='scout'&&(p.course||p.mountProgress!==undefined)&&trainees.get('mounted')!==p){
        p.course=undefined;p.mountProgress=undefined
      }
      p.fighting=false
      p.cooldown-=dt
      if(p.woundedUntil) {
        if(phase==='peace' && ready('keep')) p.woundedUntil-=dt
        if(phase==='peace' && time>=p.woundedUntil) {
          p.woundedUntil=0; p.hp=45
          tell(p.name+' is fit to return to watch.')
        } else continue
      }
      if(phase==='peace' && !hungry && p.hp>0) p.hp=Math.min(100,p.hp+dt*1.8)
      if(p.hp<=0) continue
      if(p.job!=='guard') {
        if(recalled){
          const arrived=shelter.walk(p,dt)
          if(arrived&&p.lastEscape)p.lastEscape.refugeName=command.refugeName(arrived)
        }else {
          if(p.activity==='sheltering')interrupt(p)
          const project=p.job==='build'?queue[0]:p===porter?next:undefined
          life.civilian(p,i,time,dt,isDisplaced(p)?shelter.layout()[0]?.at??p.home:p.home,project,project&&builderPost(project,i),timberYard,farmRank)
        }
        continue
      }
      const patrol=p.order==='fields'||p.order==='village'
      const slot=p.order==='fields'?fields++:p.order==='village'?village++:0
      if(p.specialty!=='guard' && trainees.get(p.specialty)===p) {
        if(p.activity)interrupt(p)
        practise(p,p.specialty,dt)
        continue
      }
      const ridingSpeed=6.5+Math.floor(p.practice.mounted*sessions)*.24
      if(p.order==='scout'){
        scoutTrip(p,ridingSpeed,dt)
        continue
      }
      // In peacetime patrol posts come from the walking route. Avoid
      // assembling a separate combat formation for each guard every tick.
      if(patrol && phase==='peace' && !recalled && !enemies.length){
        life.patrol(p,slot,dt)
        continue
      }
      let post:WallPost=station(p,i)
      let enemy:Enemy|undefined
      if(p.order==='assist') {
        const ally=people.find(other=>other.id===p.targetId && other.hp>0)
        if(ally) post=point(ally.x+1.2,ally.z+1.2)
        else p.order=p.standing??'village'
      }
      const bowPost=p.archer && (p.order==='shelter' && !!closedGate || p.order==='ward' && !!post.deck)
      p.onWall=bowPost && distance(p,post)<.65
      // Scout posts cover the assigned site and its approach. A normal
      // right-click still holds a tight position, including after a repost.
      let reach=p.order==='assist'?8:p.station?(p.station.defendId?13:5):p.order==='shelter'?7:p.order==='gate'||p.order==='ward'?7:p.order==='fields'?12:19
      if(p.mounted && (p.order==='fields' || p.order==='village')) reach+=5
      if(p.onWall){
        p.wallHeight=post.deck??1.85
        reach=p.wallHeight===4.6?21:p.wallHeight===3.2?18:15
      }
      else if(watch && !p.station) reach+=6
      if(p.order==='attack') {
        enemy=enemies.find(e=>e.id===p.targetId && e.hp>0)
        if(!enemy) {p.order=p.standing??'village'; p.targetId=undefined}
      }
      // Gate squads regroup at the surviving entrance before engaging again.
      const regroup=fallingBack && p.order==='gate' && distance(p,post)>2.5
      if(!enemy && !regroup) for(const e of enemies) {
        if(e.hp<=0) continue
        if(distance(post,e)>reach) {
          const canHelp=p.order==='village' || p.order==='fields' || p.order==='gate' || p.order==='assist'
          if(!canHelp || distance(p,e)>14 || !people.some(ally=>ally!==p && ally.job==='guard' &&
            ally.hp>0 && distance(ally,e)<2.4)) continue
        }
        if(p.order==='ward' && !p.onWall && !command.canEngage(post,e))continue
        if(p.order==='shelter' && !p.onWall && closedGate && !insideYard(e)) continue
        if(closedGate && !p.onWall && insideYard(p)!==insideYard(e)) continue
        if(!enemy || distance(p,e)<distance(p,enemy)) enemy=e
      }
      if(!enemy || bowPost && !p.onWall) {
        if(patrol && phase==='peace' && !recalled)life.patrol(p,slot,dt)
        else {
          if(p.activity)interrupt(p)
          const localMove=p.order==='move' && Math.max(Math.abs(post.x),Math.abs(post.z))<=manorRadius && bank*(post.x-shore(post.z))<=0
          if(patrol||localMove||p.order==='gate'||p.order==='ward'&&!bowPost)life.walk(p,post,p.mounted?ridingSpeed:3.9,dt)
          else {p.journey=undefined;move(p,post,p.mounted?ridingSpeed:3.9,dt)}
        }
        continue
      }
      if(p.activity || p.journey)interrupt(p)
      const shot=p.archer && distance(p,enemy)>(p.onWall?0:2) &&
        (p.onWall || !closedGate || insideYard(p)===insideYard(enemy))
      if(shot && distance(p,enemy)>(p.onWall?reach:9) ||
        closedGate && !p.onWall && insideYard(p)!==insideYard(enemy)) {
        if(!p.onWall) move(p,enemy,p.mounted?ridingSpeed:4.2,dt)
        continue
      }
      if(!shot&&!closeForMelee(p,enemy,p.mounted?ridingSpeed:4.2,dt))continue
      p.aim=enemy
      const skill=shot?Math.floor(p.practice.archer*sessions):p.specialty==='arms'?Math.floor(p.practice.arms*sessions):0
      const strength=shot?14+skill*2:(p.permanent?23:19)+(skill?6+skill*3:0)
      const power=strength*(unpaid?.6:1)+Math.floor(p.xp/25)*3
      const hit=shot?p.cooldown<=0:melee(p,enemy,power)
      if(shot)strike(p,enemy,power)
      if(hit) {
        if(shot) p.cooldown=1.8
        p.xp=Math.min(100,p.xp+(enemy.hp?2:6))
      }
    }
  }
  // Keep the whole company outside the buildable estate. The fields lane
  // is always opposite the river, and the south lane is inland on both maps.
  const muster=manorRadius+10
  function campLocation(): Point {
    return upcoming.fields?point(-(muster+1)*bank,11):point(0,muster+1)
  }
  function raidIntent(){
    const plan=upcoming
    if(raidSites?.every(id=>id===store.id))return 'Stores'
    return plan.intent??(plan.fields?'Farms':'Village')
  }
  function towerReport() {
    const plan=upcoming
    return ready('watch') && time>=plan.at-(original?90:120)
  }
  function visibleCamp() {
    if(scouted===completed || (!original && towerReport())) return campLocation()
  }
  function intel() {
    const plan=upcoming
    if(reported!==completed && !towerReport()) return
    const musterFrom=previousRaidAt===null?0:previousRaidAt+100
    const march=plan.at-(ready('watch')?60:30)
    const progress=Math.max(0,Math.min(1,(time-musterFrom)/Math.max(1,march-musterFrom)))
    // Older saves retain the rider's count, but contain no individual targets.
    const source:'scout'|'tower'=reported===completed?'scout':'tower'
    return {camp:visibleCamp(),count:plan.size,intent:raidIntent(),progress,source,
      detailed:source==='scout'&&!!scoutRecord&&!!raidSites}
  }
  function raidExit(i:number){
    return upcoming.fields?point(bank*(-muster-i%2*2-Math.floor(i/6)),9+i%6*1.5):
      point((i%4-1.5)*2,muster+Math.floor(i/4)*1.5)
  }
  // Commit the initial objectives when the scout observes the camp, or at
  // departure if unseen. New construction cannot silently shuffle the party.
  function planRaid(){
    const intent=raidIntent(),keep=ready('keep')
    const prizes=buildings.filter(b=>b.progress===1 && b.hp>55)
    const farms=prizes.filter(b=>b.kind==='farm')
    const cottages=prizes.filter(b=>b.kind==='cottage').sort((a,b)=>b.z-a.z)
    return Array.from({length:upcoming.size},(_,i)=>{
      if(intent==='Stores'){
        // A detached party may strike an exposed keep near their route.
        if(keep&&keep.hp>55&&i%4===3&&!insideYard(keep)){
          const exit=raidExit(i)
          if(distance(exit,keep)<distance(exit,store)+32)return keep.id
        }
        return store.id
      }
      const sites=intent==='Farms'||intent==='Village'&&i%3===0?farms:cottages
      return sites[i%sites.length]?.id??store.id
    })
  }
  function plannedSite(id:string){
    const site=buildings.find(b=>b.id===id)
    // Once the march begins this is a historical report. The party may
    // retarget in combat, but its orders must not reveal hidden movements.
    return site && (phase!=='peace'||site.progress===1&&site.hp>55)?site:store
  }
  function outsideApproach(exit:Point,approach:Point,wall:Building|undefined){
    if(wall?.enclosure && insideYard(approach)){
      // On a wide estate, stop short of a wall enclosing the rally point.
      const n=Math.ceil(distance(exit,approach))
      for(let i=1;i<=n;i++){
        const at=point(exit.x+(approach.x-exit.x)*i/n,exit.z+(approach.z-exit.z)*i/n)
        if(insideYard(at))return point(at.x+(exit.x-at.x)*.15,at.z+(exit.z-at.z)*.15)
      }
    }
    return approach
  }
  function raidApproach(i:number,objective:Building,exit:Point){
    const half=footprint(objective.kind,objective.turns)
    const flank=objective.kind==='keep'?(Math.floor(i/4)%3-1)*1.3:0
    const approach=upcoming.fields?
      point(-bank*Math.max(23+i%2+Math.floor(i/6),-bank*objective.x+half.x+2),8+i%6*1.5+flank):
      point(exit.x+flank,Math.max(20+Math.floor(i/4)*1.5,objective.z+half.z+2))
    return outsideApproach(exit,approach,circuit())
  }
  function scoutReport():ScoutReport|undefined{
    if(reported!==completed||!scoutRecord||!raidSites)return
    const wall=circuit(), gatehouse=ready('gatehouse')
    const parties=new Map<Building,ScoutTarget>()
    raidSites.forEach((id,i)=>{
      const site=plannedSite(id),party=parties.get(site)
      if(party){party.count++;return}
      const approach=raidApproach(i,site,raidExit(i))
      // Estimate the leading raider's first defended crossing. Re-evaluate
      // against the player's current walls and posts, never live enemy sight.
      const crossing=wall&&insideYard(site)?
        assaultRoute(wardGraph(wall),wall,gatehouse,people,{...approach,objective:site}):undefined
      parties.set(site,{site,count:1,approach,crossing})
    })
    return {...scoutRecord,targets:[...parties.values()].sort((a,b)=>b.count-a.count)}
  }
  function spotRaid() {
    raidSites=(raidSites??planRaid()).map(id=>plannedSite(id).id)
    raidHits=[]
    phase='warning'
    raidLoss=emptyStock()
    raidCasualties=0
    damaged=[]
    lastBreach=undefined
    const fields=upcoming.fields
    const count=upcoming.size
    for(let i=0;i<count;i++) {
      const exit=raidExit(i),objective=plannedSite(raidSites[i])
      const approach=raidApproach(i,objective,exit)
      enemies.push({...exit,id:'raid-'+completed+'-'+i,exit,approach,objective,
        hp:completed===0&&scenario.tutorial?45:100,cooldown:0,fighting:false,retreating:false,loot:0,cargo:emptyStock()})
    }
    tell((intel()?count+' raiders':'Raiders')+' are marching from the '+(fields?fieldDirection+' fields.':'southern lane.'))
  }
  function startRaid() {
    phase='raid'; recalled=true; withdrawAt=time+100
    shelter.assign()
    tell('The bell sounds. Residents take shelter.')
    if(enemies.some(e=>e.objective.kind==='keep'))tell('A raiding party is heading for the exposed keep.')
  }
  // A late runner can still reach safety. Only those actually overtaken
  // by the raid or left without a place lose work time after the all clear.
  function checkExposure(){
    const wall=circuit()
    for(const p of people){
      if(p.job==='guard'||p.sheltered||p.exposed)continue
      if(!p.refuge || (!(wall&&insideYard(p)) && enemies.some(e=>e.hp>0&&!e.retreating&&distance(e,p)<10)))p.exposed=true
    }
  }
  function finishRaid() {
    const refuges=shelter.layout().map(site=>({name:command.refugeName(site),
      residents:people.filter(p=>p.refuge===site.id && p.sheltered).map(p=>p.name)}))
    const sheltered=refuges.reduce((n,r)=>n+r.residents.length,0)
    const exposed=people.filter(p=>p.exposed).map(p=>p.name)
    const wounded=people.filter(p=>p.woundedUntil>0).length
    for(const p of people) if(p.exposed) {
      p.shakenUntil=time+45
      delete p.exposed
    }
    updateHomes(0)
    const shaken=people.filter(p=>p.shakenUntil>time).length
    aftermath={refuges,exposed,damaged,sheltered,wounded,shaken,taken:{...raidLoss},at:time,displaced:people.filter(isDisplaced).length,
      ruinedFarms:buildings.filter(failedFarm).length}
    const report=scoutReport()
    if(report)aftermath.scout={name:report.name,targets:report.targets.map(({site,count})=>({
      id:site.id,count,hit:raidHits.includes(site.id),
    }))}
    const taken=stockKeys.filter(k=>raidLoss[k]>0).map(k=>Math.round(raidLoss[k])+' '+k).join(', ')
    tell((taken?'Raiders escaped with '+taken+'. ':'The raid is over. ')+sheltered+' sheltered, '+wounded+' wounded.'+(shaken?' '+shaken+(shaken===1?' worker resting.':' workers resting.'):''))
    command.support.reset()
    completed++; phase='peace'; recalled=false
    raidSites=undefined;scoutRecord=undefined;raidHits=[]
    shelter.clear()
    previousRaidAt=upcoming.at
    upcoming=schedule[completed]??nextRaidPlan(scenario,upcoming,completed)
    for(const p of people) {
      p.fighting=false
      delete p.meleeId
      delete p.facing
      p.aim=undefined
      if(p.order==='scout') endScout(p)
      if(p.station || p.order==='attack') {p.station=undefined; p.targetId=undefined; p.order=p.standing??'village'}
    }
  }
  function takeLoot(e:Enemy, prizes:Partial<Stock>) {
    const reserve=keepSecure(buildings,enemies)?25:0
    for(const k of stockKeys) {
      const amount=Math.min(Math.max(0,resources[k]-reserve),prizes[k]??0)
      e.cargo[k]+=amount; resources[k]-=amount
    }
    e.loot=e.cargo.food
  }
  function damage(b:Building,amount:number){
    if(!b.hp)return
    const label=b.kind==='store'?'Storehouse':
      (b.kind==='farm'?'Farm ':'Cottage ')+(buildings.filter(lot=>lot.kind===b.kind).indexOf(b)+1)
    if(!damaged.includes(label))damaged.push(label)
    b.hp=Math.max(0,b.hp-amount)
  }
  function announce(message:string){
    if(!log.slice(0,5).includes(message))tell(message)
  }
  function raid(dt:number) {
    const wall=circuit(), gatehouse=ready('gatehouse')
    const warning=phase==='warning'
    // Survivors of a routed party carry their spoils back to camp.
    const routed=!warning&&upcoming.size>=5&&raidCasualties>=upcoming.size*.7
    for(const e of [...enemies]) {
      if(e.hp<=0) {
        raidCasualties++
        for(const k of stockKeys) resources[k]+=e.cargo[k]
        enemies.splice(enemies.indexOf(e),1)
        continue
      }
      e.cooldown-=dt; e.fighting=false
      delete e.facing
      const slot=Number(e.id.split('-').at(-1))||0
      const pace=1+.055*Math.sin(2.4*slot+.6)
      if(routed&&!e.retreating)announce('The raiders have lost heart and are fleeing.')
      if(routed||!warning&&time>withdrawAt)e.retreating=true
      if(e.retreating) {
        delete e.assaultSlot
        move(e,e.exit,2.35*pace,dt)
        if(distance(e,e.exit)<.3) {
          for(const k of stockKeys) {raidLoss[k]+=e.cargo[k]; losses[k]+=e.cargo[k]}
          enemies.splice(enemies.indexOf(e),1)
        }
        continue
      }
      // A previous raider can have breached a gate in this very tick.
      const graph=wall?wardGraph(wall):undefined
      const closed=graph?.exposed.length || (!wall && !enclosure() && gatehouse)
      let guard: Person|undefined
      for(const p of people) {
        if(p.job!=='guard' || p.hp<=0 || distance(e,p)>2.1) continue
        if(p.onWall || closed && insideYard(p)!==insideYard(e)) continue
        if(!guard || distance(e,p)<distance(e,guard)) guard=p
      }
      if(guard) {
        delete e.assaultSlot
        if(!closeForMelee(e,guard,1.85*pace,dt))continue
        melee(e,guard,completed===0&&scenario.tutorial?4:completed<=1?7:9)
        if(guard.hp===0) {
          if(guard.order==='scout') endScout(guard)
          guard.woundedUntil=time+85; guard.fighting=false
          tell(guard.name+' is wounded and needs rest.')
        }
        continue
      }
      delete e.meleeId
      if(warning) {
        e.approach=outsideApproach(e.exit,e.approach,wall)
        const remaining=Math.max(dt,upcoming.at-time)
        move(e,e.approach,Math.min(1.8,distance(e,e.approach)/remaining),dt)
        continue
      }
      if(e.objective!==store && e.objective.hp<=55){
        if(e.diverted){e.retreating=true;continue}
        e.objective=store
        delete e.assaultSlot
        delete e.obstruction
      }
      // A sealed route can already cross every existing hole. Target only
      // the next intact crossing and keep it stable until the topology changes.
      if(graph && !e.obstruction && insideYard(e.objective)){
        e.obstruction=assaultRoute(graph,wall!,gatehouse,people,e)
        e.gateIndex=e.obstruction?.gate
      }
      const segment=e.obstruction
      const fortified=gatehouse&&segment&&segment.gate!==undefined&&distance(gatehouse,segment)<.1
      const obstruction=fortified?gatehouse:segment?wall:undefined
      const b=obstruction??e.objective
      const place=segment&&(e.assaultSlot!==undefined||distance(e,segment)<8)?assaultPlace(e,segment,enemies):undefined
      const goal=segment?gatePoint(segment,place?.along??(slot%3-1)*.94,place?.out??1):
        b.kind==='keep'?localPoint(entrance(b,0)![1],(Math.floor(slot/4)%3-1)*1.3,0):localPoint(b,0,1.5)
      if(distance(e,goal)>(segment ? .11 : b.kind==='keep' ? .6 : 1.7)) {
        move(e,goal,1.6*pace,dt)
        if(!segment||!e.march||e.march.next<e.march.points.length||distance(e,segment)>2.95)continue
      }
      const reserve=(e.assaultSlot??0)>=3
      if(segment&&e.checkedGateAt===undefined){
        e.checkedGateAt=time
        // Give the first cut a visible wind-up, staggered across the line.
        e.cooldown=Math.max(e.cooldown,[.91,.51,1.28][(e.assaultSlot??slot)%3])
      }
      e.facing=segment?segment.angle+Math.PI:Math.atan2(b.x-e.x,b.z-e.z)
      e.fighting=!reserve
      if(e.cooldown>0) continue
      e.cooldown=1.6
      if(!obstruction&&!raidHits.includes(b.id))raidHits.push(b.id)
      if(obstruction&&wall&&segment&&graph) {
        const attackers=attackingAt(segment,enemies)
        const rank=e.assaultSlot??attackers.indexOf(e)
        const defenders=defendersAt(segment,people)
        const index=segment.divider
        const part=segment.gate===undefined?'edge-'+segment.edge:'gate-'+segment.gate
        const hp=partHP(wall,index,part)
        const stoneGate=b.kind==='gatehouse'
        const name=stoneGate?'Stone gatehouse':wallParts(wall).find(q=>q.index===index&&q.part===part)!.name
        e.checkedGateAt??=time
        // A small front can keep striking. Reserves look for another way
        // around, and a stalled party can break off once without oscillating.
        const stalled=time-e.checkedGateAt>=8&&hp>35
        if(!e.diverted&&stalled&&(rank>=3||defenders>0||stoneGate&&attackers.length<3)){
          const next=assaultRoute(graph,wall,gatehouse,people,e,segment)
          if(next&&distance(next,segment)>.1){
            delete e.assaultSlot
            e.obstruction=next
            e.gateIndex=next.gate
            e.diverted=true
            delete e.checkedGateAt
            announce(next.gate===undefined?'Raiders are turning towards the wall.':'Raiders are trying a different gate.')
            continue
          }
          if(defenders>=attackers.length||rank>=3||stoneGate&&attackers.length<3){
            const prize=exposedPrize(e,graph,buildings,people,enemies)
            e.diverted=true
            delete e.assaultSlot
            delete e.obstruction
            delete e.gateIndex
            if(prize&&!stockKeys.some(k=>e.cargo[k]>0)){
              e.objective=prize
              announce(prize.kind==='farm'?'Raiders are turning towards the farms.':'Raiders are turning towards the cottages.')
            }else{
              e.retreating=true
              announce('Raiders are breaking off the assault.')
            }
            continue
          }
        }
        if(rank<0||rank>=3)continue
        e.struckAt=time
        if(!damaged.includes(name)){
          damaged.push(name)
          announce(name+' is under attack.')
        }
        let hit=1.1
        if(stoneGate)hit=.82/(1+.45*Math.min(3,defenders))
        else if(segment.gate===undefined){
          const {stone,tower}=masonryAt(index,part)
          hit=(stone ? .23 : .85)*(tower ? .7 : 1)
        }
        // Only guards physically bracing this section from inside count.
        // Stone gatehouses already apply their stronger garrison bonus.
        if(!stoneGate&&defenders){
          const bracing=bracingAt(segment,people,graph)
          hit/=1+.25*Math.min(3,bracing)
        }
        const remaining=Math.max(0,hp-hit)
        if(stoneGate)b.hp=remaining
        setPartHP(wall,index,part,remaining)
        if(!remaining) {
          lastBreach=segment
          for(const actor of [...people,...enemies])delete actor.march
          for(const other of enemies){
            delete other.assaultSlot
            delete other.obstruction
            delete other.gateIndex
            delete other.checkedGateAt
          }
          // Give a late breach time to turn into a contest for the stores.
          withdrawAt=Math.max(withdrawAt,time+20)
          shelter.assign()
          checkExposure()
          tell(name+' breached. '+(wardGraph(b).wards.some(w=>w.secure)?'Residents are moving to safety.':'Residents are falling back indoors.'))
        }
      } else if(b.kind==='keep'){
        e.struckAt=time
        // Give the watch time to intervene before the party escapes with the reserve.
        if(e.checkedGateAt===undefined){
          e.checkedGateAt=time
          announce('Raiders reached the keep. Protect the reserve!')
        }
        if(time-e.checkedGateAt>=6){
          takeLoot(e,{food:4,gold:5,stone:2,timber:2})
          e.retreating=true
        }
      } else if(b===store) {
        e.struckAt=time
        if(b.hp>0) {
          damage(b,7)
          if(!b.hp) tell('Raiders have broken into the stores.')
        }
        if(!b.hp) {
          takeLoot(e,{food:4,gold:3,timber:2,stone:1})
          e.retreating=true
        }
      } else {
        e.struckAt=time
        if(!stockKeys.some(k=>e.cargo[k]>0)) takeLoot(e,b.kind==='farm'?{food:2}:{food:1,gold:1})
        damage(b,4)
        if(b.hp<=55) {
          tell((b.kind==='farm'?'A farm':'A cottage')+' was ransacked.')
          if(e.diverted)e.retreating=true
          else e.objective=store
        }
      }
    }
    if(!enemies.length) finishRaid()
  }
  const visitors=createVisitors(scenario.seed,resources,()=>{
    if(!ready('stable'))return 'Build a stable first.'
    if(horses().length>=horseNames.length)return 'The stable is full.'
  },addHorse,tell,scenario)
  function tick(dt:number) {
    time+=dt
    if(Math.abs(time-Math.round(time))<1e-9) time=Math.round(time)
    if(phase==='peace' && time>=upcoming.at-(ready('watch')?60:30)) spotRaid()
    if(phase==='warning' && time>=upcoming.at) startRaid()
    if(phase==='raid')checkExposure()
    if(!scenario.original)visitors.tick(dt,phase==='peace' && !recalled)
    economy(dt)
    guards(dt)
    life.separate()
    if(phase==='peace'&&!recalled&&streets.develop(dt))tell('Masons are paving the high street with stone offcuts.')
    if(phase==='raid' || phase==='warning') raid(dt)
    if(phase==='raid'||phase==='warning'){
      for(const p of people)if(p.facing===undefined)delete p.meleeId
      for(const e of enemies)if(!e.fighting||e.assaultSlot!==undefined)delete e.meleeId
    }
    if(phase==='raid')command.coordinate(enemies,time)
  }
  function update(dt:number) {
    if(!Number.isFinite(dt)) return
    while(dt>0) {
      const step=Math.min(.1,dt)
      tick(step)
      dt-=step
    }
  }
  // Store identities instead of nested copies. A restored raid must still damage
  // the village's actual buildings and its real queue must still receive work.
  function snapshot(){
    return {
      version:1,streets:streets.lines,paving:{...streets.paving},command:command.snapshot(),scenario,castle,aftermath,damaged,lastBreach,departed,time,phase,completed,recalled,arrival,withdrawAt,work,hungry,unpaid,scouted,reported,
      resources,losses,raidLoss,raidCasualties,log,upcoming,previousRaidAt,buildings,people,herd,visitor:visitors.state,raidSites,scoutRecord,raidHits,
      enemies:enemies.map(e=>({...e,objective:e.objective.id})),
      queue:queue.map(b=>b.id),knight:knight?.id,serial:[...serial],
      repairs:Array.from(repairDamage,([b,amount])=>[b.id,amount] as const),
      practice:Array.from(lastPractice,([p,at])=>[p.id,at] as const),
      training:Array.from(trainees,([role,p])=>[role,p.id] as const),
    }
  }
  function restore(s:ReturnType<typeof snapshot>){
    if(s.version!==1 || s.scenario.seed!==scenario.seed || !Number.isFinite(s.time) || s.time<0 || !Number.isSafeInteger(s.completed) || s.completed<0)
      throw new Error('Incompatible manor save')
    ;({time,phase,completed,recalled,arrival,withdrawAt,work,hungry,unpaid,scouted,reported}=s)
    shelter.reset()
    lastBreach=s.lastBreach
    damaged=s.damaged??[]
    aftermath=s.aftermath&&Object.assign({refuges:[],exposed:[],damaged:[]},s.aftermath)
    departed=s.departed??0
    Object.assign(resources,s.resources)
    Object.assign(losses,s.losses)
    Object.assign(raidLoss,s.raidLoss)
    raidCasualties=s.raidCasualties??0
    Object.assign(visitors.state,s.visitor)
    log.splice(0,log.length,...s.log)
    // Version-one saves used to store a finite list, sometimes just the
    // first three raids. Preserve an active march and continue at the break.
    const legacy=s as {raids?:RaidPlan[];phase:string}
    if(legacy.phase==='finished')phase='peace'
    const previous=legacy.raids?.[completed-1]??schedule[completed-1]
    previousRaidAt=s.previousRaidAt??previous?.at??null
    upcoming=s.upcoming??legacy.raids?.[completed]??schedule[completed]??nextRaidPlan(scenario,previous,completed)
    raidSites=s.raidSites
    scoutRecord=s.scoutRecord
    raidHits=s.raidHits??[]
    herd.splice(0,herd.length,...s.herd)
    buildings.splice(0,buildings.length,...s.buildings.map(b=>b.id===store.id?Object.assign(store,b):b))
    streets.restore(s.streets,s.paving)
    homes.clear()
    castle=s.castle?{...s.castle}:undefined
    recogniseCastle(true)
    for(const b of buildings)if(residence(b))homes.set(b.id,b)
    people.length=0
    for(const {xp,archer,mounted,...record} of s.people){
      // Recreate computed properties on the resident before applying saved fields.
      // Pre-household records used the original three-bed ordering.
      const lot=record.homeId?byId(buildings,record.homeId):buildings.filter(residence)[Math.floor(people.length/3)]
      const p=Object.assign(addPerson(record.job,lot),record)
      // Older scouting trips began immediately on horseback.
      if(p.order==='scout')p.scoutStage??=p.returning?'return':'outbound'
    }
    command.restore(s.command)
    function byId<T extends {id:string}>(items:T[],id:string){
      const item=items.find(i=>i.id===id)
      if(!item)throw new Error('Missing object in manor save')
      return item
    }
    enemies.splice(0,enemies.length,...s.enemies.map(e=>({...e,objective:byId(buildings,e.objective)})))
    // A legacy save may already have a party marching when a scout arrives.
    // Prefer the actual orders over lots that appeared after departure.
    if(!raidSites&&people.some(p=>p.order==='scout'&&(p.returning||enemies.length))){
      raidSites=planRaid()
      for(const e of enemies)raidSites[Number(e.id.split('-').at(-1))]=e.objective.id
    }
    queue.splice(0,queue.length,...s.queue.map(id=>byId(buildings,id)))
    knight=s.knight?byId(people,s.knight):undefined
    serial.clear()
    for(const [kind,n] of s.serial)serial.set(kind,n)
    repairDamage.clear()
    for(const [id,n] of s.repairs)repairDamage.set(byId(buildings,id),n)
    lastPractice.clear()
    for(const [id,t] of s.practice)lastPractice.set(byId(people,id),t)
    trainees.clear()
    for(const [role,id] of s.training)trainees.set(role,byId(people,id))
    // Older saves have no reservations. Restore them before checking exposure.
    if(recalled)shelter.assign()
  }
  return {
    get reinforcements(){return command.support.requests()},
    get wards(){return command.wards()},get companies(){return command.companies()},...command.actions,
    get castle(){return castle},nameCastle,
    get castleGoal(){return castle?'':castleGoal()},
    get breach(){return phase==='raid'?lastBreach:undefined},
    wallParts,snapshot,restore,household,storeyLock,raiseStorey,isDisplaced,woodCrew,workplace,workLocation,refugeFor,
    get displaced(){return people.filter(isDisplaced).length},
    get damagedHomes(){return buildings.filter(uninhabitable).length},
    get departed(){return departed},
    get aftermath(){return aftermath},
    get merchant(){return visitors.current()},
    acceptOffer:visitors.accept,
    scenario,streets,people,buildings,enemies,resources,log,update,order,build,buildEnclosure,masonryAt,masonryQuote,upgradeWall,stonePlan,upgradePerimeter,extendWall,extensionLock,removeDivider,dividerLock,lock,assign,militia,repair,repairCost,repairMaterials,recall,nextSite,
    practiceStatus,
    queue,canPlace,cancel,
    get buildersOnSite(){return buildersOnSite().length},
    get workLeft(){return work},
    get loot(){return losses.food},
    losses,
    get intel(){return intel()},
    get scoutReport(){return scoutReport()},
    get canPostGuard(){life.refresh();return life.clear},
    get camp(){return visibleCamp()},
    get preparation(){
      const report=intel()
      if(report?.camp)return {...report.camp,count:report.count,intent:report.intent,progress:report.progress}
    },
    get time(){return time},
    get phase(): Phase {return phase},
    get completed(){return completed},
    get raidNumber(){return completed+1},
    get raidTarget(): 'fields'|'gate' {return upcoming.fields?'fields':'gate'},
    get nextRaid(){return upcoming.at},
    gateStaff,gatehouseFor,gateRelief,reinforceGate,
    get gatePressure(){return gatePressure()},
    get keepSecure(){return keepSecure(buildings,enemies)},
    get refuges(){return shelter.status().map(site=>({...site,name:command.refugeName(site)}))},
    get waitingForShelter(){return recalled?people.filter(p=>p.job!=='guard'&&!p.refuge).length:0},
    get sheltered(){return people.filter(p=>p.sheltered).length},
    get recalled(){return recalled},
    get beds(){return beds()},
    get jobs(){return jobs()},
    get jobCaps(){return caps()},
    get rates(){return rates()},
    sell,saleLock,conferKnighthood,knighthoodLock,
    get knight(){return knight},
    setJob,jobLock,hireGuard,snapSite,scoutLock,scoutCandidate,
    specialise,specialtyLock,allocate,allocationLock,wage,
    buyHorse,horseLimit:horseNames.length,
    get horses(){return horses()},
    get horseLock(){return horseLock()},
    get fodder(){return fodder()},
    get payroll(){return payroll()},
    get nextRecruit(){return candidate()},
    get hireForecast(){return rates(hireLock()?undefined:candidate()).gold},
    get hireLock(){return hireLock()},
    get militiaLock(){return hireLock()},
  }
}
export type Manor=ReturnType<typeof createManor>
