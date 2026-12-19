import * as T from 'three'
import {createManor, footprint} from './manor-sim.ts'
import {cottageIndex} from './manor-paths.ts'
import {woodlandLayout} from './manor-woodland.ts'
import {createManorWorld} from './manor-world.ts'
import {villageInput} from './village-input.ts'
import {neighbours} from './village-neighbours.ts'
import {villageJobs} from './village-jobs.ts'
import './village.css'

document.title='Village jobs · Bramblewick'
const app=document.querySelector<HTMLElement>('#app')!
app.innerHTML=`
  <header><div><small>Bramblewick</small><h1>Village post</h1></div>
    <div id="round" aria-live="polite"></div>
    <nav><button id="jobs">Jobs</button><a href="?camp">Camp</a></nav>
  </header>
  <dialog aria-labelledby="board-title">
    <form method="dialog"><button aria-label="Close">×</button></form>
    <small>Bramblewick</small><h2 id="board-title">Choose a job</h2>
    <section></section>
    <p>Switch jobs anytime. Your progress lasts until you reload.</p>
  </dialog>
  <div id="marker"></div>
  <div id="speech" role="status"></div>
  <button id="action" hidden></button>
  <footer>WASD to walk · Drag to look · Shift to run · E to act · J for jobs</footer>`
const round=document.querySelector('#round')!
const marker=document.querySelector<HTMLElement>('#marker')!
const speech=document.querySelector('#speech')!
const action=document.querySelector<HTMLButtonElement>('#action')!
if(matchMedia('(any-pointer: coarse)').matches) document.querySelector('footer')!.textContent='Use the stick to walk · Drag to look'

const scene=new T.Scene()
const camera=new T.PerspectiveCamera(70,1,.035,95)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.needsUpdate=true
app.prepend(renderer.domElement)
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<.8?87:70
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight)
}
resize()
window.addEventListener('resize',resize)

const {scenario,buildings}=createManor()
const world=createManorWorld(scene,scenario,buildings)
world.clearSites(buildings)
scene.background=new T.Color(0xc2e5f5)
scene.fog=new T.Fog(0xc2e5f5,18,55)
const lots=buildings.map((b,i)=>{
  const model=world.building(b.kind,b.kind==='cottage'?cottageIndex(buildings,i):i)
  model.position.set(b.x,world.height(b.x,b.z),b.z)
  model.rotation.y+=(b.turns??0)*Math.PI/2
  world.animate(model)
  scene.add(model)
  return {...b,size:footprint(b.kind,b.turns)}
})
const trees=woodlandLayout().grove.filter(t=>!lots.some(b=>
  Math.abs(t.x-b.x)<b.size.x+1.2 && Math.abs(t.z-b.z)<b.size.z+1.2))
const people=neighbours(scene,world.height)
// Keep the baked sunlight on the buildings. Small contact shadows follow moving feet.
const shadow=new T.CircleGeometry(.48,16).rotateX(-Math.PI/2)
const tint=new T.Float32BufferAttribute(new Float32Array(shadow.attributes.position.count*4),4)
for(let i=0;i<tint.count;i++)tint.setXYZW(i,1,1,1,i===0?.47:0)
shadow.setAttribute('color',tint)
const shade=new T.MeshBasicMaterial({color:0x392808,vertexColors:true,transparent:true,depthWrite:false})
for(const {model} of people){
  model.traverse(part=>part.castShadow=false)
  const patch=new T.Mesh(shadow,shade)
  patch.position.y=.035
  model.add(patch)
}
const work=villageJobs(scene,world.height,people)
const player={x:innerWidth<innerHeight?-1.1:-.75,z:14.9}
function clear(x:number,z:number){
  return x>=-23 && x<=19 && z>=-16 && z<=20 &&
    Math.hypot(x-2.45,z-5)>1.04 && // Keep the camera outside the well and windlass.
    !lots.some(b=>Math.abs(x-b.x)<b.size.x+.18 && Math.abs(z-b.z)<b.size.z+.18) &&
    !trees.some(t=>(x-t.x)**2+(z-t.z)**2<(.2+t.scale*.19)**2) &&
    !work.objects.some(({model:m})=>m.visible&&(x-m.position.x)**2+(z-m.position.z)**2<.57**2) &&
    !people.some(({model:{position:p}})=>(x-p.x)**2+(z-p.z)**2<.52**2)
}

const jobsButton=document.querySelector<HTMLButtonElement>('#jobs')!
const board=document.querySelector('dialog')!
const choices=board.querySelector('section')!
let nearby:typeof people[number]|undefined
let onTask=false
let speaking=0
function updateRound(){
  const {current,task,gold}=work
  document.querySelector('h1')!.textContent=current.title
  jobsButton.textContent='Jobs · '+gold+' gold'
  round.textContent=task ? task.action+' · '+current.step+' / '+current.tasks.length : 'Job done! +'+current.pay+' gold'
  marker.hidden=!task
  nearby=undefined
  onTask=false
  action.hidden=true
}
updateRound()
function openJobs(){
  choices.replaceChildren()
  for(const job of work.jobs){
    const choice=document.createElement('button')
    const done=job.step===job.tasks.length
    const status=done?'Play again':job.step?'Resume '+job.step+'/'+job.tasks.length:'Start'
    choice.innerHTML=`<strong>${job.title}</strong><span>${job.pay} gold</span>
      <div>${job.description}</div><small>${status}${job.wins?' · Finished '+job.wins+'×':''}</small>`
    choice.onclick=()=>{
      work.select(job)
      updateRound()
      speech.textContent=''
      board.close()
    }
    choices.append(choice)
  }
  board.showModal()
}
jobsButton.onclick=openJobs
window.addEventListener('keydown',e=>{
  if(e.code==='KeyJ'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
    if(board.open)board.close()
    else openJobs()
  }
})
function interact(){
  if(board.open)return
  if(onTask){
    speech.textContent=work.work()??''
    updateRound()
  }else if(nearby){
    speech.textContent=nearby.name+' — “'+nearby.greeting+'”'
  }else if(!work.task){
    openJobs()
  }else return
  speaking=5
}
action.onclick=interact
const input=villageInput(renderer.domElement,interact)
const pin=new T.Vector3()
function guide(yaw:number){
  const target=work.task?.target
  function range(p:T.Vector3){
    const dx=p.x-player.x,dz=p.z-player.z
    const distance=Math.hypot(dx,dz)
    return (-dx*Math.sin(yaw)-dz*Math.cos(yaw))>=distance*.32?distance:Infinity
  }
  onTask=!!target&&range(target.model.position)<=1.95
  nearby=undefined
  let best=1.95
  for(const person of people){
    const distance=range(person.model.position)
    if(distance<best){
      nearby=person
      best=distance
    }
  }
  const label=onTask?work.task.action:nearby?'Talk to '+nearby.name:!target?'Choose another job':''
  action.hidden=!label
  if(action.textContent!==label)action.textContent=label
  if(!target)return
  const p=target.model.position
  pin.copy(p)
  pin.y+=work.objects.includes(target)?1.18:1.97
  pin.project(camera)
  const side=(p.x-player.x)*Math.cos(yaw)-(p.z-player.z)*Math.sin(yaw)
  const off=pin.z>1||Math.abs(pin.x)>.82
  const x=off?(side<0?-.82:.82):pin.x
  marker.style.left=(50+50*x)+'%'
  marker.style.top=(off?46:T.MathUtils.clamp(50-50*pin.y,22,74))+'%'
  const text=off?(side<0?'◀ ':'▶ ')+target.name:(work.current===work.jobs[0]?'✉ ':'◆ ')+target.name
  if(marker.textContent!==text)marker.textContent=text
}

let previous=performance.now(),villageTime=0
renderer.setAnimationLoop(now=>{
  const dt=T.MathUtils.clamp((now-previous)/1000,0,.08)
  previous=now
  if(board.open)return
  villageTime+=dt
  world.update(villageTime)
  const {right,forward,yaw,pitch,run}=input(dt)
  const distance=dt*(run?5:2.85)
  const x=player.x+(right*Math.cos(yaw)-forward*Math.sin(yaw))*distance
  const z=player.z-(forward*Math.cos(yaw)+right*Math.sin(yaw))*distance
  if(clear(x,player.z))player.x=x
  if(clear(player.x,z))player.z=z
  for(const person of people)person.update(dt,player)
  camera.position.set(player.x,world.height(player.x,player.z)+1.278,player.z)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.updateMatrixWorld()
  guide(yaw)
  speaking-=dt
  if(speaking<=0&&speech.textContent)speech.textContent=''
  renderer.render(scene,camera)
})
