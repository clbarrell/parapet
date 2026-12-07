"""Check cancellation, rapid in-place upgrades, starting a watch during work, and reduced motion."""
from capture_clock import open_camp, step
import json
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright


url, output = sys.argv[1:]
out = Path(output)
out.mkdir(parents=True, exist_ok=False)
results = []
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome")
    try:
        for reduced in (False, True):
            page = browser.new_page(viewport={"width": 1280, "height": 720},
                                    reduced_motion="reduce" if reduced else "no-preference")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            open_camp(page, url)
            gold = page.locator("[data-gold] b")
            quote = page.locator('[data-pin="quote"]')
            confirm = page.locator('[data-pin="confirm"]')
            page.mouse.click(759, 236)
            expect(quote).to_contain_text("Rough hall")
            page.locator('[data-pin="cancel"]').click(force=True)
            expect(gold).to_have_text("4")
            page.mouse.click(759, 236)
            confirm.click(force=True)
            expect(gold).to_have_text("2")
            step(page, 100)
            page.mouse.click(759, 236)
            expect(quote).to_contain_text("Timber hall")
            confirm.click(force=True)
            expect(gold).to_have_text("0")
            step(page, 100)
            page.locator("[data-watch]").click(force=True)
            expect(page.locator("[data-phase]")).to_have_text("On watch 1")
            step(page, 2000)
            expect(gold).to_have_text("0")
            assert not errors, errors
            results.append({"reduced_motion":reduced, "after_cancel":4, "after_first":2,
                            "after_second":0, "watch_started":True, "page_errors":errors})
            page.close()
    finally:
        browser.close()
(out / "inputs.json").write_text(json.dumps(results, indent=2) + "\n")
