import * as T from 'three'

// Use the same simulation clock for the estate, even while seeking in the
// workshop. Wind and smoke never advance behind a pause or a still frame.
export function breeze(time:{value:number}){
  const calm=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const fields=new Map<T.Group,{material:T.Material,reapers:T.Vector2[]}>()
  const cloth=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide,flatShading:true})
  const wheels=new Set<T.Object3D>(),boats=new Set<T.Object3D>(),fires=new Set<T.Object3D>()
  function wind(surface:T.Material,code:string,reapers?:T.Vector2[]){
    surface.onBeforeCompile=shader=>{
      shader.uniforms.breeze=time
      // Both sides of a leaf collect skylight. Keep the up-facing normals
      // even for triangles facing away from the camera.
      if(reapers){
        shader.fragmentShader=shader.fragmentShader.replace(
          '#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal*=faceDirection;')
        shader.uniforms.reapers={value:reapers}
        shader.vertexShader='uniform vec2 reapers[4];\n'+shader.vertexShader
      }

      shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 origin=(modelMatrix*instanceMatrix[3]).xz;
        ${code}
      `)
    }
    surface.customProgramCacheKey=()=>code
  }
  // Four working positions per field. Bend the stalks near each farmer
  // without rebuilding the instanced crop or changing the harvest itself.
  function crops(){
    const surface=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide,vertexColors:true})
    const reapers=Array.from({length:4},()=>new T.Vector2(1000,1000))
    surface.userData.reapers=reapers
    wind(surface,`
      float phase=dot(origin,vec2(2.3,.89))-breeze*2.1;
      float gust=sin(phase)*.106+.054*sin(phase*1.78-breeze*.98)+.064;
      transformed.x+=position.y*position.y*gust;
      transformed.z+=.047*position.y*position.y*sin(phase-.76);
      float dist=1.;
      vec2 away=vec2(0.);
      for(int i=0;i<4;i++){
        vec2 delta=origin-reapers[i];
        float d=dot(delta,delta);
        if(d<dist){dist=d;away=delta;}
      }
      float touch=1.-smoothstep(.029,.79,dist);
      transformed.y*=1.-.80*touch;
      vec3 offset=vec3(away.x,0.,away.y)*mat3(modelMatrix*instanceMatrix);
      transformed.xz+=touch*position.y*offset.xz;
    `,reapers)
    return surface
  }
  const ripple=`
    float wave=breeze*4.8-dot(origin,vec2(.92,.36))-position.x*7.;
    transformed.z+=position.x*(.114*sin(wave)+.066*sin(1.68*wave-.67*position.y));
    transformed.y+=position.x*(.064*sin(.76*wave)+.028*sin(wave*2.2));
  `
  const standard=cloth.clone()
  standard.vertexColors=true
  wind(standard,ripple)
  wind(cloth,ripple)
  function register(model:T.Group){
    if(model.userData.crop){
      const material=model.userData.crop.material as T.Material
      fields.set(model,{material,reapers:material.userData.reapers})
    }
    model.traverse(child=>{
      if(child.name==='sails')wheels.add(child)
      if(child.name==='skiff')boats.add(child)
      if(child.name==='Hearth')fires.add(child)
      if(!(child instanceof T.InstancedMesh))return
      if(child.geometry.userData.flag){
        // Wall batches own their materials. House flags used the same
        // material as other details, so give those their own cloth.
        if(child.geometry.userData.architectureShared)child.material=cloth
        else if(child.geometry.userData.standard)child.material=standard
        else wind(child.material,ripple)
      }
      if(child.name==='Flue'){
        const flues:T.Object3D[]=model.userData.flues??=[]
        flues.push(child)
        child.onBeforeRender=(_renderer,_scene,_camera,_geometry,material)=>{
          if(material instanceof T.ShaderMaterial)material.uniforms.clock.value=time.value/4.6
        }
      }
    })
  }
  function unregister(model:T.Group){
    // Keep the material that owns the uniforms. A site or the workshop
    // can temporarily replace the visible material with a clone.
    fields.get(model)?.material.dispose()
    fields.delete(model)
    model.traverse(child=>{wheels.delete(child);boats.delete(child);fires.delete(child)})
  }
  function update(seconds:number,people?:readonly {x:number,z:number,job:string}[]){
    if(people)for(const [field,{reapers}] of fields){
      let n=0
      for(const p of people){
        if(p.job!=='farm'||Math.abs(field.position.x-p.x)>5||Math.abs(field.position.z-p.z)>5)continue
        reapers[n++].set(p.x,p.z)
        if(n===reapers.length)break
      }
      while(n<reapers.length)reapers[n++].set(1000,1000)
    }
    const t=time.value=calm?0:seconds
    for(const wheel of wheels)wheel.rotation.z=.46-t*.48-.16*Math.sin(t*.67)
    for(const fire of fires){
      fire.scale.y=.96+Math.sin(t*9)*.142+Math.cos(t*13.5)*.102
      fire.rotation.z=.122*Math.sin(t*11)-.071
      fire.rotation.y=.295*Math.sin(t*4.93)
    }
    for(const boat of boats){
      boat.position.y=-.32+.038*Math.sin(t*1.49)
      boat.rotation.z=.051*Math.sin(t*1.49+.73)
      boat.rotation.x=.027*Math.cos(t*1.08)
      boat.rotation.y=.038*Math.sin(t*.91)
    }
  }
  return {register,unregister,crops,update}
}
