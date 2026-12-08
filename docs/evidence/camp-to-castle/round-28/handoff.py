"""Set up the paid Track guard in a recorded tab using ordinary game controls."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def prepare(endpoint, output):
    with sync_playwright() as playwright:
        browser = playwright.chromium.connect_over_cdp(endpoint)
        page = browser.contexts[0].pages[0]
        canvas = page.locator('canvas')
        gold = page.locator('[data-gold] b')
        hammer = page.locator('[data-build]')
        confirm = page.locator('[data-pin="confirm"]')
        expect(gold).to_have_text('4')
        for category, project, remaining in [('timber','fence',3),('military','guard-tent',1)]:
            hammer.click()
            page.locator(f'[data-build-category="{category}"]').click()
            page.locator(f'[data-build-project="{project}"]').click()
            canvas.press('Enter')
            confirm.click()
            expect(gold).to_have_text(str(remaining))
        page.locator('[data-garrison]').click()
        page.locator('[data-recruit="garrison"]').click()
        expect(gold).to_have_text('0')
        expect(page.locator('[data-army-count]')).to_have_text('1')
        close_roster = page.locator('[data-close-garrison]')
        if close_roster.is_visible():
            close_roster.click()
        canvas.press('e')
        expect(page.locator('[data-pin="resident"]')).to_contain_text('Maud')
        page.mouse.click(368,234,button='right')
        expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
        canvas.press('m')
        if close_roster.is_visible():
            close_roster.click()
        page.mouse.move(1130,587)
        page.wait_for_timeout(5000)
        output.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=output/'handoff.jpg',quality=84)
        (output/'handoff.json').write_text(json.dumps({
            'elapsed':round(page.evaluate('performance.now()')),
            'screen':page.locator('main').inner_text()
        },indent=2)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('endpoint')
    p.add_argument('output',type=Path)
    opts=p.parse_args()
    prepare(opts.endpoint,opts.output)
