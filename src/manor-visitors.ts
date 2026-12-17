import {manorRadius} from './manor-bounds.ts'
import {mainRoadX} from './manor-roads.ts'
import type {Scenario} from './manor-scenario.ts'
import type { Stock } from './manor-sim.ts'

// A visitor brings a single opportunity. Offers use shared stocks directly
// so an estate without a market can still make a small trade.
type Deal = {cost:Partial<Stock>, goods:Partial<Stock>, horse?:boolean}
const visitors:{name:string,description:string,deals:Deal[]}[]=[
  {name:'The timber factor',description:'A bridge is being rebuilt upstream. The carpenter needs a load of timber.',deals:[
    {cost:{timber:18},goods:{gold:10}}, {cost:{gold:5},goods:{timber:24}}]},
  {name:'The miller',description:'The mill has a surplus of flour and needs stone for repairs.',deals:[
    {cost:{stone:6},goods:{food:36}}, {cost:{gold:4},goods:{food:28}}]},
  {name:'The horse fair',description:'A breeder is passing through with a spare horse and a purse for fodder.',deals:[
    {cost:{gold:7},goods:{},horse:true}, {cost:{food:24},goods:{gold:9}}]},
  {name:'The quarry cart',description:'A mason has a load of dressed stone. He’ll take timber for his return trip.',deals:[
    {cost:{timber:22},goods:{stone:14}}, {cost:{gold:8},goods:{stone:18}}]},
  {name:'The harvest market',description:'A neighbouring village is buying supplies for its autumn feast.',deals:[
    {cost:{food:30},goods:{gold:12}}, {cost:{timber:12},goods:{food:26}}]},
]
const amount=(stock:Partial<Stock>)=>Object.entries(stock).map(([k,v])=>v+' '+k).join(' + ')

export function createVisitors(seed:number,stock:Stock,horseCheck:()=>string|undefined,
    deliverHorse:()=>void,tell:(message:string)=>void,scenario?:Scenario) {
  const state={index:0,remaining:0,wait:45+seed%50}
  const visitor=()=>visitors[(seed+state.index*(1+seed%4))%visitors.length]
  function advance(){
    state.index++
    state.remaining=0
    state.wait=115+((state.index*73+seed)%75)
  }
  function tick(dt:number,peace:boolean){
    if(!peace){if(state.remaining)advance();return}
    if(state.remaining){
      state.remaining-=dt
      if(state.remaining<=0)advance()
    }else if((state.wait-=dt)<=0){
      state.remaining=95
      tell(visitor().name+' is arriving. Select the wagon on the main road to trade.')
    }
  }
  function lock(deal:Deal){
    if(deal.horse){
      const reason=horseCheck()
      if(reason)return reason
    }
    for(const key of Object.keys(deal.cost) as (keyof Stock)[])
      if(stock[key]<deal.cost[key]!)return 'Needs '+amount(deal.cost)+'.'
  }
  function current(){
    if(!state.remaining)return
    const {name,description,deals}=visitor()
    const travel=Math.min(1,(95-state.remaining)/11)
    const offers=deals.map(d=>({label:amount(d.cost)+' → '+(d.horse?'1 horse':amount(d.goods)),reason:lock(d)}))
    const z=manorRadius-(manorRadius-9)*travel
    const x=scenario?mainRoadX(scenario,z):0
    return {name,description,offers,remaining:state.remaining,x,z}
  }
  function accept(index:number){
    const deal=visitor().deals[index]
    if(!state.remaining || !deal)return 'That visitor has moved on.'
    const reason=lock(deal)
    if(reason)return reason
    for(const k of Object.keys(stock) as (keyof Stock)[])stock[k]+=(deal.goods[k]??0)-(deal.cost[k]??0)
    if(deal.horse)deliverHorse()
    tell(visitor().name+' traded '+(deal.horse?'a horse':amount(deal.goods))+' for '+amount(deal.cost)+'.')
    advance()
  }
  return {state,tick,current,accept}
}
