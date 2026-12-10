"""Replay the hammer catalogue, shared guard bunks and a paid campaign from the four-gold camp."""

import argparse
from datetime import datetime, timedelta, timezone
import importlib.util
import json
from pathlib import Path
import re
import sys
import traceback
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
helper = Path(__file__).resolve().parents[1] / 'round-22' / 'replay.py'
spec = importlib.util.spec_from_file_location('daylight_replay', helper)
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)
SPANS = ('Track span', 'Meadow span', 'Back span', 'River span')
FRONT_NAMES = {'track': 'Track span', 'meadow': 'Meadow span', 'back': 'Back span', 'west': 'River span'}
CATEGORIES = {
    'camp': ('cottage', 'rough', 'hall', 'yard', 'stores'),
    'timber': ('fence', 'palisade', 'gate', 'lookout', 'hold'),
    'military': ('guard-tent', 'garrison', 'barracks', 'range', 'stable'),
    'stone': ('mason', 'stonewall', 'stonegate', 'tower', 'shell', 'ready'),
}


def save(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def quoted_price(text):
    match = re.search(r'(\d+)\s*gold\b', text, re.I)
    assert match, text
    return int(match.group(1))


class Campaign(previous.DaylightReplay):
    def __init__(self, page, output, branch):
        super().__init__(page, page.locator('canvas'), output)
        self.branch = branch
        self.hammer = page.locator('[data-build]')
        self.ledger = []
        self.built = set()
        self.last_gold = self.gold()
        self.photos = {'tent-full', 'guardroom-full', 'developed-castle'} if branch == 'castle' else set()

    def record(self, event, photo=False, **details):
        reading = self.page.locator('main').evaluate('''main => {
          const read = node => node && node.getClientRects().length ? node.innerText : null;
          return Object.fromEntries(['stage','phase','gold','grain','reserve','folk','army-count','watch','dawn']
            .map(key => [key, read(main.querySelector('[data-' + key + ']'))]));
        }''')
        result = {'resources': reading, **details}
        if event in self.photos:
            self.page.screenshot(path=self.output / f'{event}.jpg', quality=85)
        result['visible'] = reading
        return result

    def entry(self, what, **fields):
        current = self.gold()
        assert current == self.last_gold + fields.get('income', 0) - fields.get('price', 0), (what, self.last_gold, fields, current)
        self.ledger.append({'phase': self.phase.inner_text(), 'action': what, **fields, 'gold': current})
        self.last_gold = current
        save(self.output / 'trajectory.json', self.ledger)
        print(self.phase.inner_text(), what, current, flush=True)

    def catalogue(self, project):
        row = self.page.locator(f'[data-build-project="{project}"]')
        self.close_garrison()
        if self.hammer.get_attribute('aria-expanded') != 'true':
            self.hammer.click()
        if not row.is_visible():
            category = next(key for key, ids in CATEGORIES.items() if project in ids)
            self.page.locator(f'[data-build-category="{category}"]').click()
        expect(row).to_be_visible()
        return row

    def build(self, project, choice=None, *, optional=False):
        row = self.catalogue(project)
        label = row.inner_text()
        if not re.search(r'\d+\s*gold\b', label, re.I):
            row.hover()
            details = self.page.get_by_role('tooltip')
            expect(details).to_be_visible()
            label = details.inner_text()
        if not row.is_enabled() or row.get_attribute('aria-disabled') == 'true':
            self.hammer.click()
            assert optional, (project, label, self.gold())
            self.entry('project deferred', project=project, catalogue=label.replace('\n', ' · '))
            return False
        row.click()
        if choice:
            instruction = self.pin('build-instruction').locator('b')
            if self.pin('change-site').is_visible():
                self.pin('change-site').click()
            for _ in range(9):
                self.canvas.press(']')
                if instruction.inner_text().startswith(choice):
                    self.canvas.press('Enter')
                    break
            else:
                raise AssertionError((project, choice, instruction.inner_text()))
        quote = self.pin('quote').inner_text()
        price = quoted_price(quote)
        if project != 'fence':
            assert price == quoted_price(label), (project, label, quote)
        if project == 'guard-tent':
            assert price == 2
        self.purchase(self.pin('confirm'), project, price, site=choice, quote=quote.splitlines()[0])
        self.built.add(project)
        self.advance(2600)
        self.canvas.press('Escape')
        return True

    def purchase(self, button, name, price, **fields):
        before = self.gold()
        assert before >= price, (name, before, price)
        expect(button).to_be_visible()
        expect(button).to_be_enabled()
        button.click()
        expect(self.treasury).to_have_text(str(before-price))
        self.entry(name, price=price, **fields)

    def hire(self, hall, until_full=False):
        self.open_garrison()
        row = self.page.locator(f'[data-recruit="{hall}"]')
        while row.count() and row.is_enabled():
            label = row.inner_text()
            price = quoted_price(label)
            if hall == 'garrison':
                assert price == 1, label
            self.purchase(row, label.splitlines()[0], price)
            if not until_full:
                break
        self.close_garrison()

    def bunks(self, expected, label):
        self.open_garrison()
        total = sum(count for _, count, _ in self.companies())
        assert total == expected, self.companies()
        recruit = self.page.locator('[data-recruit="garrison"]')
        expect(recruit).to_be_disabled()
        facility = recruit.locator('..').inner_text()
        assert re.search(rf'\b{expected}\s*/\s*{expected}\b|full|capacity|occupied', facility, re.I), facility
        self.record(label, photo=True)
        self.entry(label, guards=total, facility=facility)
        self.close_garrison()

    def night(self, number):
        before = self.gold()
        super().night(number)
        receipt = self.page.locator('[data-dawn]').inner_text()
        amount = quoted_price(receipt)
        assert self.gold() == before + amount
        self.entry('night settled', income=amount, receipt=receipt)

    def opening(self):
        self.entry('fresh ordinary game', stage=self.page.locator('[data-stage]').inner_text())
        self.build('yard', 'Plot 1')
        self.build('rough')
        self.canvas.press('e')
        self.canvas.press('c')
        self.night(1)
        self.build('hall')
        self.inspect('Work yard')
        self.pin('work-yard').click()
        self.advance(6500)
        self.canvas.press('Escape')
        self.night(2)
        self.build('fence', 'Wide meadow yard')
        self.build('guard-tent', 'Plot 1')
        self.hire('garrison')
        self.night(3)
        self.hire('garrison')
        self.bunks(2, 'tent-full')
        self.night(4)
        self.build('palisade')
        self.night(5)
        self.night(6)
        self.repair_span('Track span')
        self.build('gate', 'Track span')

    def repair_span(self, name):
        self.inspect(name)
        if self.pin('repair-span').is_visible() and self.gold():
            self.pin('repair-span').click()
            quote = self.pin('quote').inner_text()
            if self.branch == 'recovery' and self.number() == 8:
                self.page.screenshot(path=self.output / 'repair-quote.jpg', quality=85)
            self.purchase(self.pin('confirm'), 'repair', quoted_price(quote), span=name, quote=quote.splitlines()[0])
            self.advance(1000)
            self.inspect(name)
        gate = self.pin('toggle-gate')
        if gate.is_visible() and gate.locator('b').inner_text() == 'Bar gate':
            gate.click()
            self.entry('bar gate', span=name)
        self.canvas.press('Escape')
        self.canvas.press('Escape')

    def post_away(self, day, count):
        forecast = self.page.locator('[data-pin^="siege-"]').first
        front = forecast.get_attribute('data-pin').removeprefix('siege-')
        destination = {'track':'back', 'back':'track', 'meadow':'west', 'west':'meadow'}[front]
        span = FRONT_NAMES[destination]
        self.inspect('Timber gate' if destination == 'track' else span)
        self.advance(1600)
        anchor = self.pin('span-name').bounding_box()
        assert anchor, span
        x = anchor['x'] + anchor['width']/2
        y = anchor['y'] + anchor['height'] + 24
        self.canvas.press('m')
        self.close_garrison()
        notice = self.page.locator('.alder-notice')
        for dx, dy in ((0, 0), (-40, -13), (40, 13), (0, 16), (0, -16), (-65, 0), (65, 0), (0, 40), (0, -40)):
            self.page.mouse.click(x+dx, y+dy, button='right')
            if notice.inner_text() == f'{count} soldiers ordered to {span}':
                break
        else:
            raise AssertionError((span, notice.inner_text()))
        self.open_garrison()
        self.until(lambda: all(label.endswith(span) for _, _, label in self.companies()), 'Guards did not reach the far span')
        self.entry('posted away', forecast=forecast.inner_text(), roster=self.companies())
        self.close_garrison()

    def post(self, day, defenders):
        self.canvas.press('m')
        companies = self.companies()
        assert sum(count for _, count, _ in companies) == defenders
        fronts = []
        for pin in self.page.locator('[data-pin^="siege-"]').all():
            label = pin.inner_text()
            size = int(re.search(r'(\d+) attackers?', label).group(1))
            fronts.append((pin, size, []))
        if len(fronts) == 1:
            self.canvas.press('f')
        else:
            for unit in sorted(companies, key=lambda row: row[1], reverse=True):
                front = min(fronts, key=lambda f: (unit[1] + sum(row[1] for row in f[2])) / f[1])
                front[2].append(unit)
            for pin, _, units in fronts:
                if not units:
                    continue
                for index, (squad, _, _) in enumerate(units):
                    self.page.locator(f'[data-squad="{squad}"]').click(modifiers=['Shift'] if index else [])
                self.close_garrison()
                if not pin.is_visible():
                    self.canvas.press('-')
                    self.advance(1400)
                pin.click()
                self.open_garrison()
        self.until(lambda: all('Marching' not in row[2] for row in self.companies()), 'Soldiers still marching', limit=20_000)
        deployed = self.companies()
        if len(fronts) == 1:
            span = fronts[0][0].locator('b').inner_text().split(' · ')[0]
            assert all(label.endswith(span) for _, _, label in deployed), (span, deployed)
        self.entry('posted', forecast=[pin.locator('b').inner_text() for pin, _, _ in fronts],
                   roster=[row[2].replace('\n', ' · ') for row in deployed])
        self.close_garrison()

    def campaign(self):
        self.opening()
        facilities = [('stores','Plot 1'), ('garrison','Plot 1'), ('barracks','Plot 1'), ('range','Plot 2'), ('stable','Plot 1')]
        masonry = [('mason','Plot 1'), ('stonegate',None), *[('stonewall', span) for span in SPANS],
                   ('hold','Raised shelf'), ('shell',None), ('ready',None)]
        tiers = [8, 14, 24, 40, 64, 100]
        tier = 0
        for day in range(7, 39):
            attackers = self.preparation(day)
            assert attackers == tiers[tier], (day, attackers, tiers[tier])
            self.entry('prepare', attackers=attackers, idle_ms_checked=40_000 if day in (7, 8) else 0)
            last_repair = len(self.ledger)
            gate = 'Stone gatehouse' if 'stonegate' in self.built else 'Timber gate'
            for name in (gate, *SPANS[1:]):
                self.repair_span(name)
            if self.branch == 'recovery' and day == 8:
                assert any(row['action'] == 'repair' for row in self.ledger[last_repair:])
            if self.branch == 'castle' and day > 7:
                while facilities:
                    project, site = facilities[0]
                    if not self.build(project, site, optional=True):
                        break
                    facilities.pop(0)
                    if project == 'garrison':
                        self.hire('garrison', until_full=True)
                        self.bunks(4, 'guardroom-full')
                    elif project in ('barracks','range','stable'):
                        self.hire(project, until_full=True)
                for hall in ('garrison','barracks','range','stable'):
                    self.hire(hall, until_full=True)
            self.open_garrison()
            defenders = sum(count for _, count, _ in self.companies())
            self.close_garrison()
            if self.branch == 'castle' and defenders == 50:
                while masonry:
                    project, site = masonry[0]
                    if not self.build(project, site, optional=True):
                        break
                    masonry.pop(0)
            stage = self.page.locator('[data-stage]').inner_text()
            if day == 7 and self.branch == 'recovery':
                self.post_away(day, defenders)
            else:
                self.post(day, defenders)
            self.canvas.press('-')
            self.canvas.press('-')
            self.advance(1300)
            if stage == 'Developed Castle':
                self.record('developed-castle', photo=True)
            if self.branch == 'recovery' or stage == 'Developed Castle' or day == 7:
                self.photos.add(f'day-{day}-result')
            result = self.field(day, attackers, defenders)
            hud = result['resources']
            held = hud['phase'].endswith('Held')
            self.entry('siege settled', stage=stage, attackers=attackers, defenders=defenders, receipt=hud['dawn'],
                       income=quoted_price(hud['dawn']), grain=hud['grain'], reserve=hud['reserve'])
            self.canvas.press('=')
            self.canvas.press('=')
            self.advance(1300)
            if day == 7:
                assert defenders == 2 and held == (self.branch == 'castle'), result
                if not held:
                    assert 'sacks lost' in hud['dawn'], hud
            if self.branch == 'recovery' and day == 8:
                assert held and attackers == 8 and defenders == 2, result
                return
            if stage == 'Developed Castle':
                assert held and attackers == 100 and defenders == 50, result
                assert hud['army-count'] == '50', result
                return
            tier = min(tier + int(held), len(tiers)-1)
        raise AssertionError('Did not reach the developed castle')


def replay(url, output, branch):
    assert urlsplit(url).path in ('','/') and not urlsplit(url).query, 'Use the ordinary game entry'
    output.mkdir(parents=True, exist_ok=False)
    errors, models = [], {}
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width':1280, 'height':720}, reduced_motion='no-preference')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if 'using fallback art' in message.text.lower() else None)
        def on_response(response):
            if re.search(r'\.(?:glb|gltf)(?:\?|$)', response.url):
                models[urlsplit(response.url).path] = response.status
        page.on('response', on_response)
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin + timedelta(seconds=8))
        page.evaluate('''() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        expect(page.locator('[data-gold] b')).to_have_text('4', timeout=30000)
        page.wait_for_load_state('networkidle', timeout=35000)
        game = Campaign(page, output, branch)
        game.advance(1800)
        try:
            game.campaign()
            assert not errors and models and all(status == 200 for status in models.values()), (errors, models)
            save(output / 'browser.json', {'url': url, 'bundle': page.locator('script[type="module"][src]').first.get_attribute('src'),
                                          'pageErrors': errors, 'modelResponses': models})
        except Exception:
            traceback.print_exc()
            (output / 'last-view.txt').write_text(page.locator('main').inner_text()+'\n')
            page.screenshot(path=output / 'last-view.jpg', quality=80)
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('branch', choices=('castle','recovery'))
    args = parser.parse_args()
    replay(args.url, args.output, args.branch)
