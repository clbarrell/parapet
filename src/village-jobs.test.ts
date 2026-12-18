import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {villageJobs} from './village-jobs.ts'

function start(){
  return villageJobs(new T.Scene(),()=>0,['Wren','Alys','Maud','Bram'].map(name=>({name,model:new T.Group()})))
}

test('each full shift pays once and can be replayed',()=>{
  const game=start()
  let total=0
  for(const job of game.jobs){
    for(let i=1;i<=2;i++){
      game.select(job)
      for(const task of job.tasks){
        assert.equal(game.task,task)
        assert.equal(game.gold,total)
        assert.equal(game.work(),task.reply)
      }
      total+=job.pay
      assert.equal(game.work(),undefined)
      assert.equal(game.gold,total)
      assert.equal(job.wins,i)
    }
  }
})

test('changing jobs preserves collected items until replay',()=>{
  const game=start()
  const [,garden,farm]=game.jobs
  game.select(garden)
  const bucket=game.task.target.model
  game.work()
  game.select(farm)
  const wheat=game.task.target.model
  game.work()
  game.select(garden)
  assert.equal(game.task.target.name,'Rain barrel')
  assert.equal(bucket.visible,false)
  assert.equal(wheat.visible,false)
  game.work()
  game.work()
  game.select(garden)
  assert.equal(bucket.visible,true)
  assert.equal(wheat.visible,false)
})
