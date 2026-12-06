"""Reject a site, cancel a purchase and post a resident on the ordinary opening map."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def check(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    steps = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.goto(url)
        canvas = page.locator("canvas")
        pin = lambda name: page.locator(f'[data-pin="{name}"]')
        gold = page.locator("[data-gold] b")
        expect(gold).to_have_text("2")
        page.wait_for_timeout(1200)

        def click(x, y, button="left"):
            assert page.evaluate("p => document.elementFromPoint(...p)?.tagName", [x, y]) == "CANVAS"
            page.mouse.click(x, y, button=button)

        def record(label):
            steps.append({"action": label, "gold": gold.inner_text(), "visible": page.locator("main").inner_text()})
            page.screenshot(path=folder/(label+".jpg"), quality=87)
            (folder/"actions.json").write_text(json.dumps(steps, indent=2)+"\n")

        click(795, 401)
        expect(pin("build-instruction")).to_contain_text("Work yard")
        click(200, 60)
        expect(pin("quote")).to_contain_text("open bluff")
        expect(pin("confirm")).to_have_count(0)
        record("invalid-footprint")
        canvas.press("Escape")
        expect(gold).to_have_text("2")
        click(737, 249)
        expect(pin("quote")).to_contain_text("Rough hall")
        pin("cancel").click()
        expect(gold).to_have_text("2")
        record("cancelled-at-roof")
        click(602, 397)
        expect(pin("resident")).to_contain_text("Maud")
        click(920, 480, "right")
        expect(pin("destination")).to_contain_text("Maud")
        record("right-click-order")
        click(1035, 488)
        expect(pin("resident")).to_have_count(0)
        record("left-click-deselect")
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    check(args.url, args.output)
