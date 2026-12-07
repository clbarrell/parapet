"""Buy both hall upgrades in the ordinary game and photograph the first from three sides."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def capture(url, out):
    out.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        try:
            page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=2)
            page.goto(url)
            canvas = page.locator("canvas")
            gold = page.locator("[data-gold] b")
            quote = page.locator('[data-pin="quote"]')
            confirm = page.locator('[data-pin="confirm"]')
            expect(gold).to_have_text("4")
            page.mouse.click(733, 252)
            expect(quote).to_contain_text("Rough hall")
            confirm.click()
            expect(gold).to_have_text("2")
            page.mouse.move(1100, 620)
            canvas.press("Escape")
            page.wait_for_timeout(1200)
            page.screenshot(path=out / "camp.jpg", quality=91)
            for _ in range(4):
                canvas.press("=")
            page.wait_for_timeout(1400)
            page.screenshot(path=out / "front.jpg", clip={"x":585,"y":60,"width":405,"height":345}, quality=94)
            for name, steps in [("quarter", 4), ("rear", 9)]:
                for _ in range(steps):
                    canvas.press("ArrowLeft")
                page.wait_for_timeout(1400)
                page.screenshot(path=out / f"{name}.jpg", quality=91)
            for _ in range(70):
                canvas.press("]")
                if page.locator('[data-pin="map-focus"] b').inner_text() == "Rough hall":
                    canvas.press("Enter")
                    break
            expect(quote).to_contain_text("Timber hall")
            confirm.click()
            expect(gold).to_have_text("0")
            (out / "result.json").write_text(json.dumps({
                "paid_upgrades": ["Rough hall", "Timber hall"], "gold_after_upgrades": [2, 0],
                "viewport": [1280, 720], "device_scale_factor": 2,
                "final_hud": page.locator("main").inner_text()
            }, indent=2) + "\n")
        finally:
            browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    capture(args.url, args.out)
