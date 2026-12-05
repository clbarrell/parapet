"""Replay the newcomer's non-gate wall order using only the visible game UI."""
import argparse
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright


def run(url, folder, send_order, expected):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty output directory")
    viewport = {"width": 1280, "height": 720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        context = browser.new_context(viewport=viewport, record_video_dir=folder,
                                      record_video_size=viewport)
        page = context.new_page()
        video = page.video
        start = time.monotonic()
        observations = []
        page.goto(url)
        canvas = page.locator("canvas")
        watch = page.locator("[data-watch]")
        confirm = page.locator("[data-confirm]")

        def note(label, photo=False):
            observations.append({"event": label, "elapsed": round(time.monotonic()-start, 2),
                                 "visible": page.locator("main").inner_text()})
            (folder/"session.json").write_text(json.dumps(observations, indent=2)+"\n")
            if photo:
                page.screenshot(path=folder/(label+".jpg"), quality=88)

        def next_dawn(n):
            watch.click()
            page.get_by_role("heading", name=f"Dawn after watch {n}", exact=True).wait_for(timeout=160000)
            note(f"dawn-{n}", n >= 3)
            watch.click()

        try:
            page.locator('[data-project="yard"]').click()
            canvas.press("Enter")
            confirm.click()
            canvas.press("e")
            canvas.press("c")
            next_dawn(1)
            next_dawn(2)
            assert page.locator("[data-gold]").inner_text() == "4 gold"
            page.locator("[data-perimeter]").click()
            page.locator('[data-plan="meadow"]').click()
            confirm.click()
            canvas.press("h")
            page.wait_for_timeout(2500)
            for _ in range(4):
                canvas.press("a")
            page.wait_for_timeout(1800)
            next_dawn(3)
            page.locator('[data-repair="meadow"]').click()
            page.locator("[data-convert]").click()
            page.locator('[data-span="track"]').click()
            confirm.click()
            # Start with the same resident in the same place and a separate, barred track gate.
            note("before-order", True)
            page.wait_for_timeout(1200)
            page.mouse.move(865, 495, steps=10)
            page.wait_for_timeout(700)
            if send_order:
                page.mouse.click(865, 495, button="right")
            note("issued", True)
            page.wait_for_timeout(1200)
            page.mouse.click(1010, 598)
            note("after-primary-click", True)
            page.wait_for_timeout(12000)
            note("before-watch", True)
            watch.click()
            page.get_by_role("heading", name="Dawn after watch 4", exact=True).wait_for(timeout=160000)
            note("fourth-dawn", True)
            outcome = observations[-1]["visible"]
            assert "3 sacks" in outcome and "All 3 residents are safe" in outcome
            if expected == "hold":
                assert "Maud turned the prowler back." in outcome and "Repair meadow span" not in outcome
                assert "walking to the meadow span" in next(x["visible"] for x in observations if x["event"] == "issued")
                assert "Maud holding" in next(x["visible"] for x in observations if x["event"] == "before-watch")
            else:
                assert "held but split" in outcome and "Repair meadow span" in outcome
            page.wait_for_timeout(1000)
        finally:
            context.close()
            Path(video.path()).rename(folder/"wall-order.webm")
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--no-order", action="store_true")
    parser.add_argument("--expect", choices=["hold","split"], required=True)
    args = parser.parse_args()
    run(args.url, args.folder, not args.no_order, args.expect)
