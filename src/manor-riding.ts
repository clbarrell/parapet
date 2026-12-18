import {localPoint,type Point,type Person} from './manor-sim.ts'
import {serviceScale} from './manor-scale.ts'

export const mountSeconds=1.45
export const dismountSeconds=mountSeconds
const stallX=(index:number)=>(index-1.5)*1.42*serviceScale
export const horsePost=(stable:Point,index:number)=>localPoint(stable,stallX(index),1.4)
export const mountingSpot=(stable:Point,index:number)=>localPoint(stable,stallX(index)+.68,1.4)
export type Course={points:Point[],next:number,turn?:number,bendSpeed?:number}
type Clear=(x:number,z:number)=>boolean
type Walk=(p:Person,goal:Point,speed:number,dt:number,via?:Point)=>boolean

// Start tangent to the horse's stall, then turn toward the middle of the yard.
// Try circles, then a track across the yard, then a single lane.
export function ridingCourse(stable:Point,index:number,clear:Clear):Course{
  const x=stallX(index),sign=x<0?1:-1
  const front=(z:number)=>localPoint(stable,x,z)
  const open=(p:Point)=>clear(p.x,p.z)
  const space=(p:Point)=>open(p)&&clear(p.x+.5,p.z)&&clear(p.x-.5,p.z)&&clear(p.x,p.z+.5)&&clear(p.x,p.z-.5)
  let end=1.4
  for(let z=1.65;z<=6.4&&open(front(z));z+=.25)end=z
  for(const radius of [2.4,1.8,1.25]){
    const mid=3.55+radius
    if(mid>end)continue
    const points:Point[]=[]
    for(let i=0;i<64;i++){
      const angle=i*Math.PI/32
      const at=localPoint(stable,x+sign*radius*(1-Math.cos(angle)),mid+radius*Math.sin(angle))
      if(!space(at))break
      if(i%2===0)points.push(at)
    }
    if(points.length===32)return {points,next:0}
  }
  // A wall across the yard often leaves room to trot along its length.
  // Enter at the side of a bend, facing out from the stall as on the circle.
  for(const radius of [1.25,.95,.75]){
    const mid=3+radius
    if(mid+radius>end)continue
    for(const length of [5,3,1])for(const dir of [sign,-sign]){
      const points:Point[]=[]
      const add=(u:number,v:number)=>points.push(localPoint(stable,x+dir*u,mid+v))
      const bend=(start:number,count:number,offset:number)=>{
        for(let i=start;i<start+count;i++){
          const a=i*Math.PI/16
          add(offset-radius*Math.cos(a),radius*Math.sin(a))
        }
      }
      bend(0,8,radius)
      for(let i=0;i<length*4;i++)add(radius+i/4,radius)
      bend(8,16,radius+length)
      for(let i=0;i<length*4;i++)add(radius+length-i/4,-radius)
      bend(24,8,radius)
      if(points.every(space))return {points,next:0,bendSpeed:2.2*radius}
    }
  }
  return {points:end>3.85?[front(end),front(3.35)]:[front(end)],next:0}
}

export const stallEntrance=(stable:Point,index:number)=>localPoint(stable,stallX(index),3.2)

function saddlePose(p:Person,stable:Point,index:number,progress:number){
  const side=mountingSpot(stable,index),post=horsePost(stable,index)
  const u=Math.max(0,Math.min(1,(progress-.28)/.55))
  const t=u*u*(3-2*u)
  p.x=side.x+(post.x-side.x)*t
  p.z=side.z+(post.z-side.z)*t
  p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},0,1)
  p.mountProgress=progress
}

export function mountHorse(p:Person,stable:Point,index:number,dt:number,walk:Walk){
  if(p.mountProgress===undefined){
    // Enter along the aisle beside this horse, never across its neighbours.
    const at=mountingSpot(stable,index)
    const via=localPoint(stable,stallX(index)+.68,3.2)
    if(Math.hypot(at.x-p.x,at.z-p.z)>.001 && !walk(p,at,4.4,dt,via))return p.journey?'approach':'blocked'
    if(Math.hypot(at.x-p.x,at.z-p.z)>.001)return 'blocked'
    p.journey=undefined
    saddlePose(p,stable,index,0)
  }else saddlePose(p,stable,index,Math.min(1,p.mountProgress+dt/mountSeconds))
  if(p.mountProgress!==1)return 'mount'
  p.mountProgress=undefined
  return 'seated'
}

// Turn in the stall before transferring weight to the stirrup. Replay
// the mounting pose backwards, ending beside the horse rather than in it.
export function dismount(p:Person,stable:Point,index:number,dt:number){
  if(p.scoutStage==='turn'){
    p.turnProgress=Math.min(1,(p.turnProgress??0)+dt/.7)
    const u=p.turnProgress,angle=Math.PI*(1-u*u*(3-2*u))
    p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},Math.sin(angle),Math.cos(angle))
    if(u<1)return false
    p.turnProgress=undefined
    p.scoutStage='dismount'
    saddlePose(p,stable,index,1)
  }else saddlePose(p,stable,index,Math.max(0,(p.mountProgress??1)-dt/dismountSeconds))
  return p.mountProgress===0
}

export function ride(p:Person,stable:Point,index:number,dt:number,walk:Walk,clear:Clear){
  if(index<0)return false
  if(!p.course){
    if(!p.mounted){
      if(mountHorse(p,stable,index,dt,walk)!=='seated')return false
    }else{
      const at=localPoint(stable,stallX(index),2.45)
      if(!walk(p,at,6.5,dt)||Math.hypot(at.x-p.x,at.z-p.z)>.001)return false
      p.journey=undefined
    }
    p.course=ridingCourse(stable,index,clear)
    p.aim=p.course.points[0]
    return true
  }
  const {points}=p.course
  // When only a single lane fits, halt and turn before riding back.
  if(p.course.turn!==undefined){
    const t=Math.min(1,p.course.turn+dt/1.2)
    const angle=Math.PI*(p.course.next===1?t:1-t)
    p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},Math.sin(angle),Math.cos(angle))
    p.course.turn=t<1?t:undefined
    return true
  }
  // Ease off the trot on the tight ends of the track.
  const {next,bendSpeed}=p.course
  const half=points.length/2
  const bend=Math.min(next,Math.abs(next-half),points.length-next)
  const speed=bendSpeed===undefined?3.6:bendSpeed+(3.6-bendSpeed)*Math.max(0,Math.min(1,(bend-8)/4))
  let left=(points.length===2?1.8:speed)*dt
  while(left>0){
    const goal=points[p.course.next],dx=goal.x-p.x,dz=goal.z-p.z
    const d=Math.hypot(dx,dz)
    if(points.length===1 && d<.001){
      p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},0,1)
      break
    }
    const step=d>left?left/d:1
    if(!clear(p.x+dx*step,p.z+dz*step)){
      // A new foundation can block a lap between turns.
      if(walk(p,goal,3.6,dt))p.course.next=(p.course.next+1)%points.length
      break
    }
    p.aim=goal
    p.x+=dx*step;p.z+=dz*step
    if(d>left)break
    left-=d
    p.course.next=(p.course.next+1)%points.length
    if(points.length===2){
      p.course.turn=0
      p.aim=localPoint({x:p.x,z:p.z,turns:stable.turns},0,p.course.next===1?1:-1)
      break
    }
    p.aim=points[p.course.next]
  }
  return true
}
