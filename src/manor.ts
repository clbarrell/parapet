/// <reference types="vite/client" />
import {streetEditor} from './manor-street-editor.ts'
import type {Landmark} from './manor-neighbourhood.ts'
import {weatherBuilding} from './manor-miniature.ts'
import {guardRig} from './manor-melee.ts'
import {raiderRig} from './manor-raider.ts'
import {swordDrill} from './manor-sword.ts'
import {archeryRig,flightArrow,releaseAt} from './manor-archery.ts'
import {bullseyeY} from './manor-range.ts'
import {keepProtection,type KeepPlan} from './manor-keep-preview.ts'
import {towerTool,type TowerTarget} from './manor-tower-tool.ts'
import {manorRadius} from './manor-bounds.ts'
import {landUse,siteYield} from './manor-landuse.ts'
import {wallParts} from './manor-wall-parts.ts'
import {baseYard,chainDistance} from './manor-extension.ts'
import {createSurvey} from './manor-survey.ts'
import {drawBriefing,highlightSite} from './manor-report-view.ts'
import {surveyView,disposePalisade,innerLine} from './manor-survey-view.ts'
import {masonryScaffold,palisade,raisePalisade,palisadeReverse} from './manor-palisade.ts'
import {wallDistance} from './manor-enclosure.ts'
import { mainRoadX } from './manor-roads.ts'
import { createCrowd } from './manor-crowd.ts'
import { createPerformanceMonitor } from './manor-performance.ts'
import * as T from 'three'
import { createActivity } from './manor-activity.ts'
import { poseHorse,ride,saddleHeight } from './manor-rider.ts'
import {foldLegs,placeBoots,strideDrop} from './manor-stride.ts'
import { horsePost } from './manor-riding.ts'
import { personScale } from './manor-scale.ts'
import { resident } from './architecture.ts'
import { manorSession } from './manor-session.ts'
import { canRotate, qualification, footprint, projects, type Building, type Person, type ProjectKind, type Point } from './manor-sim.ts'
import { updateGatehouse, createManorWorld, merchantWagon, raiderCamp, stableHorse, surveyStakes } from './manor-world.ts'
import { sightLines, inSight, paintMist } from './manor-visibility.ts'
import { cottageIndex, entrance } from './manor-paths.ts'
import { createHud } from './manor-hud.ts'

document.title = 'The Manor · Bell & Bailey'
const app = document.querySelector<HTMLElement>('#app')!
const scene = new T.Scene()
const workshop=import.meta.env.DEV && new URLSearchParams(location.search).has('workshop')
  ? (await import('./manor-workshop.ts')).workshop() : undefined
const renderer = new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:!!workshop?.capture, powerPreference:'high-performance'})
const monitor=createPerformanceMonitor(renderer)
const session=workshop?.session??manorSession()
const {sim}=session
renderer.info.autoReset=false
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
renderer.localClippingEnabled = true
const canvas = renderer.domElement
canvas.style.cssText = 'position:absolute;inset:0;touch-action:none;display:block'
canvas.ariaLabel = 'The Manor. Select people or buildings, drag a box around guards, right-click to move them.'
const overlay = document.createElement('canvas')
overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;width:100%;height:100%'
// Fog usually doesn't change until the camera moves or a scout leaves town.
const mist=document.createElement('canvas')
mist.style.cssText=overlay.style.cssText
const mistPen=mist.getContext('2d')!
let mistKey=''
function updateMist(){
  if(!controls.started||!controls.fog){
    mist.style.display='none'
    return
  }
  // Show the survey ground without revealing enemies beyond our scouts.
  mist.style.opacity=controls.placing?'.25':'1'
  mist.style.display='block'
  sight=sightLines(sim)
  const key=[centre.x,centre.y,centre.z,view,yaw,...sight.flatMap(p=>[p.x,p.z,p.radius])].join(',')
  if(key===mistKey)return
  mistKey=key
  mistPen.clearRect(0,0,innerWidth,innerHeight)
  paintMist(mistPen,sight,screen,innerHeight/view,(camera.position.y-centre.y)/camera.position.distanceTo(centre))
}
app.append(canvas,mist,overlay)
const pen = overlay.getContext('2d')!
const world = createManorWorld(scene,sim.scenario,sim.buildings)
if(session.paths)world.restore(session.paths,sim.time)
const {height}=world
const camera = new T.OrthographicCamera(-1,1,1,-1,.5,400)
const centre = new T.Vector3(0,0,1)
let view = sim.scenario.original?35:42
let yaw = .32
if(session.camera){
  const saved=session.camera
  centre.set(saved.x,saved.y??0,saved.z)
  yaw=saved.yaw
  view=saved.view
}else if(!session.started){
  centre.set(innerWidth>800?-8*world.side:0,0,innerWidth>800?2:12)
  view=innerWidth>800?48:52
}
let cameraRise=92,cameraRun=104
function positionCamera(){
  centre.x = T.MathUtils.clamp(centre.x,-manorRadius-15,manorRadius+15)
  centre.z = T.MathUtils.clamp(centre.z,-manorRadius-15,manorRadius+15)
  centre.y = T.MathUtils.clamp(centre.y,-2,18)
  const width = view * innerWidth / innerHeight
  camera.left = -width/2
  camera.right = width/2
  camera.top = view/2
  camera.bottom = -view/2
  camera.position.set(Math.sin(yaw)*cameraRun,cameraRise,Math.cos(yaw)*cameraRun).add(centre)
  camera.lookAt(centre)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
function resize(){
  const ratio = Math.min(devicePixelRatio,1.75,Math.sqrt(3200000/(innerWidth*innerHeight)))
  // Limit 3D fill cost on Retina displays independently of text and HUD icons.
  renderer.setPixelRatio(Math.min(ratio,1.5,Math.sqrt(2500000/(innerWidth*innerHeight))))
  // Fog has only large, soft gradients. Keep this layer small while panning.
  mist.width=Math.ceil(innerWidth/3)
  mist.height=Math.ceil(innerHeight/3)
  mistPen.setTransform(mist.width/innerWidth,0,0,mist.height/innerHeight,0,0)
  mistKey=''
  renderer.setSize(innerWidth,innerHeight)
  overlay.width = innerWidth*ratio
  overlay.height = innerHeight*ratio
  pen.setTransform(ratio,0,0,ratio,0,0)
  positionCamera()
}
resize()
window.addEventListener('resize',resize)
let sight=sightLines(sim)
let placementTurns=0
type PlacementTool=ProjectKind|'street'
let placing:PlacementTool|undefined
const street=streetEditor(sim.streets)
const survey=createSurvey(sim)
const controls = {
  keepPlan:undefined as KeepPlan|undefined,
  tower:undefined as TowerTarget|undefined,
  divider:undefined as number|undefined,
  wallPart:undefined as string|undefined,
  survey,street,frameExtension,frameWall,
  monitor,
  following:undefined as string|undefined,
  fog:session.fog,
  toggleFog(){this.fog=!this.fog;session.rememberFog(this.fog)},
  canSee(p:Point):boolean{return !controls.fog || inSight(sight,p)},
  screen,
  get placing(){return placing},
  set placing(kind:PlacementTool|undefined){
    if(kind!==placing && placing==='street')street.reset()
    if(kind!==placing && (kind==='wall'||placing==='wall'))survey.reset()
    this.keepPlan=undefined
    this.tower=undefined
    placing=kind
    placementTurns=0
  },
  rotate(){
    if(placing && placing!=='street' && canRotate(placing))placementTurns=(placementTurns+1)%4
  },
  started:session.started, speed:session.started && !session.camera?1:0,
  selected:'residentId' in session&&typeof session.residentId==='string'?[session.residentId]:[], building:undefined as string|undefined,
  focus(x:number,z:number){this.following=undefined;centre.set(x,height(x,z),z);positionCamera()},
  preview:session.preview,random:session.random,replay:session.replay,load:session.load,
  previous:session.previous,tutorialDue:session.tutorialDue,
  get saved(){return session.saved},
  save(){return session.save({x:centre.x,y:centre.y,z:centre.z,view,yaw},world.pack())},
}

const hud = workshop ? {message:()=>{},update:()=>{},position:()=>{},openCamp:()=>{},briefing:undefined,repairs:undefined,removing:false,stoneEdges:undefined,ward:undefined,journey:undefined} : createHud(sim,controls)
const pointer = new T.Vector2()
const ray = new T.Raycaster()
function ground(x:number,y:number){
  pointer.set(2*x/innerWidth-1,1-2*y/innerHeight)
  ray.setFromCamera(pointer,camera)
  // Intersect the first visible slope, even where a steep terrace would
  // oscillate between two different answers with repeated plane projection.
  const at=new T.Vector3(),r=ray.ray
  let near=(20-r.origin.y)/r.direction.y
  let far=near
  for(let i=0;i<48;i++){
    far+=.75
    r.at(far,at)
    if(at.y<=height(at.x,at.z))break
    near=far
  }
  for(let i=0;i<12;i++){
    const t=(near+far)/2
    r.at(t,at)
    if(at.y<=height(at.x,at.z))far=t
    else near=t
  }
  return r.at(far,at)
}
function deck(p:Point){
  if('job' in p && (p.job==='fish'||p.job==='build')){
    const dock=sim.buildings.find(b=>b.kind==='dock')
    if(dock && Math.abs(p.x-dock.x)<2.85 && Math.abs(p.z-dock.z)<1.6)return .23-height(p.x,p.z)
  }
  return 'onWall' in p && p.onWall ? (p as Person).wallHeight??1.85 : 0
}
function screen(p:Point,lift=0){
  const pt = new T.Vector3(p.x,height(p.x,p.z)+deck(p)+lift+('mounted' in p && p.mounted ? saddleHeight : 0),p.z).project(camera)
  return {x:(pt.x+1)*innerWidth/2,y:(1-pt.y)*innerHeight/2}
}
const towers=towerTool(sim,scene,screen,height)
const drawing=surveyView(scene,survey,height,screen,ground)
// A corner suggestion may reach well beyond the original courtyard. Fit
// only offscreen suggestions, never fight the player during a drag or pan.
function frameExtension(){
  if(!survey.base||!survey.draft.closed)return
  frameWall([...survey.base.points,...survey.draft.points])
}
function frameWall(points:Point[],card?:DOMRect){
  if(!points.length)return
  const x=points.map(p=>screen(p).x)
  const y=points.flatMap(p=>[screen(p).y,screen(p,3.2).y])
  const left=Math.min(...x),right=Math.max(...x),top=Math.min(...y),bottom=Math.max(...y)
  const padY=Math.min(card?88:130,innerHeight*.23),padX=Math.min(card?32:54,innerWidth*.12)
  if(left>padX&&right<innerWidth-padX&&top>padY&&bottom<innerHeight-padY&&
    (!card||left>card.right+12||bottom<card.top-12))return
  // Use whichever side of the confirmation card leaves the largest view of the wall.
  const fit=(insetX:number,insetY:number)=>Math.max(
    (right-left)/Math.max(1,innerWidth-2*padX-insetX),
    (bottom-top)/Math.max(1,innerHeight-2*padY-insetY))
  let insetX=0,insetY=0
  if(card){
    const below=innerHeight-card.top+12-padY
    if(fit(card.right,0)<fit(0,below))insetX=card.right
    else insetY=below
  }
  const factor=Math.min(92/view,Math.max(1,fit(insetX,insetY)))
  centre.copy(ground((left+right-insetX*factor)/2,(top+bottom+insetY*factor)/2))
  view*=factor
  positionCamera()
}
const buildings = new Map<string,T.Group>()
function constructionSite(b:Building,model:T.Group){
  const perimeter=b.extension?.addition??b.enclosure
  if(perimeter){
    const outline=palisade(perimeter,height,true,!b.extension,false,b.extension&&palisadeReverse(b.extension.outer))
    scene.add(outline)
    const raise=raisePalisade(model,height)
    return {
      update(){
        outline.visible=b.progress===0
        raise(b.progress)
      },
      finish(){disposePalisade(outline);raise(1)},
    }
  }
  const stakes=surveyStakes(footprint(b.kind,b.turns),!['square','dock','range','yard','farm','wall'].includes(b.kind))
  stakes.position.copy(model.position)
  scene.add(stakes)
  const top=model.userData.bounds.max.y
  const plane=new T.Plane(new T.Vector3(0,-1,0),0)
  const materials=new Map<T.Material,T.Material>()
  const parts=new Map<T.Mesh,T.Material>()
  model.traverse(part=>{
    if(!(part instanceof T.Mesh))return
    const original=part.material
    if(!materials.has(original)){
      const clipped=original.clone()
      clipped.onBeforeCompile=original.onBeforeCompile
      clipped.customProgramCacheKey=original.customProgramCacheKey
      clipped.clippingPlanes=[plane]
      clipped.clipShadows=true
      materials.set(original,clipped)
    }
    parts.set(part,original)
    part.material=materials.get(original)
  })
  return {
    update(){
      model.visible=b.progress>0
      stakes.userData.tools.visible=model.visible
      plane.constant=model.position.y+(top-model.position.y)*b.progress
    },
    finish(){
      world.removeBuilding(stakes)
      for(const [part,material] of parts)part.material=material
      for(const material of materials.values())material.dispose()
      model.visible=true
    }
  }
}
const sites=new Map<string,ReturnType<typeof constructionSite>>()
const crowd=createCrowd(scene)
const actors = new Map<string,ReturnType<typeof makeActor>>()
const ringShape = new T.RingGeometry(.82,1,40)
ringShape.rotateX(-Math.PI/2)
const rings = [0x8ee9ec,0xfff6ac,0xfc6751].map(color=>new T.MeshBasicMaterial({
  color,transparent:true,opacity:.84,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
}))
function removeActor(model:T.Group){
  scene.remove(model)
  model.traverse(child=>{
    if(child instanceof T.InstancedMesh) child.dispose()
  })
}
function makeActor(role:'Civilian'|'Swordsman'|'Archer'|'Raider'|'ManAtArms'|'Rider', index:number, at:Point & {id:string; mounted?:boolean},job?:string,captain=false,knight=false){
  // A death or departure can change array indices. Keep a resident's
  // features through those events, new jobs and changes of equipment.
  const variant=Number(at.id.split('-').at(-1))
  const model = resident(role==='ManAtArms'?'Swordsman':role,Number.isFinite(variant)?variant:index,true,true,role==='Archer',
    {job,armoured:role==='ManAtArms',captain,knight,mounted:at.mounted})
  const bow=role==='Archer'?archeryRig(model,workshop?.tools.bow):undefined
  model.scale.setScalar(personScale)
  model.position.set(at.x,0,at.z)
  model.rotation.y = index*2.4
  scene.add(model)
  const marker=new T.Mesh(ringShape,rings[0])
  scene.add(marker)
  const raider=role==='Raider'?raiderRig(model,at.id):undefined
  const guard=role==='Swordsman'||role==='ManAtArms'?guardRig(model,at.id):undefined
  const gait=raider??guard
  return {model,role,job,captain,knight,bow,marker,raider,guard,gait,parts:crowd.register(model),activity:role==='Raider'?undefined:createActivity(model),stride:gait?.phase??0,lastUpdate:sim.time,lastShot:-1,practiceStart:-1,from:new T.Vector3(),to:new T.Vector3()}
}
let camp:T.Group|undefined
let campKey=''
let streetVersion=0
const mounts=new Map<string,ReturnType<typeof stableHorse>&{parts:ReturnType<typeof crowd.register>}>()
function syncHorses(){
  const stable=sim.buildings.find(b=>b.kind==='stable')
  if(!stable)return
  for(const [index,h] of sim.horses.entries()){
    let mount=mounts.get(h.id)
    if(!mount){
      const built=stableHorse(index)
      mount={...built,parts:crowd.register(built.horse)}
      mount.horse.name=h.name
      scene.add(mount.horse)
      mounts.set(h.id,mount)
    }
    const riding=h.riderId && sim.people.some(p=>p.id===h.riderId && p.mounted)
    if(riding)continue
    const {horse}=mount
    const post=horsePost(stable,index)
    horse.position.set(post.x,height(post.x,post.z),post.z)
    horse.rotation.y=(stable.turns??0)*Math.PI/2
    poseHorse(mount,0,false,sim.time,undefined,undefined,height)
  }
}
const flightGeometry=flightArrow()
const flightDirection=new T.Vector3()
const flightMaterial=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
function flightBatch(){
  const batch=new T.InstancedMesh(flightGeometry,flightMaterial,T.MathUtils.ceilPowerOfTwo(Math.max(1,sim.people.length)))
  batch.frustumCulled=false
  scene.add(batch)
  return batch
}
let flights=flightBatch()
const chips=new T.InstancedMesh(new T.BoxGeometry(.045,.036,.13),new T.MeshBasicMaterial({color:0xffdb91}),100)
chips.frustumCulled=false
scene.add(chips)
const pose=new T.Object3D()
const up=new T.Vector3(0,1,0)
const residentCounts=new Map<string,number>()
const wagon=merchantWagon()
scene.add(wagon)
function syncModels(){
  const visitor=sim.merchant
  wagon.visible=!!visitor
  if(visitor){
    wagon.position.set(visitor.x,height(visitor.x,visitor.z),visitor.z)
    wagon.rotation.y=Math.PI+Math.atan(mainRoadX(sim.scenario,visitor.z+.5)-mainRoadX(sim.scenario,visitor.z-.5))
    wagon.travel(visitor.z,sim.time)
  }
  const report=sim.camp
  const stage=Math.floor((sim.preparation?.progress??0)*3)
  const key=report ? [report.x,report.z,stage].join(',') : ''
  if(campKey!==key){
    if(camp)world.removeBuilding(camp)
    camp=report ? raiderCamp(report.x,report.z,height,stage) : undefined
    if(camp){world.animate(camp);scene.add(camp)}
    campKey=key
    renderer.shadowMap.needsUpdate=true
  }
  const circuit=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1)
  const breaches=circuit&&(circuit.hp===0||circuit.dividers?.some(d=>d.hp===0))
    ?wallParts(circuit).filter(p=>p.hp<=0):[]
  const breachKey=breaches.map(p=>p.index+'-'+p.part).join('/')
  const stoneGate = sim.buildings.find(b=>b.kind==='gatehouse' && b.progress>=1)
  let changed=false
  residentCounts.clear()
  for(const p of sim.people)residentCounts.set(p.homeId,Math.min(3,(residentCounts.get(p.homeId)??0)+1))
  const household=(lot:Building)=>({
    residents:residentCounts.get(lot.id)??0,upper:lot.upper,extending:lot.upperWork!==undefined&&sim.queue[0]===lot
  })
  for(const [id,model] of buildings){
    const lot=sim.buildings.find(b=>b.id===id)
    if(lot?.kind==='cottage'){
      const prior=model.userData.household
      if(prior.upper===lot.upper&&prior.residents===(residentCounts.get(lot.id)??0)&&
         prior.extending===(lot.upperWork!==undefined&&sim.queue[0]===lot))continue
    }else if(lot && (lot.kind!=='wall'||(model.userData.breachKey===breachKey&&model.userData.shape===lot.enclosure&&model.userData.dividers===(lot.dividers?.length??0))))continue
    sites.get(id)?.finish()
    sites.delete(id)
    if(model.userData.customWall)disposePalisade(model)
    else world.removeBuilding(model)
    buildings.delete(id)
    if(!lot && controls.building===id){
      controls.building=model.userData.kind==='hall'?sim.buildings.find(b=>b.kind==='keep')?.id:undefined
    }
    changed=true
  }
  if(changed||buildings.size!==sim.buildings.length)world.fit(sim.buildings)
  for(const [index,b] of sim.buildings.entries()){
    let model = buildings.get(b.id)
    if(!model){
      changed=true
      const plan=b.extension?.addition??(b.kind==='wall'&&b.progress===1?baseYard(b):b.enclosure)
      if(b.masonry){
        model=masonryScaffold(b.masonry.kind==='tower')
        model.userData.customWall=true
        model.position.set(b.x,height(b.x,b.z),b.z)
        model.rotation.y=b.masonry.angle
      }else if(plan){
        model=palisade(plan,height,false,!b.extension,false,b.extension&&palisadeReverse(b.extension.outer),b===circuit?breaches.filter(p=>p.index===undefined):[])
        model.userData.customWall=true
        model.userData.shape=b.enclosure
        for(const [i,d] of (b.dividers??[]).entries()){
          // A later survey can reverse the outer loop. Keep each walk on
          // its original side using the outward normal of its own gate.
          const g=d.gates[0],a=d.points[g.edge],b=d.points[g.edge+1]
          const reverse=Math.sin(g.angle)*(b.z-a.z)-Math.cos(g.angle)*(b.x-a.x)>0
          const inside=palisade(d,height,false,false,false,reverse,breaches.filter(p=>p.index===i))
          inside.userData.divider=i
          model.add(inside)
        }
      }else{
        const home=b.kind==='cottage'?household(b):undefined
        model = world.building(b.kind,home?cottageIndex(sim.buildings,index):index,false,home)
        model.userData.household=home
        model.rotation.y+=b.gateAngle??(b.turns??0)*Math.PI/2
        model.position.set(b.x,b.kind==='dock'?0:height(b.x,b.z),b.z)
      }
      model.userData.breachKey=breachKey
      model.userData.dividers=b.dividers?.length??0
      scene.add(model)
      world.animate(model)
      buildings.set(b.id,model)
      // Ignore whole buildings before raycasting their individual shingles.
      model.userData.bounds = new T.Box3().setFromObject(model)
      model.userData.kind = b.kind
      model.userData.scaleY = model.scale.y
      if(b.progress<1&&!b.masonry)sites.set(b.id,constructionSite(b,model))
      if(b.kind==='mill')model.userData.bounds.expandByScalar(2) // rotating sails
    }
    if(b.progress>0 && !model.userData.grounded){model.userData.grounded=true;changed=true}
    if(b.loads && Math.floor(b.loads/2)!==(model.userData.felled??0)){
      model.userData.felled=Math.floor(b.loads/2)
      changed=true
    }
    const site=sites.get(b.id)
    if(site && b.progress===1){
      changed=true
      site.finish()
      sites.delete(b.id)
    }else site?.update()
    if(b.kind!=='wall'&&b.kind!=='gatehouse')weatherBuilding(model,b.hp)
    if(model.userData.flues){
      for(const flue of model.userData.flues)flue.visible=b.progress===1&&b.hp>50
    }
    // Clear the old roof from the replacement ghost until confirmed or cancelled.
    if(b.kind==='hall'&&model.visible===!!controls.keepPlan?.replace){
      model.visible=!controls.keepPlan?.replace
      changed=true
    }
    if(b.kind==='gatehouse'&&b.progress===1&&updateGatehouse(model,b.hp,sim.phase==='raid',workshop?undefined:sim.time))renderer.shadowMap.needsUpdate=true
    if(b.masonry)model.scale.y=.6+.4*b.progress
    else if(b.kind==='wall'&&model.userData.customWall){
      for(const part of [model,...model.children.filter(c=>c.userData.divider!==undefined)]){
        const plan=part===model?(b.extension?.addition??baseYard(b)):b.dividers![part.userData.divider]
        for(const [i,g] of plan.gates.entries()){
          const gate=part.children.find(c=>c.userData.part==='gate-'+i)
          if(!gate)continue
          const visible=!stoneGate||!!b.extension||Math.hypot(g.x-stoneGate.x,g.z-stoneGate.z)>.1
          if(gate.visible!==visible){gate.visible=visible;changed=true}
          if(!visible||!gate.userData.swing)continue
          // Admit moving residents during a raid. A stationary sentry
          // posted beside the hinges should never hold the gates open.
          // Once raiders reach the threshold, bar this entrance. A replay
          // can jump between frames, so never reuse an old admission timer.
          const besieged=sim.phase==='raid'&&sim.enemies.some(e=>e.hp>0&&!e.retreating&&
            e.obstruction&&Math.hypot(e.obstruction.x-g.x,e.obstruction.z-g.z)<.1&&Math.hypot(e.x-g.x,e.z-g.z)<3.1)
          const passing=!besieged&&sim.phase==='raid'&&sim.people.some(p=>{
            if(p.hp<=0||p.sheltered||(p.x-g.x)**2+(p.z-g.z)**2>3.6)return false
            const prev=actors.get(p.id)?.model.position
            return prev&&Math.abs((p.x-prev.x)*Math.sin(g.angle)+(p.z-prev.z)*Math.cos(g.angle))>.0001
          })
          if(besieged||workshop)gate.userData.admitUntil=0
          else if(passing)gate.userData.admitUntil=sim.time+.6
          const last=gate.userData.time
          gate.userData.time=sim.time
          const dt=workshop||last===undefined||sim.time<last?1:sim.time-last
          if(gate.userData.swing(sim.phase!=='raid'||sim.time<gate.userData.admitUntil,dt))renderer.shadowMap.needsUpdate=true
        }
      }
    }
  }
  if(changed||streetVersion!==sim.streets.version){
    streetVersion=sim.streets.version
    if(world.clearSites(sim.buildings,sim.streets,changed))renderer.shadowMap.needsUpdate=true
  }
  if(workshop)workshop.prepare(buildings.get(workshop.target.id)!)
  const yard=sim.buildings.find(b=>b.kind==='yard')
  const dummies:T.Group[]|undefined=yard && buildings.get(yard.id)?.userData.dummies
  if(dummies)for(const dummy of dummies)dummy.rotation.x=0
  const present = new Set<string>()
  syncHorses()
  if(sim.people.length>flights.instanceMatrix.count){
    scene.remove(flights)
    flights.dispose()
    flights=flightBatch()
  }
  flights.count=chips.count=0
  const units = [...sim.people,...sim.enemies]
  const officers=new Set(sim.companies.map(c=>c.captainId))
  for(const [index,unit] of units.entries()){
    const mounting='job' in unit?unit.mountProgress:undefined
    const riding=mounting!==undefined || 'job' in unit && unit.mounted && !unit.fighting
    const isArcher='job' in unit && unit.job==='guard' && !riding && !unit.meleeId && unit.specialty==='archer' && (unit.archer || unit.trainingNow)
    const role = !('job' in unit) ? 'Raider' : unit.job!=='guard' ? 'Civilian' : riding ? 'Rider' : isArcher ? 'Archer'
      : unit.specialty==='arms' && unit.practice.arms>=qualification ? 'ManAtArms' : 'Swordsman'
    const platform=deck(unit)
    const elevation=height(unit.x,unit.z)+platform
    present.add(unit.id)
    let actor = actors.get(unit.id)
    const previousYaw=actor?.model.rotation.y
    const job='job' in unit?unit.job:undefined
    const captain=officers.has(unit.id),knight=sim.knight?.id===unit.id
    if(actor && (actor.role!==role||actor.job!==job||actor.captain!==captain||actor.knight!==knight)){
      scene.remove(actor.marker)
      removeActor(actor.model)
      actor = undefined
    }
    if(!actor){
      actor = makeActor(role,index,unit,job,captain,knight)
      if(previousYaw!==undefined)actor.model.rotation.y=previousYaw
      actors.set(unit.id,actor)
    }
    const model = actor.model
    const wounded = 'woundedUntil' in unit && unit.woundedUntil>0
    const selected=controls.selected.includes(unit.id)
    model.visible = (role!=='Raider'||controls.canSee(unit)) && (unit.hp>0 || wounded) && !('sheltered' in unit && unit.sheltered && !unit.refugeSpot)
    const marker=actor.marker
    marker.visible=!workshop && model.visible && !wounded && (role!=='Civilian'||selected)
    if(marker.visible){
      marker.material=rings[selected?1:role==='Raider'?2:0]
      marker.scale.setScalar((selected ? .71 : .51)*('mounted' in unit && unit.mounted ? 1.56 : 1))
      marker.position.set(unit.x,elevation+.042,unit.z)
      const slopeX=height(unit.x+.5,unit.z)-height(unit.x-.5,unit.z)
      const slopeZ=height(unit.x,unit.z+.5)-height(unit.x,unit.z-.5)
      marker.rotation.set(Math.atan(slopeZ),0,-Math.atan(slopeX))
    }
    if(!model.visible) continue
    const dx = unit.x-model.position.x, dz = unit.z-model.position.z
    const distance = Math.hypot(dx,dz)
    const recorded=workshop?.motion(unit.id)
    const moving = recorded?.moving??(distance>.0001)
    const elapsed=sim.time-actor.lastUpdate
    actor.lastUpdate=sim.time
    const face=(angle:number)=>{
      const delta=angle-model.rotation.y
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      model.rotation.y+=turn*(unit.fighting?1:1-Math.exp(-elapsed*14))
    }
    if(moving)face(Math.atan2(dx,dz))
    actor.stride = recorded?.stride??(actor.stride+distance*(actor.gait?.rate??3.8/personScale))
    const swing = moving ? Math.sin(actor.stride)*.52 : 0
    const {legs,leftArm,rightArm} = model.userData
    legs[0].rotation.x = swing
    legs[1].rotation.x = -swing
    const nearby = unit.fighting && (role==='Raider'?sim.people:sim.enemies)
      .find(other=>other.hp>0 && (!('job' in other) || other.job==='guard') && Math.hypot(other.x-unit.x,other.z-unit.z)<2.2)
    if(unit.fighting&&unit.facing!==undefined)face(unit.facing)
    else if('objective' in unit&&!moving&&unit.obstruction&&unit.assaultSlot!==undefined)face(unit.obstruction.angle+Math.PI)
    else if('aim' in unit && unit.aim)face(Math.atan2(unit.aim.x-unit.x,unit.aim.z-unit.z))
    else if(nearby) model.rotation.y = Math.atan2(nearby.x-unit.x,nearby.z-unit.z)
    if('job' in unit && (mounting!==undefined || unit.scoutStage==='turn') && unit.aim)model.rotation.y=Math.atan2(unit.aim.x-unit.x,unit.aim.z-unit.z)
    if(recorded){
      model.rotation.y=recorded.yaw
      actor.practiceStart=recorded.start
      actor.lastShot=-1
    }
    leftArm.rotation.x = -.6*swing
    const drilling='job' in unit && unit.trainingNow && unit.specialty==='arms'
    rightArm.rotation.x = .6*swing
    model.rotation.z=wounded ? -1.43 : 0
    const mounted='job' in unit && unit.mounted
    const horse=mounted || mounting!==undefined ? sim.horses.find(h=>h.riderId===unit.id) : undefined
    const mount=horse && mounts.get(horse.id)
    const onFoot=!mount&&!wounded
    const walking=onFoot&&moving&&!unit.fighting
    const drop=walking?strideDrop(swing):0
    let lift=wounded ? .24 : drop*personScale
    legs[0].rotation.z=legs[1].rotation.z=0
    if(mount && role!=='Rider'){
      mount.horse.position.set(unit.x,elevation,unit.z)
      mount.horse.rotation.y=model.rotation.y-.57 // Present the sword side to the target.
      const bounce=poseHorse(mount,actor.stride,moving,sim.time,undefined,undefined,height)
      legs[0].rotation.set(-.57,0,-.62)
      legs[1].rotation.set(-.57,0,.62)
      if(!unit.fighting)leftArm.rotation.x=rightArm.rotation.x=-.5
      lift=saddleHeight+bounce
    }
    if('job' in unit)actor.activity?.(unit,moving,sim.time)
    else actor.raider?.pose(unit,sim.time,swing)
    const shooting=isArcher && unit.trainingNow
    if(shooting || drilling){
      lift+=.038 // The packed earth of the yard sits just above the terrain.
      if(actor.practiceStart<0)actor.practiceStart=sim.time
    }else actor.practiceStart=-1
    model.position.set(unit.x,role==='Rider'?elevation:elevation+lift,unit.z)
    if(mount && role==='Rider' && 'job' in unit)ride(model,mount,unit,actor.stride,moving,workshop?.tools.riding,sim.time,height)
    if(mount)foldLegs(legs,.59*(mounting??1),mounting??1)
    if(workshop && workshop.trainee===unit.id && workshop.target.kind!=='stable'){
      const {size,offset,distance:stepBack,sole}=workshop.tools.values
      model.scale.setScalar(personScale*size)
      const weight=T.MathUtils.smoothstep(4.3-(unit.z-workshop.target.z),0,2.4)
      model.position.x+=offset*weight
      model.position.y+=sole*weight
      model.position.z+=stepBack*weight
    }
    if(role==='Swordsman'||role==='ManAtArms'){
      if('job' in unit)actor.guard?.pose(unit,sim.time)
      model.userData.figure.position.z=0
      if(drilling && unit.aim && yard && dummies){
        // Set the shield, wind up, then cut diagonally into the padded chest.
        const beat=(sim.time-actor.practiceStart)%1.6
        const angle=(yard.turns??0)*Math.PI/2
        const side=(unit.aim.x-yard.x)*Math.cos(angle)-(unit.aim.z-yard.z)*Math.sin(angle)
        swordDrill(model,beat,dummies,side,workshop?.tools.sword)
      }
    }
    const cycle=(sim.time-actor.practiceStart)%2
    if(actor.bow && isArcher){
      const combatPhase=(releaseAt+1.8-unit.cooldown)%1.8
      const aiming=shooting||!!unit.aim
      const stance=shooting?T.MathUtils.smoothstep(sim.time-actor.practiceStart,0,.45):Number(aiming)
      const phase=combatPhase>releaseAt?releaseAt+(combatPhase-releaseAt)*1.5:combatPhase
      actor.bow.update(shooting?cycle:phase,aiming,swing,stance)
    }
    if(onFoot){
      const hillside=walking&&!platform&&!drilling&&!shooting&&!(workshop?.trainee===unit.id&&workshop.target.kind!=='stable')
      placeBoots(legs,actor.stride,walking,drop,unit.fighting||drilling,model,hillside?height:undefined)
    }
    else if(wounded)foldLegs(legs,.6)
    const cloak=model.userData.cloak
    if(cloak){
      const wave=Math.sin(sim.time*3+actor.stride)
      cloak.rotation.set(.012*wave+(moving?.32+.083*wave:unit.fighting||drilling?.17:0),0,.05*swing)
    }
    model.updateMatrixWorld()
    crowd.add(actor.parts)
    if(unit.hitAt!==undefined){
      const age=sim.time-unit.hitAt
      const foe=age>=0&&age<.16&&units.find(u=>u.meleeId===unit.id&&u.struckAt===unit.hitAt)
      if(foe){
        for(let j=0;j<3&&chips.count<chips.instanceMatrix.count;j++){
          const a=unit.hitAt*4+j*2.094
          pose.position.set(unit.x+(foe.x-unit.x)*.24+age*2*Math.sin(a),
            elevation+1.03+age*(1+j*.6),unit.z+(foe.z-unit.z)*.24+age*2*Math.cos(a))
          pose.rotation.set(-.6,a,0)
          pose.scale.setScalar(1.5*(1-age/.16))
          pose.updateMatrix()
          chips.setMatrixAt(chips.count++,pose.matrix)
        }
      }
    }
    // Derive the burst from simulation time so paused and scrubbed hits match.
    if('objective' in unit && unit.obstruction && unit.assaultSlot!==undefined && unit.struckAt!==undefined){
      const age=sim.time-unit.struckAt
      const g=unit.obstruction
      if(age>=0&&age<.34&&unit.assaultSlot<3&&Math.hypot(unit.x-g.x,unit.z-g.z)<1.8){
        const s=Math.sin(g.angle),c=Math.cos(g.angle)
        const along=(unit.x-g.x)*c-(unit.z-g.z)*s-.15
        for(let j=0;j<4&&chips.count<chips.instanceMatrix.count;j++){
          const spin=unit.struckAt*3+j*2.4
          const side=along+Math.cos(spin)*age*1.55,out=.22+age*(.9+.5*Math.sin(spin))
          pose.position.set(g.x+c*side+s*out,elevation+1+age*(1.1+Math.sin(spin)-7*age),g.z-s*side+c*out)
          pose.rotation.set(spin+age*13,spin,age*9)
          pose.scale.setScalar(1-age/.34)
          pose.updateMatrix()
          chips.setMatrixAt(chips.count++,pose.matrix)
        }
      }
    }
    if(isArcher && unit.aim && actor.bow){
      const fire=workshop?.tools.bow.releaseAt??releaseAt
      const release=shooting ? sim.time-cycle+fire : sim.time+unit.cooldown-1.8
      if(release>actor.lastShot+.1 && (shooting ? cycle>=fire : unit.cooldown>1.2)){
        actor.lastShot=release
        actor.from.copy(actor.bow.releasePoint).applyMatrix4(model.matrixWorld)
        if(shooting){
          const range=sim.buildings.find(b=>b.kind==='range')!
          if(workshop && workshop.trainee===unit.id)actor.to.copy(workshop.shotTarget(buildings.get(range.id)!))
          else actor.to.set(unit.aim.x,height(range.x,range.z)+bullseyeY,unit.aim.z)
        }else{
          actor.to.set(unit.aim.x,height(unit.aim.x,unit.aim.z)+1,unit.aim.z)
        }
      }
      const age=sim.time-actor.lastShot
      // Let the shaft sit in the straw for the follow-through.
      if(age>=0 && age<(shooting ? .92 : .52) && actor.lastShot>=0){
        const t=Math.min(1,age/(shooting ? workshop?.tools.values.flight??.24 : .52))
        pose.position.lerpVectors(actor.from,actor.to,t)
        const arc=shooting ? 4*(workshop?.tools.values.arc??.09) : 4
        pose.position.y+=arc*t*(1-t)
        const direction=flightDirection.subVectors(actor.to,actor.from)
        direction.y+=arc*(1-2*t)
        pose.quaternion.setFromUnitVectors(up,direction.normalize())
        if(shooting){
          pose.scale.setScalar(.78*personScale)
          // The point bites into the straw and the tail springs once.
          if(t===1){
            const impact=age-(workshop?.tools.values.flight??.24)
            pose.position.addScaledVector(direction,.053)
            pose.rotateX(.094*Math.exp(-impact*17)*Math.sin(impact*68))
          }
        }else pose.scale.set(1.72,.91,1.72)
        pose.updateMatrix()
        flights.setMatrixAt(flights.count++,pose.matrix)
      }
    }
  }
  for(const [id,actor] of actors) if(!present.has(id)){
    scene.remove(actor.marker)
    removeActor(actor.model)
    actors.delete(id)
  }
  for(const mount of mounts.values()){
    mount.horse.updateMatrixWorld()
    crowd.add(mount.parts)
  }
  crowd.flush()
  chips.visible=chips.count>0
  if(chips.visible)chips.instanceMatrix.needsUpdate=true
  flights.instanceMatrix.needsUpdate=true
  world.update(sim.time,sim.people)
  if(!workshop)world.wear(sim.people,sim.time)
}

type Drag = {x:number,y:number,toX:number,toY:number,knot?:ReturnType<typeof street.handle>,mode:'street'|'box'|'pan'|'turn'|'stake'|'pull',handle?:ReturnType<typeof drawing.handleAt>,pointer:number,corner:number,offsetY:number,moved?:boolean}
let drag:Drag|undefined
let hover:Point|undefined
let destination:Point|undefined
let markerUntil = 0
const ghostMaterial=new T.MeshStandardMaterial({transparent:true,opacity:.55,depthWrite:false,roughness:1,flatShading:true})
const plotMaterial=new T.MeshBasicMaterial({transparent:true,opacity:.38,depthWrite:false})
const plot=new T.Mesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),plotMaterial)
scene.add(plot)
const previews=new Map<ProjectKind,T.Group>()
function plotAt(x:number,y:number){
  const p=ground(x,y)
  const at={x:Math.round(p.x*2)/2,z:Math.round(p.z*2)/2,turns:placementTurns}
  const kind=controls.placing
  if(!kind||kind==='street')return at
  if(kind==='cottage'){
    // Snap only within a half tile. Keep the free lot if alignment blocks it.
    const aligned={...at}
    for(const b of sim.buildings){
      if(b.kind!=='cottage')continue
      if(Math.abs(b.x-at.x)<=.5)aligned.x=b.x
      if(Math.abs(b.z-at.z)<=.5)aligned.z=b.z
      const next=b.z+Math.sign(at.z-b.z)*5
      if(Math.abs(next-at.z)<=.5)aligned.z=next
    }
    if(!sim.canPlace(kind,aligned))return aligned
  }
  return sim.snapSite(kind,at)
}
function previewSite(){
  world.previewPath()
  plot.visible=false
  for(const preview of previews.values())preview.visible=false
  const kind=controls.placing
  drawing.sync(kind==='wall'&&!controls.tower)
  const tower=towers.preview(controls.tower,drag?undefined:hover)
  if(controls.tower)return tower
  if(!kind || kind==='wall' || kind==='street' || !controls.keepPlan&&(!hover || drag))return
  const index=kind==='cottage'?cottageIndex(sim.buildings):kind==='farm'?sim.buildings.length:0
  let preview=previews.get(kind)
  if(!preview||preview.userData.index!==index){
    if(preview)world.removeBuilding(preview)
    preview=world.building(kind,index,true)
    preview.userData.index=index
    preview.userData.baseYaw=preview.rotation.y
    preview.traverse(part=>{
      if(!(part instanceof T.Mesh))return
      part.castShadow=false
      if(part.name==='Flue')part.visible=false
      part.material=ghostMaterial
      if(part instanceof T.InstancedMesh)part.instanceColor=null
    })
    previews.set(kind,preview)
    scene.add(preview)
  }
  const site=controls.keepPlan?.site??plotAt(hover!.x,hover!.z)
  if(kind==='square')world.previewSquare(preview,site)
  const size=footprint(kind,site.turns)
  const blocked=controls.keepPlan?.replace?sim.lock('keep'):sim.canPlace(kind,site)
  const yaw=preview.userData.baseYaw
  preview.rotation.y=yaw+(site.turns??0)*Math.PI/2
  if(!blocked)world.previewPath({...site,kind})
  ghostMaterial.color.setHex(blocked?0xff725d:0x97ffbe)
  plotMaterial.color.setHex(blocked?0xe85c3d:0x69e79d)
  plot.visible=preview.visible=true
  preview.position.set(site.x,(kind==='dock'?0:height(site.x,site.z))+.07,site.z)
  plot.position.copy(preview.position)
  plot.scale.set(size.x,1,size.z)
  return {site,kind,blocked,size}
}
type Placement=NonNullable<ReturnType<typeof previewSite>>
function paintEntrance({site,kind,blocked,size}:Placement){
  const entry=entrance({...site,kind},cottageIndex(sim.buildings)+sim.scenario.layout)
  if(!entry)return
  if(kind==='square')return
  const [step,exit]=entry
  const from=screen(step,.1+height(exit.x,exit.z)-height(step.x,step.z)),to=screen(exit,.1)
  const angle=Math.atan2(to.y-from.y,to.x-from.x)
  const ink=blocked?'#ffc4a1':'#fff1b2'
  pen.save()
  pen.beginPath()
  for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    const p=screen({x:site.x+x*size.x,z:site.z+z*size.z},.08)
    pen.lineTo(p.x,p.y)
  }
  pen.closePath()
  pen.lineWidth=1.4
  pen.strokeStyle=blocked?'#ff987d':'#caffe3'
  pen.stroke()
  pen.translate(to.x,to.y)
  pen.rotate(angle)
  const scale=T.MathUtils.clamp(innerHeight/view/25,.8,1.35)
  pen.scale(scale,scale)
  pen.lineJoin='round'
  for(const x of [0,9]){
    pen.beginPath()
    pen.moveTo(x-5,-8)
    pen.lineTo(x+3,0)
    pen.lineTo(x-5,8)
    pen.lineWidth=6
    pen.strokeStyle='#382612'
    pen.stroke()
    pen.lineWidth=3.3
    pen.strokeStyle=ink
    pen.stroke()
  }
  pen.restore()
  return to
}
function clearSelection(){
  controls.selected = []
  controls.building = undefined
}
function hit(x:number,y:number){
  let best = 19, person:string|undefined
  for(const p of sim.people){
    if(p.sheltered&&!p.refugeSpot) continue
    const at = screen(p,p.woundedUntil ? .25 : .87)
    const dist = Math.hypot(at.x-x,Math.max(0,Math.abs(at.y-y)-(p.mounted?9:0)))
    const marked=p.job==='idle' ? Math.hypot(at.x-x,screen(p,2).y-y-10) : Infinity
    if(Math.min(dist,marked)<best){person=p.id;best=Math.min(dist,marked)}
  }
  if(person) return {person}
  if(wagon.visible){
    const at=screen(wagon.position,2.7)
    if(Math.abs(at.x-x)<30 && Math.abs(at.y-10-y)<14)return {building:'merchant'}
  }
  const lot=ground(x,y)
  if(camp&&ray.intersectObject(camp,true).length)return {building:'camp'}
  if(wagon.visible && ray.intersectObject(wagon,true).length)return {building:'merchant'}
  for(const b of sim.queue){
    if(b.extension && chainDistance(b.extension.addition.points,lot)<.9)return {building:b.id}
    if(b.enclosure && !b.repairing && wallDistance(b.enclosure.points,lot)<.9)return {building:b.id}
    const size=footprint(b.kind,b.turns)
    if(b.progress===0 && b.kind!=='wall' && Math.abs(lot.x-b.x)<=size.x && Math.abs(lot.z-b.z)<=size.z)return {building:b.id}
  }
  for(const h of sim.horses){
    const mount=mounts.get(h.id)
    if(!mount || !ray.intersectObject(mount.horse,true).length) continue
    if(h.riderId && sim.people.some(p=>p.id===h.riderId && p.mounted)) return {person:h.riderId}
    return {building:sim.buildings.find(b=>b.kind==='stable')?.id}
  }
  const hit = ray.intersectObjects([...buildings.values()].filter(model=>model.visible && ray.ray.intersectsBox(model.userData.bounds)),true)[0]
  const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1)
  if(wall && (wall.hp===0||wall.dividers?.some(d=>d.hp===0)) && (!hit||height(lot.x,lot.z)+.6>=hit.point.y)){
    const gap=wallParts(wall).find(p=>p.hp<=0&&Math.hypot(p.at.x-lot.x,p.at.z-lot.z)<1.45)
    if(gap){
      const house=sim.gatehouseFor(gap.index,gap.part)
      return house?{building:house.id}:{building:wall.id,divider:gap.index,wallPart:gap.part}
    }
  }
  if(!hit) return {}
  let obj = hit.object
  let divider:number|undefined
  const edge=hit.instanceId===undefined?undefined:obj.userData.edges?.[hit.instanceId]
  let wallPart:string|undefined=edge===undefined?undefined:'edge-'+edge
  while(obj.parent && obj.parent!==scene){
    if(obj.userData.part)wallPart=obj.userData.part
    if(obj.userData.divider!==undefined)divider=obj.userData.divider
    obj=obj.parent
  }
  if(wallPart&&wall&&!wallParts(wall).some(p=>p.index===divider&&p.part===wallPart))wallPart=undefined
  const building=[...buildings].find(([,model])=>model===obj)?.[0]
  const job=sim.buildings.find(b=>b.id===building)?.masonry
  if(job&&wall)return {building:wall.id,divider:job.index,wallPart:job.part}
  return {divider,wallPart,building}
}
function enemyAt(x:number,y:number){
  let best=20
  let target
  for(const enemy of sim.enemies){
    if(!controls.canSee(enemy))continue
    const at=screen(enemy,.85)
    const distance=Math.hypot(x-at.x,y-at.y)
    if(distance<best){best=distance;target=enemy}
  }
  return target
}
function send(x:number,y:number){
  if(!controls.selected.length) return
  const enemy=enemyAt(x,y)
  const target=hit(x,y).person
  const person=sim.people.find(p=>p.id===target && !controls.selected.includes(p.id))
  const point=enemy??person??ground(x,y)
  const reason=sim.order(controls.selected,enemy?'attack':person?'assist':'move',point)
  if(reason){hud.message(reason);return}
  destination=point
  markerUntil=performance.now()+1100
}
canvas.addEventListener('contextmenu',e=>e.preventDefault())
if(!workshop){
canvas.addEventListener('pointerdown',e=>{
  if(e.button===2){
    if(controls.tower){controls.placing=undefined;hud.update()}
    else if(controls.placing==='street'){street.undo();hud.update()}
    else if(controls.placing==='wall'){survey.undo();hud.update()}
    else if(controls.placing) controls.placing=undefined
    else send(e.clientX,e.clientY)
    return
  }
  canvas.setPointerCapture(e.pointerId)
  const corner=!controls.tower&&controls.placing==='wall'&&e.button===0&&!e.altKey?drawing.cornerAt(e.clientX,e.clientY):-1
  const handle=!controls.tower&&controls.placing==='wall'&&e.button===0&&!e.altKey?drawing.handleAt(e.clientX,e.clientY):undefined
  const knot=controls.placing==='street'&&!e.altKey&&e.button===0?street.handle(e.clientX,e.clientY,screen):undefined
  const mode = knot?'street':handle?'pull':corner>=0?'stake':e.altKey ? 'turn' : !controls.started || controls.placing || e.button===1 || e.metaKey || e.pointerType==='touch' ? 'pan':'box'
  const offsetY=corner>=0?screen(survey.draft.points[corner]).y-e.clientY:0
  drag = {knot,handle,offsetY,x:e.clientX,y:e.clientY,toX:e.clientX,toY:e.clientY,mode,pointer:e.pointerId,corner}
})
canvas.addEventListener('pointermove',e=>{
  hover = {x:e.clientX,z:e.clientY}
  if(!drag || drag.pointer!==e.pointerId) return
  if(drag.mode==='street'&&drag.knot){
    if(drag.moved || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5){
      street.move(drag.knot,ground(e.clientX,e.clientY),e.shiftKey,!drag.moved)
      drag.moved=true
    }
  }else if(drag.mode==='pull'&&drag.handle){
    if(drag.moved || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5){
      const at=screen(drag.handle.mid)
      survey.pull(drag.handle.edge,ground(at.x+e.clientX-drag.x,at.y+e.clientY-drag.y),!drag.moved)
      drag.moved=true
    }
  }else if(drag.mode==='stake'){
    if(drag.moved || Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5){
      survey.move(drag.corner,ground(e.clientX,e.clientY+drag.offsetY),!drag.moved,e.shiftKey)
      drag.moved=true
    }
  }else if(drag.mode==='pan'){
    controls.following=undefined
    centre.add(ground(drag.toX,drag.toY).sub(ground(e.clientX,e.clientY)))
  }else if(drag.mode==='turn') yaw -= (e.clientX-drag.toX)*.007
  drag.toX=e.clientX
  drag.toY=e.clientY
  positionCamera()
})
canvas.addEventListener('pointerleave',()=>{if(!controls.placing||controls.placing==='wall'||controls.placing==='street')hover=undefined})
canvas.addEventListener('pointercancel',()=>drag=undefined)
canvas.addEventListener('pointerup',e=>{
  if(!drag || drag.pointer!==e.pointerId)return
  const {x,y,mode,corner,moved,handle}=drag
  drag=undefined
  if(!controls.started)return
  const dx=e.clientX-x,dy=e.clientY-y
  if(controls.tower){
    if(e.button!==0||mode==='turn'||Math.hypot(dx,dy)>=6)return
    const target=controls.tower
    const picked=towers.pick(target,x,y)
    const reason=picked?sim.upgradeWall(target.index,target.part,'tower',picked.site):'Choose a point on the highlighted wall.'
    if(reason)hud.message(reason)
    else controls.placing=undefined
    hud.update()
    return
  }
  if(controls.placing==='street'){
    if(e.button===0&&mode==='pan'&&Math.hypot(dx,dy)<6){
      const reason=street.click(ground(x,y),e.shiftKey)
      if(reason)hud.message(reason)
    }
    hud.update()
    return
  }
  if(controls.placing==='wall'){
    if(e.button===0 && mode!=='turn' && !moved && Math.hypot(dx,dy)<6){
      const reason=handle?survey.suggest(handle.edge):survey.click(drawing.pick(x,y),corner,e.shiftKey)
      if(reason)hud.message(reason)
      else if(handle)frameExtension()
    }
    hud.update()
    return
  }
  if(Math.hypot(dx,dy)<6){
    if(controls.keepPlan)return
    if(controls.placing){
      hover={x,z:y}
      const site=plotAt(x,y)
      if(controls.placing==='keep'){
        if(e.button!==0||mode==='turn')return
        const reason=sim.canPlace('keep',site)
        if(reason)hud.message(reason)
        else controls.keepPlan={site,replace:false}
        hud.update()
        return
      }
      const reason=sim.build(controls.placing,site)
      if(reason)hud.message(reason)
      else {
        clearSelection()
        controls.placing=undefined
      }
      hud.update()
      return
    }
    if(threatLabel && Math.abs(x-threatLabel.x)<48 && Math.abs(y-threatLabel.z)<18){
      const threat=sim.enemies.find(controls.canSee)
      if(threat)controls.focus(threat.x,threat.z)
      return
    }
    const target=hit(x,y)
    if(target.building==='camp'){hud.openCamp();return}
    if(e.pointerType==='touch' && controls.selected.length && (enemyAt(x,y)||!target.person && !target.building)){
      send(x,y)
      return
    }
    if(!e.shiftKey || !target.person) clearSelection()
    if(target.person){
      controls.building=undefined
      controls.selected=[...new Set([...controls.selected,target.person])]
    } else {
      controls.building=target.building
      controls.divider=target.divider
      controls.wallPart=target.wallPart
    }
  }else if(mode==='box'){
    if(!e.shiftKey) clearSelection()
    const ids=sim.people.filter(p=>{
      const pt=screen(p,.8)
      return p.job==='guard' && p.hp>0 && (pt.x-x)*(pt.x-e.clientX)<=0 && (pt.y-y)*(pt.y-e.clientY)<=0
    }).map(p=>p.id)
    controls.selected=[...new Set([...controls.selected,...ids])]
  }
  hud.update()
})
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  const before=ground(e.clientX,e.clientY)
  view=T.MathUtils.clamp(view*Math.exp(e.deltaY*.001),10,92)
  positionCamera()
  centre.add(before.sub(ground(e.clientX,e.clientY)))
  positionCamera()
},{passive:false})
}
const keys=new Set<string>()
let resumeSpeed=1
if(!workshop)window.addEventListener('keydown',e=>{
  if(e.code==='F3'){
    e.preventDefault()
    if(!e.repeat){if(e.shiftKey)monitor.reset();else monitor.toggle()}
    return
  }
  if(!controls.started || e.metaKey || e.ctrlKey)return
  if(e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)return
  if((e.code==='Space'||e.code==='KeyP') && !e.repeat){
    e.preventDefault()
    if(controls.speed)resumeSpeed=controls.speed
    controls.speed=controls.speed ? 0:resumeSpeed
  }
  if(e.code==='KeyR' && !e.repeat && controls.placing){e.preventDefault();controls.rotate()}
  if(e.code==='Escape'){controls.placing=undefined;clearSelection();hud.update()}
  keys.add(e.code)
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>keys.clear())
document.addEventListener('visibilitychange',()=>{
  if(document.hidden && controls.started) controls.speed=0
})
function label(at:Point,text:string,colour='#fff3cb'){
  pen.font='500 13px system-ui'
  const w=pen.measureText(text).width+18
  const x=T.MathUtils.clamp(at.x,w/2+3,innerWidth-w/2-3)
  pen.fillStyle='rgba(26,34,29,.91)'
  pen.beginPath()
  pen.roundRect(x-w/2,at.z-12,w,24,6)
  pen.fill()
  pen.fillStyle=colour
  pen.textAlign='center'
  pen.fillText(text,x,at.z+4)
}
function buildingName(b:Building){
  if(b.upper)return 'Townhouse'
  return projects[b.kind as ProjectKind]?.name ?? ({hall:'Great Hall',store:'Storehouse',wood:'Timber yard'} as Record<string,string>)[b.kind]
}
function ring(p:Point,colour:string,radius:number){
  const at=screen(p)
  pen.strokeStyle=colour
  pen.lineWidth=2
  pen.beginPath()
  pen.ellipse(at.x,at.y,radius,radius*.65,0,0,Math.PI*2)
  pen.stroke()
}
function health(p:Point & {hp:number},colour:string){
  if(p.hp>=100 || p.hp<=0)return
  const at=screen(p,1.85)
  pen.fillStyle='#332b26'
  pen.fillRect(at.x-13,at.y-4,26,5)
  pen.fillStyle=colour
  pen.fillRect(at.x-12,at.y-3,24*p.hp/100,3)
}
// Follow the remaining bends of the selected walk, including detours the
// pedestrian router makes around a courtyard, a field or a blocked gate.
function showWalk(p:Person){
  const trip=p.journey
  if(!trip||trip.next>=trip.points.length||p.job==='guard')return
  // A street can be redrawn while paused, before the next navigation tick.
  if(trip.streets!==undefined&&trip.streets!==sim.streets.version)return
  if(sim.recalled&&p.activity!=='sheltering')return
  drawWalk(p,trip.points,trip.next)
}
function drawWalk(start:Point,points:Point[],first:number,historical=false){
  pen.save()
  pen.lineCap='round'
  pen.lineJoin='round'
  pen.setLineDash(historical?[8,6]:[2,6])
  pen.beginPath()
  let at=screen(start,.14),prev=start
  pen.moveTo(at.x,at.y)
  for(let i=first;i<points.length;i++){
    const q=points[i],n=Math.ceil(Math.hypot(q.x-prev.x,q.z-prev.z))
    for(let j=1;j<=n;j++){
      at=screen({x:prev.x+(q.x-prev.x)*j/n,z:prev.z+(q.z-prev.z)*j/n},.14)
      pen.lineTo(at.x,at.y)
    }
    prev=q
  }
  pen.strokeStyle='#30231299'
  pen.lineWidth=4
  pen.stroke()
  pen.strokeStyle=historical?'#adf3ff':'#ffe797'
  pen.lineWidth=2
  pen.stroke()
  pen.setLineDash([])
  pen.beginPath()
  pen.ellipse(at.x,at.y,6,4,0,0,2*Math.PI)
  pen.stroke()
  pen.restore()
}
function pinPosition(pin:Landmark){
  const {x,y}=screen(pin.at,.14)
  return {x,y:Math.max(innerWidth<=660?115:78,y-(pin.site?65:38))}
}
function showLandmark(pin:Landmark,safe?:number){
  const {trace,at,traffic}=pin
  const colour=traffic?'#ffbd83':trace?'#adf3ff':'#ffe599'
  pen.save()
  if(trace){
    drawWalk(trace[0],trace,1,true)
    ring(trace[0], '#adf3ff',7)
  }
  const here=screen(at,.14)
  if(here.x>=0&&here.x<=innerWidth&&here.y>0&&here.y<innerHeight){
    const {y}=pinPosition(pin)
    const name=(pin.caption??pin.label)+(safe===undefined?'':' · '+safe+' safe')
    pen.beginPath()
    pen.moveTo(here.x,y)
    pen.lineTo(here.x,here.y)
    pen.strokeStyle='#281513bc';pen.lineWidth=4;pen.stroke()
    pen.strokeStyle=colour;pen.lineWidth=2;pen.stroke()
    ring(at,colour,11)
    label({x:here.x,z:y},name,colour)
  }
  pen.restore()
}
// A surveyor’s dashed line makes the last buildable row legible while
// placing a plot or wall. Never draw a boundary across the river.
function drawBoundary(){
  pen.save()
  pen.beginPath()
  for(const sign of [-1,1])for(const vertical of [true,false]){
    let drawing=false
    for(let t=-manorRadius;t<=manorRadius;t++){
      const x=vertical?sign*manorRadius:t,z=vertical?t:sign*manorRadius
      if((world.river(z)-x)*world.side<3){drawing=false;continue}
      const p=screen({x,z},.08)
      if(drawing)pen.lineTo(p.x,p.y)
      else pen.moveTo(p.x,p.y)
      drawing=true
    }
  }
  pen.setLineDash([8,6])
  pen.strokeStyle='#302416a0'
  pen.lineWidth=4
  pen.stroke()
  pen.strokeStyle='#ffe4a9de'
  pen.lineWidth=2
  pen.stroke()
  pen.restore()
}
let threatLabel:Point|undefined
function paintOverlay(placement?:Placement){
  threatLabel=undefined
  pen.clearRect(0,0,innerWidth,innerHeight)
  const enemy=hover && !drag && !controls.placing && controls.selected.length ? enemyAt(hover.x,hover.z) : undefined
  const over=hover && !drag && !controls.placing ? hit(hover.x,hover.z):undefined
  canvas.style.cursor=controls.placing||enemy?'crosshair':over?.person||over?.building?'pointer':drag?.mode==='pan'?'grabbing':'default'
  if(!controls.started)return
  if(controls.tower){
    towers.draw(pen,controls.tower,placement&&'corner' in placement?placement:undefined,label)
    return
  }
  const ward=hud.ward
  const refuges=sim.recalled&&!placement?sim.refuges:[]
  if(ward&&!controls.placing){
    pen.save()
    pen.beginPath()
    for(const [i,a] of ward.points.entries()){
      const b=ward.points[(i+1)%ward.points.length]
      const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z))
      for(let j=0;j<steps;j++){
        const at=screen({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps},.15)
        pen.lineTo(at.x,at.y)
      }
    }
    pen.closePath()
    pen.fillStyle=ward.secure?'#eac46c24':'#fc644831'
    pen.fill()
    pen.lineWidth=4
    pen.strokeStyle='#251c1499'
    pen.stroke()
    const colour=ward.secure?'#ffe092':'#ff9378'
    pen.lineWidth=2
    pen.strokeStyle=colour
    pen.stroke()
    const place=screen(ward.center,2.4)
    if(!refuges.some(r=>r.assigned&&r.kind==='courtyard'&&r.name===ward.name))
      label({x:place.x,z:place.y},ward.name,colour)
    pen.restore()
  }
  if(controls.placing)drawBoundary()
  if(controls.placing==='street'){
    if(hud.journey)showLandmark(hud.journey)
    const knot=hover&&street.handle(hover.x,hover.z,screen)
    street.draw(pen,screen,!drag&&hover&&!knot?ground(hover.x,hover.z):undefined,
      keys.has('ShiftLeft')||keys.has('ShiftRight'),innerHeight/view,label)
    if(knot||drag?.knot)canvas.style.cursor=drag?'grabbing':'grab'
    return
  }
  if(controls.placing==='wall'){
    drawing.draw(pen,drag?undefined:hover,keys.has('ShiftLeft')||keys.has('ShiftRight'))
    if(hover&&drawing.handleAt(hover.x,hover.z))canvas.style.cursor='grab'
    if(hover&&drawing.cornerAt(hover.x,hover.z)>=0)canvas.style.cursor=drag?'grabbing':'grab'
    return
  }
  const visiting=hud.briefing?.camp
  if((visiting||over?.building==='camp')&&sim.camp){
    const at=screen(sim.camp,4.8)
    const title=!visiting?'Enemy camp · Inspect':sim.phase!=='peace'?'Raiders departed':
      sim.intel?'Gathering · '+sim.intel.count+' raiders':'Enemy camp'
    if(at.x>=0&&at.x<=innerWidth)label({x:at.x,z:at.y},title,'#ffdb9a')
  }
  const repairs=hud.repairs
  if(repairs)for(const [i,site] of repairs.sites.entries()){
    const active=!repairs.focus||repairs.focus===site
    const colour=active?'#ffe399':'#c0af90'
    highlightSite(pen,screen,site,colour,active)
    const at=screen(site,site.kind==='farm'?1:2.5)
    if(at.x>0&&at.x<innerWidth)label({x:at.x,z:at.y},String(i+1),colour)
  }
  if(!placement&&hud.briefing)drawBriefing(pen,screen,hud.briefing)
  if(hud.journey?.site)highlightSite(pen,screen,hud.journey.site,'#ffe599',true)
  if(sim.recalled && !placement){
    const labels:{x:number;y:number}[]=[]
    if(hud.journey){
      const pin=pinPosition(hud.journey)
      const base=screen(hud.journey.at)
      for(let y=pin.y;y<=base.y+12;y+=22)labels.push({x:pin.x,y})
    }
    // Leave room above units at the opening for their health bars.
    for(const e of sim.enemies)if(e.hp>0&&e.hp<100&&controls.canSee(e))labels.push(screen(e,1.85))
    function tag(at:Point,lift:number,text:string,hue:string){
      const pos=screen(at,lift)
      if(pos.x<0||pos.x>innerWidth||pos.y<0||pos.y>innerHeight)return
      while(labels.some(q=>Math.abs(q.x-pos.x)<126 && Math.abs(q.y-pos.y)<26))pos.y-=27
      if(pos.y<62)return
      labels.push(pos)
      label({x:pos.x,z:pos.y},text,hue)
    }
    for(const call of sim.reinforcements){
      const guard=sim.people.find(p=>p.id===call.guardId)
      if(guard&&!call.arrived)tag(guard,2.6,guard.name+' · Reinforcing','#a8dcff')
    }
    const wall=sim.buildings.find(b=>b.kind==='wall'&&b.progress===1&&!b.extension)
    if(wall&&sim.phase==='raid'&&wall.id!==controls.building&&wall.id!==over?.building){
      for(const p of wallParts(wall)){
        if(p.hp>=100)continue
        const gatehouse=sim.gatehouseFor(p.index,p.part)
        if(gatehouse&&controls.building===gatehouse.id)continue
        const name=gatehouse?'Gatehouse':p.name
        tag(p.at,p.hp<=0?1:3.7,p.hp<=0?'Breach':name+' · '+Math.ceil(p.hp)+'%',p.hp<50?'#ffad87':'#ffe09b')
      }
    }
    for(const r of refuges){
      if(!r.assigned||r.id===hud.journey?.refugeId)continue
      const hue=r.arrived===r.assigned?'#c0efca':'#ffe09b'
      tag(r.at,r.kind==='courtyard'?2.6:4.4,r.name+' · '+r.arrived+' safe',hue)
    }
  }
  const visitor=sim.merchant

  if(visitor && !controls.placing && !hud.journey?.trace && controls.building!=='merchant'){
    const at=screen(visitor,2.7)
    label({x:at.x,z:at.y-10},over?.building==='merchant'?visitor.name:'Trade', '#f6d48e')
  }
  for(const p of sim.people){
    if(p.sheltered&&!p.refugeSpot)continue
    const selected=controls.selected.includes(p.id)
    if(p.woundedUntil){
      const at=screen(p,.9)
      if(over?.person===p.id) label({x:at.x,z:at.y-16},p.name+' · Wounded')
      pen.fillStyle='#ffebce'
      pen.fillRect(at.x-5,at.y-1.5,10,3)
      pen.fillRect(at.x-1.5,at.y-5,3,10)
      continue
    }
    if(selected&&controls.selected.length===1&&!controls.placing&&(!hud.journey||
      hud.journey.refugeId&&sim.recalled&&p.activity==='sheltering'))showWalk(p)
    health(p,'#8ee9ec')
    if(sim.recalled && !p.refuge && p.job!=='guard')ring(p,'#ff9c64',10)
    if(!controls.placing && !sim.recalled && !hud.journey?.trace && p.job==='idle' && !selected && p.id!==over?.person){
      const at=screen(p,2)
      pen.fillStyle='#f6cb62'
      pen.strokeStyle='#563917'
      pen.lineWidth=1.4
      pen.beginPath()
      pen.arc(at.x,at.y-10,9,0,Math.PI*2)
      pen.fill()
      pen.stroke()
      pen.fillStyle='#3c321f'
      pen.textAlign='center'
      pen.font='bold 14px system-ui'
      pen.fillText('!',at.x,at.y-5)
    }
    if(p.id===over?.person && !selected){
      const at=screen(p,1.9)
      label({x:at.x,z:at.y-12},p.name+' · '+(p.mounted?sim.horses.find(h=>h.riderId===p.id)?.name:p.job==='idle'?'Available for work':p.job))
    }
  }
  if(hud.journey)showLandmark(hud.journey,refuges.find(r=>r.id===hud.journey?.refugeId)?.arrived)
  for(const e of sim.enemies) if(e.hp>0 && controls.canSee(e)){
    health(e,'#fc6751')
    if(e===enemy)ring(e,'#ffdf9a',16)
    if(Object.values(e.cargo).some(n=>n>0)){
      const at=screen(e,2.25)
      pen.fillStyle='#ffcc67'
      pen.strokeStyle='#664218'
      pen.beginPath()
      pen.ellipse(at.x,at.y,3,5,.6,0,Math.PI*2)
      pen.fill()
      pen.stroke()
    }
  }
  const threat=sim.enemies.find(e=>e.hp>0&&controls.canSee(e))
  if(threat){
    const at=screen(threat)
    const edgeX=T.MathUtils.clamp(at.x,57,innerWidth-57)
    const edgeY=T.MathUtils.clamp(at.y,125,innerHeight-108)
    if(edgeX!==at.x||edgeY!==at.y){
      const angle=Math.atan2(at.y-edgeY,at.x-edgeX)
      pen.save()
      pen.translate(edgeX,edgeY)
      if(at.x!==edgeX||at.y!==edgeY){
        pen.rotate(angle)
        pen.fillStyle='#ff7755'
        pen.beginPath()
        pen.moveTo(54,0)
        pen.lineTo(39,-7)
        pen.lineTo(39,7)
        pen.fill()
      }
      pen.restore()
      threatLabel={x:edgeX,z:edgeY}
      label(threatLabel,threat.retreating?'Leaving':'Raiders','#ffae83')
    }
  }
  for(const b of sim.buildings){
    if(b.id===controls.building){
      const divider=controls.divider===undefined?undefined:b.dividers?.[controls.divider]
      if(b.kind==='wall'&&hud.stoneEdges){
        const {points}=divider??baseYard(b)
        pen.save()
        pen.beginPath()
        for(const i of hud.stoneEdges){
          const a=points[i],c=points[(i+1)%points.length]
          const n=Math.ceil(Math.hypot(c.x-a.x,c.z-a.z))
          for(let j=0;j<=n;j++){
            const v=screen({x:a.x+(c.x-a.x)*j/n,z:a.z+(c.z-a.z)*j/n},2.45)
            if(j)pen.lineTo(v.x,v.y)
            else pen.moveTo(v.x,v.y)
          }
        }
        pen.lineCap='round'
        pen.lineWidth=8;pen.strokeStyle='#443425a0';pen.stroke()
        pen.lineWidth=4;pen.strokeStyle='#fff1cb';pen.stroke()
        pen.restore()
        continue
      }
      if(b.kind==='wall'&&controls.wallPart&&!hud.removing){
        const plan=divider??baseYard(b)
        const [type,key]=controls.wallPart.split('-'),i=Number(key)
        const g=plan.gates[i]
        const points=type==='gate'&&g?[-1.65,1.65].map(t=>({x:g.x+t*Math.cos(g.angle),z:g.z-t*Math.sin(g.angle)})):
          [plan.points[i],plan.points[(i+1)%plan.points.length]]
        const selected=wallParts(b).find(p=>p.index===controls.divider&&p.part===controls.wallPart)
        if(selected&&points.every(Boolean)){
          innerLine(pen,points,screen,selected.name)
          continue
        }
      }
      if(divider){
        innerLine(pen,divider.points,screen,hud.removing?'Pull down':'Inner wall '+(controls.divider!+1),hud.removing)
        continue
      }
      const chain=b.extension?.addition
      if(chain){
        pen.save()
        pen.strokeStyle='#c6f288'
        pen.lineWidth=3
        pen.shadowColor='#35210d'
        pen.shadowBlur=4
        pen.beginPath()
        for(const [i,a] of chain.points.entries()){
          if(!i)continue
          const p=chain.points[i-1],n=Math.ceil(Math.hypot(a.x-p.x,a.z-p.z))
          for(let j=0;j<=n;j++){
            const xy=screen({x:p.x+(a.x-p.x)*j/n,z:p.z+(a.z-p.z)*j/n},2.35)
            pen.lineTo(xy.x,xy.y)
          }
        }
        pen.stroke()
        pen.restore()
        continue
      }
      const size=footprint(b.kind,b.turns)
      pen.strokeStyle='#ffe3a0'
      pen.lineWidth=1.8
      pen.beginPath()
      const corners=b.enclosure?.points??[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dz])=>({x:b.x+size.x*dx,z:b.z+size.z*dz}))
      for(const point of corners){
        const pt=screen(point,.08)
        pen.lineTo(pt.x,pt.y)
      }
      pen.closePath()
      pen.stroke()
      continue
    }
    if(hud.briefing||b.id!==over?.building)continue
    const divider=over.divider===undefined?undefined:b.dividers?.[over.divider]
    const part=over.wallPart&&b.kind==='wall'?wallParts(b).find(p=>p.index===over.divider&&p.part===over.wallPart):undefined
    const at=screen(part?.at??divider?.gates[0]??b,b.kind==='farm'?1:3)
    const hp=part?.hp??(divider?(divider.hp??100):b.hp)
    const waiting=b.repairDivider===over.divider&&b.repairPart===over.wallPart?sim.queue.indexOf(b):-1
    const status=waiting>0?' · Queued '+(waiting+1):b.upperWork!==undefined?' · Upper storey '+Math.floor(b.upperWork*100)+'%':b.progress<1?' · '+Math.floor(b.progress*100)+'%':b.kind==='wall'&&hp<=0?' · Breached':hp<100?' · '+Math.ceil(hp)+'% intact':''
    const name=b.extension?'Palisade extension':over.divider!==undefined?'Inner wall '+(over.divider+1):b.dividers?.length?'Outer wall':buildingName(b)
    if(at.x>0 && at.x<innerWidth)label({x:at.x,z:at.y-12},(part?.name??name)+status,hp<100?'#ffb390':'#fff3cb')
  }
  if(placement && hover && !controls.keepPlan){
    const arrow=paintEntrance(placement)
    const {blocked,kind}=placement
    const y=arrow && arrow.y<hover.z ? hover.z+42 : hover.z-Math.max(48,innerHeight/view*3.7)
    let text=blocked??projects[kind].name
    if(!blocked&&(kind==='farm'||kind==='quarry')&&landUse(sim.scenario)){
      const pct=Math.round(siteYield(sim.scenario,kind,placement.site,placement.size)*100)
      text+=' · '+(kind==='farm'?'Harvest ':'Stone ')+pct+'%'
    }
    const protection=kind==='keep'&&!blocked?keepProtection(sim,placement.site):undefined
    label({x:hover.x,z:T.MathUtils.clamp(y,22,innerHeight-22)},protection?.text??text,blocked||protection&&!protection.secure?'#ffb390':'#caffe3')
  }
  if(destination && performance.now()<markerUntil)ring(destination,'#fff6ac',17)
  if(drag?.mode==='box'){
    pen.fillStyle='#fff3ac30'
    pen.strokeStyle='#fff3ac'
    pen.fillRect(drag.x,drag.y,drag.toX-drag.x,drag.toY-drag.y)
    pen.strokeRect(drag.x,drag.y,drag.toX-drag.x,drag.toY-drag.y)
  }
}
let last=performance.now(),lastHud=0,wasAnimating=false
function frame(now:number){
  monitor.begin(now)
  const dt=Math.max(0,Math.min(.25,(now-last)/1000))
  last=now
  const before=sim.phase
  if(workshop){
    workshop.frame(dt)
    const panel=document.getElementById('mw-tools')?.getBoundingClientRect()
    if(panel?.width){
      const bottom=panel.width>innerWidth*.75
      const w=bottom?innerWidth:panel.left,h=bottom?panel.top:innerHeight
      camera.setViewOffset(w,h,0,0,innerWidth,innerHeight)
      camera.left=-view*w/h/2
      camera.right=-camera.left
      camera.updateProjectionMatrix()
    }else if(camera.view?.enabled){
      camera.clearViewOffset()
      positionCamera()
    }
    syncModels()
    const subject=workshop.tracking && sim.people.find(p=>p.id===workshop.trainee)
    world.reveal(yaw,cameraRise/cameraRun,workshop.capture?1:dt,subject?{site:subject,size:{x:1.2,z:1.2}}:undefined)
    renderer.shadowMap.needsUpdate=true
    renderer.info.reset()
    renderer.render(scene,camera)
    workshop.diagnose(pen,camera,buildings.get(workshop.target.id)!,workshop.trainee?actors.get(workshop.trainee):undefined,height)
    return
  }
  if(controls.started)session.track()
  const animating=controls.speed>0
  if(animating)sim.update(dt*controls.speed)
  if(before!==sim.phase && (sim.phase==='warning'||sim.phase==='raid'))controls.speed=1
  monitor.mark('Sim')
  yaw+=(Number(keys.has('KeyE'))-Number(keys.has('KeyQ')))*dt*1.55
  const lateral=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
  const forward=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))
  if(controls.following){
    const person=sim.people.find(p=>p.id===controls.following)
    if(!person||forward||lateral||controls.selected.length!==1||controls.selected[0]!==person.id)controls.following=undefined
    else {
      const ease=1-Math.exp(-dt*9)
      centre.x+=(person.x-centre.x)*ease
      centre.z+=(person.z-centre.z)*ease
      centre.y+=(height(person.x,person.z)-centre.y)*ease
    }
  }
  if(forward||lateral)centre.y+=(height(centre.x,centre.z)-centre.y)*(1-Math.exp(-dt*4))
  centre.x+=(lateral*Math.cos(yaw)+forward*Math.sin(yaw))*dt*view*.65
  centre.z+=(forward*Math.cos(yaw)-lateral*Math.sin(yaw))*dt*view*.65
  positionCamera()
  updateMist()
  syncModels()
  const placement=previewSite()
  const gap=sim.breach
  world.reveal(yaw,cameraRise/cameraRun,dt,placement??(gap?{site:gap,size:{x:1.4,z:1.4}}:undefined))
  // Match the current crowd pose, including the first resting pose on pause.
  // Static frames still honour explicit scene changes made while paused.
  if(animating || wasAnimating)renderer.shadowMap.needsUpdate=true
  wasAnimating=animating
  monitor.mark('Scene')
  renderer.info.reset()
  renderer.render(scene,camera)
  monitor.mark('Render')
  paintOverlay(placement)
  hud.position()
  if(now-lastHud>120 || before!==sim.phase){
    hud.update()
    lastHud=now
  }
  monitor.mark('UI')
  monitor.end()
}
if(workshop){
  const {x,z,kind}=workshop.target
  if(workshop.env==='isolated')world.trees.visible=false
  workshop.attach(canvas,(angle,pitch,zoom,dx,dz)=>{
    yaw=angle
    view=zoom
    cameraRise=139*Math.sin(pitch)
    cameraRun=139*Math.cos(pitch)
    centre.set(x+dx,height(x+dx,z+dz)+(kind==='chapel'?3.7:workshop.target.upper?2.4:kind==='keep'?5:['watch','mill','gatehouse','hall'].includes(kind)?3:1.1),z+dz)
    positionCamera()
  })
}
renderer.setAnimationLoop(frame)
