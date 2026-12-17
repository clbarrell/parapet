import type { Manor, Point } from './manor-sim.ts'

type Sight = Point & {radius:number}

// Only the approaches are uncertain. Leave the settled terrace and riverbank clear.
export function sightLines(sim:Manor):Sight[] {
  const view:Sight[]=[{x:0,z:0,radius:34}]
  for(const b of sim.buildings){
    if(b.hp<=0||b.kind==='wall')continue
    if(b.kind==='watch'&&b.progress===1)view.push({x:b.x,z:b.z,radius:76})
    else if(Math.hypot(b.x,b.z)>24)view.push({x:b.x,z:b.z,radius:b.progress===1?11:8})
  }
  for(const p of sim.people){
    if(p.hp<=0 || p.sheltered)continue
    const radius=p.mounted?18:p.job==='guard'?13:7
    if(Math.hypot(p.x,p.z)+radius>view[0].radius-4)view.push({x:p.x,z:p.z,radius})
  }
  const camp=sim.camp
  if(camp)view.push({...camp,radius:10})
  return view
}

export function inSight(view:Sight[],p:Point){
  return view.some(v=>(p.x-v.x)**2+(p.z-v.z)**2<=v.radius**2)
}

// The orthographic projection turns ground circles into aligned ellipses.
// Erase their union from the overlay before drawing any labels or markers.
export function paintMist(pen:CanvasRenderingContext2D,view:Sight[],project:(p:Point)=>{x:number,y:number},
                          scale:number,tilt:number){
  pen.save()
  pen.fillStyle='rgba(27,46,60,.56)'
  pen.fillRect(0,0,innerWidth,innerHeight)
  pen.globalCompositeOperation='destination-out'
  pen.scale(scale,scale*tilt)
  for(const v of view){
    const at=project(v)
    const x=at.x/scale,y=at.y/(scale*tilt)
    const fade=pen.createRadialGradient(x,y,v.radius-4,x,y,v.radius+4)
    fade.addColorStop(0,'black')
    fade.addColorStop(1,'transparent')
    pen.fillStyle=fade
    const r=v.radius+4
    pen.fillRect(x-r,y-r,r*2,r*2)
  }
  pen.restore()
}
