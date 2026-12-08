"""Wait until the last displayed second to order the hire, or leave the guard at the rear."""
import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
spec = spec_from_file_location('campaign', Path(__file__).resolve().parents[1] / 'round-27/campaign.py')
campaign = module_from_spec(spec)
spec.loader.exec_module(campaign)


def run(url, folder, send):
    assert urlsplit(url).path == '/' and not urlsplit(url).query
    folder.mkdir(parents=True, exist_ok=False)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width':1280, 'height':720}, reduced_motion='no-preference')
        errors, samples = [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=8))
        page.evaluate('''() => {
            window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
            window.cancelAnimationFrame = clearTimeout;
        }''')
        page.wait_for_load_state('networkidle')
        game = campaign.Campaign(page, folder, 'deadline')
        try:
            game.advance(1400)
            game.build('fence', 'Track yard')
            game.build('guard-tent', 'Plot 1')
            game.hire('garrison')
            expect(game.treasury).to_have_text('0')
            game.canvas.press('e')
            expect(game.pin('resident')).to_contain_text('Maud')
            page.mouse.click(368, 234, button='right')
            expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
            game.advance(6000)
            game.canvas.press('m')
            game.close_garrison()
            page.mouse.click(428, 188, button='right')
            expect(page.locator('.alder-notice')).to_contain_text('ordered to ground')
            game.advance(7000)
            game.watch.click()
            cue = game.pin('threat')
            last_second = False
            for step in range(510):
                game.advance(100)
                label = cue.inner_text() if cue.is_visible() else ''
                if not samples or samples[-1].get('cue') != label:
                    samples.append({'elapsed_ms':(step+1)*100, 'cue':label})
                if not last_second and re.search(r'<1\s*s\b',label,re.I):
                    assert 'guard' in label.lower(), label
                    last_second = True
                    page.screenshot(path=folder/'last-second.jpg', quality=83)
                    if send:
                        cue.click()
                        samples.append({'order':page.locator('.alder-notice').inner_text()})
                if game.phase.inner_text() == 'Dawn · 1':
                    break
            expect(game.phase).to_have_text('Dawn · 1')
            assert last_second, samples
            expect(page.locator('[data-grain] b')).to_have_text('3' if send else '2')
            if send:
                expect(page.locator('[data-dawn]')).to_contain_text('Guard drove off the prowler')
            page.screenshot(path=folder/'dawn.jpg', quality=83)
            assert not errors, errors
        finally:
            report = {'url':url, 'bundle':page.locator('script[type="module"][src]').first.get_attribute('src'),
                      'input':'Click during final displayed second' if send else 'Hold the rear post',
                      'samples':samples, 'hud':page.locator('main').inner_text(), 'errors':errors}
            (folder/'run.json').write_text(json.dumps(report, indent=2)+'\n')
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('folder', type=Path)
    parser.add_argument('action', choices=('send', 'hold'))
    args = parser.parse_args()
    run(args.url, args.folder, args.action == 'send')
