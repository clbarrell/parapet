"""Buy the one-gold Track fence in an already recording ordinary opening."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import expect, sync_playwright


def prepare(endpoint, output):
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(endpoint)
        page = browser.contexts[0].pages[0]
        canvas = page.locator('canvas')
        balance = page.locator('[data-gold] b')
        expect(balance).to_have_text('4')
        canvas.focus()
        for _ in range(35):
            canvas.press(']')
            if page.locator('[data-pin="map-focus"] b').inner_text() == 'Lay low fence':
                break
        else:
            raise AssertionError('The fence stake could not be selected')
        canvas.press('Enter')
        canvas.press('Enter')
        expect(page.locator('[data-pin="quote"]')).to_contain_text('Track yard · 1 gold')
        page.locator('[data-pin="confirm"]').click()
        expect(balance).to_have_text('3')
        expect(page.locator('[data-stage]')).to_have_text('Fenced camp')
        page.mouse.move(1200,650)
        page.wait_for_timeout(5200)
        output.mkdir(exist_ok=True,parents=True)
        page.screenshot(path=output/'handoff.jpg',quality=86)
        (output/'handoff.json').write_text(json.dumps({
            'url':page.url,'time':round(page.evaluate('performance.now()')),
            'hud':page.locator('main').inner_text()
        },indent=2,ensure_ascii=False)+'\n')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('endpoint')
    p.add_argument('output', type=Path)
    args=p.parse_args()
    prepare(args.endpoint,args.output)
