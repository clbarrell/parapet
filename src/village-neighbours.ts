import * as T from 'three'
import { resident, workProps } from './architecture.ts'
import { placeBoots, strideDrop } from './manor-stride.ts'

type Place = [x:number, z:number]
type Neighbour = {
  name:string
  greeting:string
  start:Place
  end?:Place
  guard?:boolean
  job?:'farm'|'trade'|'wood'
  sweeping?:boolean
}

// Each walk stays along one edge of the lane or a clear stretch of the farm track.
const households:Neighbour[] = [
  {name:'Maud', start:[-2.6,-6.6], guard:true, greeting:'Morning! I’m on hall duty. You can see the whole lane from here.'},
  {name:'Nell', start:[1.1,10], end:[1.1,1], greeting:'My hens have been hiding their eggs in the hedge again. Clever little things.'},
  {name:'Bram', job:'farm', start:[-10.4,1], end:[-10.4,10], greeting:'See those fields? We saved the best grain for next year’s seed.'},
  {name:'Kit', job:'wood', start:[-15,-7], greeting:'I can tell a good log by the sound it makes. Give it a knock!'},
  {name:'Wren', start:[-1.7,12.8], end:[-1.7,4], greeting:'Fancy a race? Last one to the hall has to wash the pots!'},
  {name:'Will', job:'trade', start:[5.6,-5.4], end:[1.8,-5.4], greeting:'I once traded a sack of oats for a goose. It followed me home.'},
  {name:'Alys', start:[3.42,3.38], sweeping:true, greeting:'I swept this path twice already. Who keeps bringing mud in?'},
]

export function neighbours(scene:T.Scene, height:(x:number,z:number)=>number) {
  return households.map(({name,greeting,start,end,guard,sweeping,job},index)=>{
    // Keep the contact shadow and conversation marker on the path while
    // the figure's hips settle between footsteps.
    const figure=resident(guard?'Swordsman':'Civilian',index,true,true,false,{job})
    const model=new T.Group().add(figure)
    const {legs,head,leftArm,rightArm,grip}=figure.userData
    const p=model.position
    p.set(start[0],height(...start),start[1])
    scene.add(model)
    // Sweep toward the open lane, clear of the hedge and the well.
    const restYaw=sweeping?-1.88:guard?0:-Math.sign(p.x)*Math.PI/2
    if(sweeping){
      const {station,tool}=workProps('sweep')
      station.position.copy(p)
      station.rotation.y=restYaw
      scene.add(station)
      grip.add(tool)
    }
    let goal=end
    let time=index, stride=0, swing=0, pause=0
    model.rotation.y=end?Math.atan2(end[0]-p.x,end[1]-p.z):restYaw
    function update(dt:number,player:{x:number,z:number}){
      time+=dt
      pause-=dt
      const dx=player.x-p.x,dz=player.z-p.z
      const nearby=Math.hypot(dx,dz)<2.4
      let yaw=nearby?Math.atan2(dx,dz):restYaw
      let step=0
      if(goal&&!nearby){
        const x=goal[0]-p.x,z=goal[1]-p.z
        yaw=Math.atan2(x,z)
        const distance=Math.hypot(x,z)
        if(pause<=0){
          step=Math.min(distance,dt*(1+index*.06))
          p.x+=Math.sin(yaw)*step
          p.z+=Math.cos(yaw)*step
          p.y=height(p.x,p.z)
          if(distance<=step){
            goal=goal===end?start:end
            pause=1.5
          }
        }
      }
      const turn=yaw-model.rotation.y
      model.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*8))
      stride+=step*3.8
      swing=step?Math.sin(stride)*.52:swing*Math.exp(-dt*10)
      figure.position.y=step?strideDrop(swing):0
      placeBoots(legs,stride,step>0,figure.position.y)
      leftArm.rotation.x=-swing*.6
      // Lift the wrist slightly at each end to keep the broom on the lane.
      rightArm.rotation.y=sweeping&&!nearby?.55*Math.sin(time*3):0
      rightArm.rotation.x=sweeping?-.29-.15*Math.abs(rightArm.rotation.y):swing*.6
      head.rotation.x=(sweeping&&!nearby?.24:0)+Math.sin(time*3)*.055
      head.rotation.y=nearby?0:Math.sin(time*1.2)*.16
    }
    return {name,greeting,model,update}
  })
}
