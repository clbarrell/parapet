"""Capture the first watch from beginning to dawn at ten frames per game second."""
import argparse
import json
from datetime import datetime,timedelta,timezone
from pathlib import Path
from shutil import copyfile
import subprocess
from playwright.sync_api import expect,sync_playwright

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("url")
p.add_argument("out",type=Path)
p.add_argument("ffmpeg")
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=False)
frames=a.out/"frames"
frames.mkdir()
summary=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True)
    for phone in (False,True):
        size={"width":390,"height":844} if phone else {"width":1280,"height":720}
        page=browser.new_page(viewport=size,has_touch=phone,is_mobile=phone,device_scale_factor=1)
        origin=datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(a.url)
        page.clock.pause_at(origin+timedelta(seconds=5))
        page.evaluate("""()=>{window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),100);
                           window.cancelAnimationFrame=id=>clearTimeout(id)}""")
        page.clock.run_for(200)
        page.locator("[data-watch]").click()
        phase=page.locator("[data-phase]")
        threat=page.locator("[data-pin=threat]")
        expect(phase).to_have_text("On watch 1")
        for i in range(800):
            if i==30:
                expect(threat).to_contain_text("Guard grain with Maud")
                if phone: threat.tap()
                else: threat.click()
            if not phone:
                page.screenshot(path=frames/f"frame-{i:03}.jpg",quality=88)
                if i%10==0:
                    summary.append({"seconds":i/10,"hud":page.locator(".alder-clock").inner_text(),
                                    "threat":threat.inner_text() if threat.count() else None})
            elif i==late:
                page.screenshot(path=a.out/"4.jpg",quality=90)
            if phase.inner_text()=="Dawn · 1":
                assert page.locator("[data-grain] b").inner_text()=="3"
                break
            page.clock.run_for(100)
        else: raise AssertionError("Did not reach first dawn")
        if not phone:
            length=i
            late=round(length*.85)
            for k,n in enumerate([round(length*.14),round(length*.54),late],1):
                copyfile(frames/f"frame-{n:03}.jpg",a.out/f"{k}.jpg")
        page.close()
    browser.close()
(a.out/"actions.json").write_text(json.dumps({"order_second":3,"dawn_second":length/10,"samples":summary},indent=2)+"\n")
subprocess.run([a.ffmpeg,"-nostdin","-v","error","-framerate","10","-i",str(frames/"frame-%03d.jpg"),"-an",
                "-c:v","libx264","-threads","2","-crf","19","-pix_fmt","yuv420p","-movflags","+faststart",str(a.out/"night.mp4")],check=True)
