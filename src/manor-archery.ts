import * as T from 'three'

const rod=new T.CylinderGeometry(.5,.5,1,8)
const joint=new T.DodecahedronGeometry(.5)
const material=new T.MeshStandardMaterial({flatShading:true,roughness:.88})
const up=new T.Vector3(0,1,0)
const ease=T.MathUtils.smoothstep
export const releaseAt=1.4
export const bowDefaults={
  gripReach:.82,gripHeight:1.135,drawDistance:.46,cheekHeight:1.22,
  drawStart:.44,drawEnd:1.12,releaseAt,bowFlex:.13,
}
function field(key:keyof typeof bowDefaults,label:string,group:string,min:number,max:number,step=.01){
  return {key,label,group,min,max,step,initial:bowDefaults[key]}
}
export const bowFields=[
  field('gripReach','Grip reach','Pose',.68,.88),
  field('gripHeight','Grip height','Pose',1.015,1.235,.005),
  field('drawDistance','Draw distance','Pose',.32,.55),
  field('cheekHeight','Cheek height','Pose',1.12,1.32),
  field('bowFlex','Bow flex','Bow',.04,.22),
  // Keep full draw before release, even at opposite slider limits.
  field('drawStart','Start draw','Timing',.24,.68),
  field('drawEnd','Full draw','Timing',.8,1.22),
  field('releaseAt','Release','Timing',1.24,1.6),
]

// The tip is the origin so the shaft picks up exactly where the bow rig
// releases it. Slimmer flights at the range, wider ones over the walls.
export function flightArrow(){
  const points:number[]=[],colors:number[]=[]
  const tint=new T.Color()
  function point(x:number,y:number,z:number,color:number){
    points.push(x,y,z)
    colors.push(...tint.setHex(color).toArray())
  }
  function section(start:number,end:number,r1:number,r2:number,color:number){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,b=(i+1)*Math.PI/3
      const x=Math.cos(a),z=Math.sin(a),u=Math.cos(b),v=Math.sin(b)
      point(x*r1,start,z*r1,color)
      point(x*r2,end,z*r2,color)
      point(u*r1,start,v*r1,color)
      if(!r2)continue
      point(u*r1,start,v*r1,color)
      point(x*r2,end,z*r2,color)
      point(u*r2,end,v*r2,color)
    }
  }
  section(-1,-.079,.018,.018,0xffe0a1)
  section(-.097,0,.047,0,0x444454)
  section(-.944,-.84,.029,.029,0xce8527)
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3,x=Math.cos(a)*.056,z=Math.sin(a)*.056
    point(0,-.971,0,0xecd5a4)
    point(x,-.931,z,0xfff4d4)
    point(0,-.781,0,0xf4cd7b)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geometry
}

// Model space faces +Z. The archer's left shoulder (+X) leads the shot.
export function archeryRig(model:T.Group,tune=bowDefaults){
  const {figure,head,archerColours:{coat,skin}}=model.userData
  const rods=new T.InstancedMesh(rod,material,28)
  const joints=new T.InstancedMesh(joint,material,6)
  rods.castShadow=joints.castShadow=true
  model.add(rods,joints)
  const pose=new T.Object3D(),color=new T.Color()
  const direction=new T.Vector3(),axis=new T.Vector3()
  const grip=new T.Vector3(),nock=new T.Vector3(),drawHand=new T.Vector3()
  const leadShoulder=new T.Vector3(),leadElbow=new T.Vector3()
  const drawShoulder=new T.Vector3(),drawElbow=new T.Vector3()
  const releasePoint=new T.Vector3(),bend=new T.Vector3()
  const rest=new T.Vector3(),tip=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  const leather=0x804725,ash=0xb77437,brass=0xf1bd5c,linen=0xffefc6
  function add(mesh:T.InstancedMesh,shade:number){
    pose.updateMatrix()
    mesh.setColorAt(mesh.count,color.setHex(shade))
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  function ball(at:T.Vector3,width:number,shade:number){
    pose.position.copy(at)
    pose.scale.setScalar(width)
    pose.quaternion.identity()
    add(joints,shade)
  }
  function beam(from:T.Vector3,to:T.Vector3,width:number,shade:number){
    direction.subVectors(to,from)
    pose.position.lerpVectors(from,to,.5)
    pose.scale.set(width,direction.length()+width*.15,width)
    pose.quaternion.setFromUnitVectors(up,direction.normalize())
    add(rods,shade)
  }
  // Intersect two equal arm-length spheres. The pole guides the elbow
  // out of the string's path on the bow side and behind the head on draw.
  function arm(side:number,hand:T.Vector3,pull:number){
    const shoulder=side>0?leadShoulder:drawShoulder
    const elbow=side>0?leadElbow:drawElbow
    shoulder.set(side*.226,1.003,-.017).applyQuaternion(figure.quaternion)
    axis.subVectors(hand,shoulder)
    const half=axis.length()/2
    axis.normalize()
    bend.set(side,-1+pull*1.45,-pull*1.8)
    bend.addScaledVector(axis,-bend.dot(axis)).normalize()
    elbow.lerpVectors(shoulder,hand,.5).addScaledVector(bend,Math.sqrt(Math.max(0,.332**2-half**2)))
    ball(shoulder,.214,coat)
    beam(shoulder,elbow,.163,coat)
    ball(elbow,.155,coat)
    beam(elbow,hand,.116,leather)
    // Layer a laced bracer along the leading forearm. Keep the trim
    // attached to the wrist even as the elbow bends to move the bow.
    beam(a.lerpVectors(elbow,hand,.12),b.lerpVectors(elbow,hand,.63),.136,side>0?0x633626:coat)
    beam(a.copy(b),b.lerpVectors(elbow,hand,.7),.138,brass)
    ball(hand,.15,skin)
  }

  function raised(draw:number){
    return a.set(.08-.145*draw,1.12+(tune.gripHeight-1.12)*draw,.51+(tune.gripReach-.51)*draw)
  }
  function shaft(tension:number){
    rest.copy(grip)
    rest.x-=.036
    rest.y+=.085
    nock.copy(rest)
    nock.z-=.19+tune.drawDistance*tension
    nock.y+=anchorOffset()*tension-.075*(1-tension)
    tip.subVectors(rest,nock).normalize().multiplyScalar(.78).add(nock)
  }
  function anchorOffset(){
    return tune.cheekHeight-tune.gripHeight-.085
  }
  // Evaluate the same full-draw geometry even when scrubbing directly past
  // release. Keep this point in model space so it follows changes in yaw.
  function locateRelease(){
    grip.copy(raised(1))
    shaft(1)
    releasePoint.copy(tip)
  }
  function update(phase:number,active:boolean,swing:number,stance=active?1:0){
    locateRelease()
    rods.count=joints.count=0
    const {releaseAt}=tune
    const lift=active?ease(phase,0,.55)*(1-ease(phase,1.72,2)):0
    const draw=ease(phase,tune.drawStart,tune.drawEnd)
    const loose=ease(phase,releaseAt,releaseAt+.045)
    const ring=Math.max(0,phase-releaseAt-.045)
    const tension=lift*draw*(1-loose-.125*Math.sin(97*ring)*Math.exp(-23*ring))

    const follow=ease(phase,releaseAt,releaseAt+.14)
    figure.rotation.y=-1.16*stance
    if(stance)head.rotation.set(.069*lift*draw,1.08*stance,.098*lift*draw)
    // Keep the riser upright. At full extension the left elbow is almost
    // straight and the arrow passes just above the bow hand.
    const walk=swing*(1-lift)
    grip.set(.39,.76,.18+.25*walk).applyQuaternion(figure.quaternion)
    grip.lerp(raised(draw),lift)
    shaft(tension)
    drawHand.set(-.34,.71,.14-.25*walk).applyQuaternion(figure.quaternion)
    const hold=lift*(1-ease(phase,releaseAt+.19,1.93))
    drawHand.lerp(a.set(rest.x-.05-.045*follow,rest.y+anchorOffset()*draw-.075*(1-draw)-.025*follow,
      rest.z-.19-tune.drawDistance*draw-.21*follow),hold)
    arm(1,grip,0)
    arm(-1,drawHand,hold*draw)
    for(const side of [-1,1]){
      a.copy(grip)
      for(let i=1;i<=5;i++){
        const t=i/5
        b.copy(grip)
        b.y+=side*t*(.695-.055*(tune.bowFlex/.13)*tension)
        b.z-=(.19+tune.bowFlex*tension)*t*t
        beam(a,b,i===1?.072:.061-.022*t,i===1?leather:i===5?brass:ash)
        a.copy(b)
      }
      beam(a,nock,.014,linen)
    }
    // The arrow stays on the string until release. Its point becomes the
    // origin of the airborne shaft in the scene.
    if(active && phase>=.48 && phase<releaseAt){
      beam(nock,tip,.029,linen)
      beam(nock,a.copy(nock).lerp(tip,.16),.054,brass)
      beam(a.copy(tip).lerp(nock,.088),tip,.052,0x58616a)
    }
  }
  // Initialise instance colours before the crowd renderer registers the mesh.
  update(0,false,0)
  return {update,leadShoulder,leadElbow,drawShoulder,drawElbow,grip,nock,drawHand,tip,releasePoint}
}
