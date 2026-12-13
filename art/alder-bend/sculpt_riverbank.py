"""Blender masters for the cut bank, landmark alder and old road."""
from pathlib import Path
import math
import random
import runpy
import sys
import bpy
from mathutils import Vector

OUT=Path(__file__).resolve().parent
kit=runpy.run_path(str(OUT/"sculpt_settlement.py"))
model,layer,mesh,beam,bulb,facepoly=(kit[n] for n in ("model","layer","mesh","beam","bulb","facepoly"))
sin,cos,pi=math.sin,math.cos,math.pi
CELLS={"LimestoneShelf":(0,0,0),"BendAlder":(4,3,0),"Scree":(4,-2,0),"Waystone":(7,-2,0)}

def limestone():
    model("LimestoneShelf")
    rand=random.Random(199)
    # Cross-sections run upstream to downstream. The faults offset all beds at
    # two promontories, with fresh pale fracture planes above the tidal stain.
    profiles=[
        ("Wet toe",(-29,-21,-12,-5.2,2.2,8.4,15,21,27,34),
         [(-1.48,-7.48),(-4.70,-7.24),(-4.82,-6.44),(-4.40,-5.88),(-3.96,-5.69),(-3.81,-5.26),(-3.23,-4.70),(-1.20,-4.94)],
         ["474c40","465952","4f665c","666e55","777963","8a8a72","9b967e","646759"]),
        ("Bedded face",(-29,-23,-16.9,-10.4,-5.2,.8,8.4,13,19.7,26,34),
         [(-.3,-5.96),(-3.96,-5.89),(-3.74,-5.05),(-3.51,-4.47),(-3.06,-4.36),(-2.91,-3.82),(-2.55,-3.08),(-.04,-2.82)],
         ["65665d","858372","98927e","938f7b","b0a892","a09a86","bdb49a","78796a"]),
        ("Upper shelf",(-29,-25,-18.2,-11.7,-5.2,-.5,4.3,8.4,12.9,18.9,24.7,29.6,34),
         [(.51,-3.95),(-2.91,-3.96),(-2.61,-3.21),(-2.30,-2.52),(-1.99,-2.44),(-1.81,-1.78),(-1.72,-1.31),(-1.33,-.78),(-.65,-.43),(.38,-.13)],
         ["78796a","9b937e","b2a890","a59d88","8e8b76","c2b69c","bbb299","c6bca3","a7a382","8c8d73"])
    ]
    for stage,joints,section,palette in profiles:
        layer(stage)
        n=len(section)
        for i,(start,end) in enumerate(zip(joints,joints[1:])):
            offset=rand.uniform(-.45,.28)
            dip=rand.uniform(-.48,.20)
            swing=rand.uniform(-.64,.64)
            slices=[]
            for s in [0,.11,.32,.57,.80,.94,1]:
                z=start+(end-start)*s
                taper=min(1,(z+29)/3,(34-z)/4)
                nose=max(0,1-abs(z-8.4)/2.8)+.83*max(0,1-abs(z+5.2)/2.4)
                rim=[]
                for j,(x,y) in enumerate(section):
                    reach=max(0,-x)/4.8
                    # Break joints lean through the strata. Chamfered joint
                    # shoulders continue underneath the next slab.
                    fault=.46*sin(y*.64+i*.82)+.26*x
                    rock=x + taper*((offset+.27*sin(2.6*z+i))*reach - nose*reach*.68)
                    joint=max(0,1-s/.26,1-(1-s)/.26)**2
                    rock+=reach*((1-taper)*1.72 + (1.78+.53*sin(j*1.72+i))*joint)
                    height=y+dip+.48*sin(z*.53+i*.17)*reach+nose*.56*reach+swing*(s-.5)*reach
                    rim.append((rock,height,z+fault+(.42 if s==1 else -.20 if s==0 else 0)))
                slices.append(rim)
            points=[p for rim in slices for p in rim]
            faces=[tuple(range(n))]
            colors=[palette[1]]
            for s in range(len(slices)-1):
                for j in range(n):
                    k=(j+1)%n
                    a,b=s*n+j,s*n+k
                    shade=palette[j]
                    if rand.random()<.27 and 1<j<n-2:
                        shade=palette[j+1]
                    if s in (0,5) and j in (2,4,5) and (i+j+s)%3==1:
                        shade="737564" if stage=="Wet toe" else "928b79"
                    faces.append((a,b,b+n,a+n))
                    colors.append(shade)
            faces.append(tuple(range(len(points)-n,len(points))))
            mesh(points,faces,colors+[palette[1]])
    layer("Fault blocks")
    # Angled wedges interrupt the bedding at the bends. Adjacent blocks carry
    # different fracture planes so the rock breaks across the bedding.
    def fault_block(z,span,reach,top,tilt):
        rings=[]
        profile=[
            (-7.09,reach+.10,1.02),(-6.29,reach+.04,1.06),
            (-5.58,reach-.15,1.01),(-5.03,reach-.26,.94),
            (-3.88,reach-.60,.87),(-2.57,reach-1.08,.79),
            (top-.84,reach-2.46,.63),(top,reach-2.98,.43),
        ]
        outline=[(.99,-.27),(.92,.08),(.77,.47),(.43,.63),(.14,.46),(.11,-.34),(.48,-.55),(.81,-.54)]
        for j,(y,nose,width) in enumerate(profile):
            rise=(y+7.1)/7.1
            ring=[]
            for k,(out,u) in enumerate(outline):
                rock=-.22-nose*out + .08*cos(k*1.8+j*1.4)
                fore=z+span*u*width+rise*tilt
                height=y+span*u*.16+rand.uniform(-.15,.12)
                ring.append((rock,height,fore))
            rings.append(ring)
        n=len(outline)
        points=[p for ring in rings for p in ring]
        shades=[
            ("465a4c","465a4c","414e48"),("4f6251","536451","49594d"),
            ("817e61","686d53","626955"),("a29a80","8e8974","777a67"),
            ("bcb29b","a69f8e","8a897b"),("c4b99f","bab19b","98948a"),
            ("cfc5aa","beb69e","a4a08c"),
        ]
        faces=[tuple(range(n))]
        paint=[shades[0][0]]
        for j in range(len(rings)-1):
            for k in range(n):
                a,b=j*n+k,j*n+(k+1)%n
                facet=(0,1,2,2,2,2,1,0)[k]
                faces.append((a,b,b+n,a+n))
                paint.append(shades[j][facet])
        faces.append(tuple(range(len(points)-n,len(points))))
        mesh(points,faces,paint+["b8b395"])

    for z,span,reach,top,tilt in [
        (-23.4,3.0,3.93,-1.74,-.85),(-15.9,2.95,4.32,-.61,.49),
        (-7.26,3.7,5.35,-.12,-.34),(-4.25,2.55,4.30,-1.02,-.95),
        (1.95,3.2,4.22,-1.52,.78),(7.24,3.1,4.52,-.92,.81),
        (10.03,4.5,5.58,-.07,1.21),(13.2,2.48,4.45,-1.62,-.24),
        (19.70,3.3,4.42,-1.10,-.35),(24.26,3.34,5.07,-.36,1.09),
        (27.8,2.5,4.09,-1.62,.46),(31.1,1.85,3.85,-1.73,.26),
    ]:
        fault_block(z,span,reach,top,tilt)

    layer("Shelf turf")
    for z,x,y,span in [(-24.6,-.82,-.33,1.55),(-19.5,-1.16,-.83,1.22),(-13,-.79,-.45,1.42),
                       (-7.59,-.74,-.44,1.96),(-4.15,-.58,-.31,1.49),(2.7,-.91,-.48,2.03),
                       (5.95,-.70,-.38,1.8),(10.81,-.99,-.39,1.25),(14.5,-.82,-.34,1.92),
                       (19.55,-.7,-.43,1.79),(23.58,-.63,-.40,1.42),(29.55,-.88,-.48,1.24)]:
        bulb(x,y,z,.61,.13,span,"899054",round((z+30)*17),7)
        bulb(x+.17,y+.04,z+span*.38,.41,.10,span*.57,"a1a363",round((z+30)*31),6)
        for i in range(6):
            dx=rand.uniform(-.31,.29)
            dz=rand.uniform(-span*.59,span*.66)
            lean=rand.uniform(-.14,.08)
            height=rand.uniform(.12,.27)
            mesh([(x+dx-.042,y+.07,z+dz),(x+dx+.052,y+.07,z+dz),
                  (x+dx+lean,y+height,z+dz+.10)],[(0,1,2)],rand.choice(["939a54","a5a759","b2af70"]))

def bend_alder():
    model("BendAlder")
    rand=random.Random(3784)
    wood=["5b4331","72513a","8c6649","674b38","7c5a42","533c30","79634a"]

    def branch(points,sides=7):
        rims=[]
        for i,(x,y,z,r) in enumerate(points):
            tangent=(Vector(points[min(i+1,len(points)-1)][:3])-Vector(points[max(0,i-1)][:3])).normalized()
            baseline=Vector((0,0,1) if abs(tangent.z)<.93 else (0,1,0))
            right=tangent.cross(baseline).normalized()
            across=tangent.cross(right)
            rims.append([Vector((x,y,z)) + (right*cos(t)+across*sin(t))*r*rand.uniform(.84,1.14)
                         for j in range(sides) for t in [j*2*pi/sides+.13*i]])
        faces=[tuple(range(sides))]
        pigment=[wood[3]]
        for i in range(len(rims)-1):
            for j in range(sides):
                a,b=i*sides+j,i*sides+(j+1)%sides
                faces.append((a,b,b+sides,a+sides))
                pigment.append(wood[j%len(wood)])
        faces.append(tuple(range((len(rims)-1)*sides,len(rims)*sides)))
        mesh([p for rim in rims for p in rim],faces,pigment+[wood[2]])

    layer("Roots and fork")
    branch([(0,-.21,0,.67),(-.27,.63,-.03,.56),(-.62,1.43,.03,.45),(-.98,2.35,.23,.32),
            (-1.57,3.44,.19,.22),(-1.94,4.55,.06,.14),(-2.21,5.64,.46,.07)])
    branch([(-.43,.69,.13,.38),(-.89,1.59,.76,.33),(-1.64,2.53,1.27,.28),
            (-2.76,3.25,1.68,.19),(-3.33,4.38,1.53,.10),(-3.65,4.84,1.36,.045)])
    for x,y,z,r in [(1.1,-.14,.56,.20),(.70,-.32,-1.33,.22),(-1.58,-.55,.91,.16),
                    (-1.54,-.54,-.84,.14),(.95,-.24,1.01,.15),(-.28,-.14,1.66,.13)]:
        branch([(-.31,.51,.04,.27),(x*.59,.16,z*.65,r),(x,y,z,.026)],5)
    twigs=[
        ((-1.03,2.32,.19),(-1.35,3.37,-.64),(-1.96,4.63,-1.44),(-2.53,5.48,-1.96)),
        ((-1.5,3.28,.19),(-.99,4.10,.24),(-.83,4.87,.91),(-.9,5.78,.98)),
        ((-1.86,4.37,.08),(-2.62,4.79,-.23),(-3.18,5.76,-.39),(-3.34,6.18,-.69)),
        ((-1.82,2.68,1.37),(-2.03,3.79,1.78),(-2.20,4.36,2.62),(-2.69,4.63,3.12)),
        ((-2.80,3.38,1.61),(-3.56,3.77,.92),(-4.39,4.24,.66),(-4.85,4.62,.29)),
        ((-2.04,4.85,.25),(-1.92,5.62,-.59),(-1.62,6.02,-1.32),(-1.34,6.38,-1.69)),
        ((-.91,2.18,-.08),(-.98,2.68,-1.04),(-1.50,3.78,-1.61),(-1.61,4.18,-2.12)),
        ((-1.04,2.12,.54),(-1.90,2.52,.44),(-2.68,2.97,-.28),(-3.07,3.18,-.92)),
    ]
    layer("Branchwood")
    for a,b,c,d in twigs:
        branch([(*a,.19),(*b,.135),(*c,.067),(*d,.018)],6)
        branch([(*b,.076),(*Vector(b).lerp(Vector(c),.61),.045),(c[0]+.34,c[1]-.36,c[2]+.48,.014)],5)
    layer("Leaf sprays")
    foliage=["557044","688144","778a4b","86984e","929e50","a5ab58","b4b561","7c8d47"]
    crowns=[(*(b+.25 if j==1 else b for j,b in enumerate(ends[-1])),1)
            for ends in twigs]
    crowns.extend([(-2.14,6.28,.39,1.20),(-3.65,5.20,1.24,.96),(-4.06,4.72,1.85,.73),(-2.03,4.5,.08,.72)])
    for i,(x,y,z,s) in enumerate(crowns):
        for j in range(9):
            angle=j*2.39996+i*.63
            r=0 if j==0 else rand.uniform(.39,1.14)*s
            height=rand.uniform(-.38,.35)*s
            w=rand.uniform(.40,.74)*s
            tone=rand.randrange(1,5)+int(height>0)
            bulb(x+r*cos(angle),y+height,z+r*sin(angle),w,w*rand.uniform(.57,.81),w*rand.uniform(.78,1.10),
                 foliage[tone],i*31+j+133,6)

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

def export_edits():
    scene=bpy.context.scene
    positions={obj:obj.location.copy() for name in CELLS for obj in scene.collection.children[name].objects}
    try:
        for name,cell in CELLS.items():
            for obj in scene.collection.children[name].objects:
                obj.location-=Vector(cell)
        export()
    finally:
        for obj,position in positions.items():
            obj.location=position

def build():
    import bmesh
    scene=bpy.data.scenes.new("Alder Bend | Limestone shelves and alder")
    bpy.context.window.scene=scene
    scene.unit_settings.system='METRIC'
    material=bpy.data.materials.new("Riverbank pigments")
    material.use_nodes=True
    p=material.node_tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value=.94
    nodes=material.node_tree.nodes
    paint=nodes.new("ShaderNodeVertexColor");paint.layer_name="Pigment"
    material.node_tree.links.new(paint.outputs["Color"],p.inputs["Base Color"])
    limestone();bend_alder();scree();waystone()
    for (name,stage),(vs,fs,cs) in kit["pieces"].items():
        key=name+"__"+stage
        assert vs and len(fs)==len(cs), key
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
                v.view_distance=42;v.view_location=(0,2,-2.3)
                v.view_rotation=Vector((10,6,-4)).to_track_quat('-Z','Y')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"riverbank.blend"),compress=True)

if __name__=="__main__":
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    if args==["--save-workspace"]:
        editor()
    elif args==["--export-edits"]:
        export_edits()
    elif not args:
        print(build())
