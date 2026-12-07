"""Match each cut to an actual gameplay frame and keep the source key separate."""
import argparse
import hashlib
import json
from pathlib import Path
import secrets
import shutil
import subprocess

import numpy as np
from PIL import Image


def prepare(ffmpeg, source, dest):
    width, height, fps = 256, 144, 4
    movie=source/"watch.webm"
    raw=subprocess.check_output([ffmpeg,"-nostdin","-v","error","-threads","2","-i",str(movie),
                                 "-vf",f"fps={fps},scale={width}:{height}","-threads","1","-pix_fmt","gray","-f","rawvideo","-"])
    frames=np.frombuffer(raw,dtype=np.uint8).reshape(-1,height,width)
    dest.mkdir(parents=True)
    cuts={}
    def match(label):
        with Image.open(source/(label+".jpg")) as im:
            target=np.asarray(im.convert("L").resize((width,height),Image.Resampling.LANCZOS),dtype=np.int16)
        err=[np.abs(frame-target).mean() for frame in frames]
        return int(np.argmin(err))/fps
    def first_text(label, box, start_after=0):
        x,y,w,h=box
        with Image.open(source/(label+".jpg")) as im:
            reference=np.asarray(im.convert("L").crop((x,y,x+w,y+h)))>150
        data=subprocess.check_output([ffmpeg,"-nostdin","-v","error","-threads","2","-i",str(movie),
                                     "-vf",f"fps={fps},crop={w}:{h}:{x}:{y}:exact=1","-threads","1",
                                     "-pix_fmt","gray","-f","rawvideo","-"])
        text=np.frombuffer(data,dtype=np.uint8).reshape(-1,h,w)>150
        errors=(text!=reference).mean(axis=(1,2))
        start=int(start_after*fps)
        best=errors[start:].min()
        return (start+int(np.flatnonzero(errors[start:]<=best+.014)[0]))/fps
    phase_box=(1157,16,100,20)
    first=first_text("night-start",phase_box)
    third=first_text("held-span",phase_box,match("held-before-watch"))
    holding=first_text("held-span",(337,304,205,22),third)
    for label, start, length in (("watch",first,12),("rails",match("fence-action")-.45,3.5),
                                 ("held",holding-.25,4)):
        at=max(0,min(start,len(frames)/fps-length))
        subprocess.run([ffmpeg,"-nostdin","-v","error","-ss",str(at),"-i",str(movie),"-t",str(length),"-an",
                        "-c:v","libx264","-preset","veryfast","-crf","18","-threads","2","-map_metadata","-1",
                        "-movflags","+faststart",str(dest/(label+".mp4"))],check=True)
        cuts[label]={"start":at,"duration":length}
    for name in ("first-order","daybreak","treasury","open-job","fence-action","held-before-watch","held-span"):
        shutil.copy2(source/(name+".jpg"),dest/(name+".jpg"))
    return {"source":source.name,"cuts":cuts,"sha256":{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(dest.iterdir())}}


if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("ffmpeg")
    p.add_argument("before",type=Path)
    p.add_argument("after",type=Path)
    p.add_argument("out",type=Path)
    p.add_argument("--repeat-order",type=Path)
    args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=False)
    order=[args.before,args.after]
    if args.repeat_order:
        prior=json.loads(args.repeat_order.read_text())
        by_name={p.name:p for p in order}
        order=[by_name[prior[label]["source"]] for label in "AB"]
    else:
        secrets.SystemRandom().shuffle(order)
    key={label:prepare(args.ffmpeg,source,args.out/"blind"/label) for label,source in zip("AB",order)}
    (args.out/"key.json").write_text(json.dumps(key,indent=2)+"\n")
