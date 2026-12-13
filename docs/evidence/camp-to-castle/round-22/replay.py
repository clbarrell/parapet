"""Verify the daylight campaign from a fresh Alder Bend game through its visible controls."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from PIL import Image, ImageStat
from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
previous_replay = Path(__file__).resolve().parent.parent / 'round-21' / 'replay.py'
spec = spec_from_file_location('previous_siege_replay', previous_replay)
previous = module_from_spec(spec)
spec.loader.exec_module(previous)


class DaylightReplay(previous.SiegeReplay):
    first_day = 7

    def confirm(self, name, price, photo=False):
        before = self.gold()
        expect(self.pin('confirm')).to_be_visible()
        self.pin('confirm').click()
        expect(self.treasury).to_have_text(str(before - price))
        self.advance(2300)
        self.record(name, photo, spent=price, gold_before=before)
        self.canvas.press('Escape')
        self.canvas.press('Escape')

    def place(self, target, name, price, choice=None, action=None, photo=False):
        self.inspect(target)
        if action:
            if action == 'masonry' and not (self.output / 'masonry-actions.jpg').exists():
                self.record('masonry-actions', photo=True)
            self.pin(action).click()
        if choice:
            if self.pin('change-site').is_visible():
                self.pin('change-site').click()
            for _ in range(32):
                self.canvas.press(']')
                if self.pin('build-instruction').locator('b').inner_text(timeout=2500).startswith(choice):
                    break
            else:
                raise AssertionError(f'Cannot place {name} at {choice}')
            self.canvas.press('Enter')
        self.confirm(name, price, photo)

    def night(self, number):
        expect(self.watch).to_have_text(f'Begin night watch {number}')
        self.watch.click()
        expect(self.phase).to_have_text(f'On watch {number}')
        if number == 1:
            self.advance(4000)
            self.record('first-night', photo=True)
            expect(self.page.get_by_role('meter', name='Night to dawn')).to_be_visible()
        self.until(lambda: re.fullmatch(rf'Dawn\s*·\s*{number}', self.phase.inner_text()),
                   f'Night {number} did not settle', step=500)
        self.record(f'dawn-{number}')

    def opening(self):
        self.record('initial-tents', photo=True)
        self.place('Timber stack', 'work-yard', 2, choice='Plot 1')
        self.canvas.press('e')
        self.canvas.press('c')
        self.night(1)
        self.place('Main tent', 'rough-hall', 2)
        self.night(2)
        self.place('Rough hall', 'timber-hall', 2)
        self.inspect('Work yard')
        self.pin('work-yard').click()
        self.advance(6500)
        self.record('second-yard-worker')
        self.canvas.press('Escape')
        self.night(3)
        self.place('Lay low fence', 'wide-meadow-yard', 2, choice='Wide meadow yard')
        self.night(4)
        self.place('Track span', 'bank-and-palisade', 2, action='raise')
        self.place('Stores', 'stores', 5, choice='Plot 1')
        self.night(5)
        self.night(6)
        self.repair_span('Track span')
        self.place('Track span', 'timber-gate', 1, choice='Track span', action='span-gate', photo=True)
        self.acquire('Guardroom', 4, 'guardroom', photo=True)
        for index in range(1, 5):
            self.acquire('Recruit guard', 1, f'guard-{index}', photo=index == 4)
        self.close_garrison()
        self.canvas.press('Escape')
        self.canvas.press('Escape')

    def repair_span(self, name):
        self.inspect(name)
        if self.gold() and self.pin('repair-span').is_visible():
            before = self.gold()
            self.pin('repair-span').click()
            self.confirm(f'repair-day-{self.number()}-{name.lower().replace(" ", "-")}', 1, photo=True)
            assert self.gold() == before - 1
            self.inspect(name)
        gate = self.pin('toggle-gate')
        if gate.is_visible() and gate.locator('b').inner_text() == 'Bar gate':
            gate.click()
            self.record(f'bar-gate-day-{self.number()}')
        self.canvas.press('Escape')
        self.canvas.press('Escape')

    def stock(self, hall):
        self.open_garrison()
        button = self.page.locator(f'[data-recruit="{hall}"]')
        for _ in range(4):
            if not button.count() or not button.is_enabled():
                break
            verb = button.locator('b').inner_text()
            price = int(re.search(r'(\d+) gold', button.inner_text()).group(1))
            self.buy(verb, price, f'day-{self.number()}-{hall}-{len(self.events)}')
        self.close_garrison()

    def preparation(self, number):
        expect(self.watch).to_have_text(f'Prepare Day {number}')
        before = self.record(f'day-{number}-before-preparation')
        self.watch.click()
        expect(self.phase).to_have_text(f'Day {number} · First light')
        expect(self.watch).to_have_text(re.compile(r'^Begin siege\b', re.I))
        expect(self.page.get_by_role('meter', name='Night to dawn')).to_be_hidden()
        attackers = int(re.search(r'\b(\d+) attackers\b', self.watch.inner_text()).group(1))
        prep = self.record(f'day-{number}-preparation', photo=attackers in (8, 14, 100), attackers=attackers)
        for resource in ('stage', 'grain', 'reserve', 'folk', 'army-count'):
            assert prep['resources'][resource] == before['resources'][resource], (number, resource)
        gold_before = int(before['resources']['gold'].splitlines()[0])
        assert self.gold() == gold_before, (number, gold_before, self.gold())
        if number in (self.first_day, self.first_day + 1):
            self.advance(40_000)
            assert self.gold() == gold_before, (number, gold_before, self.gold())
            expect(self.watch).to_have_text(re.compile(rf'\b{attackers} attackers\b'))
            self.record(f'day-{number}-idle', waited_ms=40_000, gold_before=gold_before, gold_after=self.gold())
        return attackers

    def field(self, number, attackers, defenders):
        before = self.gold()
        self.watch.click()
        expect(self.phase).to_have_text(re.compile(rf'^Day {number} · {attackers}/{attackers} attackers'))
        self.page.mouse.move(12, 703)
        self.advance(3000)
        assert self.gold() == before, (number, before, self.gold())
        self.record(f'day-{number}-live', photo=attackers in (8, 14, 40, 100),
                    attackers=attackers, defenders=defenders, gold_before=before)
        if attackers in (8, 14, 100):
            self.advance(5000)
            self.record(f'day-{number}-contact', photo=True)
        self.until(lambda: self.phase.inner_text() in (f'Day {number} · Held', f'Day {number} · Breached')
                   and self.watch.is_visible() and self.watch.inner_text().startswith('Prepare'),
                   f'Day {number} did not settle', step=500)
        result = self.record(f'day-{number}-result', photo=attackers in (8, 14, 100),
                             attackers=attackers, defenders=defenders, gold_before=before, gold_after=self.gold())
        payout = int(re.search(r'\+(\d+) gold', result['resources']['dawn']).group(1))
        assert self.gold() - before == payout, result['visible']
        self.page.locator('[data-gold]').click()
        paid = self.page.locator('.treasury-paid')
        if paid.count():
            expect(paid).to_contain_text(f'Day {number} · Paid')
            expect(paid).to_contain_text('Daytime supply work')
            assert ('Siege won' in paid.inner_text()) == result['resources']['phase'].endswith('Held')
        else:
            income = self.page.locator('[data-receipt]')
            expect(income).to_contain_text('Daily income')
            expect(income).to_contain_text('Daytime supply work')
            amounts = income.locator('.treasury-row span:last-child').all_inner_texts()
            expect(income.locator('h2 strong')).to_have_text(f'+{sum(map(int, amounts))} gold')
        self.record(f'day-{number}-treasury', photo=attackers in (8, 100))
        self.page.locator('[data-gold]').click()
        return result

    def finish_castle(self, number):
        self.close_garrison()
        self.place('Mason’s yard', 'masons-yard', 3, choice='Plot 1')
        self.repair_span('Timber gate')
        self.place('Timber gate', 'stone-gatehouse', 4, action='stonegate')
        for span in ('Back span', 'River span', 'Track span', 'Meadow span'):
            self.repair_span('Stone gatehouse' if span == 'Track span' else span)
            self.place('Mason’s yard', f'stone-{span.lower().replace(" ", "-")}', 3, choice=span, action='masonry')
        self.place('Timber strongpoint', 'timber-strongpoint', 4, choice='Raised shelf')
        self.place('Timber strongpoint', 'shell-keep', 5, action='refuge-shell')
        self.place('Shell keep', 'fit-out', 3, action='refuge-fit')
        expect(self.page.locator('[data-stage]')).to_have_text('Developed Castle')
        self.canvas.press('-')
        self.canvas.press('-')
        self.advance(1500)
        self.record('developed-castle', photo=True)

        assert self.preparation(number) == 100
        self.post_companies(number, 50)
        result = self.field(number, 100, 50)
        assert result['resources']['stage'] == 'Developed Castle'
        assert result['resources']['phase'] == f'Day {number} · Held', result['visible']
        assert result['resources']['army-count'] == '50', result['visible']
        expect(self.watch).to_have_text(f'Prepare Day {number + 1}')

    def campaign(self, branch):
        self.opening()
        projects = [
            ('Barracks', 6, 'barracks', 1),
            ('Archery Range', 6, 'range', 2),
            ('Stable', 7, 'stable', 1),
        ]
        halls = ['garrison']
        last_attackers = None
        last_result = None
        last_balance = None
        tiers = [8, 14, 24, 40, 64, 100]
        for number in range(self.first_day, self.first_day + 16):
            if last_balance is not None:
                assert self.gold() == last_balance, (number, last_balance, self.gold())
            attackers = self.preparation(number)
            if last_attackers:
                tier = tiers.index(last_attackers)
                if last_result.endswith('Held'):
                    tier = min(tier + 1, len(tiers) - 1)
                assert attackers == tiers[tier], (number, attackers, last_attackers, last_result)
            elif attackers != 8:
                raise AssertionError(f'Expected the first daytime assault to have 8 soldiers, found {attackers}')

            for span in ('Timber gate', 'Meadow span', 'Back span', 'River span'):
                self.repair_span(span)

            if number > self.first_day and branch != 'away':
                while projects and self.gold() >= projects[0][1]:
                    project, cost, hall, plot = projects.pop(0)
                    self.acquire(project, cost, hall, photo=True, plot=plot)
                    halls.append(hall)
                    self.close_garrison()
                    self.stock(hall)
                for hall in halls:
                    self.stock(hall)

            self.open_garrison()
            defenders = sum(count for _, count, _ in self.companies())
            self.close_garrison()
            if branch == 'away' and number == self.first_day:
                self.post_away_from_first_front(number)
            else:
                self.post_companies(number, defenders)
            self.canvas.press('-')
            self.canvas.press('-')
            self.advance(1300)
            result = self.field(number, attackers, defenders)
            self.canvas.press('=')
            self.canvas.press('=')
            self.advance(1300)
            last_attackers = attackers
            last_result = result['resources']['phase']
            last_balance = result['gold_after']
            if number == self.first_day:
                assert defenders == 4, defenders
                assert last_result.endswith('Breached' if branch == 'away' else 'Held'), last_result
                if branch == 'away':
                    assert 'sacks lost' in result['resources']['dawn'], result['visible']
                self.compare_light(number)
            if branch == 'away' and number == self.first_day + 1:
                repairs = [row for row in self.events if row['event'].startswith(f'repair-day-{number}-')]
                assert repairs, 'The breach did not leave a visible, purchasable repair'
                assert last_result.endswith('Held'), last_result
                return
            if attackers == 100 and defenders == 50:
                self.open_garrison()
                self.record(f'day-{number}-survivors', photo=True)
                assert last_result.endswith('Held'), last_result
                if branch == 'castle':
                    self.finish_castle(number + 1)
                return
        raise AssertionError('The 50 versus 100 assault was not reached')

    def compare_light(self, number):
        luminance = {}
        for name in ('first-night', f'day-{number}-live'):
            with Image.open(self.output / f'{name}.jpg') as image:
                ground = image.crop((120, 180, 1160, 610)).convert('L')
                luminance[name] = round(ImageStat.Stat(ground).mean[0], 2)
        assert luminance[f'day-{number}-live'] > luminance['first-night'] + 20, luminance
        self.record('lighting-check', mean_luminance=luminance)


def replay(url, output, branch):
    assert not urlsplit(url).query, 'Use the ordinary game entry without a study or debug mode'
    output.mkdir(parents=True, exist_ok=False)
    errors = []
    models = {}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page(viewport={'width': 1280, 'height': 720}, reduced_motion='no-preference')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text)
                if 'using fallback art' in message.text.lower() else None)

        def model_response(response):
            if re.search(r'\.(?:glb|gltf)(?:\?|$)', response.url):
                models[response.url] = response.status

        page.on('response', model_response)
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin + timedelta(seconds=8))
        page.evaluate('''() => {
          window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 100);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        game = DaylightReplay(page, page.locator('canvas'), output)
        expect(game.treasury).to_have_text('4', timeout=20000)
        page.wait_for_load_state('networkidle', timeout=35000)
        page.wait_for_timeout(1800)
        game.advance(1500)
        try:
            game.campaign(branch)
            assert not errors, errors
            assert models and all(status == 200 for status in models.values()), models
        except Exception:
            game.record('last-view', photo=True)
            raise
        finally:
            (output / 'browser.json').write_text(json.dumps({'errors': errors, 'models': models}, indent=2) + '\n')
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('branch', choices=('posted', 'away', 'castle'))
    args = parser.parse_args()
    replay(args.url, args.output, args.branch)
