"""Record the same two-gold work yard purchase on either revision, using visible game inputs."""
import argparse
import json
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def record(url, out, previous):
    out.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        size = {"width": 1280, "height": 720}
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=size, record_video_dir=out, record_video_size=size)
        page = ctx.new_page()
        page.goto(url)
        gold = page.locator("[data-gold] b")
        expect(gold).to_have_text("2")
        page.wait_for_timeout(1000)
        # Headless Chrome omits the OS cursor in recordings. Draw the same input-only
        # cursor in both takes, at real pointer coordinates, without receiving hits.
        page.evaluate("""() => {
            const cursor = document.createElement('div');
            cursor.style.cssText = 'position:fixed;top:0;left:0;z-index:99999;width:15px;height:22px;background:white;pointer-events:none;clip-path:polygon(0 0,0 90%,28% 65%,55% 100%,73% 86%,49% 54%,94% 48%);';
            document.body.append(cursor);
            document.addEventListener('pointermove', e => {
                cursor.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
            }, {passive:true});
        }""")
        start = monotonic()
        log = []
        def still(name):
            log.append({"event": name, "seconds": round(monotonic()-start, 2), "visible": page.locator("main").inner_text()})
            page.screenshot(path=out/(name+".jpg"), quality=88)
            (out/"actions.json").write_text(json.dumps(log, indent=2)+"\n")
        def canvas_click(x, y):
            assert page.evaluate("p => document.elementFromPoint(...p)?.tagName", [x, y]) == "CANVAS"
            page.mouse.click(x, y)

        page.mouse.move(484, 139)
        page.wait_for_timeout(300)
        still("stake")
        canvas_click(484, 139)
        if previous:
            expect(page.locator('[data-pin="build-instruction"]')).to_be_visible()
            canvas_click(484, 166)
        expect(page.locator('[data-pin="quote"]')).to_contain_text("Work yard")
        expect(gold).to_have_text("2")
        still("fixed-footprint")
        for name, (x, y) in [("face-left", (322, 240)), ("face-right", (665, 237)), ("face-camp", (585, 357))]:
            page.mouse.move(x, y, steps=12)
            page.wait_for_timeout(380)
            expect(gold).to_have_text("2")
            still(name)
        if previous:
            page.get_by_role("button", name="Confirm", exact=True).click()
        else:
            canvas_click(585, 357)
        expect(gold).to_have_text("0")
        page.wait_for_timeout(600)
        still("purchased")
        video = page.video
        ctx.close()
        Path(video.path()).rename(out/"placement.webm")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out", type=Path)
    parser.add_argument("--previous", action="store_true")
    args = parser.parse_args()
    record(args.url, args.out, args.previous)
