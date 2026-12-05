"""Repeat the reviewed settlement purchases through the ninth watch, then invest its earnings."""
import json
import re
import sys
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def replay(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    size = {"width": 1280, "height": 720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
        page = ctx.new_page()
        started = monotonic()
        page.goto(url)
        canvas = page.locator("canvas")
        watch = page.locator("[data-watch]")
        confirm = page.locator("[data-confirm]")
        balance = page.locator("[data-gold]")
        observations = []

        def gold():
            return int(re.search(r'\d+', balance.inner_text()).group())

        def observe(event, photo=False):
            observations.append({"event":event, "elapsed":round(monotonic()-started,2),
                                 "gold":gold(), "visible":page.locator("main").inner_text()})
            (folder/"session.json").write_text(json.dumps(observations,indent=2)+"\n")
            if photo:
                page.screenshot(path=folder/(event+".jpg"),quality=88)

        def buy(project):
            page.locator(f'[data-project="{project}"]').click()
            if not confirm.is_enabled():
                canvas.press("Enter")
            before = gold()
            expect(confirm).to_be_enabled()
            if project=="stores":
                observe("stores-preview",True)
            confirm.click()
            assert gold()<before, project
            observe("bought-"+project, project in {"lookout","stores","cottage"})

        try:
            buy("yard")
            canvas.press("e")
            canvas.press("c")
            for n in range(1,10):
                before = gold()
                if n==9:
                    observe("begin-nine",True)
                    page.wait_for_timeout(1500)
                    assert gold()==before
                watch.click()
                if n==1:
                    page.wait_for_timeout(3500)
                    observe("night-one",True)
                if n in (6,8,9):
                    page.wait_for_timeout(2800)
                    observe(f"watch-{n}-active",True)
                if n==8:
                    marker = page.locator(".camp-warning")
                    marker.wait_for(state="visible", timeout=40000)
                    observe("first-light-cue",True)
                    post = page.locator("[data-wall-post]")
                    if post.is_visible():
                        post.click()
                        observe("first-light-response",True)
                        page.wait_for_timeout(3400)
                        observe("first-light-movement",True)
                watch.filter(has_text=re.compile(rf'prepare for watch {n+1}\b',re.I)).wait_for(timeout=150000)
                assert gold()>=before
                observe(f"settled-{n}",n in (1,7,8,9))
                if n==9:
                    page.wait_for_timeout(4500)
                watch.click()
                if n==1:
                    buy("rough")
                elif n==2:
                    buy("hall")
                elif n==3:
                    page.locator("[data-perimeter]").click()
                    page.locator('[data-plan="meadow"]').click()
                    confirm.click()
                    observe("low-fence")
                elif n==4:
                    page.locator("[data-raise]").click()
                    confirm.click()
                    page.wait_for_timeout(1500)
                    page.mouse.click(865,495,button="right")
                    expect(page.locator(".camp-status")).to_contain_text("meadow span")
                    page.wait_for_timeout(13500)
                    observe("staffed-meadow")
                elif n==5:
                    page.locator("[data-convert]").click()
                    page.locator('[data-span="track"]').click()
                    confirm.click()
                    observe("track-gate")
                elif n==6:
                    buy("lookout")
                    canvas.press("e")
                    page.get_by_role("button",name=re.compile(r"(staff|post at|assign).*(lookout|platform)",re.I)).click()
                    observe("assigned-lookout",True)
                    canvas.press("q")
                elif n==7:
                    buy("cottage")
                elif n==9:
                    buy("stores")
            observe("next-choice",True)
            by_event = {e["event"]:e for e in observations}
            assert re.search(r"\+1 from (Bram|Nell) at the yard", by_event["settled-1"]["visible"])
            assert "Maud turned the raiders back" in by_event["settled-8"]["visible"]
            assert "+1 from Rowan" in by_event["settled-9"]["visible"]
            assert by_event["settled-9"]["gold"] - by_event["bought-stores"]["gold"] == 5
        finally:
            video = page.video
            ctx.close()
            Path(video.path()).rename(folder/"nine-watches.webm")
            browser.close()


if __name__=="__main__":
    replay(sys.argv[1], Path(sys.argv[2]))
