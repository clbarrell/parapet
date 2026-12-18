import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import {recordClip,models} from './manor-workshop-clip.ts'
import type {BuildingKind} from './manor-sim.ts'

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
    const clip=recordClip(model.id as BuildingKind,'isolated')
    deepEqual(clip.sim.buildings.map(b=>b.kind),[model.id])
  }
})
