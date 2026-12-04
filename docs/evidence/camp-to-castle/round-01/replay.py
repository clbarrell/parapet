"""Replay the first home from the normal game entry, using visible controls.

Usage: python replay.py URL EMPTY_OUTPUT_FOLDER
Requires Playwright for Python, its video encoder, and Google Chrome.
"""
from pathlib import Path
import json
import sys
from time import monotonic

from playwright.sync_api import expect, sync_playwright


def play(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise ValueError("Choose an empty output folder")
    observations = []
    viewport = {"width": 1280, "height": 720}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        ctx = browser.new_context(viewport=viewport, record_video_dir=folder,
                                  record_video_size=viewport)
        page = ctx.new_page()
        start = monotonic()
        page.goto(url)
        canvas = page.locator("canvas")
        canvas.wait_for()
        gold = page.locator("[data-gold]")
        beds = page.locator("[data-capacity]")
        stock = page.locator(".camp-stock")
        housing = page.locator("[data-housing]")
        confirm = page.locator("[data-confirm]")
        watch = page.locator("[data-watch]")

        def observe(tag, action):
            page.screenshot(path=folder / (tag + ".jpg"), quality=90)
            observations.append(dict(view=tag, seconds=round(monotonic()-start, 2),
                                     action=action, url=page.url, ui=page.locator("main").inner_text()))
            (folder / "session.json").write_text(json.dumps(observations, indent=2) + "\n")
            print(tag, flush=True)

        expect(gold).to_have_text("2 gold")
        expect(beds).to_contain_text("3 of 3")
        expect(housing).to_be_disabled()
        page.wait_for_timeout(2500)
        expect(gold).to_have_text("2 gold")
        observe("01-camp", "Wait in preparation.")
        canvas.press("e")
        for _ in range(4):
            canvas.press("a")
        page.wait_for_timeout(2100)
        watch.click()
        page.get_by_role("heading", name="Dawn after watch 1").wait_for(timeout=210000)
        expect(stock).to_contain_text("2 sacks")
        expect(gold).to_have_text("4 gold")
        observe("02-missed-watch", "Move Maud west, then let the first watch run.")
        watch.click()
        page.wait_for_timeout(1100)
        housing.click()
        page.mouse.click(640, 354)
        expect(confirm).to_be_disabled()
        expect(page.locator(".camp-build-note")).to_contain_text("Leave room")
        observe("03-invalid", "Try building in the tents and hearth.")
        page.get_by_role("button", name="Cancel", exact=True).click()
        expect(gold).to_have_text("4 gold")
        expect(beds).to_contain_text("3 of 3")
        observe("04-canceled", "Cancel and check the settlement accounts.")
        housing.click()
        for x, y in [(835, 245), (941, 315), (435, 218), (473, 310)]:
            page.mouse.move(x, y, steps=8)
            page.wait_for_timeout(450)
            page.mouse.click(x, y)
            if confirm.is_enabled():
                break
        expect(confirm).to_be_enabled()
        observe("05-preview", f"Choose the clear plot at screen ({x}, {y}).")
        page.wait_for_timeout(600)
        confirm.click()
        expect(gold).to_have_text("0 gold")
        expect(beds).to_contain_text("3 of 4")
        page.wait_for_timeout(900)
        observe("06-committed", "Confirm the four-gold cottage.")
        watch.click()
        canvas.press("c")
        page.wait_for_timeout(2200)
        observe("07-live-order", "Post Maud at the cart after starting the second watch.")
        page.get_by_role("heading", name="Dawn after watch 2").wait_for(timeout=210000)
        expect(stock).to_contain_text("2 sacks")
        expect(beds).to_contain_text("4 of 4")
        expect(gold).to_have_text("2 gold")
        expect(page.locator(".camp-copy")).to_contain_text("Rowan")
        observe("08-arrival", "Read the second dawn and see the new resident.")
        watch.click()
        assert page.url == url, page.url
        expect(page.locator(".camp-status")).to_contain_text("cart")
        observe("09-continuity", "Continue past the old handoff. Inspect Maud's post.")
        watch.click()
        page.get_by_role("heading", name="Dawn after watch 3").wait_for(timeout=210000)
        expect(gold).to_have_text("4 gold")
        expect(beds).to_contain_text("4 of 4")
        expect(stock).to_contain_text("2 sacks")
        observe("10-third-dawn", "Keep the same post and occupied cottage for another watch.")
        video = Path(page.video.path())
        ctx.close()
        browser.close()
        video.rename(folder / "three-watches.webm")


if __name__ == "__main__":
    play(sys.argv[1], Path(sys.argv[2]))
