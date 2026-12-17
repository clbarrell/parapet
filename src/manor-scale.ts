// Ratios relative to the source meshes. Shared architecture also serves
// other game modes, so keep the Manor art direction here.
export const personScale=.88
export const cottageScale=1.30
export const serviceScale=1.12
export function buildingScale(kind:string){
  switch(kind){
    case 'cottage':return cottageScale
    case 'hall':return 1.24
    case 'keep':return 1.55
    case 'store':case 'market':case 'wood':case 'mill':case 'range':case 'stable':return serviceScale
    default:return 1
  }
}
