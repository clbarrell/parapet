import * as T from 'three'
import {jobProp} from './village-props.ts'
import {flowerBed} from './village-garden.ts'

type Target={name:string,model:T.Group}
type Task={target:Target,action:string,reply:string}
type Job={title:string,description:string,pay:number,tasks:Task[],step:number,wins:number}

export function villageJobs(scene:T.Scene,height:(x:number,z:number)=>number,people:Target[]){
  const objects:Target[]=[]
  function place(name:string,model:T.Group,x:number,z:number){
    model.position.set(x,height(x,z),z)
    model.traverse(part=>part.castShadow=false)
    scene.add(model)
    const target={name,model}
    objects.push(target)
    return target
  }
  const bucket=place('Bucket',jobProp('bucket'),2.7,14)
  const barrel=place('Rain barrel',jobProp('barrel'),2.65,7.7)
  const garden=flowerBed()
  const bed=place('Flowers',garden.model,-2.65,3.5)
  const sheaves=[14,10,6].map(z=>place('Wheat',jobProp('wheat'),-11,z))
  const logs=place('Firewood',jobProp('logs'),-17,-7)
  function visit(name:string,action:string,line:string):Task{
    return {target:people.find(p=>p.name===name)!,action:action+' '+name,reply:name+' — “'+line+'”'}
  }
  const jobs:Job[]=[
    {title:'Village post',description:'Deliver three letters to your neighbours.',pay:3,tasks:[
      visit('Wren','Give letter to','A race on the green! I’ll fetch my speedy boots.'),
      visit('Alys','Give letter to','My sister is coming home! We’ll need another chair for supper.'),
      visit('Maud','Give letter to','An invitation to the feast! Save me a slice of apple pie.'),
    ]},
    {title:'Gardener',description:'Fill a bucket and make the flowers bloom.',pay:3,tasks:[
      {target:bucket,action:'Pick up the bucket',reply:'There’s rainwater in the barrel by the cottages.'},
      {target:barrel,action:'Fill the bucket',reply:'A full bucket! The flowers are across the lane.'},
      {target:bed,action:'Water the flowers',reply:'Look at those blossoms!'},
    ]},
    {title:'Farmhand',description:'Gather wheat in the fields for Bram.',pay:4,tasks:[
      ...sheaves.map((target,i)=>({target,action:'Gather wheat',reply:'Wheat gathered · '+(i+1)+' of 3'})),
      visit('Bram','Give wheat to','Just enough for a batch of bread. The first loaf is yours!'),
    ]},
    {title:'Woodcutter',description:'Split logs at the timber yard and bring firewood to Maud.',pay:5,tasks:[
      {target:logs,action:'Split the logs',reply:'Crack! The logs split in two.'},
      {target:logs,action:'Bundle the firewood',reply:'The hall needs firewood for tonight’s feast.'},
      visit('Maud','Give firewood to','Now we can light the oven. I hope you like pie!'),
    ]},
  ].map(job=>({...job,step:0,wins:0}))
  let current=jobs[0]
  let gold=0
  function sync(){
    const [,gardener,farmer,woodcutter]=jobs
    bucket.model.visible=gardener.step===0
    garden.bloom(gardener.step===gardener.tasks.length)
    sheaves.forEach(({model},i)=>model.visible=i>=farmer.step)
    logs.model.visible=woodcutter.step<2
    logs.model.scale.y=woodcutter.step===1?.55:1
  }
  sync()
  return {
    jobs,objects,
    get current(){return current},
    get gold(){return gold},
    get task(){return current.tasks[current.step]},
    select(job:Job){
      current=job
      if(!this.task)current.step=0
      sync()
    },
    work(){
      const task=this.task
      if(!task)return
      current.step++
      if(!this.task){
        gold+=current.pay
        current.wins++
      }
      sync()
      return task.reply
    },
  }
}
