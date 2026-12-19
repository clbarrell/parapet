import {test} from 'node:test'
import {deepEqual,equal,ok} from 'node:assert/strict'
import * as T from 'three'
import {breeze} from './manor-breeze.ts'
import {field,fishingDock,mill} from './manor-industries.ts'
import {finishBuilding,weatherBuilding} from './manor-miniature.ts'
import {buildingScale} from './manor-scale.ts'
import {flightArrow} from './manor-archery.ts'
import {gatehouse,merchantWagon,raiderCamp,updateGatehouse} from './manor-world.ts'
import {building,marketSquare} from './architecture.ts'

test('a baked lot retains its original bounds, finite colours and per-lot damage state',()=>{
  for(const model of [building('hall',true),building('cottage',false),marketSquare([{x:2,z:2}],()=>0,false),fishingDock(),mill()]){
    model.position.set(10,1,-7)
    model.rotation.y=-.63
    model.scale.set(1.24,1.12,.98)
    model.updateMatrixWorld()
    const before=new T.Box3().setFromObject(model,true)
    finishBuilding(model)
    const shell=model.userData.shell as T.Mesh
    const {position,color,normal}=shell.geometry.attributes
    const after=new T.Box3().setFromObject(model,true)
    // Instanced bounds enclose transformed boxes. The baked buffer fits the
    // underlying vertices more tightly but must stay inside those boxes.
    ok(before.expandByScalar(.0001).containsBox(after))
    ok(position.count>0&&normal.count===color.count&&color.count===position.count)
    for(const a of [position,normal,color])ok(a.array.every(Number.isFinite))
    const pristine=color.array.slice()
    weatherBuilding(model,20)
    ok(color.array.some((n,i)=>n<pristine[i]))
    weatherBuilding(model,13)
    weatherBuilding(model,100)
    deepEqual(color.array,pristine)
  }
})

test('sail tips clear a pedestrian and dock movement rewinds without changing the deck',()=>{
  const clock={value:0},wind=breeze(clock)
  const tower=mill(),dock=fishingDock()
  for(const m of [tower,dock]){
    finishBuilding(m)
    wind.register(m)
  }
  const wheel=tower.getObjectByName('sails')!,boat=dock.getObjectByName('skiff')!
  const still=()=>[wheel.rotation.z,boat.position.y,boat.rotation.x,boat.rotation.z]
  wind.update(4.25)
  const reference=still()
  for(let j=0;j<90;j++){
    wind.update(j*.1)
    tower.updateMatrixWorld()
    // Check each spar. The rotating bounding box around all four sails
    // sweeps out a much larger circle than any individual plank.
    const m=new T.Matrix4(),box=new T.Box3()
    wheel.traverse(part=>{
      if(!(part instanceof T.InstancedMesh))return
      part.geometry.computeBoundingBox()
      for(let i=0;i<part.count;i++){
        part.getMatrixAt(i,m)
        box.copy(part.geometry.boundingBox!).applyMatrix4(m.premultiply(part.matrixWorld))
        ok(box.min.y*buildingScale('mill')>1.62)
      }
    })
    ok(boat.position.y<-.25&&boat.position.y>-.39)
    equal(dock.userData.shell.position.y,0)
  }
  wind.update(4.25)
  deepEqual(still(),reference)
  wind.unregister(tower)
  wind.unregister(dock)
  wind.update(15)
  deepEqual(still(),reference)
})

test('wind and moving props survive the static pass, including broken crops and a packed camp',()=>{
  const wind=breeze({value:0})
  const plot=field(true,9,wind.crops())
  finishBuilding(plot)
  const stalks=plot.userData.crop
  ok(stalks.parent===plot&&stalks.count>450)
  weatherBuilding(plot,10)
  ok(stalks.scale.y<.5)
  weatherBuilding(plot,100)
  equal(stalks.scale.y,1)
  const camp=raiderCamp(27,-21,()=>.7,3)
  wind.register(camp)
  wind.update(0)
  const flames=camp.getObjectByName('Hearth')!
  const h=flames.scale.y
  wind.update(1.7)
  ok(flames.scale.y!==h)
  ok(camp.userData.shell.geometry.attributes.color.array.every(Number.isFinite))
  const wagon=merchantWagon()
  wagon.travel(20,0)
  wagon.travel(9,3)
  wagon.updateMatrixWorld()
  wagon.traverse(part=>ok(part.matrixWorld.elements.every(Number.isFinite)))
  const arrow=flightArrow()
  arrow.computeBoundingBox()
  equal(arrow.boundingBox!.max.y,0)
  equal(arrow.boundingBox!.min.y,-1)
})

test('the portcullis pauses mid-drop, reverses slowly and breaks clear during an attack',()=>{
  const gate=gatehouse()
  finishBuilding(gate)
  const {grille,debris}=gate.userData.gateWorks
  updateGatehouse(gate,100,false,0)
  updateGatehouse(gate,100,true,.27)
  ok(grille.visible&&grille.position.y>.7&&grille.position.y<1.6)
  const y=grille.position.y
  equal(updateGatehouse(gate,100,true,.27),false)
  equal(grille.position.y,y)
  updateGatehouse(gate,100,false,.54)
  ok(grille.position.y>y&&grille.visible)
  updateGatehouse(gate,0,true,.55)
  ok(!grille.visible&&debris.visible)
})

test('a removed field stops receiving harvesters and only releases its own crop material',()=>{
  const wind=breeze({value:0}),material=wind.crops(),ghost=material.clone()
  const lot=field(true,1,material)
  wind.register(lot)
  wind.update(1,[{x:1,z:2,job:'farm'}])
  const first=material.userData.reapers[0]
  deepEqual(first.toArray(),[1,2])
  let released=0
  material.addEventListener('dispose',()=>released++)
  ghost.addEventListener('dispose',()=>released+=2)
  lot.userData.crop.material=ghost
  wind.unregister(lot)
  wind.update(2,[{x:3,z:2,job:'farm'}])
  deepEqual(first.toArray(),[1,2])
  equal(released,1)
})
