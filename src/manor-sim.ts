export type Point = { x: number; z: number }
export type Job = 'idle' | 'farm' | 'fish' | 'wood' | 'trade' | 'build' | 'stone' | 'guard'
export type Order = 'village' | 'fields' | 'gate' | 'move' | 'shelter' | 'scout' | 'attack' | 'assist'
export const wages = {guard:1.1,archer:1.5,arms:2.5}
export type Specialty = keyof typeof wages
type Discipline = Exclude<Specialty,'guard'>
const schools = {archer:'range',arms:'yard'} as const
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

export const projects = {
  cottage: { name: 'Cottage', food: 0, timber: 14, gold: 3, stone: 0, work: 66, description: 'Room for three new workers. Keep 20 food in store to attract settlers.' },
  farm: { name: 'Farm', food: 8, timber: 18, gold: 2, stone: 0, work: 86, description: 'Four more farm jobs and a larger harvest from every farmer.' },
  dock: { name: 'Fishing dock', food: 0, timber: 20, gold: 4, stone: 0, work: 80, description: 'Opens three fishing jobs on the river. Each fisher brings in 6 food a minute.' },
  range: { name: 'Archery range', food: 0, timber: 26, gold: 8, stone: 0, work: 110, description: 'Assign archers in Garrison. They practise in 30-second turns.' },
  yard: { name: 'Training yard', food: 0, timber: 30, gold: 10, stone: 0, work: 120, description: 'Assign men-at-arms in Garrison. They practise in 30-second turns.' },
  stable: { name: 'Stable', food: 8, timber: 28, gold: 10, stone: 0, work: 115, description: 'Send a mounted scout to learn about the next raid.' },
  market: { name: 'Market', food: 0, timber: 28, gold: 8, stone: 0, work: 130, description: 'Raises trade income and capacity. Sell surplus goods here.' },
  watch: { name: 'Watchtower', food: 0, timber: 22, gold: 5, stone: 0, work: 95, description: 'A full minute of warning. Guards respond from further away.' },
  wall: { name: 'Palisade', food: 0, timber: 58, gold: 12, stone: 0, work: 205, description: 'Enclose the hall and stores behind a timber gate.' },
  mill: { name: 'Windmill', food: 0, timber: 37, gold: 12, stone: 0, work: 160, description: 'Mill the harvest to feed 40% more people with the same fields.' },
  quarry: { name: 'Quarry', food: 0, timber: 36, gold: 16, stone: 0, work: 145, description: 'Opens four stone jobs. Assign workers to supply the masons.' },
  gatehouse: { name: 'Stone gatehouse', food: 0, timber: 42, gold: 42, stone: 36, work: 295, description: 'Replace the timber entrance with a gatehouse that can withstand a raid.' },
}
export type ProjectKind = keyof typeof projects
export type BuildingKind = ProjectKind | 'hall' | 'store' | 'wood'
export type Building = Point & { id: string; kind: BuildingKind; progress: number; hp: number; repairing: boolean }
type Actor = Point & { id: string; hp: number; fighting: boolean; cooldown: number }
export type Person = Actor & {
  specialty:Specialty; practice:Record<Discipline,number>; readonly archer:boolean; trainingNow:boolean; onWall:boolean; aim?:Point; targetId?:string; returning?:boolean
  name: string; job: Job; xp: number; order: Order; sheltered: boolean
  age: number; previousJob: Job; jobsHeld: Job[]; experience: Record<Job,number>; trainedGuard: boolean
  station?: Point; standing?: Order; home: Point; permanent: boolean; shakenUntil: number; woundedUntil: number
}
export type Enemy = Actor & { cargo:Stock; objective: Building; approach: Point; exit: Point; retreating: boolean; loot: number; checkedGateAt?: number }
type Phase = 'peace' | 'warning' | 'raid' | 'finished'
const point = (x: number, z: number): Point => ({x,z})
export function river(z:number) {
  return 26.5 + 1.6*Math.sin((z-6)*.13) + .43*Math.sin((z-6)*.34)
}
const titles:Record<Job,string[]> = {
  idle:['Available'],
  farm:['Farmhand','Farmer','Experienced farmer','Head farmer','Steward'],
  fish:['Deckhand','Fisher','Experienced fisher','Skipper','Master fisher'],
  wood:['Woodcutter','Woodsman','Forester','Head forester','Master forester'],
  trade:['Peddler','Trader','Merchant','Guild merchant','Master trader'],
  build:['Labourer','Carpenter','Builder','Foreman','Master builder'],
  stone:['Stoneworker','Stonecutter','Mason','Foreman','Master mason'],
  guard:['Recruit','Guard','Veteran','Sergeant','Captain'],
}
export function rank(p:Person) {
  if(p.permanent && p.job==='guard' && p.xp<25) return 'Household guard'
  return titles[p.job][Math.floor(p.xp/25)]
}
const productivity=(p:Person)=>1+Math.floor(p.xp/25)*.1
const footprints: Record<BuildingKind, Point> = {
  hall: point(3,2.2), store: point(2,1.7), wood: point(3.3,1.7),
  cottage: point(1.75,1.65), farm: point(4.4,3.75), market: point(2.2,1.9),
  mill: point(3,2.5), quarry: point(3.6,3.6), watch: point(1.45,1.45),
  wall: point(10,6.5), gatehouse: point(4,1.5),
  dock: point(2.5,1.8), yard: point(3.8,3.1), range: point(3.8,3.1), stable: point(3.3,2.6),
}
export function footprint(kind:BuildingKind): Point {
  return footprints[kind]
}
const sites: Record<BuildingKind, Point[]> = {
  hall: [point(0,-10)], store: [point(6,-8)], wood: [point(-17,-10)],
  cottage: [1,6,11].flatMap(z=>[point(-5,z),point(5,z)]).concat([15,20].flatMap(z=>[point(-10,z),point(10,z)])),
  farm: [point(-16,3),point(-16,13),point(-18,23)],
  watch: [point(-7,-7)], wall: [point(0,-9.5)], gatehouse: [point(0,-3)],
  mill: [point(19,1)], market: [point(10,5)], quarry: [point(15,-12)],
  dock: [point(river(15)-3,15)], yard: [point(16,24)], range: [point(16,15)], stable: [point(8,24)],
}
const names = ['Maud','Rowan','Oswin','Nell','Bram','Alys','Hugh','Wren','Tess','Kit','Edith','Martin','Agnes','Will','Eda','Ralph','Tom','Ivo','Hilda','Ruth','Piers','Alice','Guy','Joan','Bess','Thomas','Odo','Emme','Anselm','Mabel']
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x,a.z-b.z)
const gate = point(0,-3)
const insideYard = (p:Point) => Math.abs(p.x)<10 && p.z< -3 && p.z> -16
const raidTimes = [90,340,690]
const raidSizes = [2,5,12]
const emptyStock = (): Stock => ({food:0,timber:0,gold:0,stone:0})
const duration = 900
const stockKeys = ['timber','gold','stone','food'] as const
const guardLimit = 9

export function createManor() {
  const buildings: Building[] = []
  const people: Person[] = []
  const enemies: Enemy[] = []
  const log: string[] = []
  const resources: Stock = {food:65, timber:54, gold:26, stone:0}
  let time = 0, completed = 0, recalled = false, arrival = 0, withdrawAt = 0
  let phase: Phase = 'peace'
  const queue: Building[] = []
  // Record the original damage so a later raid can't change a reserved refund.
  const repairDamage = new Map<Building,number>()
  const serial = new Map<BuildingKind,number>()
  let work = 0, hungry = false, unpaid = false, scouted = -1, reported = -1
  const losses=emptyStock()
  let raidLoss=emptyStock()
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
  function place(kind: BuildingKind, at=sites[kind][count(kind)], progress = 1) {
    const i = serial.get(kind)??0
    serial.set(kind,i+1)
    const b = {x:at.x,z:at.z,kind, id:kind+'-'+i, progress, hp:100, repairing:false}
    buildings.push(b)
    return b
  }
  place('hall')
  const store=place('store'), wood=place('wood')
  for (let i=0;i<6;i++) place('cottage')
  place('farm'); place('farm')
  function beds() {
    return buildings.filter(b=>b.kind==='cottage' && b.progress===1).length*3
  }
  function addPerson(job: Job) {
    const i = people.length
    const lot=buildings.filter(b=>b.kind==='cottage' && b.progress===1)[Math.floor(i/3)]
    const home=point(lot.x+((i%3)-1)*.85,lot.z+1.7)
    const order: Order = i===0?'fields':i===1?'gate':'village'
    const p: Person = {...home,id:'person-'+i,name:names[i],home,job,order,hp:100,
      age:18+(i*13+11)%38,previousJob:'idle',jobsHeld:[job],trainedGuard:job==='guard',
      experience:{idle:0,farm:0,fish:0,wood:0,trade:0,build:0,stone:0,guard:0},
      get xp(){return this.experience[this.job]},
      set xp(value:number){this.experience[this.job]=Math.min(100,Math.max(0,value))},
      specialty:'guard',practice:{archer:0,arms:0},
      get archer(){return this.job==='guard' && this.specialty==='archer' && this.practice.archer>=qualification},
      trainingNow:false,onWall:false,
      permanent:job==='guard',shakenUntil:0,woundedUntil:0,cooldown:0,fighting:false,sheltered:false}
    people.push(p)
    return p
  }
  for (const [role,n] of Object.entries({guard:3,farm:6,wood:4,trade:2,build:2,idle:1})) {
    for (let i=0;i<n;i++) addPerson(role as Job)
  }
  tell('The household is ready. Choose your first works.')
  function jobs(working=false) {
    const result: Record<Job,number>={idle:0,farm:0,fish:0,wood:0,trade:0,build:0,stone:0,guard:0}
    for(const p of people) {
      if(!working) result[p.job]++
      else if(p.job==='guard') result.guard++
      else if(time>=p.shakenUntil && p.hp>0) result[p.job]+=productivity(p)
    }
    return result
  }
  function caps(): Record<Job,number> {
    return {
      idle:people.length, farm:readyFarmCount()*4, fish:ready('dock')?3:0,
      wood:6, trade:ready('market')?6:3, build:6, stone:ready('quarry')?4:0, guard:guardLimit,
    }
  }
  function readyFarmCount() {
    return buildings.filter(b=>b.kind==='farm' && b.progress===1).length
  }
  const wage=(p:Person)=>p.job==='guard'?wages[p.specialty]:0
  const payroll=()=>people.reduce((total,p)=>total+wage(p),0)
  function rates(recruit?:Person): Stock {
    const labour=jobs(true)
    if(recruit?.job==='trade' && time>=recruit.shakenUntil) labour.trade-=productivity(recruit)
    const production=recalled?0:hungry?.5:1
    const fields=buildings.filter(b=>b.kind==='farm' && b.progress===1)
    const condition=fields.reduce((sum,b)=>sum+b.hp/100,0)/fields.length
    const grain=labour.farm*condition*5*(fields.length===3?1.15:1)*(ready('mill')?1.4:1)
    const catchOfDay=ready('dock')?labour.fish*6:0
    return {
      food: (recalled?0:grain+catchOfDay)-people.length*1.3,
      timber: labour.wood*5*production,
      gold: (labour.trade*(ready('market')?6:4)+people.length*.2)*production-payroll()-(recruit?wages.guard:0),
      stone: ready('quarry')?labour.stone*4*production:0,
    }
  }
  function jobLock(id:string,job:Job) {
    const p=people.find(person=>person.id===id)
    if(!p) return 'Select a resident.'
    if(phase==='finished') return 'The run is over.'
    if(job===p.job) return
    if(p.hp<=0 || p.woundedUntil) return 'Wait for recovery.'
    if(p.permanent) return 'Household guards stay in service.'
    if(p.job==='guard' && (phase==='raid' || p.fighting)) return 'Stand down after the raid.'
    if(job==='fish' && !ready('dock')) return 'Build a fishing dock first.'
    if(job==='stone' && !ready('quarry')) return 'Build a quarry first.'
    if(jobs()[job]>=caps()[job]) return job==='guard'?'The watch is full.':'All positions are filled.'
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
    p.job=job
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
    return people.filter(p=>p.job==='guard' && !p.permanent && p.hp>0 && !p.fighting)
      .sort((a,b)=>Number(a.specialty!=='guard')-Number(b.specialty!=='guard') || a.xp-b.xp)[0]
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
      return specialty==='archer'?'Needs an archery range.':'Needs a training yard.'
  }
  function specialise(id:string,specialty:Specialty) {
    const reason=specialtyLock(id,specialty)
    if(reason) return reason
    const p=people.find(p=>p.id===id)!
    if(p.specialty===specialty) return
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
  function scoutLock(ids:string[]) {
    if(phase==='finished') return 'The run is over.'
    if(!raidTimes[completed]) return 'No more raids this season.'
    if(phase==='warning') return 'Raiders are marching. Scout between raids.'
    if(phase==='raid') return 'Wait for the raid to end.'
    if(reported===completed) return 'Camp surveyed · '+raidSizes[completed]+' raiders.'
    const rider=people.find(p=>p.job==='guard' && p.order==='scout' && p.hp>0)
    if(rider) return rider.name+(rider.returning?' is returning with a report.':' is riding to the camp.')
    if(!ready('stable')) {
      const stable=buildings.find(b=>b.kind==='stable')
      if(!stable) return 'Build a stable to scout.'
      return stable.progress<1?'Finish the stable to scout.':'Repair the stable to scout.'
    }
    if(!ids.length) return 'Select a guard to scout.'
    if(!people.some(p=>ids.includes(p.id) && p.job==='guard' && p.hp>0)) return 'Select a healthy guard to scout.'
  }
  function order(ids:string[],order:Order,at?:Point & {id?:string}) {
    if(phase==='finished') return 'The run is over.'
    if(order==='move' && !at) return 'Choose a destination.'
    const company=people.filter(p=>ids.includes(p.id) && p.job==='guard' && p.hp>0)
    if(order==='scout') {
      const reason=scoutLock(ids)
      if(reason) return reason
      company.splice(1)
      tell(company[0].name+' is riding out to scout.')
    }
    if(!company.length) return 'Select an able guard first.'
    if(order==='attack' && !enemies.some(e=>e.id===at?.id && e.hp>0)) return 'Choose a raider to pursue.'
    if(order==='assist' && !people.some(p=>p.id===at?.id && p.hp>0)) return 'Choose a resident to protect.'
    company.forEach((p,i)=>{
      if(order==='assist' && p.id===at?.id) return
      if(!['move','attack','assist','scout'].includes(p.order)) p.standing=p.order
      p.targetId=order==='attack' || order==='assist' ? at?.id : undefined
      p.returning=false; p.trainingNow=false; p.onWall=false
      p.order=order
      p.station=order==='move' && at?point(Math.max(-55,Math.min(22,at.x+i%3-Math.min(2,company.length-1)*.5)),Math.max(-55,Math.min(55,at.z+Math.floor(i/3)))):undefined
    })
  }
  function snapSite(kind:ProjectKind, at:Point) {
    if(kind==='dock') return point(river(at.z)-3,at.z)
    if(kind==='wall'||kind==='gatehouse') return {...sites[kind][0]}
    return at
  }
  function canPlace(kind:ProjectKind, at:Point) {
    if(count(kind)>=sites[kind].length) return 'Already built.'
    if(!Number.isFinite(at.x)||!Number.isFinite(at.z)) return 'Choose land inside the manor.'
    if(kind==='wall'||kind==='gatehouse') {
      return distance(at,sites[kind][0])<.01 ? undefined : 'The entrance belongs at the manor gate.'
    }
    const size=footprint(kind)
    const west=at.x-size.x, east=at.x+size.x, north=at.z-size.z, south=at.z+size.z
    if(west< -30 || (kind!=='dock' && east>22) || north< -30 || south>29) return 'Keep the whole site on manor land.'
    if(kind==='dock' && Math.abs(at.x-(river(at.z)-3))>.01) return 'Place the dock on the riverbank.'
    if(east>19 && south>4.5 && north<8) return 'Leave the bridge approach clear.'
    if(east> -1.65 && west<1.65 && south> -3) return 'Leave the main lane open.'
    if(Math.abs(at.x-2.45)<size.x+1.1 && Math.abs(at.z-5)<size.z+1.1) return 'Leave room for the village well.'
    const inYard=west> -9.5 && east<9.5 && north> -15.5 && south< -4
    if(west<10.75 && east> -10.75 && north< -2.3 && south> -16.75 && !(kind==='watch' && inYard)) {
      return 'Keep the hall enclosure and gate clear.'
    }
    for(const b of buildings) {
      if(b.kind==='wall') continue
      const other=footprint(b.kind)
      if(Math.abs(at.x-b.x)<size.x+other.x+.55 && Math.abs(at.z-b.z)<size.z+other.z+.55) {
        return 'Leave space between buildings.'
      }
    }
  }
  function nextSite(kind:ProjectKind):Point|undefined {
    if(count(kind)>=sites[kind].length) return
    const preferred=sites[kind].find(at=>!canPlace(kind,at))
    if(preferred) return {...preferred}
    if(kind==='dock') {
      for(let z=-26;z<=26;z+=2) {
        const at=snapSite(kind,point(0,z))
        if(!canPlace(kind,at)) return at
      }
      return
    }
    // A custom lot may have occupied a later project's usual site.
    for(let z=1;z<=28;z+=2) for(let x=-24;x<=20;x+=2) {
      const at=point(x,z)
      if(!canPlace(kind,at)) return at
    }
  }
  function lock(kind:ProjectKind) {
    if(phase==='finished') return 'The run is over.'
    if(count(kind)>=sites[kind].length) return 'Already built.'
    if(kind==='gatehouse' && !ready('wall')) return 'Needs a sound palisade.'
    if(kind==='gatehouse' && !ready('quarry')) return 'Needs a quarry.'
    if(!jobs().build) return 'Assign a builder first.'
    const missing = stockKeys.filter(k=>resources[k]<projects[kind][k]).map(k=>Math.ceil(projects[kind][k]-resources[k])+' '+k)
    if(missing.length) return 'Needs '+missing.join(', ')+'.'
  }
  function workRequired(b:Building) {
    return b.repairing ? Math.max(10,repairDamage.get(b)!*.65) : projects[b.kind as ProjectKind].work
  }
  function enqueue(b:Building) {
    queue.push(b)
    if(queue.length===1) work=workRequired(b)
    const action=b.repairing?'Repairs to the ':'Construction of the '
    tell(action+b.kind+(queue.length===1?' started.':' queued.'))
  }
  function build(kind:ProjectKind, at=nextSite(kind)) {
    const reason=lock(kind)
    if(reason) return reason
    if(!at) return 'Choose a free site.'
    const blocked=canPlace(kind,at)
    if(blocked) return blocked
    for(const k of stockKeys) resources[k]-=projects[kind][k]
    enqueue(place(kind,at,0))
  }
  function saleLock(good:Commodity) {
    if(phase==='finished') return 'The run is over.'
    if(!ready('market')) return 'Needs a working market.'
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
  function repairCost(id:string) {
    const b=buildings.find(b=>b.id===id)
    return b?Math.ceil((repairDamage.get(b)??(100-b.hp))*.15):0
  }
  function repair(id:string) {
    const b=buildings.find(b=>b.id===id)
    if(!b || b.hp>=100 || b.progress<1) return 'No repairs needed.'
    if(b.repairing) return 'Repairs already scheduled.'
    if(phase==='finished'||phase==='raid') return 'Repairs need peacetime.'
    if(!jobs().build) return 'Assign a builder first.'
    if(resources.timber<repairCost(id)) return 'More timber needed.'
    resources.timber-=repairCost(id)
    repairDamage.set(b,100-b.hp)
    b.repairing=true
    enqueue(b)
  }
  function cancel(id:string) {
    if(phase==='finished') return 'The run is over.'
    const index=queue.findIndex(b=>b.id===id)
    if(index<1) return 'Only waiting work can be cancelled.'
    const [b]=queue.splice(index,1)
    if(b.repairing) {
      resources.timber+=repairCost(id)
      repairDamage.delete(b)
      b.repairing=false
    } else {
      for(const k of stockKeys) resources[k]+=projects[b.kind as ProjectKind][k]
      buildings.splice(buildings.indexOf(b),1)
    }
    tell('Cancelled work on the '+b.kind+'. Materials returned.')
  }
  function builderPost(b:Building,i:number) {
    const offset=(i%6-2.5)*.46
    if(b.kind==='wall'||b.kind==='gatehouse') return point(offset,-1.1)
    if(b.kind==='dock') return point(b.x-1.65,b.z+offset)
    return point(b.x+offset,b.z+footprint(b.kind).z+.35)
  }
  function buildersOnSite() {
    if(!queue.length || recalled) return []
    return people.filter((p,i)=>p.job==='build' && p.hp>0 && time>=p.shakenUntil &&
      distance(p,builderPost(queue[0],i))<.6)
  }
  function recall() {
    if(phase==='finished') return 'The run is over.'
    if(phase==='raid') return 'Residents stay under cover until the all clear.'
    recalled=!recalled
    tell(recalled?'The bell rang. Workers are heading for shelter.':'All clear. Work resumes.')
    if(!recalled) for(const p of people) p.sheltered=false
  }
  function economy(dt:number) {
    const flow=rates()
    for(const k of stockKeys) resources[k]=Math.max(0,resources[k]+flow[k]*dt/60)
    if((resources.food===0)!==hungry) {
      hungry=!hungry
      if(hungry) tell('Food ran out. Construction and trade have slowed.')
    }
    if((resources.gold===0)!==unpaid) {
      unpaid=!unpaid
      if(unpaid) tell('The watch is unpaid. Trade to restore morale.')
    }
    if(recalled) return
    // One rank per three working minutes. Builders learn only on a live site.
    for(const p of people) {
      if(p.hp<=0 || time<p.shakenUntil || p.job==='guard' || p.job==='idle' || p.job==='build') continue
      if(p.job==='fish' && !ready('dock') || p.job==='stone' && !ready('quarry')) continue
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
        project.hp=Math.min(100,project.hp+repairDamage.get(project)!*done/total)
      } else project.progress=1-work/total
      if(work<1e-8) {
        const label=project.kind in projects?projects[project.kind as ProjectKind].name:'Storehouse'
        tell(label+(project.repairing?' repaired.':' complete.'))
        if(project.hp>99.99999) project.hp=100
        project.progress=1
        project.repairing=false
        repairDamage.delete(project)
        queue.shift()
        work=queue.length?workRequired(queue[0]):0
      }
    }
    if(people.length<beds() && resources.food>=20) {
      arrival+=dt
      if(arrival>=30) {
        arrival=0
        const p=addPerson('idle')
        tell(p.name+' settled here and is ready for work.')
      }
    }
  }

  // Pass through the yard entrance even when a worker starts beside the wall.
  function move(actor:Point,destination:Point,speed:number,dt:number) {
    let target=destination
    if(buildings.some(b=>b.kind==='wall' && b.progress===1)) {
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
  }
  function occupation(p:Person,i:number) {
    if(recalled) return point((i%7-3)*.66,-6-Math.floor(i/7)*.44)
    if(time<p.shakenUntil) return p.home
    const trip=(time+i*4)%42
    const offset=(i%5-2)*.6
    switch(p.job) {
      case 'farm': {
        const farm=buildings.filter(b=>b.kind==='farm' && b.progress===1)[i%readyFarmCount()]
        if(!farm) return p.home
        return trip<30?point(farm.x+2.7*Math.sin(time*.22+i),farm.z+offset):point(store.x+offset,store.z+2)
      }
      case 'wood': return trip<30?point(wood.x+offset,wood.z+2):point(-21+offset,-16)
      case 'fish': {
        const dock=ready('dock')
        if(!dock) return p.home
        return trip<34 ? point(dock.x+.5,dock.z+offset) : point(dock.x-2.2,dock.z+offset)
      }
      case 'stone': {
        const quarry=ready('quarry')
        return quarry && trip<28?point(quarry.x+offset,quarry.z+2.4):point(11.4,-2)
      }
      case 'trade': {
        const market=ready('market')
        if(market && trip<23) return point(market.x+offset,market.z+2.3)
        return trip<23?point(2+offset,8):point(21,6+offset)
      }
      case 'build': return queue.length?builderPost(queue[0],i):point(-8+offset,-4.6)
      default: return p.home
    }
  }
  function station(p:Person,i:number) {
    if(p.station) return p.station
    const offset=i%3-1
    switch(p.order) {
      case 'fields': return point(-12+offset,8+Math.sin(time*.13+i)*5)
      case 'gate': return point(offset,-1.4+Math.floor(i/3)*.5)
      case 'shelter': {
        if(p.archer && ready('wall')) {
          const peers=people.filter(person=>person.job==='guard' && person.archer && person.hp>0 && person.order==='shelter')
          const slot=peers.indexOf(p)
          const side=slot%2===0?-1:1
          return point(side*(4.2+Math.floor(slot/2)*1.15),-3.25)
        }
        return point(2+offset,-6.2-Math.floor(i/3)*.6)
      }
      default: return point(offset*1.5,6+Math.sin(time*.15+i)*5)
    }
  }
  function strike(actor:Actor,target:Actor,power:number) {
    actor.fighting=true
    if(actor.cooldown>0) return
    actor.cooldown=1.2
    target.hp=Math.max(0,target.hp-power)
  }
  // Keep an assigned place during the walk, then rotate the longest-waiting
  // guard in. Even a lone specialist returns to duty between sessions.
  const lastPractice=new Map<Person,number>()
  const trainees=new Map<Discipline,Person>()
  function schedulePractice() {
    if(phase!=='peace' || recalled) {trainees.clear(); return}
    const available=people.filter(p=>p.job==='guard' && p.hp>0 && p.order!=='scout')
    const due=available.filter(p=>p.specialty!=='guard' && p.practice[p.specialty]<1 &&
      ['village','fields','gate','shelter'].includes(p.order) && time-(lastPractice.get(p)??-Infinity)>=sessionSeconds)
      .sort((a,b)=>(lastPractice.get(a)??-Infinity)-(lastPractice.get(b)??-Infinity))
    const capacity=Math.max(0,available.length-1)
    for(const [role,p] of trainees) {
      if(p.specialty!==role || !due.includes(p) || !ready(schools[role]) || trainees.size>capacity)
        trainees.delete(role)
    }
    for(const p of due) {
      if(trainees.size>=capacity) break
      if(p.specialty!=='guard' && !trainees.has(p.specialty) && ready(schools[p.specialty]))
        trainees.set(p.specialty,p)
    }
  }
  function practise(p:Person,role:Discipline,dt:number) {
    const school=ready(schools[role])!
    const at=role==='arms' ? point(school.x+.65,school.z+1.15)
      : point(school.x,school.z+footprint(school.kind).z+.6)
    if(distance(p,at)>.5) {move(p,at,3.9,dt); return}
    p.trainingNow=true
    p.aim=role==='arms' ? point(school.x+1.65,school.z+.48) : school
    const next=Math.floor(p.practice[role]*sessions)+1
    p.practice[role]+=dt/(sessions*sessionSeconds)
    if(p.practice[role]+1e-9>=next/sessions) {
      p.practice[role]=next/sessions
      lastPractice.set(p,time)
      trainees.delete(role)
      p.trainingNow=false
      p.aim=undefined
      if(next===1) tell(p.name+(role==='archer'?' qualified as an archer.':' qualified as a man-at-arms.'))
    }
  }
  function guards(dt:number) {
    const watch=ready('watch'), closedGate=ready('gatehouse')??ready('wall')
    schedulePractice()
    for(const [i,p] of people.entries()) {
      p.trainingNow=false; p.onWall=false; p.aim=undefined
      p.fighting=false
      p.cooldown-=dt
      if(p.woundedUntil) {
        if(phase==='peace' && time>=p.woundedUntil) {
          p.woundedUntil=0; p.hp=45
          tell(p.name+' is fit to return to watch.')
        } else continue
      }
      if(phase==='peace' && !hungry && p.hp>0) p.hp=Math.min(100,p.hp+dt*1.8)
      if(p.hp<=0) continue
      if(p.job!=='guard') {
        const to=occupation(p,i)
        move(p,to,recalled?3.1:1.75,dt)
        p.sheltered=recalled && distance(p,to)<.6
        continue
      }
      if(p.specialty!=='guard' && trainees.get(p.specialty)===p) {
        practise(p,p.specialty,dt)
        continue
      }
      if(p.order==='scout') {
        const dest=p.returning?ready('stable')??p.home:campLocation()
        if(dest) {
          move(p,dest,6.5,dt)
          if(distance(p,dest)<.65) {
            if(!p.returning) {scouted=completed; p.returning=true}
            else {
              reported=completed; p.order=p.standing??'village'
              tell(p.name+' reports '+raidSizes[completed]+' raiders at the '+(completed<2?'western':'southern')+' camp.')
            }
          }
          continue
        }
        p.order=p.standing??'village'
      }
      let post=station(p,i)
      let enemy:Enemy|undefined
      if(p.order==='assist') {
        const ally=people.find(other=>other.id===p.targetId && other.hp>0)
        if(ally) post=point(ally.x+1.2,ally.z+1.2)
        else p.order=p.standing??'village'
      }
      const bowPost=p.archer && p.order==='shelter' && !!ready('wall')
      p.onWall=bowPost && distance(p,post)<.65
      let reach=p.order==='assist'?8:p.station?5:p.order==='shelter'?7:p.order==='gate'?7:p.order==='fields'?12:19
      if(p.onWall) reach=15
      else if(watch && !p.station) reach+=6
      if(p.order==='attack') {
        enemy=enemies.find(e=>e.id===p.targetId && e.hp>0)
        if(!enemy) {p.order=p.standing??'village'; p.targetId=undefined}
      }
      if(!enemy) for(const e of enemies) {
        if(e.hp<=0) continue
        if(distance(post,e)>reach) {
          const canHelp=p.order==='village' || p.order==='fields' || p.order==='gate' || p.order==='assist'
          if(!canHelp || distance(p,e)>14 || !people.some(ally=>ally!==p && ally.job==='guard' &&
            ally.hp>0 && distance(ally,e)<2.4)) continue
        }
        if(p.order==='shelter' && !p.onWall && !insideYard(e)) continue
        if(closedGate && !p.onWall && insideYard(p)!==insideYard(e)) continue
        if(!enemy || distance(p,e)<distance(p,enemy)) enemy=e
      }
      if(!enemy || bowPost && !p.onWall) {move(p,post,3.9,dt); continue}
      const shot=p.archer && distance(p,enemy)>(p.onWall?0:2) &&
        (p.onWall || !closedGate || insideYard(p)===insideYard(enemy))
      if(distance(p,enemy)>(shot?p.onWall?15:9:1.6) ||
        closedGate && !p.onWall && insideYard(p)!==insideYard(enemy)) {
        if(!p.onWall) move(p,enemy,4.2,dt)
        continue
      }
      const hit=p.cooldown<=0
      p.aim=enemy
      const skill=shot?Math.floor(p.practice.archer*sessions):p.specialty==='arms'?Math.floor(p.practice.arms*sessions):0
      const strength=shot?14+skill*2:(p.permanent?23:19)+(skill?6+skill*3:0)
      strike(p,enemy,strength*(unpaid?.6:1)+Math.floor(p.xp/25)*3)
      if(hit) {
        if(shot) p.cooldown=1.8
        p.xp=Math.min(100,p.xp+(enemy.hp?2:6))
      }
    }
  }
  function campLocation(): Point|undefined {
    if(!raidTimes[completed]) return
    return completed<2?point(-51,11):point(0,51)
  }
  function intel() {
    const camp=campLocation()
    if(!camp) return
    if(reported===completed || (ready('watch') && time>=raidTimes[completed]-90)) {
      return {camp:scouted===completed?camp:undefined,count:raidSizes[completed]}
    }
  }
  function spotRaid() {
    phase='warning'
    raidLoss=emptyStock()
    const fields=completed<2
    const count=raidSizes[completed]
    const farms=buildings.filter(b=>b.kind==='farm' && b.progress===1 && b.hp>0)
    const cottages=buildings.filter(b=>b.kind==='cottage' && b.progress===1 && b.hp>0)
      .sort((a,b)=>b.z-a.z)
    for(let i=0;i<count;i++) {
      const exit=fields?point(-50-i%2*2,9+i*1.5):point((i%4-1.5)*2,50+Math.floor(i/4)*1.5)
      const approach=fields?point(-23-i%2,8+i*1.5):point(exit.x,20+Math.floor(i/4)*1.5)
      const target=fields?farms[i%farms.length]:i%3===0?farms[i%farms.length]:cottages[i%Math.min(cottages.length,4)]
      enemies.push({...exit,id:'raid-'+completed+'-'+i,exit,approach,objective:target??store,
        hp:completed===0?45:100,cooldown:0,fighting:false,retreating:false,loot:0,cargo:emptyStock()})
    }
    tell((intel()?count+' raiders':'Raiders')+' are marching from the '+(fields?'western fields.':'southern lane.'))
  }
  function startRaid() {
    phase='raid'; recalled=true; withdrawAt=time+100
    const exposed=people.filter(p=>p.job!=='guard' && !p.sheltered &&
      (completed<2 ? p.x < -10 && p.z>0 : p.z>0 && Math.abs(p.x)<9))
    for(const p of exposed) p.shakenUntil=time+100
    if(exposed.length) tell(exposed.length+' caught outside. They need time to recover before returning to work.')
    tell('The bell sounds. Residents take shelter in the yard.')
  }
  function finishRaid() {
    const sheltered=people.filter(p=>p.sheltered).length
    const wounded=people.filter(p=>p.woundedUntil>0).length
    const shaken=people.filter(p=>p.shakenUntil>time).length
    const taken=stockKeys.filter(k=>raidLoss[k]>0).map(k=>Math.round(raidLoss[k])+' '+k).join(', ')
    tell((taken?'Raiders escaped with '+taken+'. ':'The raid is over. ')+sheltered+' sheltered, '+wounded+' wounded.'+(shaken?' '+shaken+' workers resting.':''))
    completed++; phase='peace'; recalled=false
    for(const p of people) {
      p.fighting=false; p.sheltered=false
      if(p.station || p.order==='attack' || p.order==='scout') {p.station=undefined; p.targetId=undefined; p.order=p.standing??'village'}
    }
  }
  function takeLoot(e:Enemy, prizes:Partial<Stock>) {
    for(const k of stockKeys) {
      const amount=Math.min(resources[k],prizes[k]??0)
      e.cargo[k]+=amount; resources[k]-=amount
    }
    e.loot=e.cargo.food
  }
  function raid(dt:number) {
    const wall=ready('wall'), gatehouse=ready('gatehouse')
    const warning=phase==='warning'
    for(const e of [...enemies]) {
      if(e.hp<=0) {
        for(const k of stockKeys) resources[k]+=e.cargo[k]
        enemies.splice(enemies.indexOf(e),1)
        continue
      }
      e.cooldown-=dt; e.fighting=false
      if(!warning && time>withdrawAt) e.retreating=true
      if(e.retreating) {
        move(e,e.exit,2.35,dt)
        if(distance(e,e.exit)<.3) {
          for(const k of stockKeys) {raidLoss[k]+=e.cargo[k]; losses[k]+=e.cargo[k]}
          enemies.splice(enemies.indexOf(e),1)
        }
        continue
      }
      let guard: Person|undefined
      for(const p of people) {
        if(p.job!=='guard' || p.hp<=0 || distance(e,p)>2.1) continue
        if(p.onWall || (gatehouse || wall) && insideYard(p)!==insideYard(e)) continue
        if(!guard || distance(e,p)<distance(e,guard)) guard=p
      }
      if(guard) {
        strike(e,guard,completed===0?4:completed===1?7:9)
        if(guard.hp===0) {
          guard.woundedUntil=time+85; guard.fighting=false
          tell(guard.name+' is wounded and needs rest.')
        }
        continue
      }
      if(warning) {
        const remaining=Math.max(dt,raidTimes[completed]-time)
        move(e,e.approach,Math.min(1.8,distance(e,e.approach)/remaining),dt)
        continue
      }
      if(e.objective!==store && e.objective.hp<=55) e.objective=store
      const obstruction=e.objective===store && (gatehouse||wall) && !insideYard(e) ? gatehouse??wall:undefined
      const b=obstruction??e.objective
      const goal=obstruction?gate:point(b.x,b.z+1.5)
      if(distance(e,goal)>1.7) {
        move(e,goal,1.6,dt)
        continue
      }
      e.fighting=true
      if(e.cooldown>0) continue
      e.cooldown=1.6
      if(obstruction) {
        if(b.kind==='gatehouse') {
          e.checkedGateAt??=time
          if(time-e.checkedGateAt>=6) e.retreating=true
          continue
        }
        const attackers=enemies.filter(other=>other.hp>0 && !other.retreating && other.objective===store && distance(other,gate)<=1.7)
        if(attackers.indexOf(e)>=3) continue
        b.hp=Math.max(0,b.hp-1.1)
        if(!b.hp) {
          // Give a late breach time to turn into a contest for the stores.
          withdrawAt=Math.max(withdrawAt,time+20)
          tell('The timber gate gave way. Raiders are entering the yard.')
        }
      } else if(b===store) {
        if(b.hp>0) {
          b.hp=Math.max(0,b.hp-7)
          if(!b.hp) tell('Raiders reached the stores and are carrying food away.')
        }
        if(!b.hp) {
          takeLoot(e,{food:4,gold:3,timber:2,stone:1})
          e.retreating=true
        }
      } else {
        if(!stockKeys.some(k=>e.cargo[k]>0)) takeLoot(e,b.kind==='farm'?{food:2}:{food:1,gold:1})
        b.hp=Math.max(0,b.hp-4)
        if(b.hp<=55) {
          tell((b.kind==='farm'?'A farm':'A cottage')+' was ransacked.')
          e.objective=store
        }
      }
    }
    if(!enemies.length) finishRaid()
  }
  function tick(dt:number) {
    time=Math.min(duration,time+dt)
    if(Math.abs(time-Math.round(time))<1e-9) time=Math.round(time)
    if(phase==='peace' && time>=(raidTimes[completed]??Infinity)-(ready('watch')?60:30)) spotRaid()
    if(phase==='warning' && time>=raidTimes[completed]) startRaid()
    economy(dt)
    guards(dt)
    if(phase==='raid' || phase==='warning') raid(dt)
    if(time>=duration-1e-8) {time=duration; phase='finished'}
  }
  function update(dt:number) {
    if(!Number.isFinite(dt)) return
    while(dt>0 && phase!=='finished') {
      const step=Math.min(.1,dt)
      tick(step)
      dt-=step
    }
  }
  return {
    people,buildings,enemies,resources,log,update,order,build,lock,assign,militia,repair,repairCost,recall,nextSite,guardLimit,duration,
    queue,canPlace,cancel,
    get buildersOnSite(){return buildersOnSite().length},
    get workLeft(){return work},
    get loot(){return losses.food},
    losses,
    get intel(){return intel()},
    get camp(){return scouted===completed?campLocation():undefined},
    get time(){return time},
    get phase(): Phase {return phase},
    get completed(){return completed},
    get raidNumber(){return completed+1},
    get raidTarget(): 'fields'|'gate' {return completed<2?'fields':'gate'},
    get nextRaid(){return raidTimes[completed]??Infinity},
    get sheltered(){return people.filter(p=>p.sheltered).length},
    get recalled(){return recalled},
    get beds(){return beds()},
    get jobs(){return jobs()},
    get jobCaps(){return caps()},
    get rates(){return rates()},
    sell,saleLock,conferKnighthood,knighthoodLock,
    get knight(){return knight},
    setJob,jobLock,hireGuard,snapSite,scoutLock,
    specialise,specialtyLock,allocate,allocationLock,wage,
    get payroll(){return payroll()},
    get hireForecast(){return rates(hireLock()?undefined:candidate()).gold},
    get hireLock(){return hireLock()},
    get militiaLock(){return hireLock()},
    get summary(){
      const damaged=buildings.filter(b=>b.hp<100).length
      const end=ready('gatehouse')?'A stone gatehouse crowns the yard.':ready('wall')?'The timber fort stands.':'The manor remains open.'
      const veterans=people.filter(p=>p.experience.guard>=25).length
      return end+(knight?' '+knight.name+' was knighted.':'')+' '+people.length+' residents, '+veterans+(veterans===1?' veteran, ':' veterans, ')+damaged+(damaged===1?' repair needed.':' repairs needed.')
    },
  }
}
export type Manor=ReturnType<typeof createManor>
