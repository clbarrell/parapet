"""Leave the original tents untouched and observe the campaign's latest daylight transition."""

import argparse
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def inspect(url, folder):
    folder.mkdir(parents=True, exist_ok=True)
    events = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=5))
        page.evaluate('''() => {
            window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
            window.cancelAnimationFrame = clearTimeout;
        }''')
        phase = page.locator('[data-phase]')
        watch = page.locator('[data-watch]')
        gold = page.locator('[data-gold] b')
        expect(gold).to_have_text('4')
        for number in range(1, 10):
            before = int(gold.inner_text())
            watch.click()
            page.clock.run_for(250)
            if number > 6:
                assert watch.is_visible(), (number, phase.inner_text())
                forecast = watch.inner_text()
                assert '8 attackers' in forecast, (number, forecast)
                page.clock.run_for(15000)
                assert int(gold.inner_text()) == before
                watch.click()
            page.clock.run_for(3000)
            active = phase.inner_text()
            assert not watch.is_visible()
            if number <= 6:
                assert page.locator('[data-night-stage]').is_visible(), active
            else:
                assert '8/8 attackers' in active, active
                assert not page.locator('[data-night-stage]').is_visible()
            if number in (6, 7):
                page.screenshot(path=folder / f'encounter-{number}.jpg', quality=88)
            for _ in range(300):
                if watch.is_visible():
                    break
                page.clock.run_for(500)
            assert watch.is_visible(), (number, phase.inner_text())
            paid = int(gold.inner_text()) - before
            assert paid > 0
            page.clock.run_for(10000)
            assert int(gold.inner_text()) == before + paid
            events.append(dict(encounter=number, active=active, goldBefore=before, paid=paid,
                               stage=page.locator('[data-stage]').inner_text(), result=page.locator('[data-dawn]').inner_text(),
                               next=watch.inner_text()))
            (folder / 'encounters.json').write_text(json.dumps(events, indent=2, ensure_ascii=False) + '\n')
        assert not errors, errors
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    inspect(args.url, args.output)
