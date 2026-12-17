import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {groundWear} from './manor-ground.ts'
import {createManor} from './manor-sim.ts'

function walk(guard=false){
  const ground=groundWear(()=>26)
  const p=createManor().people.find(p=>(p.job==='guard')===guard)!
  p.order='fields'
  p.z=0
  for(let i=0;i<=30;i++){
    p.x=i%2?-1:1
    ground.wear([p],i*.5)
  }
  return ground
}

function peak(ground:ReturnType<typeof groundWear>){
  const bytes=ground.texture.image.data
  let max=0
  for(let i=0;i<bytes.length;i+=4)max=Math.max(max,bytes[i])
  return max
}

test('routine patrols leave lighter tracks than busy working routes and disused tracks fade',()=>{
  const patrol=walk(true)
  const strength=peak(patrol)
  ok(strength>0 && strength<peak(walk()))
  patrol.wear([],180)
  ok(peak(patrol)<strength)
})

test('foot traffic survives saving, and only active foundations erase it',()=>{
  const ground=walk()
  const saved=ground.pack()
  const resumed=groundWear(()=>26)
  resumed.restore(saved,420)
  equal(resumed.pack(),saved)
  const cottage={...createManor().buildings.find(b=>b.kind==='cottage')!,x:0,z:0,progress:0}
  resumed.sites([cottage],[])
  equal(resumed.pack(),saved)
  cottage.progress=.1
  resumed.sites([cottage],[])
  equal(peak(resumed),0)
})

test('shelter, walls and discontinuous movement cannot draw shortcuts',()=>{
  const ground=groundWear(()=>26)
  const p=createManor().people[0]
  p.x=0;p.z=0
  ground.wear([p],0)
  p.x=10
  ground.wear([p],1)
  p.x=11;p.onWall=true
  ground.wear([p],2)
  p.x=12;p.onWall=false;p.sheltered=true
  ground.wear([p],3)
  equal(peak(ground),0)
})

test('cached shade follows the current trees even when their count stays the same',()=>{
  const g=groundWear(()=>26)
  const bytes=g.texture.image.data
  const width=g.texture.image.width
  const centre=(width*width/2+width/2)*4+1
  g.sites([],[[0,0]])
  const shade=bytes[centre]
  ok(shade>0)
  g.sites([],[[0,0]])
  equal(bytes[centre],shade)
  g.sites([],[[10,0]])
  equal(bytes[centre],0)
  equal(bytes[centre+80*4],shade)
})

test('moving across a protected foundation does not upload unchanged traffic',()=>{
  const g=groundWear(()=>26)
  const manor=createManor()
  const house=manor.buildings.find(b=>b.kind==='cottage')!
  const p=manor.people[0]
  g.sites([house],[])
  const version=g.texture.version
  p.x=house.x;p.z=house.z
  g.wear([p],0)
  p.x+=.1
  g.wear([p],.3)
  equal(g.texture.version,version)
})

test('tracks on the outskirts survive saves, and old tracks remain centred',()=>{
  const g=groundWear(()=>1000)
  const p=createManor().people[0]
  p.x=-45;p.z=46
  g.wear([p],0)
  p.x+=1
  g.wear([p],1)
  ok(peak(g)>0)
  const copy=groundWear(()=>1000)
  copy.restore(g.pack(),10)
  equal(copy.pack(),g.pack())
  const zeroes=(n:number)=>'\x00\xff'.repeat(Math.floor(n/255))+String.fromCharCode(0,n%255)
  const centre=256*512+256
  const legacy=btoa(zeroes(centre)+'A'+zeroes(512*512-centre-1))
  const resumed=groundWear(()=>1000)
  resumed.restore(legacy,10)
  const {data,width}=resumed.texture.image
  equal(data[(width*width/2+width/2)*4],65)
})
