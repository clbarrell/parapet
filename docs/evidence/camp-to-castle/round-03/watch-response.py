"""Use the live footstep cue from the ordinary opening to the third watch."""
import json
import sys
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright

url, output = sys.argv[1:]
folder = Path(output)
folder.mkdir(parents=True,exist_ok=False)
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome", headless=True)
    size = {"width":1280,"height":720}
    ctx = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
    page = ctx.new_page()
    page.goto(url)
    start = monotonic()
    watch = page.locator("[data-watch]")
    canvas = page.locator("canvas")
    confirm = page.locator("[data-confirm]")
    observations = []
    def observe(event):
        observations.append({"event":event, "elapsed":round(monotonic()-start,2), "screen":page.locator("main").inner_text()})
        page.screenshot(path=folder/(event+".jpg"),quality=87)
        (folder/"session.json").write_text(json.dumps(observations,indent=2)+"\n")
    page.locator('[data-project="yard"]').click()
    canvas.press("Enter")
    confirm.click()
    canvas.press("e")
    for n in (1,2):
        if n==2:
            canvas.press("c")
        watch.click()
        page.get_by_role("heading",name=f"Dawn after watch {n}",exact=True).wait_for(timeout=160000)
        watch.click()
    page.locator("[data-perimeter]").click()
    page.locator('[data-plan="track"]').click()
    confirm.click()
    canvas.press("h")
    page.wait_for_timeout(3000)
    watch.click()
    page.get_by_role("heading",name="Footsteps by the meadow span",exact=True).wait_for(timeout=60000)
    observe("footsteps")
    page.mouse.click(908,412,button="right")
    observe("live-order")
    page.get_by_role("heading",name="Dawn after watch 3",exact=True).wait_for(timeout=150000)
    observe("dawn")
    assert "Maud turned the prowler back." in observations[-1]["screen"]
    assert page.locator("[data-repair]:visible").count()==0
    video = page.video
    ctx.close()
    Path(video.path()).rename(folder/"live-order.webm")
    browser.close()
