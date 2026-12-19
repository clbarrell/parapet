import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {Mesh,Vector3} from 'three'
import {resident} from './architecture.ts'
import {createActivity} from './manor-activity.ts'
import {foldLegs,placeBoots,strideDrop} from './manor-stride.ts'
import {townDrill} from './manor-drill.ts'
import {personScale} from './manor-scale.ts'

test('walking soles follow the hill in both directions and across it, then clear their tilt on flat decks',()=>{
  const model=resident('Civilian',2,true,true)
  const {legs}=model.userData
  model.scale.setScalar(personScale)
  const ground=(x:number,z:number)=>3+.18*x-.22*z
  for(const yaw of [0,.94,-2.1,Math.PI]){
    model.rotation.y=yaw
    for(let i=0;i<24;i++){
      const phase=Math.PI*i/12,drop=strideDrop(.52*Math.sin(phase))
      model.position.set(4,ground(4,9)+drop*personScale,9)
      placeBoots(legs,phase,true,drop,false,model,ground)
      model.updateMatrixWorld()
      const planted=legs[Math.cos(phase)>0?0:1].userData.boot
      for(const x of [-.075,.075])for(const z of [-.072,.144]){
        const sole=new Vector3(x,-.082,z).applyMatrix4(planted.matrixWorld)
        ok(Math.abs(sole.y-ground(sole.x,sole.z))<.003)
      }
    }
  }
  placeBoots(legs,0,false,0,false,model,()=>{throw Error('idle should not probe')})
  for(const leg of legs)equal(leg.userData.boot.rotation.z,0)
  placeBoots(legs,1,true,strideDrop(.52*Math.sin(1)),false,model)
  for(const leg of legs)equal(leg.userData.boot.rotation.z,0)
})

test('boots stay planted through each stance and return from the saddle without retaining a tilt',()=>{
  const model=resident('Civilian',4,true,true)
  const {legs}=model.userData
  foldLegs(legs,.59,1)
  const at=new Vector3()
  for(let i=0;i<48;i++){
    const phase=Math.PI*i/24
    const drop=strideDrop(Math.sin(phase)*.52)
    model.position.y=drop
    placeBoots(legs,phase,true,drop)
    for(let j=0;j<2;j++){
      const leg=legs[j]
      leg.userData.boot.getWorldPosition(at)
      const lift=Math.max(0,(j?1:-1)*Math.cos(phase))
      ok(Math.abs(at.y-.084-.135*lift*lift)<.001)
      equal(leg.position.x,leg.userData.hipX)
      equal(leg.scale.y,1)
      equal(leg.userData.boot.rotation.z,0)
    }
  }
  model.position.y=0
  legs[0].rotation.x=-.25
  legs[1].rotation.x=.23
  placeBoots(legs,0,false,0,true)
  for(const leg of legs)ok(Math.abs(leg.userData.boot.getWorldPosition(at).y-.084)<.001)
})

test('a worker reaches for a tool, cradles a delivery and sets it down without moving their feet',()=>{
  const model=resident('Civilian',3,true,true,false,{job:'farm'})
  const {legs,grip}=model.userData
  const {sim}=townDrill()
  const worker=sim.people.find(p=>p.job==='farm')!
  const update=createActivity(model)
  worker.activity='working'
  update(worker,false,0)
  const tool=grip.children[0]
  ok(tool instanceof Mesh && tool.visible)
  const handle=new Vector3()
  grip.getWorldPosition(handle)
  update(worker,false,.43)
  ok(handle.distanceTo(grip.getWorldPosition(new Vector3()))>.05)
  worker.activity='loading'
  worker.pickup='food'
  worker.wait=.58
  update(worker,false,.6)
  equal(tool.parent,model)
  const start=tool.position.clone()
  worker.activity='carrying'
  worker.cargoKind='food'
  update(worker,true,1)
  ok(tool.visible && tool.position.y>start.y+.12)
  ok(Math.abs(tool.position.x)<.04)
  worker.activity='unloading'
  worker.wait=.1
  update(worker,false,2)
  equal(tool.visible,false)
  for(const leg of legs)equal(leg.rotation.x,0)
})
