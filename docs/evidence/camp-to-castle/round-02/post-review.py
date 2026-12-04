"""Capture the same resident order, camera and meadow on two independently served revisions."""
from pathlib import Path
import json
import sys
from time import monotonic

from playwright.sync_api import sync_playwright


def capture(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Use an empty output directory")
    size = {"width":1280,"height":720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size,record_video_dir=folder,record_video_size=size)
        page = ctx.new_page()
        t0 = monotonic()
        page.goto(url)
        watch = page.locator("[data-watch]")
        watch.click()
        page.get_by_role("heading",name="Dawn after watch 1",exact=True).wait_for(timeout=180000)
        watch.click()
        canvas = page.locator("canvas")
        canvas.press("e")
        canvas.press("e")
        assert "Nell" in page.locator(".camp-status").inner_text()
        page.wait_for_timeout(1200)
        log = []
        for x,y in [(430,352),(923,453)]:
            page.mouse.move(x,y,steps=12)
            page.wait_for_timeout(700)
            log.append({"time":monotonic()-t0,"hover":[x,y],"ui":page.locator("main").inner_text()})
        page.mouse.click(923,453)
        page.wait_for_timeout(2400)
        log.append({"time":monotonic()-t0,"order":[923,453],"ui":page.locator("main").inner_text()})
        page.screenshot(path=folder/"post.jpg",quality=90)
        (folder/"observations.json").write_text(json.dumps(log,indent=2)+"\n")
        video=Path(page.video.path())
        ctx.close()
        browser.close()
        video.rename(folder/"post.webm")


if __name__=="__main__":
    capture(sys.argv[1],Path(sys.argv[2]))
