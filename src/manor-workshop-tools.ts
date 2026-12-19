import {ridingDefaults} from './manor-rider.ts'
import * as T from 'three'
import {bowDefaults,bowFields} from './manor-archery.ts'
import {swordDefaults,swordFields} from './manor-sword.ts'
import type {WorkshopModel} from './manor-workshop-clip.ts'

type Field={key:string,label:string,group:string,min:number,max:number,step:number,initial:number}
const field=(key:string,label:string,group:string,min:number,max:number,initial=0,step=.01):Field=>
  ({key,label,group,min,max,initial,step})

export function createTools(id:WorkshopModel){
  const ridingStudy=id==='stable'||id==='scout'
  const training=id==='range'||id==='yard'
  const fields:Field[]=[
    ...id==='range'?[...bowFields,
      field('arc','Arc height','Flight',0,.6,.09),
      field('flight','Travel time (s)','Flight',.1,.35,.24),
      field('aimX','Aim across','Flight',-1,1),
      field('aimY','Aim height','Flight',-1,1)
    ]:id==='yard'?swordFields:[],
    ...ridingStudy?[
      field('seat','Seat height','Rider',-.15,.15,ridingDefaults.seat),
      field('lean','Forward lean','Rider',0,.35,ridingDefaults.lean),
      field('splay','Leg angle','Rider',.35,.9,ridingDefaults.splay),
      field('strideAngle','Stride angle','Trot',.2,.8,ridingDefaults.strideAngle),
      field('rise','Posting height','Trot',0,.16,ridingDefaults.rise)
    ]:[],
    ...training?[
      field('size','Trainee scale','Stance',.75,1.25,1),
      field('offset','Side step','Stance',-.7,.7),
      field('distance','Step back','Stance',-.4,.75),
      field('sole','Foot height','Stance',-.15,.3,0,.005)
    ]:[],
    field('width','Width','Building',.6,1.5,1),
    field('height','Height','Building',.6,1.5,1),
    field('depth','Depth','Building',.6,1.5,1),
    field('lift','Elevation','Building',-.5,1),
    field('warmth','Warmth','Surface',-.6,.6),
    field('brightness','Brightness','Surface',.5,1.5,1)
  ]
  const defaults=Object.fromEntries(fields.map(f=>[f.key,f.initial]))
  const values:Record<string,number>={...defaults}
  const flags:Record<string,boolean>=Object.fromEntries([
    ...training?['Joints','Weapon path','Contact','Foot placement']:[],
    ...ridingStudy?['Joints','Riding line']:[],
    'Plot boundary','Model bounds'
  ].map(k=>[k,false]))
  const riding={...ridingDefaults},bow={...bowDefaults},sword={...swordDefaults}
  let readings:Record<string,string>={}
  function apply(next:Record<string,number>){
    Object.assign(values,next)
    for(const k of Object.keys(riding) as (keyof typeof riding)[])riding[k]=values[k]??ridingDefaults[k]
    for(const k of Object.keys(bow) as (keyof typeof bow)[])bow[k]=values[k]??bowDefaults[k]
    for(const k of Object.keys(sword) as (keyof typeof sword)[])sword[k]=values[k]??swordDefaults[k]
  }
  function changed(){
    return Object.fromEntries(Object.entries(values).filter(([key,value])=>value!==defaults[key]))
  }
  function validate(key:string,value:number){
    const f=fields.find(field=>field.key===key)
    if(!f||!Number.isFinite(value)||value<f.min||value>f.max)throw Error('Invalid setting for '+key)
    return value
  }
  return {
    fields,values,flags,bow,sword,riding,changed,
    set(key:string,value:number){apply({[key]:validate(key,value)})},
    reset(){apply(defaults)},
    export(){return JSON.stringify({version:1,model:id,values},null,2)},
    import(text:string){
      const data=JSON.parse(text)
      if(data?.version!==1||data.model!==id||!data.values||typeof data.values!=='object'||Array.isArray(data.values))
        throw Error('Choose a version 1 preset for '+id)
      const next={...defaults}
      for(const [key,value] of Object.entries(data.values))next[key]=validate(key,value as number)
      apply(next)
    },
    toggle(key:string){if(Object.hasOwn(flags,key))flags[key]=!flags[key]},
    readouts:()=>readings,
    report(next:Record<string,string>){readings=next}
  }
}
export type WorkshopTools=ReturnType<typeof createTools>

// Clone the selected model's materials once. Other buildings share the originals.
export function modelTuner(model:T.Group,x:number,z:number){
  const base=model.position.clone(),size=model.scale.clone()
  const surfaces=new Map<T.Material,T.Material>()
  function copy(m:T.Material){
    if(!surfaces.has(m)){
      const clone=m.clone()
      clone.onBeforeCompile=m.onBeforeCompile
      clone.customProgramCacheKey=m.customProgramCacheKey
      surfaces.set(m,clone)
    }
    return surfaces.get(m)!
  }
  model.traverse(m=>{
    if(m instanceof T.Mesh)m.material=Array.isArray(m.material)?m.material.map(copy):copy(m.material)
  })
  const tint=new T.Color()
  return ({width,height,depth,lift,warmth,brightness}:Record<string,number>)=>{
    model.scale.set(size.x*width,size.y*height,size.z*depth)
    // Palisade meshes are authored in world coordinates.
    model.position.set(x+(base.x-x)*width,base.y+lift,z+(base.z-z)*depth)
    tint.setRGB(1+warmth*.55,1,1-warmth*.65).multiplyScalar(brightness)
    for(const [source,dest] of surfaces){
      if('color' in source && source.color instanceof T.Color && 'color' in dest && dest.color instanceof T.Color)
        dest.color.copy(source.color).multiply(tint)
    }
    model.updateMatrixWorld()
  }
}
