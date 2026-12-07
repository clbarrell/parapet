"""Capture the same paid cottage and arriving worker at the ordinary play zoom."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def run(url, out):
    out.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        size = {"width": 1280, "height": 720}
        context = browser.new_context(viewport=size, record_video_dir=out, record_video_size=size)
        page = context.new_page()
        page.goto(url)
        canvas = page.locator("canvas")
        gold = page.locator("[data-gold] b").first
        watch = page.locator("[data-watch]")
        phase = page.locator("[data-phase]")
        log = []

        def record(name):
            log.append({"event": name, "seconds": round(page.evaluate("performance.now()") / 1000, 2),
                        "text": page.locator("main").inner_text()})
            page.screenshot(path=out / (name + ".jpg"), quality=90)
            (out / "actions.json").write_text(json.dumps(log, ensure_ascii=False, indent=2) + "\n")

        def finish_watch(n):
            watch.click()
            expect(phase).to_have_text(f"Dawn · {n}", timeout=120000)

        expect(watch).to_have_text("Begin watch")
        page.wait_for_timeout(600)
        record("opening")
        finish_watch(1)
        watch.click()
        expect(phase).to_have_text("Watch 2")
        before = int(gold.inner_text())
        page.mouse.click(558, 239)
        expect(page.locator("[data-pin=quote]")).to_contain_text("Cottage")
        page.mouse.move(585, 357, steps=8)
        page.wait_for_timeout(450)
        record("preview")
        page.mouse.click(585, 357)
        expect(gold).to_have_text(str(before - 4))
        page.wait_for_timeout(400)
        record("empty-bed")
        finish_watch(2)
        page.wait_for_timeout(600)
        record("arrival")
        watch.click()
        expect(phase).to_have_text("Watch 3")
        resident = page.locator("[data-pin=resident]")
        for _ in range(6):
            canvas.press("e")
            if resident.count() and "Rowan" in resident.inner_text():
                break
        expect(resident).to_contain_text("Rowan")
        page.wait_for_timeout(600)
        record("resident")
        page.locator("[data-gold]").click()
        page.wait_for_timeout(500)
        record("earnings")
        video = page.video
        context.close()
        Path(video.path()).rename(out / "ordinary.webm")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    run(args.url, args.out)
