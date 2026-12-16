// Project along the camera's horizontal bearing, in world units. Panning and
// zooming an orthographic camera don't change which trees overlap a plot.
type Position={x:number;y:number;z:number}
type Tree=Position & {scale:number;broadleaf:boolean}
type Lot=Position & {size:{x:number;z:number}}

export function obscures(tree:Tree,lot:Lot,sin:number,cos:number,slope:number){
  const dx=tree.x-lot.x,dz=tree.z-lot.z
  const {x,z}=lot.size
  if(Math.abs(dx)<x+1.2 && Math.abs(dz)<z+1.2)return true // preview clearing
  const forward=dx*sin+dz*cos
  if(forward<=0)return false
  const across=Math.abs(dx*cos-dz*sin)
  const radius=tree.scale*(tree.broadleaf?1.35:.88)
  if(across>x*Math.abs(cos)+z*Math.abs(sin)+radius)return false
  const nearEdge=x*Math.abs(sin)+z*Math.abs(cos)
  const top=tree.y-lot.y+tree.scale*(tree.broadleaf?4.1:4.6)
  return top>(forward-nearEdge)*slope
}
