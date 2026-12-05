"""Grow the original shelter and a chosen meadow fence through both paid stages."""
import json
import sys
from pathlib import Path
from time import monotonic
from playwright.sync_api import expect, sync_playwright


def replay(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    size = {"width":1280, "height":720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome",headless=True)
        ctx = browser.new_context(viewport=size,record_video_dir=folder,record_video_size=size)
        page = ctx.new_page()
        start = monotonic()
        trace = []
        page.goto(url)
        canvas = page.locator("canvas")
        confirm = page.locator("[data-confirm]")
        watch = page.locator("[data-watch]")
        gold = page.locator("[data-gold]")

        def record(event):
            trace.append({"event":event, "elapsed":round(monotonic()-start,2),
                          "screen":page.locator("main").inner_text()})
            (folder/"session.json").write_text(json.dumps(trace,indent=2)+"\n")
            page.screenshot(path=folder/(event+".jpg"),quality=88)

        def dawn(n):
            page.get_by_role("heading",name=f"Dawn after watch {n}",exact=True).wait_for(timeout=160000)
            record(f"dawn-{n}")
            watch.click()

        def pay(cost):
            before = int(gold.inner_text().split()[0])
            expect(confirm).to_be_enabled()
            confirm.click()
            expect(gold).to_have_text(f"{before-cost} gold")

        try:
            canvas.wait_for()
            page.wait_for_timeout(700)
            record("original-tent")
            page.mouse.click(743,267)
            expect(confirm).to_be_visible()
            record("tent-target")
            page.locator("[data-cancel]").click()
            expect(gold).to_have_text("2 gold")
            page.locator('[data-project="rough"]').click()
            pay(2)
            record("rough-hall")
            canvas.press("e")
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(2200)
            watch.click()
            dawn(1)
            page.locator('[data-project="hall"]').click()
            record("hall-target")
            pay(2)
            record("timber-hall")
            canvas.press("c")
            watch.click()
            page.wait_for_timeout(4500)
            record("hall-in-use")
            dawn(2)
            page.locator("[data-perimeter]").click()
            page.locator('[data-plan="meadow"]').click()
            record("fence-target")
            pay(2)
            record("low-fence")
            canvas.press("h")
            page.wait_for_timeout(3000)
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(1700)
            watch.click()
            dawn(3)
            page.locator('[data-project="yard"]').click()
            canvas.press("Enter")
            pay(2)
            record("work-yard")
            canvas.press("c")
            watch.click()
            dawn(4)
            page.locator("[data-raise]").click()
            record("palisade-target")
            pay(2)
            page.wait_for_timeout(1000)
            record("raised-palisade")
            page.mouse.click(865,495,button="right")
            record("raised-wall-order")
            page.wait_for_timeout(12000)
            watch.click()
            dawn(5)
            screens = {row["event"]:row["screen"] for row in trace}
            assert "same entrance" in screens["tent-target"]
            assert "One sack was stolen" in screens["dawn-1"]
            assert "sheltered in the timber hall" in screens["hall-in-use"]
            assert "climbed over the low fence" in screens["dawn-3"]
            assert "walking to the meadow span" in screens["raised-wall-order"]
            assert "Maud turned the prowler back" in screens["dawn-5"]
            assert "1 sack" in screens["dawn-5"] and "All 3 residents are safe" in screens["dawn-5"]
        finally:
            video = page.video
            ctx.close()
            Path(video.path()).rename(folder/"upgrade-run.webm")
            browser.close()


if __name__ == "__main__":
    replay(sys.argv[1],Path(sys.argv[2]))
