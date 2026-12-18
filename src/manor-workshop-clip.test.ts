import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {recordClip,models,fps,type WorkshopModel} from './manor-workshop-clip.ts'

for(const env of ['isolated','village','castle'])for(const id of ['range','yard'] as const){
  test(`workshop replays ${id} through contact and departure in ${env}`,()=>{
    const clip=recordClip(id,env)
    const {sim,poses,target}=clip
    equal(target.kind,id)
    equal(sim.buildings.length===1,env==='isolated')
    equal(sim.buildings.some(b=>b.kind==='keep'),env==='castle')
    const trainee=sim.people.find(p=>p.specialty===(id==='range'?'archer':'arms'))!
    ok(trainee && !trainee.trainingNow)
    const at=(time:number)=>{
      clip.seek(time)
      const p=sim.people.find(p=>p.id===trainee.id)!
      return {x:p.x,z:p.z,aim:p.aim,training:p.trainingNow,motion:clip.motion(p.id)}
    }
    const strike=at(poses[3].time)
    ok(strike.training && strike.aim && strike.motion)
    equal(strike.motion.start,poses[1].time)
    ok(strike.aim.z<strike.z)
    equal(strike.motion.moving,false)
    const departure=at(poses.at(-1)!.time)
    ok(!departure.training && departure.z>strike.z)
    deepEqual(at(poses[3].time),strike)
    deepEqual(at(0).motion?.stride,0)
  })
}
test('each catalogue entry isolates the selected building',()=>{
  for(const model of models){
    const clip=recordClip(model.id as WorkshopModel,'isolated')
    deepEqual(clip.sim.buildings.map(b=>b.kind),[model.id==='townhouse'?'cottage':model.id==='scout'?'stable':model.id==='assault'||model.id==='melee'?'wall':model.id])
  }
})

for(const env of ['isolated','village','castle']){
  test(`stable workshop follows one horse from approach through a mounted turn in ${env}`,()=>{
    const clip=recordClip('stable',env)
    const {sim,poses,traineeId}=clip
    deepEqual(poses.map(p=>p.name),['Approach','Stirrup','Mount','Saddle','Trot','Turn'])
    const horse=sim.horses.find(h=>h.riderId===traineeId)
    ok(traineeId && horse)
    const at=(name:string)=>{
      clip.seek(poses.find(p=>p.name===name)!.time)
      const rider=sim.people.find(p=>p.id===traineeId)!
      const reserved=sim.horses.filter(h=>h.riderId===traineeId)
      deepEqual(reserved.map(h=>h.id),[horse.id])
      return {x:rider.x,z:rider.z,mounted:rider.mounted,progress:rider.mountProgress,motion:clip.motion(rider.id)!}
    }
    const approach=at('Approach')
    equal(approach.mounted,false)
    equal(approach.progress,undefined)
    const stirrup=at('Stirrup')
    ok(Math.hypot(approach.x-stirrup.x,approach.z-stirrup.z)>.1)
    const mount=at('Mount')
    ok(mount.progress!==undefined && mount.progress>0 && mount.progress<1)
    const saddle=at('Saddle')
    ok(saddle.mounted && saddle.progress===undefined)
    const trot=at('Trot'),turn=at('Turn')
    ok(trot.mounted && trot.motion.moving && turn.mounted && turn.motion.moving)
    ok(trot.motion.stride>saddle.motion.stride && turn.motion.stride>trot.motion.stride)
    ok(Math.cos(turn.motion.yaw-trot.motion.yaw)<.99)
    deepEqual(at('Mount'),mount)
    deepEqual(at('Approach'),approach)
    deepEqual(at('Turn'),turn)
  })
}

for(const env of ['isolated','village','castle']){
  test(`scout replay keeps a single borrowed horse until dismount in ${env}`,()=>{
    const clip=recordClip('scout',env)
    const {sim,target,traineeId,route,poses}=clip
    equal(target.kind,'stable')
    deepEqual(poses.map(p=>p.name),['Approach','Mount','Ride','Camp','Return','Dismount','Finish'])
    const at=(name:string)=>{
      clip.seek(poses.find(p=>p.name===name)!.time)
      const rider=sim.people.find(p=>p.id===traineeId)!
      const horse=sim.horses.find(h=>h.riderId===rider.id)
      return {x:rider.x,z:rider.z,stage:rider.scoutStage,progress:rider.mountProgress,
        mounted:rider.mounted,motion:clip.motion(rider.id)!,horse:horse?.id,camp:sim.camp}
    }
    const approach=at('Approach')
    ok(approach.horse && !approach.mounted && !approach.camp)
    const mount=at('Mount')
    equal(mount.stage,'mount')
    ok(mount.progress!==undefined && mount.progress>0 && mount.progress<1)
    const out=at('Ride')
    clip.seek(poses.find(p=>p.name==='Camp')!.time-1/fps)
    equal(sim.camp,undefined)
    const discovery=at('Camp'),back=at('Return')
    ok(discovery.mounted && discovery.camp)
    equal(Math.hypot(discovery.x-discovery.camp.x,discovery.z-discovery.camp.z),4)
    equal(discovery.motion.moving,false)
    equal(out.stage,'outbound')
    equal(back.stage,'return')
    ok(out.mounted && out.motion.moving && back.mounted && back.motion.moving)
    ok(!out.camp && back.camp)
    const camp=back.camp
    equal(Math.min(...route.map(p=>Math.hypot(p.x-camp.x,p.z-camp.z))),4)
    const dismount=at('Dismount')
    equal(dismount.stage,'dismount')
    ok(dismount.progress!==undefined && dismount.progress>0 && dismount.progress<1)
    for(const beat of [mount,out,discovery,back,dismount])equal(beat.horse,approach.horse)
    const finish=at('Finish')
    ok(!finish.horse && !finish.mounted && !finish.stage)
    deepEqual(at('Ride'),out)
    deepEqual(at('Approach'),approach)
    deepEqual(at('Dismount'),dismount)
  })
}

test('gate assault rewinds all five raiders to the actual impact frame',()=>{
  const clip=recordClip('assault','village')
  const {sim,poses}=clip
  const at=(name:string)=>{
    clip.seek(poses.find(p=>p.name===name)!.time)
    equal(sim.enemies.length,5)
    return sim.enemies.map(e=>({x:e.x,z:e.z,motion:clip.motion(e.id),struckAt:e.struckAt}))
  }
  const approach=at('Approach')
  ok(approach.every(p=>p.motion?.moving))
  const impact=at('Impact')
  ok(impact.some(p=>p.struckAt!==undefined&&Math.abs(p.struckAt-sim.time)<1/fps))
  at('Diversion')
  ok(sim.enemies.some(e=>e.diverted))
  deepEqual(at('Impact'),impact)
  deepEqual(at('Approach'),approach)
})

test('skirmish rewinds the three pairs from regroup to a real sword hit',()=>{
  const clip=recordClip('melee','isolated')
  const {sim,poses}=clip
  const at=(name:string)=>{
    clip.seek(poses.find(p=>p.name===name)!.time)
    return [...sim.people,...sim.enemies].map(p=>({id:p.id,x:p.x,z:p.z,hp:p.hp,motion:clip.motion(p.id)}))
  }
  const approach=at('Approach')
  equal(sim.phase,'raid')
  equal(sim.people.length,3)
  equal(sim.enemies.length,3)
  ok(approach.every(p=>p.motion?.moving))
  const windup=at('Wind-up')
  const strike=at('Strike')
  ok(sim.people.some(p=>p.fighting&&p.struckAt!==undefined&&Math.abs(p.struckAt-sim.time)<.001&&p.facing===clip.motion(p.id)?.yaw))
  ok(strike.slice(3).some((e,i)=>e.hp<windup[i+3].hp))
  at('Exchange')
  ok(sim.enemies.some(e=>e.struckAt!==undefined&&Math.abs(e.struckAt-sim.time)<1/fps))
  ok(sim.people.some(p=>p.hp<100))
  at('Regroup')
  equal(sim.enemies.length,0)
  equal(sim.phase,'peace')
  ok(sim.people.every(p=>!p.meleeId&&p.facing===undefined))
  deepEqual(at('Strike'),strike)
  equal(sim.phase,'raid')
  deepEqual(at('Approach'),approach)
})
