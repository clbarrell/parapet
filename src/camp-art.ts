import * as T from 'three'

export type CampArt = ReadonlyMap<string, T.Group>

export function readCampArt(scene:T.Group, standalone?:string):CampArt {
  scene.traverse(object=>{
    if (!(object instanceof T.Mesh)) return
    object.castShadow = object.receiveShadow = true
    object.geometry.userData.architectureShared = true
  })
  const art = new Map<string,T.Group>()
  if (standalone) {
    const bounds = new T.Box3().setFromObject(scene)
    const size = bounds.getSize(new T.Vector3())
    if (!bounds.isEmpty() && Math.abs(bounds.min.y)<=.08 && size.x<=4.6 && size.z<=5.7 && size.y>=3 && size.y<=3.8)
      art.set(standalone,scene)
    return art
  }
  for (const part of [...scene.children]) {
    const separator = part.name.indexOf('__')
    if (separator<1) continue
    const key = part.name.slice(0,separator)
    let model = art.get(key)
    if (!model) { model = new T.Group(); model.name=key; art.set(key,model) }
    model.add(part)
  }
  return art
}

export async function loadCampArt(apply:(art:CampArt)=>void) {
  const [{GLTFLoader},{MeshoptDecoder}] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js'),
  ])
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const files = [
    {url:new URL('../art/alder-bend/settlement.glb',import.meta.url), key:undefined},
    {url:new URL('../art/rough-hall/rough-hall.glb',import.meta.url), key:'Rough'},
    {url:new URL('../art/alder-bend/figures.glb',import.meta.url), key:undefined},
    {url:new URL('../art/alder-bend/riverbank.glb',import.meta.url), key:undefined},
  ]
  const results = await Promise.allSettled(files.map(async ({url,key})=>{
    const {scene} = await loader.loadAsync(url.href)
    const art = readCampArt(scene,key)
    if (!art.size) throw new Error(`No usable models in ${url.pathname}`)
    apply(art)
  }))
  for (const [i,result] of results.entries()) {
    if (result.status==='rejected') console.warn(`Bramblewick is using fallback art for ${files[i].url.pathname}.`,result.reason)
  }
}

export function replaceCampArt(model:T.Group, asset:T.Group, keep:readonly T.Object3D[] = []) {
  model.clear().add(asset.clone(),...keep)
}
