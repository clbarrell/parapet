"""Play the same sequence of earned purchases to day nine from the ordinary entry."""
import json
import sys
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright

url, output = sys.argv[1:]
folder = Path(output)
folder.mkdir(parents=True,exist_ok=False)
size = {"width":1280,"height":720}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",headless=True)
    ctx = browser.new_context(viewport=size,record_video_dir=folder,record_video_size=size)
    page = ctx.new_page()
    trace = []
    start = monotonic()
    def note(event, screenshot=False):
        trace.append({"event":event, "elapsed":round(monotonic()-start,2), "visible":page.locator("main").inner_text()})
        (folder/"session.json").write_text(json.dumps(trace,indent=2)+"\n")
        if screenshot:
            page.screenshot(path=folder/(event+".jpg"),quality=88)
    page.goto(url)
    canvas = page.locator("canvas")
    watch = page.locator("[data-watch]")
    confirm = page.locator("[data-confirm]")
    def project(id):
        page.locator(f'[data-project="{id}"]').click()
        if not confirm.is_enabled():
            canvas.press("Enter")
        confirm.click()
        note("bought-"+id)
    try:
        project("yard")
        canvas.press("e")
        canvas.press("c")
        for n in range(1,10):
            if n==9:
                note("begin-nine",True)
                page.wait_for_timeout(1400)
            watch.click()
            page.get_by_role("heading",name=f"Dawn after watch {n}",exact=True).wait_for(timeout=155000)
            note(f"dawn-{n}",n in (7,8,9))
            if n==9:
                page.wait_for_timeout(4500)
                break
            watch.click()
            if n==1:
                project("rough")
            elif n==2:
                project("hall")
            elif n==3:
                page.locator("[data-perimeter]").click()
                page.locator('[data-plan="meadow"]').click()
                confirm.click()
                note("bought-low-fence")
            elif n==4:
                page.locator("[data-raise]").click()
                confirm.click()
                page.wait_for_timeout(1500)
                page.mouse.click(865,495,button="right")
                expect(page.locator(".camp-status")).to_contain_text("meadow span")
                page.wait_for_timeout(13000)
                note("staffed-meadow",True)
            elif n==5:
                page.locator("[data-convert]").click()
                page.locator('[data-span="track"]').click()
                confirm.click()
                note("bought-track-gate")
            elif n==7:
                project("cottage")
    finally:
        video = page.video
        ctx.close()
        Path(video.path()).rename(folder/"day-nine.webm")
        browser.close()
