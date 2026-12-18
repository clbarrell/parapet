export const estates = [
  {id:'breadbasket',name:'The Breadbasket',story:'Three farms fill the granary. Build a timber yard to supply your carpenters.'},
  {id:'woodland',name:'Woodland Manor',story:'Your woodcutters have stockpiled oak. A single farm barely feeds the village.'},
  {id:'crossing',name:'River Crossing',story:'Fishing boats supply the market. Trade is thriving, but the watch is small.'},
  {id:'fallen',name:'Fallen Estate',story:'A raid left cottages and the palisade in disrepair. Your builders await orders.'},
  {id:'quarry',name:'The Old Quarry',story:'Experienced masons work the quarry. A lean harvest left the stores low.'},
  {id:'border',name:'The Border March',story:'You inherit a mounted patrol and two horses. Wages are high and the treasury is low.'},
]
export const landscapes = [
  {id:'bend',name:'River bend'}, {id:'hill',name:'Hilltop'}, {id:'forest',name:'Forest clearing'},
  {id:'crossroads',name:'Crossroads'}, {id:'valley',name:'Valley'},
]
export const stages = [
  {id:'manor',name:'The manor'}, {id:'village',name:'Established village'}, {id:'fort',name:'Fortified manor'},
  {id:'stronghold',name:'Stone stronghold'}, {id:'castle',name:'Developed castle'},
]
export const threats = [
  {id:'thieves',name:'Scattered thieves'}, {id:'bandits',name:'Woodland bandits'}, {id:'rival',name:'Rival lord'},
  {id:'frontier',name:'Unsettled frontier'}, {id:'quiet',name:'Quiet valley'},
]
export const difficulties = [
  {id:'gentle',name:'Gentle'}, {id:'standard',name:'Standard'}, {id:'hard',name:'Hard'},
]
export const waterways=[
  {id:'dry',name:'No river'}, {id:'west',name:'Western river'}, {id:'east',name:'Eastern river'},
]
export const needsRiver=(estate:string,landscape:string)=>estate==='crossing'||landscape==='bend'
export type Scenario = {
  water?:string; legacyRiver?:boolean
  seed:number; estate:string; landscape:string; stage:string; threat:string; difficulty:string
  legacyLand?:boolean; legacyRelief?:boolean; legacyBanks?:boolean; tutorial:boolean; original:boolean; name:string; description:string; palette:string; layout:number
}
type Options = Partial<Pick<Scenario,'estate'|'landscape'|'stage'|'threat'|'difficulty'|'tutorial'|'water'>>
export const originalScenario:Scenario = {
  seed:0, estate:'benchmark', landscape:'benchmark', stage:'manor', threat:'benchmark', difficulty:'standard',
  tutorial:true, original:true, name:'Bramblewick', description:'The original timber hall, six households and three guards. The same three opening raids every time.',
  palette:'summer',layout:0,
}

// Keep geography, household history and raids independent of one another's draws.
export function randomStream(seed:number){
  let state=seed>>>0
  return ()=>{
    state=(state+0x6D2B79F5)>>>0
    let x=Math.imul(state^(state>>>15),1|state)
    x^=x+Math.imul(x^(x>>>7),61|x)
    return ((x^(x>>>14))>>>0)/4294967296
  }
}
export function makeScenario(seed:number,options:Options={}):Scenario {
  seed=seed>>>0
  const random=randomStream(seed)
  const pick=<T>(items:T[])=>items[Math.floor(random()*items.length)]
  const choose=<T extends {id:string}>(all:T[],id:string|undefined,fallback=pick(all))=>all.find(o=>o.id===id)??fallback
  const estate=choose(estates,options.estate)
  const landscape=choose(landscapes,options.landscape)
  const threat=choose(threats,options.threat)
  const stage=choose(stages,options.stage,stages[0])
  const difficulty=choose(difficulties,options.difficulty,difficulties[1])
  const name=pick(['Ash','Willow','Fen','Alder','Briar','Hare','Raven','Elms','Hazel','West','Wick','Thorn'])+
    pick(['mere','ford','combe','wick','hurst','brook','leigh','worth','bury','haven'])
  const descriptions=[
    estate.story,
    'An established market and working mill support eight households. Choose how to spend the surplus.',
    'A palisade protects the hall. Your stable and archery range are ready for training.',
    'A stone gatehouse and working quarry support a veteran garrison. Plan the next stage of the castle.',
    'The keep houses a family above ten cottages. Manage experienced riders, archers and men-at-arms from day one.',
  ]
  const water=waterways.find(w=>w.id===options.water)?.id
  const permitted=water && !(water==='dry' && needsRiver(estate.id,landscape.id))
  return {...(permitted?{water}:{}),seed,estate:estate.id,landscape:landscape.id,stage:stage.id,threat:threat.id,difficulty:difficulty.id,
    tutorial:stage.id==='manor' && !!options.tutorial,original:false,name,description:descriptions[stages.indexOf(stage)],
    palette:pick(['spring','summer','autumn','heath']),layout:Math.floor(random()*4)}
}

export type RaidPlan = {
  at:number; size:number; fields:boolean
  // The original benchmark and earlier saves use the approach to pick targets.
  intent?:'Farms'|'Cottages'|'Stores'
}
function raidStrength(s:Scenario,base:number,early:boolean,roll:()=>number){
  const stage=stages.findIndex(a=>a.id===s.stage)
  const pressure=({thieves:-1,bandits:0,rival:2,frontier:1,quiet:-1,benchmark:0} as Record<string,number>)[s.threat]
  const difficulty=s.difficulty==='gentle'?.8:s.difficulty==='hard'?1.25:1
  const strength=base+stage*(early?2:1)+pressure+Math.floor(roll()*3)-1
  return Math.max(3,Math.round(strength*difficulty))
}

function approach(s:Scenario,previous:RaidPlan['intent'],roll:()=>number){
  const fields=roll()<(s.threat==='bandits'?.8:s.threat==='rival'?.25:.5)
  const preferred=s.threat==='bandits'?'Farms':s.threat==='rival'?'Stores':'Cottages'
  const options=['Farms','Cottages','Stores',preferred,preferred] as const
  const choices=options.filter(value=>value!==previous)
  return {fields,intent:choices[Math.floor(roll()*choices.length)]}
}

export function raidSchedule(s:Scenario):RaidPlan[] {
  const roll=randomStream(s.seed^0x650941ac)
  const opening=({breadbasket:4,woodland:4,crossing:3,fallen:3,quarry:4,border:6} as Record<string,number>)[s.estate]
  // Preserve the first half hour, including the order of the seeded draws.
  const starts=s.threat==='quiet'?[300,690]:[120,410,700]
  let previous:RaidPlan['intent']
  return starts.concat(starts.map(t=>t+900)).map((start,i)=>{
    const at=start+Math.floor(roll()*25)
    const wave=i+(starts.length===2 && i>=2?1:0)
    const size=raidStrength(s,[opening,7,11,14,17,21][wave],wave<2,roll)
    const target=approach(s,previous,roll)
    const lesson=i===0 && s.tutorial
    previous=lesson?'Farms':target.intent
    return lesson?{at:90,size:2,fields:true,intent:previous}:{at,size,...target}
  })
}

// One independent stream per raid. Resuming only needs the last plan and
// the absolute raid number, regardless of how long the village has run.
export function nextRaidPlan(s:Scenario,previous:RaidPlan,index:number):RaidPlan {
  const roll=randomStream(s.seed^Math.imul(index,0x9e3779b1)^0x12ce82bf)
  const quiet=s.threat==='quiet'
  const at=previous.at+(quiet?390:270)+Math.floor(roll()*91)
  const wave=index-(quiet?4:6)
  // Add roughly two raiders per early wave, easing toward a plateau.
  // Occasional smaller raids give the household an easier recovery.
  const base=(quiet?19:23)+16*(1-Math.exp(-wave/8))
  const respite=wave>0 && roll()<.22
  const strength=raidStrength(s,base,false,roll)
  const size=Math.min(48,respite?Math.round(strength*.8):strength)
  return {at,size,...approach(s,previous.intent,roll)}
}

// A seed reproduces the default draw. Links also carry any player overrides.
export function scenarioQuery(s:Scenario){
  if(s.original)return '?manor&seed=original'
  const fields=new URLSearchParams({seed:String(s.seed)})
  const defaults=makeScenario(s.seed)
  for(const key of ['estate','landscape','stage','threat','difficulty'] as const)
    if(s[key]!==defaults[key])fields.set(key,s[key])
  if(s.water)fields.set('water',s.water)
  if(s.tutorial)fields.set('tutorial','1')
  return '?manor&'+fields
}
export function scenarioFromQuery(params:URLSearchParams){
  const seed=params.get('seed')
  if(seed==='original')return originalScenario
  if(!seed || !/^\d{1,10}$/.test(seed) || Number(seed)>0xffffffff)return
  return makeScenario(Number(seed),{
    water:params.get('water')??'',estate:params.get('estate')??'',landscape:params.get('landscape')??'',
    stage:params.get('stage')??'',threat:params.get('threat')??'',
    difficulty:params.get('difficulty')??'',tutorial:params.get('tutorial')==='1',
  })
}
