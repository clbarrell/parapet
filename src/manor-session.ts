import { reliefDrill, scoutDrill, townDrill } from './manor-drill.ts'
import {neighbourhoodDrill} from './manor-neighbourhood-drill.ts'
import { createManor, type Manor } from './manor-sim.ts'
import { scenarioFromQuery, scenarioQuery, makeScenario, originalScenario, type Scenario } from './manor-scenario.ts'

type Save = {landVersion?:number,paths?:string,game:ReturnType<Manor['snapshot']>,camera:{x:number,y?:number,z:number,view:number,yaw:number}}
type Launch = {mode:'preview'|'play'|'resume',scenario:Scenario}
const key='manor.v1.'
function read<T>(slot:string):T|undefined{
  try{
    const value=localStorage.getItem(key+slot)
    if(value)return JSON.parse(value,(_,v)=>{
      if(typeof v==='string' && /[<>"&]/.test(v))throw Error('Unexpected markup')
      return v
    })
  }catch{ /* Missing, unreadable or incompatible storage leaves New Game available. */ }
}
function write(slot:string,value:unknown){
  try{localStorage.setItem(key+slot,JSON.stringify(value));return true}catch{return false}
}
// The inheritance screen reads the summary before the simulation checks
// references on load. Ignore a damaged slot here without deleting it.
function readSave(){
  const saved=read<Save>('save')
  if(saved?.game?.version!==1)return
  const {game,camera}=saved
  if(!Number.isSafeInteger(game.scenario?.seed)||typeof game.scenario?.name!=='string'
    ||!Number.isFinite(game.time)||game.time<0||!camera
    ||![camera.x,camera.y??0,camera.z,camera.view,camera.yaw].every(Number.isFinite)||camera.view<=0)return
  return saved
}
function canonical(s:Scenario){
  return s.original?originalScenario:makeScenario(s.seed,s)
}
function savedScenario(saved:Save){
  const scenario=canonical(saved.game.scenario)
  if(!scenario.original){
    if(!saved.landVersion)scenario.legacyLand=true
    if(saved.landVersion===1)scenario.legacyRiver=true
    if((saved.landVersion??0)<4)scenario.legacyBanks=true
    if((saved.landVersion??0)<3)scenario.legacyRelief=true
  }
  return scenario
}
function launch(scenario:Scenario,mode:Launch['mode']){
  const url=new URL(scenarioQuery(scenario),location.href)
  if(mode!=='preview')url.searchParams.set('start',mode)
  location.replace(url)
}
export function manorSession(){
  const drill=import.meta.env?.DEV && new URLSearchParams(location.search).get('drill')
  if(drill==='relief'||drill==='town'||drill==='fields'||drill==='stores'||drill==='market'||drill==='shortcut'){
    // A rehearsal never reads or writes the player's session or preferences.
    const noop=()=>{}
    return {
      ...(drill==='market'||drill==='shortcut'?neighbourhoodDrill(drill==='shortcut'):
        drill==='town'?townDrill():drill==='relief'?reliefDrill():scoutDrill(drill)),started:true,paths:undefined,track:noop,previous:undefined,
      tutorialDue:false,fog:drill==='fields'||drill==='stores',rememberFog:noop,saved:undefined,
      preview:(s:Scenario)=>launch(s,'preview'),
      random:()=>location.replace('?manor'),
      replay:()=>location.reload(),
      save:()=>'Saving is disabled in a rehearsal.',
      load:()=>'Loading is disabled in a rehearsal.'
    }
  }
  const tutorialDue=!read<boolean>('learned')
  const last=read<Scenario>('last')
  const previous=last && Number.isSafeInteger(last.seed)?canonical(last):undefined
  const fresh=()=>{
    let s:Scenario
    do s=makeScenario(crypto.getRandomValues(new Uint32Array(1))[0],{tutorial:!read<boolean>('learned')})
    while(s.estate===previous?.estate || s.estate===currentEstate)
    return s
  }
  let currentEstate:string|undefined
  const url=new URL(location.href)
  const mode=url.searchParams.get('start')
  const saved=readSave()
  const scenario=mode==='resume' && saved?savedScenario(saved):scenarioFromQuery(url.searchParams)??fresh()
  currentEstate=scenario.estate
  // Only a deliberate seed link should repeat on refresh. A normal launch rolls again.
  if(mode)history.replaceState(null,'',url.pathname+'?manor')
  let sim=createManor(scenario)
  let camera:Save['camera']|undefined
  if(mode==='resume' && saved){
    try{
      sim.restore(saved.game)
      camera=saved.camera
    }catch{
      sim=createManor(scenario)
    }
  }
  let learned=!tutorialDue
  let registered=false
  function track(){
    if(!registered){
      write('last',scenario)
      registered=true
    }
    if(!learned && (sim.completed>0 || (!scenario.tutorial && scenario.stage==='manor'))){
      learned=true
      write('learned',true)
    }
  }
  let label=saved?summary(saved.game):undefined
  function summary(s:Save['game']){
    const name=typeof s.castle?.name==='string'?s.castle.name:s.scenario.name
    return name+' · '+Math.floor(s.time/60)+':'+String(Math.floor(s.time%60)).padStart(2,'0')
  }
  return {
    sim, camera, track, previous, tutorialDue, paths:camera?saved?.paths:undefined,
    fog:scenario.original?false:read<boolean>('fog')??true,
    rememberFog(enabled:boolean){if(!scenario.original)write('fog',enabled)},
    started:mode==='play'||!!camera,
    preview:(s:Scenario)=>launch(s,'preview'),
    random:()=>launch(fresh(),'preview'),
    replay:()=>launch(scenario,'play'),
    get saved(){return label},
    save(camera:Save['camera'],paths:string){
      const game=sim.snapshot()
      if(!write('save',{game,camera,paths,landVersion:scenario.legacyLand?0:scenario.legacyRiver?1:scenario.legacyRelief?2:scenario.legacyBanks?3:4}))return 'Could not save. Check browser storage.'
      label=summary(game)
      return 'Saved '+label+' on this device.'
    },
    load(){
      const entry=readSave()
      if(!entry)return 'No compatible save found.'
      try{
        const s=savedScenario(entry)
        // Verify references before leaving the current run.
        createManor(s).restore(entry.game)
        launch(s,'resume')
      }catch{return 'This save could not be opened.'}
    }
  }
}
