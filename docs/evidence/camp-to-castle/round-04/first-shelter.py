"""Show the first available shelter improvement from a clean campaign opening."""
import json
import sys
from pathlib import Path
from time import monotonic

from playwright.sync_api import sync_playwright


def capture(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty output directory")
    size = {"width":1280, "height":720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome",headless=True)
        ctx = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
        page = ctx.new_page()
        start = monotonic()
        events = []
        def record(name):
            events.append({"event":name, "elapsed":round(monotonic()-start,2),
                           "visible":page.locator("main").inner_text()})
            page.screenshot(path=folder/(name+".jpg"),quality=88)
        page.goto(url)
        canvas = page.locator("canvas")
        canvas.wait_for()
        page.wait_for_timeout(1500)
        record("tents")
        primitive = page.locator('[data-project="rough"]')
        staged = primitive.count() > 0 and primitive.is_visible()
        (primitive if staged else page.locator('[data-project="hall"]')).click()
        page.wait_for_timeout(1200)
        record("proposed")
        confirm = page.locator("[data-confirm]")
        if not confirm.is_enabled():
            canvas.press("Enter")
        page.wait_for_timeout(1600)
        record("confirmation")
        confirm.click()
        page.wait_for_timeout(2900)
        record("first-shelter")
        (folder/"session.json").write_text(json.dumps(events,indent=2)+"\n")
        video = page.video
        ctx.close()
        Path(video.path()).rename(folder/"first-shelter.webm")
        browser.close()


if __name__ == "__main__":
    capture(sys.argv[1],Path(sys.argv[2]))
