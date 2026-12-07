"""Blender masters for the cut bank and the old road at Alder Bend."""
from pathlib import Path
import math
import runpy
import sys
import bpy
from mathutils import Vector

OUT=Path(__file__).resolve().parent
kit=runpy.run_path(str(OUT/"sculpt_settlement.py"))
model,layer,mesh,beam,bulb,facepoly=(kit[n] for n in ("model","layer","mesh","beam","bulb","facepoly"))
sin,cos,pi=math.sin,math.cos,math.pi
CELLS={"Strata":(-3.0,1.1,0),"Scree":(.5,1.1,0),"Waystone":(3.1,1.1,0)}

def strata():
    model("Strata")
    # The layers break at two diagonal joints. Carved profiles stay legible from the far bank.
    for i,(cz,span,cx,h,skew) in enumerate([(-.91,1.30,.06,1.22,-.14),(.19,1.22,-.08,1.72,.12),(1.03,1.03,.08,1.46,-.12)]):
        rings=[]
        palette=["707675","838785","99998d","878a81","a8a494","b2ac97","a8a790"]
        outline=[(-.46,-.50),(-.55,-.38),(-.54,-.14),(-.61,.10),(-.54,.37),(-.31,.52),
                 (.18,.45),(.47,.31),(.54,-.22),(.26,-.49)]
        for j,(t,offset) in enumerate([(0,.08),(.16,.00),(.28,-.05),(.34,.04),(.61,-.10),(.67,.01),(.90,-.035),(1,.075)]):
            ring=[]
            for k,(u,v) in enumerate(outline):
                x=cx+u+offset*(1-abs(u))+.028*sin(3*k+i)
                z=cz+v*span+skew*(t-.48)+.051*sin(2*k+i)
                y=t*h+.065*v+.027*cos(k+i+.45*j)
                ring.append((x,y,z))
            rings.append(ring)
        pts=[v for loop in rings for v in loop];n=len(outline)
        faces=[];colors=[]
        for j in range(len(rings)-1):
            for k in range(n):
                a=j*n+k;b=j*n+(k+1)%n
                faces.append((a,b,b+n,a+n))
                colors.append(palette[j] if k!=2 else ["777c7a","8c8b80","99988d","82857f","aaa696","b0ad99","aba58c"][j])
        faces.extend([tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))])
        mesh(pts,faces,colors+["747972","ada68b"])
        # Pale mineral inclusion on one face, rather than banding the entire cliff.
        if i==1:
            for k in range(2):
                mesh([(-.693,.81,.03+k*.32),(-.695,.835,.03+k*.32),(-.684,.91,.30+k*.30),(-.683,.895,.30+k*.30)],[(0,1,2,3)],"b8b3a8")
    layer("Sill")
    for i,(x,y,z,w,h,d) in enumerate([(-.28,.29,-1.15,.47,.21,.38),(-.34,.24,.84,.38,.19,.46),(-.38,.15,.36,.29,.15,.24)]):
        bulb(x,y,z,w,h,d,["90938a","96998f","8b8e87"][i],531+i,6)
    layer("Lichen")
    for i,(x,y,z) in enumerate([(-.08,1.726,.16),(-.02,1.425,.98),(-.03,1.23,-.96)]):
        bulb(x,y-.018,z,.235,.034,.21,["969b74","8d9273","939371"][i],482+i,6)

def scree():
    model("Scree")
    stones=[(-.56,.21,.26,.54,.25,.42),(.18,.17,-.34,.43,.21,.36),(.83,.12,.30,.33,.15,.25),
            (-.20,.07,.71,.19,.10,.20),(.06,.08,.29,.25,.11,.18),(-.71,.08,-.37,.32,.09,.17),
            (.62,.05,-.66,.18,.07,.19),(.96,.04,-.07,.12,.065,.13)]
    for i,(x,y,z,rx,ry,rz) in enumerate(stones):
        bulb(x,y,z,rx,ry,rz,["818782","8b9186","a19e8c","7b837f","9b9e91","8c8e81","9b9581","a7a68e"][i],490+i,7)

def waystone():
    model("Waystone")
    contour=[(-.24,.02),(.23,.02),(.22,.57),(.16,.74),(.013,.80),(-.13,.75),(-.235,.59)]
    facepoly(contour,-.125,.25,"aa9f82")
    facepoly([(-.16,.18),(.15,.17),(.159,.54),(.08,.64),(-.04,.69),(-.16,.60)],.129,.014,"b7ae90")
    # A cut alder sprig on an old boundary stone. It is a landmark, not a navigation arrow.
    for sign in [-1,1]:
        facepoly([(0,.30),(.015*sign,.43),(.132*sign,.54),(.125*sign,.426),(.043*sign,.365)],.145,.006,"807650")
    facepoly([(-.022,.39),(-.046,.52),(0,.60),(.04,.54),(.02,.42)],.148,.008,"898058")
    for i,(x,z,s) in enumerate([(-.24,.01,.16),(.21,-.05,.13),(.09,.23,.10)]):
        bulb(x,.054,z,s,.064,s*.60,["948e76","a29c84","969678"][i],623+i,6)

def export():
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(OUT/"riverbank.glb"),use_active_scene=True,export_format='GLB',
                              export_normals=True,export_texcoords=False,export_animations=False,export_yup=True)

def build():
    import bmesh
    scene=bpy.data.scenes.new("Alder Bend | Cut bank and old road")
    bpy.context.window.scene=scene
    scene.unit_settings.system='METRIC'
    material=bpy.data.materials.new("Weathered river sandstone")
    material.use_nodes=True
    p=material.node_tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value=.94
    nodes=material.node_tree.nodes
    paint=nodes.new("ShaderNodeVertexColor");paint.layer_name="Pigment"
    material.node_tree.links.new(paint.outputs["Color"],p.inputs["Base Color"])
    strata();scree();waystone()
    for (name,stage),(vs,fs,cs) in kit["pieces"].items():
        key=name+"__"+stage
        geo=bpy.data.meshes.new(key);geo.from_pydata(vs,[],fs);geo.update()
        geo.materials.append(material)
        paint=geo.color_attributes.new(name="Pigment",type='BYTE_COLOR',domain='CORNER')
        rgba=[]
        for swatch,poly in zip(cs,geo.polygons):
            rgb=[int(swatch[i:i+2],16)/255 for i in (0,2,4)]
            rgba.extend((rgb+[1])*poly.loop_total)
        paint.data.foreach_set("color_srgb",rgba);geo.color_attributes.active_color=paint
        bm=bmesh.new();bm.from_mesh(geo);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(geo);bm.free()
        col=scene.collection.children.get(name)
        if col is None:
            col=bpy.data.collections.new(name);scene.collection.children.link(col)
        col.objects.link(bpy.data.objects.new(key,geo))
    export()
    for name,position in CELLS.items():
        for obj in scene.collection.children[name].objects: obj.location=position
    bpy.data.libraries.write(str(OUT/"riverbank.blend"),{scene},fake_user=True,compress=True)
    return {"assets":list(CELLS),"bytes":(OUT/"riverbank.glb").stat().st_size}

def editor():
    kit["configure_editor"]()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active.region_3d
                v.view_distance=11;v.view_location=(0,1,.5)
                v.view_rotation=Vector((7,9,-5)).to_track_quat('-Z','Y')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"riverbank.blend"),compress=True)

if __name__=="__main__":
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    if args==["--save-workspace"]:
        editor()
    elif not args:
        print(build())
