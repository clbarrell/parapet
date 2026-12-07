"""Photograph the same bend with ordinary camera controls in two local builds."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def capture(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chrome")
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.on("pageerror", lambda error: errors.append(str(error)))
        def console_message(message):
            source = message.location.get("url", "")
            if message.type == "error" and not source.endswith("/favicon.ico"):
                errors.append(f"{source} {message.text}")
            elif "using fallback art" in message.text.lower():
                errors.append(message.text)

        page.on("console", console_message)
        page.goto(url)
        page.wait_for_load_state("networkidle")
        canvas = page.locator("canvas")
        expect(page.locator("[data-gold] b")).to_have_text("4")
        page.wait_for_timeout(2000)

        def photograph(name):
            page.screenshot(path=folder / f"{name}.jpg", quality=93)

        photograph("opening")
        canvas.press("-")
        canvas.press("-")
        page.wait_for_timeout(1200)
        photograph("day-bend")
        canvas.press("ArrowLeft")
        canvas.press("ArrowLeft")
        page.wait_for_timeout(1200)
        photograph("turned-bend")
        canvas.press("ArrowRight")
        canvas.press("ArrowRight")
        page.wait_for_timeout(1200)
        canvas.press("Space")
        expect(page.locator("[data-phase]")).to_have_text("On watch 1")
        page.wait_for_timeout(3800)
        photograph("night-bend")
        (folder / "watch.txt").write_text(page.locator("main").inner_text())
        (folder / "errors.json").write_text(json.dumps(errors, indent=2) + "\n")
        browser.close()
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    capture(args.url, args.folder)
