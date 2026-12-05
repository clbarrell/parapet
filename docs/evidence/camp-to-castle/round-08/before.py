"""Record the original opening purchase at normal speed in a fresh browser."""
import argparse
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def capture(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        viewport = {"width": 1280, "height": 720}
        context = browser.new_context(viewport=viewport, record_video_dir=folder, record_video_size=viewport)
        page = context.new_page()
        page.goto(url)
        buy = page.locator('[data-project="rough"]')
        expect(buy).to_be_visible()
        page.wait_for_timeout(1200)
        started = monotonic()
        trace = []
        def record(action):
            trace.append({"action": action, "seconds": round(monotonic()-started,2),
                          "visible": page.locator("main").inner_text()})
            page.screenshot(path=folder/(action+".jpg"),quality=87)
        record("opening")
        page.wait_for_timeout(1500)
        buy.click()
        confirm = page.locator('[data-confirm]')
        expect(confirm).to_be_enabled()
        record("tent-preview")
        page.wait_for_timeout(1600)
        confirm.click()
        expect(page.locator('[data-gold]')).to_have_text("0 gold")
        record("paid-on-tent")
        page.wait_for_timeout(2000)
        page.locator('[data-watch]').click()
        record("watch-start")
        page.wait_for_timeout(2500)
        record("watch")
        video = page.video
        context.close()
        Path(video.path()).rename(folder/"opening.webm")
        (folder/"input.json").write_text(json.dumps(trace,indent=2)+"\n")
        browser.close()


if __name__=="__main__":
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument("url")
    args.add_argument("folder",type=Path)
    opts=args.parse_args()
    capture(opts.url,opts.folder)
