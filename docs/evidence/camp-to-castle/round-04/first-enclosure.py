"""Capture the first paid meadow enclosure after the same two opening watches."""
import json
import sys
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright

url, output = sys.argv[1:]
out = Path(output)
out.mkdir(parents=True, exist_ok=False)
size = {"width":1280, "height":720}
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",headless=True)
    ctx = browser.new_context(viewport=size, record_video_dir=out, record_video_size=size)
    page = ctx.new_page()
    t0 = monotonic()
    trace = []
    def record(name):
        trace.append({"frame":name, "elapsed":round(monotonic()-t0,2), "screen":page.locator("main").inner_text()})
        page.screenshot(path=out/(name+".jpg"), quality=88)
    page.goto(url)
    canvas = page.locator("canvas")
    watch = page.locator("[data-watch]")
    confirm = page.locator("[data-confirm]")
    page.locator('[data-project="yard"]').click()
    canvas.press("Enter")
    confirm.click()
    canvas.press("e")
    canvas.press("c")
    for n in (1,2):
        watch.click()
        page.get_by_role("heading", name=f"Dawn after watch {n}", exact=True).wait_for(timeout=150000)
        watch.click()
    page.wait_for_timeout(1200)
    record("before")
    page.locator("[data-perimeter]").click()
    page.wait_for_timeout(1300)
    page.locator('[data-plan="meadow"]').click()
    page.wait_for_timeout(1800)
    record("chosen")
    confirm.click()
    page.wait_for_timeout(2700)
    record("built")
    (out/"session.json").write_text(json.dumps(trace,indent=2)+"\n")
    video = page.video
    ctx.close()
    Path(video.path()).rename(out/"first-enclosure.webm")
    browser.close()
