import type {Building,Manor} from './manor-sim.ts'

// Fortifications and military schools stay under the player's direct control.
const civilian=new Set<Building['kind']>([
  'cottage','farm','store','hall','wood','mill','dock','quarry','market','square','chapel',
])

export function villageRepairs(sim:Manor){
  const homes:Building[]=[],farms:Building[]=[],other:Building[]=[]
  const queued=new Set(sim.queue.map(b=>b.id))
  let timber=0,stone=0,skipped=0
  for(const b of sim.buildings){
    if(!civilian.has(b.kind)||b.hp>=100)continue
    if(b.progress<1||b.repairing||b.upperWork!==undefined||queued.has(b.id)){
      skipped++
      continue
    }
    if(b.kind==='cottage'&&b.hp<=55&&sim.household(b).residents.length)homes.push(b)
    else if(b.kind==='farm'&&!sim.scenario.original&&b.hp<=55)farms.push(b)
    else other.push(b)
    const cost=sim.repairMaterials(b.id)
    timber+=cost.timber
    stone+=cost.stone
  }
  const sites=[...homes,...farms,...other]
  const missing=[]
  if(timber>sim.resources.timber)missing.push(Math.ceil(timber-sim.resources.timber)+' timber')
  if(stone>sim.resources.stone)missing.push(Math.ceil(stone-sim.resources.stone)+' stone')
  // Normal repairs can be commissioned during the warning, even if the
  // bell has already called workers in. They resume after the all clear.
  const reason=!sites.length?'No village repairs to queue.':
    sim.phase==='raid'?'Repairs need peacetime.':
    !sim.jobs.build?'Assign a builder first.':
    missing.length?'Needs '+missing.join(', ')+'.':undefined
  return {sites,timber,stone,skipped,reason}
}

export function queueVillageRepairs(sim:Manor,reviewed:ReturnType<typeof villageRepairs>):string|undefined{
  const plan=villageRepairs(sim)
  if(plan.timber!==reviewed.timber||plan.stone!==reviewed.stone||
    plan.sites.length!==reviewed.sites.length||plan.sites.some((b,i)=>b.id!==reviewed.sites[i].id))
    return 'Repairs changed. Review the new estimate.'
  if(plan.reason)return plan.reason

  // Take a checkpoint only on confirmation. The first job in an empty
  // queue starts immediately and cannot be cancelled if a later job fails.
  const before=plan.sites.length>1?structuredClone(sim.snapshot()):undefined
  for(const b of plan.sites){
    const reason=sim.repair(b.id)
    if(reason){
      if(before)sim.restore(before)
      return reason
    }
  }
}
