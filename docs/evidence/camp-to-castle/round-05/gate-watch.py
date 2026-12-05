"""Compare the first watch after converting different gates on the same meadow line."""
import argparse
import json
import re
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright


def play(url, folder, gate, respond, expected):
    folder.mkdir(parents=True, exist_ok=False)
    size = {"width":1280, "height":720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
        page = ctx.new_page()
        t0 = monotonic()
        trace = []
        page.goto(url)
        canvas = page.locator("canvas")
        confirm = page.locator("[data-confirm]")
        watch = page.locator("[data-watch]")

        def mark(event, image=False):
            trace.append({"event":event, "elapsed":round(monotonic()-t0,2), "visible":page.locator("main").inner_text()})
            (folder/"session.json").write_text(json.dumps(trace, indent=2)+"\n")
            if image:
                page.screenshot(path=folder/(event+".jpg"),quality=88)

        def settle(n):
            watch.filter(has_text=re.compile(rf'prepare for watch {n+1}\b',re.I)).wait_for(timeout=150000)
            mark(f"after-{n}", n==4)

        try:
            page.locator('[data-project="yard"]').click()
            if not confirm.is_enabled():
                canvas.press("Enter")
            confirm.click()
            canvas.press("e")
            canvas.press("c")
            for n in (1,2,3):
                watch.click()
                if n==1:
                    page.wait_for_timeout(2800)
                    mark("first-night",True)
                settle(n)
                watch.click()
                if n==1:
                    page.locator("[data-perimeter]").click()
                    page.locator('[data-plan="meadow"]').click()
                    confirm.click()
                elif n==2:
                    page.locator("[data-raise]").click()
                    confirm.click()
                    page.wait_for_timeout(1800)
                    page.mouse.click(865,495,button="right")
                    expect(page.locator(".camp-status")).to_contain_text("meadow span")
                    page.wait_for_timeout(13500)
            mark("before-gate", True)
            page.locator("[data-convert]").click()
            page.locator(f'[data-span="{gate}"]').click()
            page.wait_for_timeout(1200)
            mark("gate-preview",True)
            confirm.click()
            page.wait_for_timeout(1400)
            mark("chosen-gate",True)
            watch.click()
            begun = monotonic()
            sent = False
            last = ""
            while not watch.is_visible():
                if monotonic()-begun > 100:
                    raise RuntimeError("Fourth watch did not settle")
                heading = page.locator(".camp-title h2").inner_text()
                if heading != last:
                    mark(f"watch-4-{len(trace)}", True)
                    last = heading
                post = page.locator("[data-wall-post]")
                if respond and not sent and post.is_visible() and post.is_enabled():
                    mark("live-cue",True)
                    post.click()
                    mark("live-order",True)
                    sent = True
                page.wait_for_timeout(150)
            settle(4)
            if expected:
                outcome = trace[-1]["visible"]
                assert ("Maud turned the prowler back" if expected=="hold" else f"The {gate} span held but split") in outcome
                if respond:
                    assert sent and f"holding the {gate} span" in outcome
            page.wait_for_timeout(1700)
        finally:
            video = page.video
            ctx.close()
            Path(video.path()).rename(folder/"gate-watch.webm")
            browser.close()


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("folder",type=Path)
    parser.add_argument("--gate",choices=["west","track","meadow","back"],default="track")
    parser.add_argument("--respond",action="store_true")
    parser.add_argument("--expect",choices=["hold","damage"])
    args=parser.parse_args()
    play(args.url,args.folder,args.gate,args.respond,args.expect)
