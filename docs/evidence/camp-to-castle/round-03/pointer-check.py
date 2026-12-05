"""Exercise the ordinary opening with a real mouse and touch events."""
import json
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def check(url, folder):
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        for touch in (False, True):
            kind = "touch" if touch else "mouse"
            ctx = browser.new_context(viewport={"width":1280, "height":720}, has_touch=touch)
            page = ctx.new_page()
            page.goto(url)
            canvas = page.locator("canvas")
            person = page.locator(".camp-person")
            status = page.locator(".camp-status")
            log = []

            def snapshot(action):
                log.append({"action":action, "selection_visible":person.is_visible(),
                            "status":status.inner_text(), "screen":page.locator("main").inner_text()})

            canvas.press("e")
            expect(person).to_contain_text("Maud")
            if touch:
                page.touchscreen.tap(923, 453)
            else:
                page.mouse.click(923, 453, button="right")
            expect(status).to_contain_text("chosen spot")
            snapshot("Send Maud to open ground")
            if touch:
                page.locator("[data-deselect]").tap()
            else:
                page.mouse.click(1010, 598)
            expect(person).to_be_hidden()
            snapshot("Deselect and let the accepted order continue")
            canvas.press("e")
            expect(person).to_contain_text("Maud")
            expect(status).to_contain_text("chosen spot")
            canvas.press("Escape")
            expect(person).to_be_hidden()
            snapshot("Select Maud again, check the original order, then Escape")
            page.locator('[data-project="yard"]').click()
            page.mouse.click(923, 453, button="right")
            expect(page.locator("[data-confirm]")).to_be_disabled()
            canvas.press("Escape")
            expect(page.locator("[data-gold]")).to_have_text("2 gold")
            snapshot("Cancel the preview with the full treasury")
            (folder/(kind+".json")).write_text(json.dumps(log,indent=2)+"\n")
            ctx.close()
        browser.close()


if __name__ == "__main__":
    check(sys.argv[1],Path(sys.argv[2]))
