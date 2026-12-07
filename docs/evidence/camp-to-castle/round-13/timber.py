"""Reach the original timber hall and inspect it and the work yard on the ordinary map."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def run(url, out):
    out.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        size = {"width": 1280, "height": 720}
        ctx = browser.new_context(viewport=size, record_video_dir=out, record_video_size=size)
        page = ctx.new_page()
        canvas = page.locator("canvas")
        watch = page.locator("[data-watch]")
        gold = page.locator("[data-gold] b").first
        log = []

        def pin(key):
            return page.locator(f'[data-pin="{key}"]')

        def take(label):
            log.append({"event": label, "seconds": round(page.evaluate("performance.now()") / 1000, 2),
                        "text": page.locator("main").inner_text()})
            (out / "actions.json").write_text(json.dumps(log, ensure_ascii=False, indent=2) + "\n")
            page.screenshot(path=out / (label + ".jpg"), quality=89)

        def buy(title, cost):
            expect(pin("quote")).to_contain_text(title)
            before = int(gold.inner_text())
            pin("confirm").click()
            expect(gold).to_have_text(str(before - cost))

        def inspect(label):
            for _ in range(65):
                canvas.press("]")
                if pin("map-focus").locator("b").inner_text() == label:
                    canvas.press("Enter")
                    return
            raise AssertionError(f"Missing map target {label}")

        def dawn(n):
            watch.click()
            expect(page.locator("[data-phase]")).to_have_text(f"Dawn · {n}",timeout=120000)
            watch.click()
            expect(page.locator("[data-phase]")).to_have_text(f"Watch {n+1}")

        try:
            page.goto(url)
            expect(gold).to_have_text("4")
            page.mouse.click(484, 139)
            buy("Work yard", 2)
            page.mouse.click(712, 545)
            page.mouse.click(615, 545)
            buy("Track yard", 1)
            dawn(1)
            inspect("Main tent")
            buy("Rough hall", 2)
            inspect("Rough hall")
            buy("Timber hall", 2)
            dawn(2)
            take("timber-settlement")
            page.mouse.click(737, 249)
            page.wait_for_timeout(700)
            take("inside-hall")
            page.mouse.click(482, 143)
            page.wait_for_timeout(700)
            take("inside-yard")
            inspect("Meadow span")
            take("meadow-span")
            if pin("raise").is_visible():
                pin("raise").click()
                take("fence-preview")
                buy("Bank and palisade", 2)
                take("raised-fence")
        finally:
            video = page.video
            ctx.close()
            Path(video.path()).rename(out / "timber.webm")
            browser.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("url")
    p.add_argument("out", type=Path)
    args = p.parse_args()
    run(args.url, args.out)
