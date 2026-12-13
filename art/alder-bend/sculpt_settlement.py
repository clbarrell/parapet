"""Build the editable Alder Bend miniature library in Blender. Coordinates below use game Y-up."""
import bpy
import math
import random
from collections import defaultdict
from mathutils import Vector
from pathlib import Path
import sys

OUT = Path(__file__).resolve().parent
rng = random.Random(4839)
pieces = defaultdict(lambda: [[], [], []])
asset = stage = ""
V = Vector
pi, sin, cos = math.pi, math.sin, math.cos
stone = ["b6a087", "c5ac90", "c9b69a", "bca890"]
limestone = ["dbc5a4", "e2cbae", "d7bda1", "cfb69a"]
oak = ["80604a", "87684e", "916f51", "7c5b43"]
light_oak = ["af8b60", "aa8158", "a27b54"]
clay = ["a9553c", "b26041", "b66b49", "ba6946", "a95f44"]
slate = ["486277", "557387", "4c697e", "5a788d", "527087"]
cedar = ["977750", "a78559", "9e7954", "967453"]
green = ["59744a", "65804e", "849455", "738948"]
plaster, trim, umber, brass, indigo = "e2cdac", "684e3b", "473d33", "dbb366", "395d74"

def model(name):
    global asset
    asset = name
    layer("Foot")

def layer(name):
    global stage
    stage = name

def mesh(vertices, faces, colors):
    vs, fs, cs = pieces[(asset, stage)]
    offset = len(vs)
    vs.extend((x, -z, y) for x, y, z in vertices)
    fs.extend([tuple(offset + i for i in face) for face in faces])
    cs.extend([colors] * len(faces) if isinstance(colors, str) else colors)

def rings(loops, color, lid=None):
    n = len(loops[0])
    faces, colors = [tuple(range(n))], [lid or color]
    for k in range(len(loops)-1):
        for i in range(n):
            j=(i+1)%n
            faces.append((k*n+i,(k+1)*n+i,(k+1)*n+j,k*n+j))
            colors.append(color)
    faces.append(tuple(reversed(range((len(loops)-1)*n,len(loops)*n))))
    mesh([p for ring in loops for p in ring],faces,colors+[lid or color])

def box(x,y,z,w,h,d,color,yaw=0,edge=.035):
    """Shallow chamfers catch daylight along blocks and cut timber."""
    a,b=w/2,d/2
    e=min(edge,a*.35,b*.35,h*.22)
    def rim(yy,scale):
        u,v=a-scale,b-scale
        pts=[(u,-v+e),(u,v-e),(u-e,v),(-u+e,v),(-u,v-e),(-u,-v+e),(-u+e,-v),(u-e,-v)]
        return [(x+px*cos(yaw)+pz*sin(yaw),yy,z-px*sin(yaw)+pz*cos(yaw)) for px,pz in pts]
    rings([rim(y-h/2,e*.48),rim(y-h/2+e,0),rim(y+h/2-e,0),rim(y+h/2,e*.48)],color)

def beam(a,b,width,depth,col,rounds=0):
    a,b=V(a),V(b)
    line=(b-a).normalized()
    helper=V((0,0,1)) if abs(line.z)<.94 else V((0,1,0))
    u=line.cross(helper).normalized()
    v=line.cross(u)
    if rounds:
        pts=[(width*.5*cos(2*pi*i/rounds),depth*.5*sin(2*pi*i/rounds)) for i in range(rounds)]
    else:
        w,d=width/2,depth/2
        e=min(w,d)*.23
        pts=[(w,d-e),(w-e,d),(-w+e,d),(-w,d-e),(-w,-d+e),(-w+e,-d),(w-e,-d),(w,-d+e)]
    a_ring=[a+u*x+v*y for x,y in pts]; b_ring=[b+u*x+v*y for x,y in pts]
    n=len(pts)
    mesh(a_ring+b_ring,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],col)

def lathe(x,z,profile,color,n=10,phase=0):
    rings([[(x+r*cos(2*pi*i/n+phase),y,z+r*sin(2*pi*i/n+phase)) for i in range(n)] for y,r in profile],color)

def facepoly(points,z,depth,col):
    n=len(points)
    vs=[(x,y,z+shift) for shift in (0,depth) for x,y in points]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    mesh(vs,fs,col)

def stonework(x,z,w,d,base,height,rows,palette=stone):
    box(x,base+height/2,z,w-.08,height-.025,d-.08,palette[0])
    step=height/rows
    for row in range(rows):
        for side in [-1,1]:
            for cross,span in [(False,w),(True,d-.31)]:
                count=max(2,round(span/.68))
                cuts=[0]+[(i+rng.uniform(-.21,.21)+(.22 if row%2 else -.16))*span/count for i in range(1,count)]+[span]
                for l,r in zip(cuts,cuts[1:]):
                    center=(l+r-span)/2
                    xx=x+(side*(w-.16)/2 if cross else center)
                    zz=z+(center if cross else side*(d-.16)/2)
                    box(xx,base+(row+.5)*step,zz,.18 if cross else r-l-.011,step-.012,r-l-.011 if cross else .18,rng.choice(palette),edge=.027)

def door(x,z,bottom,w,h):
    box(x,bottom+h/2,z,w,h,.095,"513d33")
    for i in range(5):
        box(x+(i-2)*w*.18,bottom+h*.49,z+.045,w*.174,h*.92,.07,rng.choice(oak),edge=.007)
    for s in [-1,1]:
        box(x+s*w*.55,bottom+h*.52,z+.03,w*.14,h*1.05,.16,trim)
    box(x,bottom+h*1.035,z+.035,w*1.27,.13,.19,light_oak[1])
    for yy in [.23,.76]:
        box(x-w*.11,bottom+h*yy,z+.09,w*.66,.046,.026,"49433c",edge=.003)
    box(x+w*.29,bottom+h*.5,z+.105,.064,.068,.043,brass)
    box(x,bottom+.025,z+.12,w*1.3,.12,.42,stone[1])

def light_window(x,y,z,w,h,side=False):
    """Deep-painted recess, honey panes and an projecting sill."""
    def pane(dx,dy,dz,ww,hh,dd,c):
        if side: box(x+dz,y+dy,z-dx,dd,hh,ww,c)
        else: box(x+dx,y+dy,z+dz,ww,hh,dd,c)
    pane(0,0,0,w+.10,h+.10,.095,trim)
    pane(0,0,.053,w,h,.024,"584941")
    for a in [-1,1]:
        for b in [-1,1]:
            pane(a*w*.235,b*h*.23,.072,w*.40,h*.40,.022,"be9361" if b<0 else "dab97d")
    pane(0,-h*.56,.055,w+.22,.095,.22,light_oak[0])

def house(x,z,w,d,base,h,g,front_door=True):
    layer("Foot")
    stonework(x,z,w+.06,d+.06,base,.31,1)
    layer("Frame")
    box(x,base+.27+h/2,z,w,h,d,plaster,edge=.045)
    y=base+.27+h
    for sign in [-1,1]:
        zz=z+sign*d*.503
        facepoly([(x-w/2,y-.035),(x+w/2,y-.035),(x,y+g)],zz-.018,.04,"cfb48d")
        for xx in [x-w*.47,x,x+w*.47]:
            box(xx,base+.27+h*.5,zz,.125,h+.035,.15,rng.choice(oak))
        for yy in [base+.31,y-.03]:
            box(x,yy,zz,w+.09,.145,.17,trim)
        for s in [-1,1]:
            beam((x+s*w*.46,y+.035,zz+sign*.045),(x,y+g*.92,zz+sign*.045),.12,.09,trim)
            beam((x+s*w*.45,y-h*.78,zz+sign*.04),(x+s*w*.23,y-.10,zz+sign*.04),.11,.09,oak[1])
        beam((x,y,zz+sign*.025),(x,y+g*.9,zz+sign*.025),.11,.10,oak[1])
        xx=x+sign*w*.5
        for zz in [z-d*.44,z,z+d*.44]:
            box(xx,base+.27+h*.50,zz,.16,h,.13,trim)
        for yy in [base+.34,y-.025]:
            box(xx,yy,z,.17,.13,d+.06,trim)
    if front_door: door(x,z+d*.5+.065,base+.06,.71,min(1.48,h*.87))
    return y

def shingle_roof(x,z,w,d,eave,rise,palette,rows=5,hip=.08):
    """A pitched roof in overlapping courses, broken eave and slightly kicked ends."""
    layer("Roof")
    hw=w/2; hd=d/2
    def surface(s,u,v,offset=0):
        depth=hd*(1-hip*(1-u))
        return (x+s*(hw*u+offset*.42),eave+rise*(1-u)-.045*sin(pi*u)+.045*v*v+offset,z+v*depth)
    # Closed wood fascia below the verge; the roof keeps its thickness even when viewed from below.
    for end in [-1,1]:
        zz=z+end*hd*(1-max(.12,hip+.035))
        facepoly([(x-hw*.93,eave-.035),(x+hw*.93,eave-.035),(x,eave+rise*.973)],zz,.042,
                 "aa9477" if palette==slate else "a68a65")
    for s in [-1,1]:
        for end in [-1,1]:
            a=surface(s,0,end); b=surface(s,1,end)
            beam(a,b,.115,.12,trim)
        beam(surface(s,1,-1),surface(s,1,1),.11,.13,trim)
        for row in range(rows):
            u0=row/rows;u1=(row+1)/rows
            count=max(3,round(d/.44))
            cuts=[-1]+[-1+2*(i+(.42 if row%2 else -.04))/count for i in range(1,count)]+[1]
            for a,b in zip(cuts,cuts[1:]):
                # A raised lower lip throws a fine shadow onto the next course.
                pts=[surface(s,u0,a,.007),surface(s,u0,b,.007),surface(s,u1,b,.057),surface(s,u1,a,.057)]
                bottom=[(xx,yy-.061,zz) for xx,yy,zz in pts]
                faces=[(0,1,2,3),(1,0,4,5),(2,1,5,6),(3,2,6,7),(0,3,7,4),(7,6,5,4)]
                if s<0: faces=[tuple(reversed(f)) for f in faces]
                mesh(pts+bottom,faces,rng.choice(palette))
    beam((x,eave+rise+.08,z-hd*(1-hip)-.08),(x,eave+rise+.08,z+hd*(1-hip)+.08),.15,.15,palette[2],8)

def flag(x,z,y,h=1,col=indigo):
    layer("Colours")
    beam((x,y-.12,z),(x,y+h,z),.052,.052,light_oak[1],8)
    lathe(x,z,[(y+h-.015,.052),(y+h+.07,.028)],brass)
    a=y+h-.085
    pts=[(x,a,z),(x+.35*h,a+.015*h,z+.05),(x+.62*h,a-.065*h,z+.065),(x+.99*h,a-.04*h,z-.03),
         (x+.65*h,a-.24*h,z+.065),(x+.83*h,a-.39*h,z+.01),(x+.36*h,a-.31*h,z+.05),(x,a-.36*h,z)]
    mesh(pts,[(0,1,6,7),(1,2,4,6),(2,3,4),(4,5,6)],col)

def standard(x,y,z,w,h):
    layer("Colours")
    facepoly([(x-w/2,y),(x+w/2,y),(x+w*.45,y-h*.79),(x,y-h),(x-w*.45,y-h*.79)],z,.033,indigo)
    box(x,y,z+.018,w+.14,.057,.09,brass)
    # Alder sprig, large enough to read as one mark from the strategy camera.
    zz=z+.04
    facepoly([(x,y-h*.67),(x+w*.08,y-h*.47),(x+w*.27,y-h*.33),(x+w*.24,y-h*.51),(x+w*.07,y-h*.60)],zz,.01,brass)
    facepoly([(x,y-h*.69),(x-w*.04,y-h*.48),(x-w*.24,y-h*.34),(x-w*.25,y-h*.50),(x-w*.07,y-h*.61)],zz,.011,brass)
    facepoly([(x,y-h*.52),(x-w*.07,y-h*.34),(x,y-h*.20),(x+w*.075,y-h*.34)],zz,.014,brass)

def jar(x,z,y,r,h,col):
    lathe(x,z,[(y,r*.68),(y+.08*h,r*.85),(y+h*.47,r),(y+h*.82,r*.91),(y+h,r*.62)],col)
    lathe(x,z,[(y+h*.96,r*.64),(y+h,r*.65),(y+h*1.01,r*.48)],"705f49")

def cask(x,z,y,r,h):
    lathe(x,z,[(y,r*.83),(y+h*.14,r*.91),(y+h*.5,r),(y+h*.85,r*.93),(y+h,r*.82)],oak[2],12)
    for t in [.16,.79]:
        rr=r*(.94 if t<.5 else .96)
        lathe(x,z,[(y+h*t,rr),(y+h*t+.052,rr+.001)],"4c5350",12)

def turret(x,z,base,r,h,palette):
    layer("Roof")
    for k in range(5):
        t=k/5;next_t=(k+1)/5
        rr=r*(1-t)**.86
        rr2=max(.025,r*(1-next_t)**.86)
        lathe(x,z,[(base+t*h,rr*1.03),(base+t*h+.055,rr*1.035),(base+next_t*h,rr2*.94)],palette[k%len(palette)],10,.16)
    lathe(x,z,[(base+h-.05,.073),(base+h+.12,.030)],brass,9)

def bulb(x,y,z,rx,ry,rz,col,seed=0,n=8):
    rand=random.Random(seed)
    loops=[]
    for t,f in [(-.96,.35),(-.58,.83),(.02,1),(.61,.80),(.96,.32)]:
        rim=[]
        for i in range(n):
            a=i*2*pi/n+.17*t+rand.uniform(-.07,.07)
            rr=f*rand.uniform(.9,1.09)
            rim.append((x+rx*rr*cos(a),y+ry*(t+rand.uniform(-.04,.04)),z+rz*rr*sin(a)))
        loops.append(rim)
    rings(loops,col)

def cloth_tent(common):
    model("MainTent" if common else "RedTent")
    w,h,d=(1.92,2.86,2.40) if common else (1.26,1.98,1.55)
    fabric=["d5bc8c","d7bd8d","d0b387","d3b98b","d9be92"] if common else ["ad5642","b86146","b96248","ad533e","b76044"]
    stripe="53757a" if common else "d49d64"
    def point(sign,u,v,lift=0):
        return (sign*(w*u + lift*.64),(.15+(h-.15)*(1-u)-.13*sin(pi*u)-.095*(1-v*v)*(1-u)+.027*cos(pi*v*3)*u)+lift*.76, d*v*(1-.075*(1-u)))
    for sign in [-1,1]:
        for i in range(5):
            v0=-1+2*i/5;v1=v0+.4
            layer("Fly")
            for k in range(7):
                u0=k/7;u1=(k+1)/7
                pts=[point(sign,u0,v0),point(sign,u0,v1),point(sign,u1,v1),point(sign,u1,v0)]
                mesh(pts,[(0,1,2,3) if sign>0 else (3,2,1,0)],fabric[i])
                if i:
                    mesh([point(sign,u0,v0,.009),point(sign,u0,v0+.009,.009),point(sign,u1,v0+.009,.009),point(sign,u1,v0,.009)],[(0,1,2,3) if sign>0 else (3,2,1,0)],fabric[0] if i%2 else "b9986c")
            for v in [v0,v1] if i==4 else [v0]:
                layer("Pegs")
                x0,yy,zz=point(sign,.83,v)
                anchor=(sign*(w+.18),.07,zz+v*.10)
                beam((x0,yy,zz),anchor,.029,.029,"bc9d70",6)
                beam((anchor[0],.0,anchor[2]),(anchor[0]+sign*.06,.22,anchor[2]),.065,.065,oak[2],7)
            layer("Edging")
            for u0,u1 in [(.87,.895),(.94,1)]:
                mesh([point(sign,u0,v0,.012),point(sign,u0,v1,.012),point(sign,u1,v1,.012),point(sign,u1,v0,.012)],[(0,1,2,3) if sign>0 else (3,2,1,0)],stripe)
        # The flaps frame a real, recessed shadowed opening.
        for end in [-1,1]:
            zz=end*d*.918
            tip=.075 if end<0 else .20
            inner=0 if end<0 else w*.38
            facepoly([(0,h-.09),(sign*w,.13),(sign*inner,.12),(sign*.12,h*(1-tip))],zz-.035,.063,fabric[2])
        layer("Frame")
    for end in [-1,1]:
        zz=end*d*.90
        beam((0,.03,zz),(0,h+.13,zz),.11,.11,light_oak[1],9)
        lathe(0,zz,[(h+.08,.105),(h+.16,.093),(h+.23,.028)],brass,9)
    layer("Lining")
    facepoly([(-w*.64,.11),(w*.64,.11),(0,h*.8)],d*.23,.05,"5b4d3d")
    layer("Rolls")
    cask(-w*.77,d*.73,.04,.14 if common else .105,.32)
    beam((-.46,.13,d*.84),(.37,.13,d*.84),.18,.18,"9e876e",9)

def cottage():
    model("Cottage")
    e=house(0,-.10,2.42,1.96,0,1.29,1.12,False)
    door(-.55,.95,.11,.59,1.19)
    light_window(.56,1.02,.94,.53,.51)
    light_window(1.23,1.08,-.04,.51,.48,True)
    shingle_roof(0,-.10,2.83,2.51,e,1.19,clay,5)
    layer("Chimney")
    stonework(.76,-.57,.41,.47,1.78,1.25,4)
    box(.76,3.05,-.57,.50,.15,.54,clay[0])
    box(.76,3.13,-.57,.30,.025,.31,umber)
    layer("Garden")
    box(.52,.107,1.7,1.12,.18,.90,"6a5940",edge=.10)
    for s in [-1,1]:
        box(.52+s*.57,.16,1.7,.08,.17,.98,oak[0])
        box(.52,.16,1.70+s*.48,1.22,.17,.08,light_oak[1])
    for i in range(8):
        x=.15+(i%4)*.24;z=1.49+(i//4)*.39
        bulb(x,.23,z,.11,.13,.13,green[i%4],i)
        for a in [-1,1]:
            bulb(x+.07*a,.30,z+.02,.075,.10,.06,green[(i+1)%4],18+i,6)
        if i%3==0: bulb(x,.40,z,.047,.041,.048,"deaf68",17+i,6)
    jar(-1.15,1.12,0,.16,.38,clay[2])

def timber_hall():
    model("Hall")
    e=house(0,-.10,3.75,2.72,0,1.95,1.12)
    for s in [-1,1]:
        light_window(s*1.19,1.45,1.32,.47,.69)
        light_window(1.9,1.44,s*.72-.1,.5,.69,True)
    shingle_roof(0,-.10,4.36,3.16,e,1.33,clay,6)
    layer("BellFrame")
    box(0,3.49,-.18,1.49,.80,1.28,plaster)
    box(0,3.91,-.18,1.79,.21,1.55,trim)
    for x in [-.72,.72]:
        for zz in [-.78,.42]:
            box(x,4.48,zz,.14,1.27,.14,oak[0])
            beam((x,4.73,zz),(x*.52,5.04,zz),.085,.075,light_oak[2])
    box(0,5.10,-.18,1.8,.16,1.51,trim)
    lathe(0,-.10,[(4.31,.36),(4.39,.35),(4.50,.235),(4.72,.17),(4.80,.06)],"b99659",12)
    beam((0,4.78,-.1),(0,5.09,-.1),.058,.058,umber,8)
    turret(0,-.18,5.16,1.28,1.6,slate)
    flag(0,-.18,6.76,.82)
    standard(-1.43,2.13,1.38,.39,.63)
    layer("Foot")
    cask(1.31,1.68,0,.22,.57)
    box(-1.15,.32,1.62,.81,.1,.29,light_oak[1])
    for x in [-1.42,-.90]: box(x,.15,1.62,.10,.30,.23,oak[0])

def open_shop(name,w,d,h,palette):
    model(name)
    layer("Foot")
    box(0,.09,-.07,w*.94,.18,d*.96,stone[0],edge=.11)
    for i in range(8):
        box((i-3.5)*w*.108,.20,-.07,w*.104,.09,d*.89,rng.choice(light_oak),edge=.012)
    layer("Frame")
    for x in [-w*.41,w*.41]:
        for z in [-d*.35,d*.31]:
            box(x,.24+h*.5,z,.145,h,.15,trim)
            beam((x,h-.20,z),(x*.65,h+.17,z),.093,.08,light_oak[2])
        beam((x,h+.15,-d*.37),(x,h+.15,d*.33),.14,.15,oak[1])
    for i in range(8):
        box((i-3.5)*w*.105,.68,-d*.35,w*.101,.84,.13,rng.choice(oak))
    for yy in [.43,1.02]: box(0,yy,-d*.35,w*.91,.13,.17,light_oak[2])
    shingle_roof(0,-.055,w,d,h+.19,.52,palette,4)

def workyard():
    open_shop("Yard",2.84,2.39,1.70,cedar)
    layer("Benches")
    # Two A-frame trestles, a plank being shaped and the wright's wheel.
    for x in [-1.02,-.27]:
        for s in [-1,1]: beam((x,.22,.83+s*.23),(x,.80,.83+s*.04),.10,.085,oak[2])
    box(-.64,.82,.84,1.29,.14,.47,light_oak[0])
    box(-.60,.91,.85,1.11,.08,.16,"c5a078",-.11)
    for i in range(5):
        z=-.65+(i%3)*.21;y=.32+(i//3)*.19
        beam((.29,y,z),(1.15,y,z),.20,.19,light_oak[i%3],8)
    wheel(1.13,.76,.40,.47,axle_x=True)
    layer("Colours")
    facepoly([(-1.34,1.81),(-.89,1.81),(-.92,1.34),(-1.13,1.20),(-1.32,1.34)],.88,.055,green[0])
    beam((-1.28,1.42,.948),(-1.0,1.65,.948),.056,.035,"e8c786")

def storehouse():
    open_shop("Stores",2.55,2.00,1.65,cedar)
    layer("Baskets")
    cask(-.81,-.22,.25,.22,.6)
    for i in range(2):
        jar(.59+i*.32,-.46,.24,.15,.37,"a58a60")
    for s in [-1,1]:
        for k in range(4):
            box(s*1.02,.43+k*.21,-.2,.12,.13,1.11,oak[k])
    layer("Colours")
    box(0,1.69,.63,.83,.30,.08,indigo)
    for x in [-.18,0,.18]: beam((x-.05,1.62,.682),(x+.06,1.77,.682),.034,.025,brass,6)

def masons():
    open_shop("Mason",2.61,1.94,1.65,slate)
    layer("Stonebench")
    for x in [-.72,.72]:
        box(x,.50,-.25,.27,.53,.57,stone[0])
    box(0,.8,-.26,1.94,.18,.68,stone[2])
    for i in range(7):
        xx=-.92+(i%3)*.42;zz=.56+(i%2)*.18;yy=.36+(i//3)*.18
        box(xx,yy,zz,.38,.18,.31,limestone[i%4],yaw=.1*sin(i))
    # A half-carved capital and a finished stone wheel distinguish the trade at game scale.
    lathe(.60,-.25,[(.90,.25),(.97,.31),(1.06,.24),(1.22,.19),(1.26,.26)],limestone[1],8)
    for i in range(2): beam((-.79+i*.21,.95,-.44),(-.55+i*.21,.95,-.03),.045,.05,"66716e",6)
    layer("Colours")
    standard(-.88,1.84,.62,.36,.55)

def arch(x,y,z,r,thickness,depth,palette):
    for i in range(11):
        a=pi*i/11+.005;b=pi*(i+1)/11-.005
        outer=r+thickness+(.045 if i==5 else 0)
        points=[(x+rad*cos(ang),y+rad*sin(ang)) for rad,ang in [(r,a),(r,b),(outer,b),(outer,a)]]
        facepoly(points,z,depth,palette[(i+1)%4])

def arched_light(x,y,z,r,h):
    points=[(x-r,y),(x+r,y)]+[(x+r*cos(i*pi/8),y+h+r*sin(i*pi/8)) for i in range(9)]
    facepoly(points,z,.039,"4d4b42")
    arch(x,y+h,z+.015,r,.083,.10,limestone)
    for s in [-1,1]: box(x+s*(r+.035),y+h*.5,z+.06,.085,h,.14,limestone[1])
    box(x,y+.035,z+.08,r*2+.27,.115,.20,limestone[1])
    beam((x,y+.09,z+.065),(x,y+h+r-.035,z+.065),.042,.029,"a99c78")
    beam((x-r+.025,y+h*.71,z+.066),(x+r-.025,y+h*.71,z+.066),.034,.029,"a99c78")

def rampart_turret(x,z,base,r,h,cap):
    layer("Towerwork")
    lathe(x,z,[(base,r*1.17),(base+h*.12,r*1.07),(base+h*.66,r),(base+h*.83,r),(base+h*.93,r*1.16),(base+h,r*1.17)],limestone[2],12,.1)
    for t in [.18,.70,.91,.985]:
        rr=r*(1.19 if t>.9 else 1.045)
        lathe(x,z,[(base+t*h-.04,rr),(base+t*h+.04,rr)],limestone[1],12,.1)
    box(x,base+h*.77,z+r,.105,min(.44,h*.22),.022,"595548",edge=.022)
    turret(x,z,base+h+.015,r*1.48,cap,slate)

def strongpoint():
    model("Hold")
    e=house(0,-.10,2.62,2.49,0,2.10,1.28)
    layer("Upper")
    for x in [-1.22,1.22]:
        for z in [-1.20,1.0]:
            box(x,1.29,z,.19,2.58,.20,trim)
    for s in [-1,1]:
        light_window(s*.84,1.66,1.21,.38,.56)
    shingle_roof(0,-.1,3.04,2.93,e,1.53,cedar,5)
    standard(.84,1.43,1.25,.49,.60)
    flag(0,-.95,e+1.52,.83)

def great_tower():
    model("Tower")
    stonework(0,-.03,2.94,2.77,0,1.05,3)
    layer("Curtain")
    stonework(0,-.03,2.76,2.67,1.02,2.76,6,limestone)
    for yy,ww,dd in [(1.05,2.97,2.85),(3.70,2.96,2.86)]:
        box(0,yy,-.03,ww,.18,dd,limestone[1])
    door(0,1.35,.11,.99,1.57)
    arch(0,1.50,1.355,.56,.18,.16,limestone)
    for s in [-1,1]:
        for j in range(4):
            box(s*.64,.25+j*.34,1.42,.19,.33,.22,stone[j%4])
        arched_light(s*.91,2.62,1.325,.16,.37)
    layer("Upper")
    stonework(0,-.28,2.09,2.10,3.66,3.04,7,limestone)
    for x in [-.84,0,.84]:
        box(x,6.48,.83,.23,.39,.26,stone[1])
    box(0,6.73,-.28,2.38,.28,2.36,limestone[1])
    for s in [-1,1]:
        arched_light(s*.39,5.26,.79,.165,.59)
        rampart_turret(s*1.12,-.88,2.54,.41,3.56,1.20)
    layer("Crown")
    stonework(0,-.28,2.00,1.97,6.79,.56,2,limestone)
    turret(0,-.28,7.32,1.52,1.99,slate)
    flag(0,-.28,9.34,.82)
    standard(0,4.93,.82,.70,1.13)
    standard(.88,2.49,1.37,.38,.78)

def shell_keep():
    model("Shell")
    # A walk-in horseshoe courtyard with the tall residence set back from its gate.
    n,r=16,1.88
    for k in range(1,n-1):
        a=(k+.5)*2*pi/n
        xx=r*sin(a); zz=r*cos(a)
        rows=6 if zz<-.5 else 5 if zz<.8 else 4
        layer("Foot")
        box(xx,.15,zz,.82,.30,.39,stone[0],a)
        layer("Curtain")
        for j in range(rows):
            box(xx,.33+(j+.5)*.38,zz,.786,.38,.38,limestone[(k+j)%4],a)
        top=.32+rows*.38
        box(xx,top,zz,.84,.13,.45,limestone[1],a)
        box(xx,top+.23,zz,.44,.40,.38,limestone[0],a)
    for s in [-1,1]: rampart_turret(s*.85,1.59,.0,.33,2.20,.87)
    layer("Foot")
    stonework(0,-.79,2.56,1.67,0,1.16,3)
    layer("Upper")
    stonework(0,-.79,2.45,1.62,1.12,3.9,8,limestone)
    for s in [-1,1]:
        box(s*1.23,3.89,-.79,.22,1.63,1.70,limestone[2])
        arched_light(s*.53,3.58,.053,.17,.55)
    door(0,.066,.09,.70,1.41)
    box(0,5.09,-.79,2.96,.22,2.13,limestone[1])
    layer("Crown")
    stonework(0,-.79,2.61,1.83,5.16,.90,2,limestone)
    shingle_roof(0,-.79,3.26,2.37,6.06,1.55,slate,6,.21)
    rampart_turret(-1.20,-1.40,2.70,.40,3.76,1.38)
    standard(0,3.51,.077,.70,.94)
    flag(0,-1.28,7.65,.88)

def gateway(stone_gate):
    model("GateStone" if stone_gate else "GateTimber")
    if stone_gate:
        for s in [-1,1]:
            stonework(s*1.16,.69,.49,.60,0,.65,2)
            layer("Piers")
            stonework(s*1.16,.69,.48,.56,.64,1.83,6,limestone)
        arch(0,1.38,.53,.875,.29,.41,limestone)
        layer("Crown")
        for s in [-1,1]:
            box(s*1.16,2.46,.69,.63,.17,.71,limestone[1])
            turret(s*1.16,.68,2.55,.43,.83,slate)
            standard(s*1.17,1.70,1.02,.27,.73)
        box(0,2.60,.69,1.90,.22,.43,limestone[1])
        for x in [-.76,0,.76]: box(x,2.82,.72,.35,.35,.36,limestone[2])
        for s in [-1,1]:
            rampart_turret(s*1.74,.98,0,.50,3.22,1.05)
            standard(s*1.74,2.52,1.52,.41,.83)
    else:
        for s in [-1,1]:
            box(s*1.06,.15,.66,.37,.30,.40,stone[0])
            layer("Piers")
            beam((s*1.06,.24,.68),(s*1.06,2.49,.68),.25,.27,oak[0])
            for y in [.40,1.63,2.20]: box(s*1.06,y,.68,.27,.085,.29,"535348")
            beam((s*1.06,1.90,.68),(s*.71,2.38,.68),.13,.14,light_oak[2])
        box(0,2.42,.68,2.62,.21,.32,oak[1])
        shingle_roof(0,.68,2.63,.73,2.56,.27,cedar,3,0)
        standard(1.06,1.61,.835,.25,.55)

def wheel(x,y,z,r,axle_x):
    def p(a,offset=0):
        return (x+offset,y+r*sin(a),z+r*cos(a)) if axle_x else (x+r*cos(a),y+r*sin(a),z+offset)
    for i in range(12):
        a=2*pi*i/12;b=2*pi*(i+1)/12
        beam(p(a),p(b),.097,.10,light_oak[1],8)
        if i%2==0: beam((x,y,z),p(a),.052,.056,light_oak[0])
    if axle_x: beam((x-.11,y,z),(x+.11,y,z),.15,.15,"55534c",10)
    else: beam((x,y,z-.11),(x,y,z+.11),.15,.15,"55534c",10)

def cart():
    model("Cart")
    for x in [-.70,.70]: wheel(x,.49,0,.46,True)
    beam((-.78,.49,0),(.78,.49,0),.15,.15,oak[0],8)
    layer("Bed")
    for i in range(6):
        box((i-2.5)*.203,.59,0,.198,.12,1.99,rng.choice(light_oak))
    for s in [-1,1]:
        beam((s*.49,.52,.25),(s*.45,.17,-2.24),.12,.13,trim)
        for t in [-1,1]: box(s*.61,.85,t*.86,.10,.65,.11,oak[0])
        for yy in [.76,.99]: box(s*.60,yy,0,.095,.14,1.97,light_oak[2])
    box(0,.82,.95,1.17,.31,.08,oak[2])
    # Rolled indigo tarpaulin under two ties leaves space for all three removable sacks.
    beam((-.27,1.03,-.08),(-.27,1.03,.81),.31,.31,indigo,10)
    for zz in [.07,.64]:
        beam((-.27,1.03,zz-.032),(-.27,1.03,zz+.032),.332,.332,light_oak[0],10)

def hearth():
    model("Hearth")
    for i in range(11):
        a=2*pi*i/11
        bulb(.59*cos(a),.122,.53*sin(a),.19,.14,.17,stone[i%4],i+51,7)
    lathe(0,0,[(.02,.48),(.10,.42)],"443a32",12)
    for i in range(5):
        a=.93*i
        beam((.36*cos(a),.12,.36*sin(a)),(-.36*cos(a),.13,-.36*sin(a)),.115,.11,oak[0],7)
        bulb(.19*cos(a),.13,.19*sin(a),.077,.054,.07,"db7c3e",i,6)
    layer("Pot")
    for a in [0,2.1,4.2]:
        beam((.61*cos(a),.04,.61*sin(a)),(.09*cos(a+.7),1.30,.09*sin(a+.7)),.066,.067,trim,8)
    beam((0,1.26,0),(0,.93,0),.029,.029,"4e4840",6)
    for x in [-.19,.19]: beam((0,.98,0),(x,.77,0),.026,.026,"4f5045",6)
    lathe(0,0,[(.45,.14),(.51,.24),(.69,.257),(.78,.195),(.81,.22)],"444c4b",12)
    lathe(0,0,[(.805,.18),(.812,.18)],"806d47",12)

def watch():
    model("Watch")
    for x in [-3.11,0,3.11]:
        for zz in [-.63,.65]:
            box(x,.65,zz,.21,1.30,.22,trim)
    layer("Deck")
    for i in range(20): box((i-9.5)*.343,1.28,0,.334,.14,1.67,rng.choice(light_oak))
    for zz in [-.63,.67]:
        box(0,1.10,zz,6.8,.20,.18,oak[1])
        for x in [-3,0]: beam((x,.14,zz),(x+2.8,1.07,zz),.13,.13,oak[1])
    for i in range(8):
        d=(3.35-.84)/8
        box(-.8,1.35*(i+1)/8-.065,-3.35+(i+.5)*d,1.06,.13,d+.02,light_oak[i%3])
    for x in [-1.21,-.39]:
        beam((x,.03,-3.35),(x,1.18,-.84),.14,.14,trim)
    layer("Rail")
    for x in [-3.19,-1.06,1.06,3.19]:
        box(x,1.70,.77,.13,.83,.13,oak[1])
    box(0,2.07,.77,6.59,.14,.15,light_oak[0])
    flag(3.18,.73,1.64,1.70)

def timber_load():
    model("TimberLoad")
    for i,(x,yy) in enumerate([(-.39,.21),(.01,.22),(.41,.20),(-.20,.52),(.21,.51)]):
        rr=.196
        beam((x,yy,-1.04),(x,yy,1.06),rr*2,rr*2,oak[i%4],9)
        for s in [-1,1]:
            beam((x,yy,s*1.045),(x,yy,s*1.075),rr*1.94,rr*1.94,light_oak[i%3],9)
            beam((x,yy,s*1.076),(x,yy,s*1.082),rr*.9,rr*.9,"9c734e",9)
    for zz in [-.63,.61]:
        for s in [-1,1]: beam((s*.57,.15,zz),(s*.29,.67,zz),.065,.065,"c3a36c",6)
        beam((-.29,.67,zz),(.29,.67,zz),.065,.065,"c3a36c",6)

def alder():
    model("Alder")
    # A branching riverside alder, with sky holes between the low and high boughs.
    beam((-.06,-.04,0),(.11,1.62,-.08),.34,.34,"716447",9)
    beam((.11,1.42,-.08),(-.21,3.29,.09),.23,.23,"85724f",8)
    clusters=[(-.17,3.34,.08,.92,.82,.86),(-.86,2.51,.12,.82,.74,.63),
              (.68,2.81,-.30,.81,.78,.69),(.24,2.42,.59,.78,.65,.65),(-.20,2.61,-.69,.71,.65,.51)]
    for i,(x,y,z,rx,ry,rz) in enumerate(clusters):
        beam((.04,1.19+i*.10,-.02),(x,y-.18,z),.13,.13,"85724f",7)
    layer("Canopy")
    for i,(x,y,z,rx,ry,rz) in enumerate(clusters):
        bulb(x,y,z,rx,ry,rz,["7b8b4e","687e4a","819456","71884a","627a49"][i],340+i,9)
        bulb(x-.22,y+.35,z-.04,rx*.69,ry*.60,rz*.77,["90a059","808e4c","8b9d5b","839753","758b50"][i],431+i,8)
    # Sparse lifted leaf sprays maintain the outer silhouette at camp zoom.
    for k in range(18):
        a=k*2.399
        x,y,z,rx,ry,rz=clusters[k%len(clusters)]
        px=x+rx*.90*cos(a);pz=z+rz*.91*sin(a); yy=y+.13*sin(2*a)
        bulb(px,yy,pz,.145,.19,.115,green[(k+1)%4],23+k,5)

def pine():
    model("Pine")
    beam((0,0,0),(.035,3.60,-.04),.21,.19,oak[0],9)
    layer("Needles")
    for k,(y,r,h) in enumerate([(.68,1.00,1.54),(1.24,.89,1.55),(1.89,.67,1.36),(2.52,.48,1.30),(3.03,.31,.99)]):
        loops=[]
        for t,f in [(0,.80),(.14,1),(.43,.70),(.70,.40),(1,.034)]:
            ring=[]
            for i in range(11):
                a=2*pi*i/11+.70*k
                rr=r*f*(1+.10*cos(i*4+k))
                ring.append((rr*cos(a)+.025*k,y+t*h+.085*(1-t)*cos(i*3+.3*k),rr*sin(a)))
            loops.append(ring)
        rings(loops,["425f4d","49674f","527355","5e7c58","6d895f"][k])

def boulder():
    model("Stone")
    for x,y,z,rx,ry,rz,cl,seed in [(-.25,.46,.03,.84,.55,.71,"9c9786",88),(.48,.24,.28,.58,.32,.43,"b5aa90",24),(.21,.19,-.49,.50,.26,.28,"858574",33)]:
        bulb(x,y,z,rx,ry,rz,cl,seed,7)
    # A small cap of lichen makes the exposed upper shelf readable as a weathered surface.
    bulb(-.38,.91,.06,.36,.076,.24,"a4a17c",56,7)

def reeds():
    model("Reeds")
    for k in range(16):
        a=k*2.40;rr=.28*math.sqrt(k/16)
        x=cos(a)*rr;z=sin(a)*rr;h=.55+.33*abs(sin(3*a))
        u,v=cos(a)*.14,sin(a)*.14
        # Folded, tapering leaves catch the blue light reflected by the water.
        mesh([(x,.0,z),(x+.047,h*.55,z),(x+u,h,z+v),(x-.049,h*.50,z-.016),(x+.012,h*.44,z+.042)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],["7d8959","a2a060","899a68","839259"])
        if k%4==0:
            beam((x,0,z),(x+u*.5,h*1.24,z+v*.5),.025,.025,"ada264",6)
            beam((x+u*.5,h*1.13,z+v*.5),(x+u*.5,h*1.32,z+v*.5),.058,.062,"805c42",7)

def wildflowers():
    model("Flowers")
    for i in range(14):
        a=i*2.4;r=math.sqrt(i/14)*.39
        x=r*cos(a);z=r*sin(a);h=.17+.19*abs(sin(i*31))
        mesh([(x-.018,.00,z),(x+.018,.00,z),(x+.012,h,z),(x-.012,h,z)],[(0,1,2,3)],green[i%4])
        for k in range(4):
            b=pi*k/2+.25*i
            u,v=.071*cos(b),.071*sin(b)
            mesh([(x,h,z),(x+u*.55-v*.27,h+.027,z+v*.55+u*.27),
                  (x+u,h+.015,z+v),(x+u*.55+v*.27,h+.027,z+v*.55-u*.27)],[(0,1,2,3)],"e6cc91" if i%3 else "aab3b9")

def corner(block):
    model("CornerStone" if block else "CornerTimber")
    if block:
        # A battered foot, projecting upper room and individual crenel openings under a slate cap.
        lathe(0,0,[(-.04,.81),(.13,.84),(.48,.75),(.76,.68)],stone[1],12,.16)
        layer("Shaft")
        lathe(0,0,[(.73,.68),(2.82,.63),(3.03,.66),(3.29,.78),(3.61,.78)],limestone[2],12,.16)
        for y,r in [(.81,.70),(2.88,.68),(3.20,.77),(3.57,.79)]:
            lathe(0,0,[(y-.044,r),(y+.046,r)],limestone[1],12,.16)
        for i in range(8):
            a=2*pi*i/8
            xx=.65*sin(a);zz=.65*cos(a)
            box(xx,2.55,zz,.09,.37,.036,"655d4d",a,edge=.012)
            box(xx,3.07,zz,.18,.24,.19,stone[2],a)
            box(.68*sin(a),3.72,.68*cos(a),.28,.36,.19,limestone[0],a)
        turret(0,0,3.91,.90,1.40,slate)
        flag(0,0,5.33,.50)
    else:
        for x in [-.37,.37]:
            for z in [-.37,.37]:
                beam((x*.78,.00,z*.78),(x,2.41,z),.15,.15,trim)
        layer("Watchroom")
        box(0,2.27,0,1.07,.16,1.05,oak[0])
        for s in [-1,1]:
            for i in range(4):
                box(-.34+i*.23,2.63,s*.44,.216,.56,.101,oak[i])
                box(s*.45,2.63,-.34+i*.23,.102,.56,.215,oak[3-i])
            box(0,2.87,s*.44,1.06,.115,.14,light_oak[1])
        turret(0,0,3.03,.67,.68,cedar)

def shelf():
    model("Shelf")
    n=18
    def outline(i):
        a=2*pi*i/n
        return a,2.48+.13*cos(a*3+.34)+.09*sin(a*5)
    rings_out=[]
    for level,height in [(1.04,.01),(1.065,.18),(.96,.55),(.91,.726)]:
        ring=[]
        for i in range(n):
            a,r=outline(i)
            ring.append((r*level*cos(a),height+.025*sin(a*5),r*level*sin(a)))
        rings_out.append(ring)
    rings(rings_out,"958b76")
    layer("WeatheredRim")
    for i in range(n):
        a,r=outline(i)
        x=(r-.19)*cos(a);z=(r-.18)*sin(a)
        bulb(x,.29+.07*cos(3*a),z,.40+.08*cos(2*a),.30+.10*abs(sin(2*a)),.34+.09*sin(a),stone[(i*3)%4],780+i,6)
    layer("Turf")
    top=[]
    for i in range(n):
        a,r=outline(i);top.append((.925*r*cos(a),.742+.018*sin(a*5),.925*r*sin(a)))
    inset=[(x*.73,.775,z*.73) for x,_,z in top]
    rings([[(x,.60,z) for x,_,z in top],top,inset],"919065","9c9b71")
    for i in range(9):
        a=i*.64+.5;r=1.95+.16*cos(i)
        if sin(a)>.6: continue
        x=r*cos(a);z=r*sin(a)
        bulb(x,.745,z,.15,.073,.12,"a9a087",927+i,6)
        for j in range(3):
            dx=.16*cos(a+j);dz=.16*sin(a+j)
            mesh([(x-.04,.75,z),(x+.04,.75,z),(x+dx,.96+.04*sin(i),z+dz)],[(0,1,2)],green[(i+j)%4])

ROWS = [
    ["Pine","Alder","Stone","Reeds","Flowers"],
    ["MainTent","RedTent","Hearth","Cart","TimberLoad"],
    ["Cottage","Yard","Hall","Stores","Mason"],
    ["Watch","GateTimber","Hold","GateStone","Shelf"],
    ["CornerTimber","Tower","Shell","CornerStone"],
]

def gallery_cells():
    for j,row in enumerate(ROWS):
        for i,name in enumerate(row):
            yield name,V(((i-(len(row)-1)/2)*7.1,(j-2)*8.4,0))

def export_game_models():
    bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(OUT/"settlement.glb"),use_active_scene=True,
                              export_format='GLB',export_normals=True,export_texcoords=False,
                              export_animations=False,export_yup=True,export_lights=False,export_cameras=False,
                              export_meshopt_compression_enable=True,export_meshopt_extension='EXT_meshopt_compression')

def configure_editor():
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_perspective='ORTHO'
                space.region_3d.view_rotation=V((-15,26,-21)).to_track_quat('-Z','Y')
                space.region_3d.view_distance=52
                space.region_3d.view_location=(0,1,1.5)
                space.overlay.show_overlays=False;space.shading.type='SOLID'
                space.shading.color_type='VERTEX';space.shading.light='STUDIO'
                space.shading.show_cavity=True;space.shading.cavity_type='WORLD'
                space.shading.show_shadows=True

def save_editor():
    assert bpy.context.scene.name=="Alder Bend | Settlement miniatures"
    configure_editor()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT/"settlement.blend"),compress=True)

def export_edits():
    scene=bpy.context.scene
    assert scene.name=="Alder Bend | Settlement miniatures"
    original=[]
    try:
        for prop,offset in gallery_cells():
            for obj in scene.collection.children[prop].objects:
                original.append((obj,obj.location.copy()))
                obj.location-=offset
        export_game_models()
    finally:
        for obj,location in original: obj.location=location

def output():
    import bmesh
    scene=bpy.data.scenes.new("Alder Bend | Settlement miniatures")
    bpy.context.window.scene=scene
    scene.unit_settings.system='METRIC'
    scene.world=bpy.data.worlds.new("Alder Bend daylight")
    scene.world.color=(.40,.45,.48)
    paint=bpy.data.materials.new("Alder Bend • painted timber, flax and limestone")
    paint.use_nodes=True
    p=paint.node_tree.nodes.get("Principled BSDF")
    p.inputs["Roughness"].default_value=.88
    tint=paint.node_tree.nodes.new("ShaderNodeVertexColor")
    tint.layer_name="Pigment"
    paint.node_tree.links.new(tint.outputs["Color"],p.inputs["Base Color"])
    def linear(col):
        vals=[int(col[i:i+2],16)/255 for i in (0,2,4)]
        return tuple(v/12.92 if v<.04045 else ((v+.055)/1.055)**2.4 for v in vals)+(1,)
    lookup={}
    collections={}
    for (prop,part),(vs,fs,cs) in pieces.items():
        if prop not in collections:
            col=bpy.data.collections.new(prop)
            scene.collection.children.link(col)
            collections[prop]=col
        name=f"{prop}__{part}"
        geo=bpy.data.meshes.new(name);geo.from_pydata(vs,[],fs);geo.update()
        geo.materials.append(paint)
        colors=geo.color_attributes.new(name="Pigment",type='BYTE_COLOR',domain='CORNER')
        rgba=[]
        for poly,swatch in zip(geo.polygons,cs):
            if swatch not in lookup: lookup[swatch]=linear(swatch)
            rgba.extend(lookup[swatch]*poly.loop_total)
        colors.data.foreach_set("color",rgba);geo.color_attributes.active_color=colors
        # Consistent normals on closed forms. Some of the cloth and foliage is deliberately two-sided.
        if part not in ("Fly","Edging"):
            bm=bmesh.new();bm.from_mesh(geo)
            bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
            bm.to_mesh(geo);bm.free()
        ob=bpy.data.objects.new(name,geo)
        collections[prop].objects.link(ob)
    export_game_models()
    # Lay the masters out into an editable art board in the .blend; all game pivots were exported at ground centre.
    for prop,offset in gallery_cells():
        for obj in collections[prop].objects: obj.location=offset
    configure_editor()
    scene["Usage"]="Collections are editable model masters. The exported GLB uses local ground-centred pivots; doors face game +Z."
    # Write only this scene and its dependencies. Other open artwork stays in its original file.
    bpy.data.libraries.write(str(OUT/"settlement.blend"),{scene},fake_user=True,compress=True)
    return {"models":len(collections),"assemblies":len(pieces),"bytes":(OUT/"settlement.glb").stat().st_size}

def build():
    cloth_tent(True);cloth_tent(False);cottage();timber_hall()
    workyard();storehouse();masons();strongpoint();great_tower();shell_keep()
    gateway(False);gateway(True);watch();cart();hearth();timber_load()
    alder();pine();boulder();reeds();wildflowers();corner(False);corner(True);shelf()
    return output()

if __name__ == "__main__":
    args=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    if args==["--export-edits"]:
        export_edits()
    elif args==["--save-workspace"]:
        save_editor()
    elif not args:
        print(build())
    else:
        raise ValueError("Expected --export-edits, --save-workspace, or no arguments.")
