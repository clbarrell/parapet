"""Film the ordinary first-light group passing the paid Track yard's open rails."""
import argparse
from datetime import datetime,timedelta,timezone
from pathlib import Path
import subprocess
from playwright.sync_api import expect,sync_playwright

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("url")
p.add_argument("out",type=Path)
p.add_argument("ffmpeg")
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=False)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True)
    page=browser.new_page(viewport={"width":1280,"height":720},reduced_motion="reduce")
    origin=datetime.now(timezone.utc)
    page.clock.install(time=origin)
    page.goto(a.url)
    page.clock.pause_at(origin+timedelta(seconds=4))
    page.evaluate("""()=>{window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),100);
                    window.cancelAnimationFrame=id=>clearTimeout(id)}""")
    def step(ms): page.clock.run_for(ms)
    step(250)
    page.mouse.click(712,545);step(150);page.mouse.click(615,545);step(150)
    page.locator('[data-pin="confirm"]').click()
    step(250)
    page.locator("canvas").press("e")
    page.mouse.click(168,185,button="right")
    step(800)
    page.locator("canvas").press("Escape")
    watch=page.locator("[data-watch]")
    phase=page.locator("[data-phase]")
    for n in range(1,8):
        watch.click();step(120)
        for _ in range(85):
            if phase.inner_text()==f"Dawn · {n}": break
            step(900)
        else: raise AssertionError(phase.inner_text())
    watch.click()
    expect(phase).to_have_text("First light · 8")
    watch.click()
    step(9900)
    for i in range(73):
        page.screenshot(path=a.out/f"frame-{i:03}.jpg",quality=88)
        step(100)
    browser.close()
subprocess.run([a.ffmpeg,"-nostdin","-v","error","-framerate","10","-i",str(a.out/"frame-%03d.jpg"),
                "-an","-c:v","libx264","-threads","2","-crf","20","-pix_fmt","yuv420p","-movflags","+faststart",
                str(a.out/"track-entrance.mp4")],check=True)
