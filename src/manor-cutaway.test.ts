import {test} from 'node:test'
import {equal,ok} from 'node:assert/strict'
import {obscures} from './manor-cutaway.ts'
import {entrance} from './manor-paths.ts'

test('tree cutaway follows camera bearing, slope and plot dimensions',()=>{
  const lot={x:0,z:0,y:0,size:{x:2,z:1}}
  const tree={x:0,z:5,y:0,scale:1,broadleaf:false}
  ok(obscures(tree,lot,0,1,.88))
  equal(obscures(tree,lot,0,-1,.88),false)
  equal(obscures(tree,lot,1,0,.88),false)
  equal(obscures({...tree,z:10},lot,0,1,.88),false)
  ok(obscures({...tree,z:10,y:5},lot,0,1,.88))
  equal(obscures({...tree,x:3},lot,0,1,.88),false)
  ok(obscures({...tree,z:-1},lot,0,1,.88))
})

test('placement indicators use the path exit on each rotated frontage',()=>{
  for(const kind of ['watch','farm','dock','mill','cottage','market'] as const){
    const plot={x:0,z:0,kind}
    let [a,b]=entrance(plot,4)!
    for(let turns=1;turns<=4;turns++){
      const [c,d]=entrance({...plot,turns},4)!
      ok(Math.hypot(d.x-c.x-(b.z-a.z),d.z-c.z+(b.x-a.x))<1e-6)
      a=c;b=d
    }
  }
})
