"""Exercise the portrait Build dock with touch at the ordinary game entry."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def replay(url, output):
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        try:
            page.goto(url)
            gold = page.locator('[data-gold] b')
            hammer = page.locator('[data-build]')
            expect(gold).to_have_text('4')
            page.wait_for_load_state('networkidle')
            hammer.tap()
            expect(page.locator('[data-build-project="cottage"]')).to_be_visible()
            page.screenshot(path=output/'camp.jpg', quality=84)
            page.locator('[data-build-category="military"]').tap()
            tent = page.locator('[data-build-project="guard-tent"]')
            expect(tent).to_be_visible()
            expect(tent).to_contain_text('2')
            page.screenshot(path=output/'military.jpg', quality=84)
            page.locator('[data-build-category="timber"]').tap()
            fence = page.locator('[data-build-project="fence"]')
            expect(fence).to_be_enabled()
            fence.tap()
            expect(page.locator('[data-pin="build-instruction"]')).to_be_visible()
            expect(gold).to_have_text('4')
            page.locator('[data-pin="cancel"]').tap()
            expect(page.locator('[data-watch]')).to_be_visible()
            expect(gold).to_have_text('4')
            assert not errors, errors
            (output/'results.json').write_text(json.dumps({
                'viewport':'390 × 844', 'actions':['Open Build','Military','Read Guard tent',
                'Timber','Choose fence','Cancel'], 'goldAfterCancel':4,'pageErrors':errors
            },indent=2)+'\n')
        finally:
            browser.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('url')
    p.add_argument('output',type=Path)
    args = p.parse_args()
    replay(args.url,args.output)
