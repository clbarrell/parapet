"""Play the same camp from tents through a mixed yard and its last curtain span."""
import json
import re
import argparse
from pathlib import Path
from time import monotonic

from playwright.sync_api import expect, sync_playwright
from timber_start import timber_start


def run(url, folder, review_port=None):
    folder.mkdir(parents=True, exist_ok=False)
    size = {"width":1280, "height":720}
    with sync_playwright() as pw:
        flags = [f"--remote-debugging-port={review_port}", "--remote-debugging-address=127.0.0.1"] if review_port else []
        browser = pw.chromium.launch(channel="chrome", headless=True, args=flags)
        context = browser.new_context(viewport=size, record_video_dir=folder, record_video_size=size)
        page = context.new_page()
        try:
            page.goto(url)
            start = monotonic()
            timber_start(page, folder)
            watch = page.locator("[data-watch]")
            confirm = page.locator("[data-confirm]")
            cancel = page.locator("[data-cancel]")
            mason = page.locator('[data-project="mason"]')
            gatehouse = page.locator("[data-stone-gate]")
            curtain = page.locator("[data-stone-wall]")
            trace = []
            number = 7

            def gold():
                return int(re.search(r"\d+", page.locator("[data-gold]").inner_text()).group())

            def record(action):
                trace.append({"action": action, "seconds": round(monotonic()-start,2),
                              "gold": gold(), "screen": page.locator("main").inner_text()})
                (folder / "masonry.json").write_text(json.dumps(trace, indent=2) + "\n")
                page.screenshot(path=folder / (action+".jpg"), quality=86)

            def settle():
                nonlocal number
                watch.click()
                order = page.locator("[data-wall-post]")
                if number == 8:
                    order.wait_for(timeout=60000)
                    record("first-light-preview")
                    order.click()
                    record("first-light-order")
                    page.wait_for_timeout(2500)
                    record("crossing-the-yard")
                watch.filter(has_text=re.compile(rf"prepare for watch {number+1}\b", re.I)).wait_for(timeout=150000)
                record(f"dawn-{number}")
                watch.click()
                number += 1

            def enough(cost):
                while gold() < cost:
                    settle()

            def repair(span):
                button = page.locator(f'[data-repair="{span}"]')
                if button.is_visible():
                    enough(1)
                    before = gold()
                    button.click()
                    assert gold() == before-1
                    record(f"repaired-{span}")

            # Try to place the yard outside the enclosure through the ordinary pointer.
            before = gold()
            mason.click()
            for x,y in [(1080,114),(1060,215),(600,270)]:
                page.mouse.click(x,y)
                if confirm.is_disabled() and page.locator(".camp-build-note.is-invalid").is_visible():
                    break
            expect(confirm).to_be_disabled()
            expect(page.locator(".camp-build-note.is-invalid")).to_be_visible()
            record("invalid-mason")
            cancel.click()
            assert gold() == before

            mason.click()
            page.locator("canvas").press("Enter")
            record("mason-preview")
            page.wait_for_timeout(1200)
            confirm.click()
            assert gold() == before-3
            record("working-mason")
            page.wait_for_timeout(1200)
            settle()
            repair("track")
            enough(4)
            page.locator("[data-gate-post]").click()
            expect(page.locator(".camp-status")).to_contain_text(re.compile(r"holding|posted|on the gate|at the gate",re.I),timeout=35000)
            before = gold()
            gatehouse.click()
            record("gatehouse-preview")
            cancel.click()
            assert gold() == before
            gatehouse.click()
            page.wait_for_timeout(1000)
            confirm.click()
            assert gold() == before-4
            record("mixed-gatehouse")
            expect(page.locator("[data-gate-leaves]")).to_contain_text("Open")

            # Exercise the same opening and leaves between watches.
            page.locator("[data-gate-leaves]").click()
            expect(page.locator("[data-gate-leaves]")).to_contain_text("Bar")
            record("stone-gate-open")
            page.locator("[data-gate-leaves]").click()
            settle()
            for span in ["back","west","track","meadow"]:
                # A watched or damaged span can be repaired before the separately priced upgrade.
                enough(4)
                repair(span)
                enough(3)
                before = gold()
                curtain.click()
                page.locator(f'[data-span="{span}"]').click()
                expect(confirm).to_be_enabled()
                record("curtain-preview-"+span)
                confirm.click()
                assert gold() == before-3
                record("stone-"+span)
            expect(page.locator(".camp-heading h1")).to_contain_text("Stone curtain")
            expect(curtain).to_be_hidden()
            expect(page.locator("main")).to_contain_text("4 of 4 beds occupied")
            record("completed-circuit")
            if review_port:
                print(f"Stone settlement ready on loopback port {review_port}", flush=True)
                page.wait_for_event("close", timeout=0)
        finally:
            video = page.video
            context.close()
            Path(video.path()).rename(folder/"masonry.webm")
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output", type=Path)
    parser.add_argument("--review-port", type=int, help="Leave the completed circuit open and keep recording.")
    args = parser.parse_args()
    run(args.url, args.output, args.review_port)
