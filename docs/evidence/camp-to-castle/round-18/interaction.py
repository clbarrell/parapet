"""Check pointer input on the tent and both hall meshes at normal browser speed."""

import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def run(url, output):
    output.mkdir(parents=True, exist_ok=False)
    checks = []
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if 'using fallback art' in message.text.lower() else None)
        try:
            page.goto(url, wait_until='networkidle')
            gold = page.locator('[data-gold] b')
            quote = page.locator('[data-pin="quote"]')
            confirm = page.locator('[data-pin="confirm"]')
            phase = page.locator('[data-phase]')
            tent_position = (759, 236)
            expect(gold).to_have_text('4')

            page.mouse.click(*tent_position)
            expect(quote).to_contain_text('Rough hall')
            page.locator('[data-pin="cancel"]').click()
            expect(quote).to_be_hidden()
            expect(gold).to_have_text('4')
            checks.append({'action': 'Cancel the rough hall quote', 'gold': 4})

            page.mouse.click(*tent_position)
            expect(quote).to_contain_text('Rough hall')
            confirm.click()
            expect(gold).to_have_text('2')
            page.screenshot(path=output / 'rough-hall-raising.jpg', quality=90)
            page.wait_for_timeout(1950)
            page.screenshot(path=output / 'rough-hall-raised.jpg', quality=90)
            checks.append({'action': 'Buy Rough hall on the original tent footprint', 'gold': 2})

            page.mouse.click(*tent_position)
            expect(quote).to_contain_text('Timber hall')
            confirm.click()
            expect(gold).to_have_text('0')
            checks.append({'action': 'Buy Timber hall at the same pointer position', 'gold': 0})

            page.locator('[data-watch]').click()
            expect(phase).to_have_text('On watch 1')
            page.wait_for_timeout(2500)
            expect(gold).to_have_text('0')
            page.screenshot(path=output / 'timber-hall-on-watch.jpg', quality=90)
            checks.append({'action': 'Begin night watch 1 during construction', 'gold': 0})
        finally:
            if page.locator('canvas').count():
                page.screenshot(path=output / 'last-view.jpg', quality=90)
            (output / 'interaction.json').write_text(json.dumps({'checks': checks, 'errors': errors}, indent=2) + '\n')
            browser.close()
    assert not errors, errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    run(args.url, args.output)
