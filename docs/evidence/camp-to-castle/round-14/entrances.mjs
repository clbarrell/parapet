import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const root=resolve(process.argv[2])
globalThis.matchMedia=()=>({matches:true})
const source=file=>import(pathToFileURL(resolve(root,'src',file)).href)
const {createCamp}=await source('camp-site.ts')
const {timberPlans}=await source('camp-timber.ts')

function daylight(plan, repaint=false) {
  const camp=createCamp(false)
  assert.equal(camp.buyPlan(plan),undefined)
  assert.ok(camp.order('Maud',{x:-13,z:-9}))
  camp.update(15)
  if (repaint) {
    const roof=camp.group.children.find(node=>node.userData.target?.id==='common')
    let painted=0
    roof.traverse(node=>{
      if (!node.isMesh || !node.material?.color) return
      node.material=node.material.clone()
      node.material.color.setHex(0xa1857b)
      painted++
    })
    assert.ok(painted)
  }
  const bounds=timberPlans[plan]
  const inside=p=>p.x>=bounds.left && p.x<=bounds.right && p.z>=bounds.back && p.z<=bounds.front
  const trace={plan,entrance:{x:bounds.entryX,z:bounds.front},nights:[]}
  for(let night=1;night<=8;night++) {
    if(night>1) assert.ok(camp.nextWatch())
    assert.ok(camp.beginWatch())
    const info={night,target:camp.raid.target?.id??null,contact:null,lowRailCrossing:null}
    let previous
    for(let tick=0;tick<3000&&camp.raid.phase!=='finished';tick++) {
      camp.update(.05)
      info.contact??=camp.raid.contact?.id??null
      info.lowRailCrossing??=camp.raid.fenceCrossed??null
      if(night!==8||camp.raid.phase!=='approach') continue
      const lead=camp.group.getObjectByName('Three dawn raiders')?.children[0]
      if(!lead?.visible) continue
      const {x,z}=lead.position
      if(previous&&!inside(previous)&&inside({x,z})&&!trace.entry) {
        const fraction=(bounds.front-previous.z)/(z-previous.z)
        const atFront=previous.z>=bounds.front
        const crossedX=atFront?previous.x+(x-previous.x)*fraction:x
        trace.entry={seconds:+((tick+1)*.05).toFixed(2),x:+crossedX.toFixed(2),z:+(atFront?bounds.front:z).toFixed(2),
          usedOpening:atFront&&Math.abs(crossedX-bounds.entryX)<1.12}
      }
      previous={x,z}
    }
    assert.equal(camp.raid.phase,'finished')
    info.result=camp.raid.result
    trace.nights.push(info)
  }
  return trace
}

const track=daylight('track'),wide=daylight('meadow')
assert.deepEqual(daylight('track'),track)
assert.deepEqual(daylight('track',true),track)
assert.ok(track.entry&&wide.entry)
console.log(JSON.stringify({track,wide,repeat:'identical',repaint:'identical'},null,2))
if(process.argv.includes('--require-opening')){
  for(const trial of [track,wide]){
    assert.ok(trial.entry.usedOpening,JSON.stringify(trial.entry))
    assert.ok(trial.nights.every(n=>!n.lowRailCrossing&&!n.contact))
  }
}
