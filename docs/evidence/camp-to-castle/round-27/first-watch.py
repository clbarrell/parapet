"""Compare the first paid guard at the Track opening and at the back of the same camp."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def run(browser, url, output, posting):
    folder = output / posting
    folder.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(viewport={'width': 1280, 'height': 720}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    canvas = page.locator('canvas')
    balance = page.locator('[data-gold] b')
    phase = page.locator('[data-phase]')
    records = []

    def record(label, photo=False):
        records.append({'step': label, 'screen': page.locator('main').inner_text()})
        if photo:
            page.screenshot(path=folder / (label + '.jpg'), quality=84)

    def open_project(key):
        page.locator('[data-build]').click()
        node = page.locator(f'[data-build-project="{key}"]')
        if not node.is_visible():
            for tab in page.locator('[data-build-category]').all():
                tab.click()
                if node.is_visible():
                    break
        node.click(timeout=6000)

    try:
        page.goto(url)
        expect(balance).to_have_text('4')
        page.wait_for_load_state('networkidle')
        open_project('fence')
        canvas.press('Enter')
        expect(page.locator('[data-pin="quote"]')).to_contain_text('Track yard')
        page.locator('[data-pin="confirm"]').click()
        expect(balance).to_have_text('3')
        open_project('guard-tent')
        canvas.press('Enter')
        page.locator('[data-pin="confirm"]').click()
        expect(balance).to_have_text('1')
        page.locator('[data-garrison]').click()
        page.locator('[data-recruit="garrison"]').click()
        expect(balance).to_have_text('0')
        expect(page.locator('[data-army-count]')).to_have_text('1')
        expect(page.locator('[data-folk] b')).to_have_text('3/3')
        if page.locator('[data-close-garrison]').is_visible():
            page.locator('[data-close-garrison]').click()
        record('one-paid-guard')
        # Keep Maud away from the Track approach in both runs.
        canvas.press('e')
        expect(page.locator('[data-pin="resident"]')).to_contain_text('Maud')
        page.mouse.click(368, 234, button='right')
        expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
        canvas.press('m')
        if page.locator('[data-close-garrison]').is_visible():
            page.locator('[data-close-garrison]').click()
        point = (672, 525) if posting == 'opening' else (428, 188)
        page.mouse.click(*point, button='right')
        expect(page.locator('.alder-notice')).to_contain_text('ordered to ground')
        page.wait_for_timeout(5000)
        record('posted', True)
        page.locator('[data-watch]').click()
        expect(phase).to_have_text('On watch 1')
        expect(phase).to_have_text('Dawn · 1', timeout=75000)
        record('dawn', True)
        expected_grain = '3' if posting == 'opening' else '2'
        expect(page.locator('[data-grain] b')).to_have_text(expected_grain)
        if posting == 'opening':
            expect(page.locator('[data-dawn]')).to_contain_text('Guard drove off the prowler')
        expect(page.locator('[data-army-count]')).to_have_text('1')
        assert not errors, errors
    except Exception:
        record('last-view', True)
        raise
    finally:
        (folder/'run.json').write_text(json.dumps({'inputs': records, 'errors': errors}, indent=2) + '\n')
        page.close()


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('url')
    args.add_argument('output', type=Path)
    args.add_argument('posting', choices=('opening', 'away'))
    options = args.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        try:
            run(browser, options.url, options.output, options.posting)
        finally:
            browser.close()
