import * as T from 'three'

type Vertex = [x:number,y:number,z:number,light:number]

// Small directional colour changes baked into the clay and slate keep the
// overlap visible from a distance, even on the unlit face of the roof.
function facets() {
  const positions:number[] = [], shades:number[] = []
  function panel(a:Vertex,b:Vertex,c:Vertex,d:Vertex) {
    for (const [x,y,z,value] of [a,b,c,a,c,d]) {
      positions.push(x,y,z)
      shades.push(value,value,value)
    }
  }
  function finish(){
    const shape=new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    shape.setAttribute('color',new T.Float32BufferAttribute(shades,3))
    shape.computeVertexNormals()
    shape.userData.architectureShared=true
    return shape
  }
  return {panel,finish}
}

// Local +Z points down the slope. The back and underside sit entirely
// inside the decking. The nose overlaps the next course and catches light.
function cutTile(){
  const {panel,finish}=facets()
  const a:Vertex=[-.5,0,-.5,.62], b:Vertex=[.5,0,-.5,.66]
  const c:Vertex=[.5,.51,.36,1.12], d:Vertex=[-.5,.51,.36,1.08]
  const e:Vertex=[-.48,.45,.5,1.28], f:Vertex=[.48,.45,.5,1.26]
  const g:Vertex=[-.48,-.36,.5,.44], h:Vertex=[.48,-.36,.5,.44]
  panel(a,d,c,b)
  panel(d,e,f,c)
  panel(e,g,h,f)
  panel(a,[-.5,-.35,-.5,.53],g,e)
  panel(b,f,h,[.5,-.35,-.5,.53])
  return finish()
}

// A four-sided swept roof, laid in narrowing courses with tucked corners.
// All four faces and their dark undersides share one instanced mesh.
function bellCast(){
  const {panel,finish}=facets()
  const courses=[0,.065,.148,.24,.338,.44,.55,.664,.78,.90,1]
  const width=(y:number)=>.47*Math.pow(1-y,1.57)+.028
  for(let side=0;side<4;side++){
    const c=Math.cos(side*Math.PI/2),s=Math.sin(side*Math.PI/2)
    const at=(u:number,y:number,r:number,l:number):Vertex=>[r*(u*c+s),y,r*(c-u*s),l]
    for(let i=1;i<courses.length;i++){
      const y=courses[i-1],top=courses[i],r=width(y),end=width(top)-.013
      const n=Math.ceil(r*17)
      panel(at(-1,y,r,.5),at(-1,y,r-.018,.35),at(1,y,r-.018,.35),at(1,y,r,.5))
      for(let j=0;j<n;j++){
        const u=-1+2*j/n,v=-1+2*(j+1)/n
        const l=(j===0||j===n-1)?1.16:.94+.12*Math.sin(3+side*2+i*19+j*73)
        panel(at(u,y,r,l*1.1),at(v,y,r,l*1.1),at(v,top,end,l*.7),at(u,top,end,l*.7))
      }
    }
  }
  return finish()
}

export const tile=cutTile()
export const spire=bellCast()
export const ceramic=new T.MeshStandardMaterial({vertexColors:true,roughness:.88})
