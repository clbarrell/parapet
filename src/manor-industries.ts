import {harvestLane} from './manor-farm.ts'
import * as T from 'three'
import {Scenery,cube,foliage,rock,fir,pole,dice,tau} from './manor-props.ts'

// The pier faces along local +X, mirrored with the bank by the lot rotation.
// Leave the approach, the central lane and the end of the jetty walkable.
export function fishingDock(){
  const model=new T.Group(),pier=new Scenery(),rand=dice(545)
  for(let i=0;i<20;i++){
    pier.add(cube,[0x956343,0xb78959,0xac7950,0xa9784f][i%4],-2.6+i*.28,.15,0,.267,.16,(i>11?3.2:1.66)+rand()*.08)
  }
  for(const side of [-1,1]){
    for(const x of [-2.6,.76,2.65]){
      const z=side*(x<0?.73:1.44)
      pier.add(pole,0x603c27,x,-.54,z,.235,2.5,.235)
      pier.add(pole,0xcca16a,x,.72,z,.198,.035,.198)
      for(const h of [.47,.53,.59])pier.add(pole,0xc69e63,x,h,z,.257,.057,.257)
    }
    pier.add(cube,0x653c21,1.78,.021,side*1.43,2.36,.137,.134)
    pier.beam(0x74452c,[.76,-.45,side*1.43],[2.53,.06,side*1.43],.12)
    const z=side*.754
    for(const x of [-2.39,-.36]){
      pier.add(cube,0x633d27,x,1.102,z,.135,1.94,.135)
      pier.beam(0x864b29,[x,1.51,z],[x+(x< -1?.43:-.43),1.944,z],.11)
      pier.beam(0x744022,[x,1.97,side*.95],[x,2.54,0],.115)
    }
    pier.add(cube,0x693e26,-1.37,1.99,z,2.61,.168,.15)
    for(let row=0;row<4;row++)for(let j=0;j<9;j++){
      pier.add(cube,[0x497776,0x4b706a,0x557f79,0x658a7b][Math.floor(rand()*4)],
        -2.553+j*.296,2.608-row*.142,side*(.127+.258*row),.293,.067,.39+rand()*.047,0,0,side*.55)
    }
    for(const x of [-2.722,-.025])pier.beam(0xa57243,[x,2.035,side*1.105],[x,2.73,0],.094)
    // Split staves, iron hoops, silver fish and their pointed tails.
    const bx=side<0?1.25:1.62,bz=side*1.075
    pier.add(pole,0xb77d41,bx,.518,bz,.744,.59,.744)
    for(const y of [.34,.67,.8])pier.add(pole,0x504136,bx,y,bz,.776-(y-.34)*.18,.066,.776-(y-.34)*.18)
    pier.add(pole,0x48362b,bx,.821,bz,.611,.038,.611)
    for(let j=0;j<4;j++){
      const s=j%2===0?-1:1,z=bz+(j-1.5)*.119
      pier.add(foliage,0xbcd4c8,bx,.849,z,.25,.087,.066)
      pier.add(rock,0x597f81,bx,.891,z,.183,.069,.051)
      pier.add(rock,0x537276,bx+s*.25,.895,z,.071,.088,.066,0,-.54*s)
      pier.add(rock,0x232e36,bx-s*.16,.928,z,.022,.022,.022)
    }
  }
  pier.add(cube,0x795136,-1.37,2.732,0,2.834,.098,.105)
  // A drying net. Cut the diagonals at the edge of the frame.
  for(let i=0;i<=12;i++){
    const x=-2.33+i*.16
    const drop=.22*Math.sin(Math.PI*i/12)
    pier.add(rock,i%3?0xd8ac6d:0xc46630,x,1.58-drop,-.766,.069,.07,.068)
    for(const side of [-1,1]){
      const h=Math.min(1-drop,(side>0?12-i:i)*.16/.52)
      if(h>.01)pier.beam(0xcfa873,[x,1.58-drop,-.766],[x+side*.52*h,1.58-drop-h,-.766],.023)
    }
  }
  pier.finish(model)
  // One shallow clinker-built skiff. Keep its gunwales, seats and oars
  // on the same pivot, a few inches above the waterline.
  const boat=new T.Group(),hull=new Scenery()
  boat.name='skiff'
  boat.userData.articulated=true
  boat.position.set(3.605,-.32,0)
  for(const side of [-1,1]){
    const cuts=[[-1.77,.044,.185],[-1.06,.482,.03],[-.37,.584,0],[.58,.55,.012],[1.39,.38,.084]]
    for(let j=1;j<cuts.length;j++){
      const [az,ax,ay]=cuts[j-1],[bz,bx,by]=cuts[j]
      for(let k=0;k<4;k++){
        const scale=side*(.735+k*.092),y=k*.12-.066
        hull.beam([0x5c3524,0x8c4b2c,0xa25832,0xeab66b][k],[ax*scale,ay+y,az],[bx*scale,by+y,bz],.105,k===3?.084:.149)
      }
    }
    hull.add(cube,0x7a4426,side*.38,.279,-.09,.056,.075,2.16,.153*side)
    hull.add(cube,0xb57e48,side*.539,.279,.916,.143,.085,.604,.153*side)
  }
  hull.add(cube,0x93512f,0,.212,1.39,.756,.389,.112)
  hull.add(cube,0x7a4324,0,.354,-1.77,.111,.54,.146,0,0,-.25)
  for(let j=-5;j<=5;j++)hull.add(cube,0x653922,0,.017,j*.244,.873-Math.max(0,Math.abs(j)-2)*.117,.092,.231)
  for(const z of [-.88,0,.88])hull.add(cube,0xc88249,0,.186,z,.938,.093,.226)
  hull.finish(boat)
  model.add(boat)
  return model
}

// A plant is a clump of folded blades and two tapered ears. Roots are fixed
// in the furrow. Only the tips take the full bend of a passing gust.
function tuft(ripe:boolean){
  type Point=[number,number,number,number]
  const points:number[]=[],tints:number[]=[]
  function face(...vertices:Point[]){
    for(const [x,y,z,light] of vertices){
      points.push(x,y,z)
      tints.push(light,light*(.97+light*.04),light*(.74+light*.36))
    }
  }
  for(let i=0;i<6;i++){
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a)
    const bend=(r:number,u:number,y:number,light:number):Point=>[c*r-s*u,y,s*r+c*u,light]
    const h=.59+.061*(i%4),w=ripe?.077:.107
    const root=bend(.029,0,0,.22),left=bend(.147,-w,h*.71,.81),right=bend(.147,w,h*.71,.82)
    const mid=bend(.123,0,h*.82,1.02),tip=bend(.285,0,h,1.35)
    face(root,left,mid,root,mid,right)
    face(left,tip,mid,mid,tip,right)
    if(i<2&&ripe){
      const ear=bend(.084,0,.698,.96),point=bend(.16,0,1.054,1.45)
      face(bend(.005,-.036,.062,.41),bend(.005,.036,.062,.42),bend(.119,0,.922,1.32))
      const k=[bend(.066,0,.84,1.14),bend(.11,-.063,.858,1.37),bend(.169,0,.861,1.52),bend(.11,.063,.858,1.38)]
      for(let j=0;j<4;j++){
        face(ear,k[j],k[(j+1)%4],k[j],point,k[(j+1)%4])
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  g.computeVertexNormals()
  // Tilt blade normals toward the sky for a soft canopy under raking sun.
  const normals=g.attributes.normal,v=new T.Vector3()
  for(let i=0;i<normals.count;i++){
    v.fromBufferAttribute(normals,i)
    v.y=Math.abs(v.y)+1.66
    v.normalize()
    normals.setXYZ(i,v.x,v.y,v.z)
  }
  return g
}
const grain=tuft(true),greens=tuft(false)
export function field(ripe:boolean,index:number,cropMaterial:T.Material) {
  const group=new T.Group(),fence=new Scenery()
  const rand=dice((ripe?1505:1220)+index*311)
  const palette=ripe?[0xcd9537,0xdda949,0xe5b349,0xd9a53a]:[0x85a94d,0x70a43c,0x97b344,0x74a046]
  const crops=new T.InstancedMesh(ripe?grain:greens,cropMaterial,18*36)
  crops.userData.articulated=true
  crops.name='Furrows'
  crops.receiveShadow=true
  const pose=new T.Object3D(),color=new T.Color()
  let n=0
  fence.add(cube,0x89613b,0,.008,0,8.52,.038,7.19)
  for(let i=0;i<18;i++){
    const x=(i-8.5)*.453+((i%3)-1)*(-.049)
    const working=[0,1,2].some(worker=>Math.abs(x-harvestLane(worker))<.29)
    fence.add(cube,i%2?0x9a6a3f:0x966238,x,.055,0,.33,.121,7.05)
    for(let j=0;j<36;j++){
      const z=(j-17.5)*.193
      if((x>2.45&&Math.abs(z)<(x-2)*.46)||(x< -2.68&&z< -1.68))continue
      const h=(ripe?.703:.53)+rand()*.14+.072*Math.sin(x+z*3)+.045*Math.cos(i*3.1)
      const cut=working&&Math.abs(z)<2.65+rand()*.34
      if(cut&&j%4===1)continue
      pose.position.set(x+(rand()-.5)*.18,.085,z+(rand()-.5)*.094)
      pose.scale.set(.83+rand()*.19,cut?h*.56:h,.92)
      pose.rotation.set(0,rand()*tau,rand()*.27-.19)
      pose.updateMatrix()
      crops.setMatrixAt(n,pose.matrix)
      crops.setColorAt(n++,color.setHex(palette[Math.floor(rand()*4)]))
    }
  }
  crops.count=n
  group.add(crops)
  group.userData.crop=crops
  for(const side of [-1,1]){
    const x=side*4.37
    for(let i=-2;i<=2;i++){
      if(i!==0||side<0)fence.add(pole,0x795035,x,.39,i*1.85,.16,.8+rand()*.11,.16,0,rand()*.09-.045)
      fence.add(pole,0x775232,i*1.46,.39,side*3.7,.155,.8+rand()*.13,.155)
    }
    for(let i=-3;i<3;i++)for(const y of [.27,.57]){
      fence.add(cube,0xa67747,(i+.5)*1.46,y,side*3.7,1.45,.095,.083,0,rand()*.06-.03)
    }
    for(let j=-2;j<2;j++)for(const y of [.29,.59]){
      if(Math.abs(j+.5)<1&&side>0)continue
      fence.add(cube,0x99673f,x,y,(j+.5)*1.85,.088,.1,1.85,0,0,rand()*.05-.025)
    }
    fence.beam(0xa8784b,[4.37,.24,side*1.85],[4.37,.66,side*3.7],.078)
    // Poppies at the field margins, away from the farmers' path.
    for(let j=0;j<17;j++){
      const u=rand()*8-4,z=side*(3.45+rand()*.17),h=.22+rand()*.27
      fence.add(pole,0x859334,u,h*.5,z,.045,h,.045)
      fence.add(rock,j%3?0xe35022:0xffdb81,u,h,z,.069,.062,.069)
    }
  }
  for(const [x,z] of [[-3.74,-2.92],[-3.06,-2.63],[-3.55,-2.08]]){
    for(let i=0;i<9;i++){
      const a=i*tau/9,r=.282+rand()*.119
      const dx=Math.sin(a),dz=Math.cos(a)
      const end:[number,number,number]=[x-dx*.12,1.03+rand()*.19,z-dz*.12]
      fence.beam(i%2?0xd19129:0xffbe46,[x+dx*r,.06,z+dz*r],end,.149)
      fence.add(rock,0xf6ca60,...end,.115,.235,.115,a,0,-.46)
    }
    fence.add(pole,0x955327,x,.769,z,.385,.115,.385)
  }
  fence.finish(group)
  return group
}

// The gallery wraps the taper. Each bay has a straight sill, two braces and
// a handrail on the same chord so the supports meet even at the back.
const drum=new T.CylinderGeometry(.74,1,1,12,1,false,-tau/24)
const moulding=new T.CylinderGeometry(1,1,1,12,1,false,-tau/24)
const roofCourse=new T.CylinderGeometry(.82,1,1,12,1,false,-tau/24)

export function mill(){
  const mill=new T.Group(),s=new Scenery(),rand=dice(62)
  s.add(drum,0xf6e3bb,0,2.45,0,1.85,4.9,1.85)
  s.add(moulding,0x836247,0,.31,0,1.86,.66,1.86)
  for(let i=0;i<12;i++){
    const a=i*tau/12,dx=Math.sin(a),dz=Math.cos(a)
    const block=(c:number,x:number,y:number,r:number,w:number,h:number,d:number,tilt=0,pitch=0)=>
      s.add(cube,c,r*dx+x*dz,y,r*dz-x*dx,w,h,d,a,tilt,pitch)
    for(let j=0;j<3;j++)for(let k=0;k<2;k++){
      block([0xcaad86,0xbda17b,0xae9173,0xd4b894][Math.floor(rand()*4)],(k-.5)*.47+j%2*.09,j*.21+.1,1.8,.457,.197,.085)
    }
    block(0x643d29,0,2.36,1.8,1.08,.14,.57)
    for(let j=-1;j<=1;j++)block([0xc18b54,0xb67946,0xc68e58][j+1],0,2.46,1.79+j*.19,.95+j*.096,.08,.18)
    block(0x805334,.535,2.84,1.998,.085,.85,.085)
    for(const y of [2.79,3.17])block(0x86522d,0,y,2,1.08,.082,.086)
    block(0x764929,0,2.01,1.79,.12,.78,.125,0,.63)
    block(0x573429,0,4.54,1.385,.77,.24,.19)
    block(0x875332,0,4.25,1.39,.12,.54,.19,0,.37)
    if(i%3===0&&i!==0||i%3===1){
      const low=i%3===1
      if(low&&i===1)continue
      const y=low?1.5:3.62,r=low?1.68:1.485
      block(0x633925,0,y,r,.57,.83,.14)
      block(0x272934,0,y,r+.08,.39,.64,.05)
      block(0xb58345,0,y,r+.115,.044,.64,.04)
      block(0xb58345,0,y+.08,r+.115,.39,.046,.04)
      block(0x78422b,0,y-.4,r+.05,.72,.1,.32)
      for(const sign of [-1,1]){
        block(0xad4b2b,.39*sign,y,r+.03,.21,.72,.08)
        for(const h of [-.22,.22])block(0x743d2c,.39*sign,y+h,r+.08,.22,.049,.049)
      }
    }
  }
  s.add(cube,0x553320,0,.82,1.792,1.15,1.74,.13)
  for(let i=-2;i<=2;i++)s.add(cube,i%2?0x99623b:0x86522e,i*.172,.81,1.884,.161,1.53,.06)
  for(const y of [.34,1.19])s.add(cube,0x393236,-.1,y,1.92,.75,.076,.045)
  s.add(rock,0xe3a74c,.31,.81,1.96,.062,.062,.058)
  s.add(cube,0xbfa580,0,.064,2,1.3,.145,.53)
  for(const [x,z] of [[-1,1.58],[-1.4,1.24],[-1.48,1.82]]){
    s.add(foliage,0xe6c697,x,.34,z,.32,.44,.3)
    s.add(pole,0x8d613b,x,.664,z,.18,.09,.18)
    s.add(pole,0xe3bc80,x,.736,z,.26,.11,.25)
  }
  s.add(moulding,0x4a2c24,0,4.71,0,1.78,.19,1.78)
  for(let j=0;j<11;j++){
    const r=1.96*Math.pow(.84,j)
    s.add(roofCourse,[0x94402c,0xa94a2d,0xbb5332,0x9f432a][j%4],0,4.86+j*.16,0,r,.23,r)
  }
  s.add(fir,0x743027,0,6.716,0,.326,.45,.326)
  s.add(pole,0x613a29,0,6.96,0,.105,.65,.105)
  s.add(rock,0xe1a74a,0,7.22,0,.14,.17,.14)
  s.add(pole,0x613720,0,4.96,1.91,.49,1.16,.49,0,0,Math.PI/2)
  s.finish(mill)
  const wheel=new T.Group(),sails=new Scenery()
  wheel.name='sails'
  // Keep even the outer corner of a turning sail above the entrance.
  wheel.position.set(0,4.96,2.39)
  wheel.scale.setScalar(.854)
  for(let i=0;i<4;i++){
    const a=i*tau/4
    const spar=(c:number,u:number,r:number,z:number,w:number,h:number,d:number)=>
      sails.add(cube,c,u*Math.cos(a)-r*Math.sin(a),r*Math.cos(a)+u*Math.sin(a),z,w,h,d,0,a)
    spar(0x754022,0,1.82,0,.155,3.68,.15)
    spar(0x926344,.88,2.32,0,.05,2.63,.06)
    for(let j=0;j<8;j++){
      const r=1.01+j*.37
      spar(0x915733,.454,r,0,1.04,.058,.084)
      if(j>0&&j<7){
        spar(j%2?0xffedbf:0xf6dfaf,.452,r+.185,.047,.76,.361,.039)
        spar(0xfff5d2,.782,r+.185,.07,.059,.36,.031)
        if(j===6||j===1)spar(0xa14332,.452,r+.18,.072,.761,.092,.015)
      }
    }
    for(const r of [.44,1.035,3.555])spar(0x4b352a,0,r,0,.18,.086,.183)
  }
  sails.add(pole,0x522c1d,0,0,0,.82,.47,.82,0,0,Math.PI/2)
  sails.add(pole,0xc27b37,0,0,.258,.63,.06,.63,0,0,Math.PI/2)
  sails.add(rock,0x383538,0,0,.329,.145,.145,.11)
  sails.finish(wheel)
  mill.add(wheel)
  mill.rotation.y=.35
  return mill
}
