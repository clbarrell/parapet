"""Keep the Guardroom unbuilt and observe the first army forecast from a developed castle."""

import argparse
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'round-17'))
from campaign import run
from playwright.sync_api import expect, sync_playwright


def check(url, output):
    output.mkdir(parents=True, exist_ok=False)

    def skip_recruitment(page, canvas, _):
        canvas.press('Escape')
        canvas.press('Escape')
        phase = page.locator('[data-phase]')
        watch = page.locator('[data-watch]')
        trace = []
        for number in range(15, 24):
            assert phase.inner_text() == f'Dawn · {number - 1}', phase.inner_text()
            trace.append({'before': number, 'hud': page.locator('main').inner_text()})
            watch.click()
            if phase.inner_text().startswith('First light'):
                prep = page.locator('main').inner_text()
                trace.append({'prep': number, 'hud': prep})
                watch.click()
                if 'siege' in (prep + page.locator('main').inner_text()).lower() and number >= 19:
                    page.clock.run_for(3000)
                    page.screenshot(path=output / 'first-light.jpg', quality=90)
                    trace.append({'army': number, 'hud': page.locator('main').inner_text()})
                    (output / 'actions.json').write_text(json.dumps(trace, indent=2, ensure_ascii=False) + '\n')
                    return
            for _ in range(320):
                if phase.inner_text() == f'Dawn · {number}':
                    break
                page.clock.run_for(500)
        raise AssertionError(f'No first-light army by watch 23: {trace[-2:]}')

    with TemporaryDirectory(prefix='alder-no-guardroom-') as tmp:
        run(url, Path(tmp) / 'fort', after_castle=skip_recruitment)


def bare_camp(url, output):
    output.mkdir(parents=True, exist_ok=True)
    if any(output.iterdir()):
        raise ValueError(f'Choose an empty directory: {output}')
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin + timedelta(seconds=5))
        page.evaluate('() => {window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100)}')
        phase = page.locator('[data-phase]')
        watch = page.locator('[data-watch]')
        expect(page.locator('[data-gold] b')).to_have_text('4')
        trace = []
        for number in range(1, 24):
            watch.click()
            if phase.inner_text().startswith('First light'):
                trace.append({'prep': number, 'button': watch.inner_text()})
                watch.click()
            if number == 23:
                assert '8/8 attackers' in phase.inner_text(), phase.inner_text()
                page.clock.run_for(2500)
                trace.append({'army': number, 'hud': page.locator('main').inner_text()})
                page.screenshot(path=output / 'first-light.jpg', quality=90)
            for _ in range(320):
                if phase.inner_text() == f'Dawn · {number}':
                    break
                page.clock.run_for(500)
            assert phase.inner_text() == f'Dawn · {number}', phase.inner_text()
        trace.append({'outcome': page.locator('main').inner_text()})
        assert 'Canvas camp' in trace[-1]['outcome'] and not errors, (trace[-1], errors)
        (output / 'actions.json').write_text(json.dumps(trace, indent=2, ensure_ascii=False) + '\n')
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('--camp', action='store_true', help='Wait at the original tents through watch 23')
    args = parser.parse_args()
    (bare_camp if args.camp else check)(args.url, args.output)
