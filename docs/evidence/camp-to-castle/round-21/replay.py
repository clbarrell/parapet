"""Earn the castle and replay linked siege watches in regular Chrome."""

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'round-17'))
from campaign import run


class SiegeReplay:
    def __init__(self, page, canvas, output):
        self.page = page
        self.canvas = canvas
        self.output = output
        self.events = []
        self.watch = page.locator('[data-watch]')
        self.phase = page.locator('[data-phase]')
        self.treasury = page.locator('[data-gold] b')
        self.garrison = page.locator('[data-garrison]')
        self.advance = page.clock.run_for

    def pin(self, key):
        return self.page.locator(f'[data-pin="{key}"]')

    def button(self, name):
        return self.page.get_by_role('button', name=name)

    def gold(self):
        return int(self.treasury.inner_text())

    def record(self, event, photo=False, **details):
        reading = self.page.locator('main').evaluate('''main => {
          const fields = ['stage', 'phase', 'gold', 'grain', 'reserve', 'folk', 'army-count', 'watch', 'dawn'];
          const visible = node => node && !node.hidden && node.getClientRects().length;
          return {
            time: Math.round(performance.now()),
            resources: Object.fromEntries(fields.map(field => {
              const node = main.querySelector('[data-' + field + ']');
              return [field, visible(node) ? node.innerText : null];
            })),
            pins: Object.fromEntries(Array.from(main.querySelectorAll('[data-pin]'))
              .filter(visible).map(node => [node.dataset.pin, node.innerText])),
            visible: main.innerText,
          };
        }''')
        reading['event'] = event
        reading.update(details)
        self.events.append(reading)
        (self.output / 'actions.json').write_text(json.dumps(self.events, indent=2, ensure_ascii=False) + '\n')
        if photo:
            self.page.screenshot(path=self.output / f'{event}.jpg', quality=92)
        return reading

    def until(self, condition, description, *, step=300, limit=160_000):
        for _ in range(0, limit, step):
            if condition():
                return
            self.advance(step)
        reading = self.record('timeout')
        raise AssertionError(f'{description}\n{reading["visible"]}')

    def number(self):
        return int(re.search(r'\d+', self.phase.inner_text()).group())

    def end_ordinary_watch(self, intercept):
        night = self.number() + self.phase.inner_text().startswith('Dawn')
        self.watch.click()
        if self.phase.inner_text().startswith('First light'):
            self.watch.click()
        ordered = False
        for _ in range(280):
            if self.phase.inner_text() == f'Dawn · {night}':
                self.record(f'dawn-{night}')
                return
            cue = self.pin('threat')
            if intercept and not ordered and cue.is_visible() and cue.evaluate("node => node.tagName === 'BUTTON'"):
                cue.click()
                ordered = True
            self.advance(500)
        raise AssertionError(f'Watch {night} did not end')

    def buy(self, name, cost, event, photo=False, plot=1):
        before = self.gold()
        assert before >= cost, (name, before, cost)
        self.button(name).click(timeout=5500)
        if self.pin('build-instruction').is_visible():
            if plot != 1:
                for _ in range(plot):
                    self.canvas.press(']')
                expect(self.pin('build-instruction').locator('b')).to_have_text(f'Plot {plot}')
            self.canvas.press('Enter')
        if self.pin('confirm').is_visible():
            self.record(f'{event}-quote')
            self.pin('confirm').click()
        if self.gold() != before - cost:
            reading = self.record(f'{event}-unpaid')
            raise AssertionError((name, before, self.gold(), reading['visible']))
        self.advance(2800 if photo else 800)
        self.record(event, photo)

    def open_garrison(self):
        if self.garrison.get_attribute('aria-expanded') != 'true':
            self.garrison.click()

    def close_garrison(self):
        if self.garrison.get_attribute('aria-expanded') == 'true':
            self.garrison.click()

    def acquire(self, name, cost, event, photo=False, plot=1):
        self.open_garrison()
        self.buy(re.compile(rf'\b{name}\b', re.I), cost, event, photo, plot)

    def siege_forecast(self):
        if self.watch.inner_text().startswith('Prepare first light'):
            self.watch.click()
        return re.search(r'\b(\d+)\s+attackers\b', self.watch.inner_text(), re.I)

    def companies(self):
        rows = []
        for button in self.page.locator('[data-squad]').all():
            label = button.inner_text()
            count = re.search(r'\b\d+\b', label)
            assert count, label
            rows.append((button.get_attribute('data-squad'), int(count.group()), label))
        return rows

    def inspect(self, name):
        self.canvas.press('Escape')
        for _ in range(55):
            self.canvas.press(']')
            if self.pin('map-focus').locator('b').inner_text() == name:
                self.canvas.press('Enter')
                return
        raise AssertionError(f'Cannot inspect {name}')

    def repair_spans(self, names=('Stone gatehouse', 'Meadow span', 'Back span', 'River span')):
        for name in names:
            if not self.gold():
                return
            self.inspect(name)
            if self.pin('repair-span').is_visible():
                self.buy(re.compile(r'^Repair\b'), 1, f'repair-{self.number()}-{name.lower().replace(" ", "-")}')
                if name == 'Stone gatehouse':
                    self.inspect(name)
            gate = self.pin('toggle-gate')
            if name == 'Stone gatehouse' and gate.is_visible() and gate.locator('b').inner_text() == 'Bar gate':
                gate.click()
                self.record(f'bar-gate-{self.number()}')
        self.canvas.press('Escape')

    def post_companies(self, night, defenders):
        self.canvas.press('m')
        companies = self.companies()
        assert sum(count for _, count, _ in companies) == defenders, companies
        pins = self.page.locator('[data-pin="siege-track"], [data-pin="siege-meadow"], [data-pin="siege-west"], [data-pin="siege-back"]')
        fronts = []
        for pin in pins.all():
            label = pin.inner_text()
            count = re.search(r'\b\d+\b', label)
            assert count, label
            fronts.append((pin, int(count.group()), []))
        assert fronts, self.watch.inner_text()

        if len(fronts) == 1:
            self.canvas.press('f')
        else:
            def pressure(front, extra):
                _, attackers, assigned = front
                return (sum(size for _, size, _ in assigned) + extra) / attackers

            for company in sorted(companies, key=lambda row: row[1], reverse=True):
                front = min(fronts, key=lambda item: pressure(item, company[1]))
                front[2].append(company)
            for pin, _, assigned in fronts:
                if not assigned:
                    continue
                for index, (squad, _, _) in enumerate(assigned):
                    button = self.page.locator(f'[data-squad="{squad}"]')
                    button.click(modifiers=['Shift'] if index else [])
                self.close_garrison()
                if not pin.is_visible():
                    self.canvas.press('-')
                    self.advance(1400)
                pin.click()
                self.record(f'watch-{night}-order-{pin.get_attribute("data-pin")}')
                self.open_garrison()

        self.until(lambda: all('Marching' not in row[2] for row in self.companies()),
                   'Companies did not reach their posts', limit=18_000)
        deployed = self.companies()
        if defenders == 4:
            span = fronts[0][0].locator('b').inner_text().split(' · ')[0]
            assert all(label.endswith(span) for _, _, label in deployed), deployed
        self.record(f'watch-{night}-posted-roster', photo=defenders in (4, 50))
        self.close_garrison()

    def post_away_from_first_front(self, night):
        opposite = {'track': 'Back span', 'back': 'Stone gatehouse', 'meadow': 'River span', 'west': 'Meadow span'}
        front = self.page.locator('[data-pin^="siege-"]').first.get_attribute('data-pin').removeprefix('siege-')
        destination = opposite[front]
        span = 'Track span' if destination == 'Stone gatehouse' else destination
        self.inspect(destination)
        self.advance(1600)
        anchor = self.pin('span-name').bounding_box()
        assert anchor, destination
        x = anchor['x'] + anchor['width'] / 2
        y = anchor['y'] + anchor['height'] + 24
        self.canvas.press('m')
        self.close_garrison()
        notice = self.page.locator('.alder-notice')
        for dx, dy in ((0, 0), (-40, -13), (40, 13), (0, 16), (0, -16), (-65, 0), (65, 0), (0, 40), (0, -40)):
            self.page.mouse.click(x + dx, y + dy, button='right')
            if notice.inner_text() == f'4 soldiers ordered to {span}':
                self.record(f'watch-{night}-order-away', pointer={'button': 'right', 'x': x + dx, 'y': y + dy})
                break
        else:
            raise AssertionError(f'Map click did not post four guards to {span}: {notice.inner_text()}')
        self.open_garrison()
        self.until(lambda: all(label.endswith(span) for _, _, label in self.companies()),
                   f'Guards did not reach {span}', limit=18_000)
        self.record(f'watch-{night}-away-roster', photo=True)
        self.close_garrison()

    def live_mixed_order(self, night):
        self.open_garrison()
        self.page.locator('[data-squad]').first.click()
        escort = self.page.locator('[data-escort]')
        escort.click()
        expect(escort).to_have_attribute('aria-pressed', 'true')
        self.close_garrison()
        self.canvas.press('f')
        expect(self.page.locator('.alder-notice')).to_have_text(re.compile(r'\d+ soldiers and Maud ordered to .+'))
        self.record(f'watch-{night}-live-mixed-order', photo=True)

    def measure_draws(self):
        self.page.evaluate('''() => {
          const api = WebGL2RenderingContext.prototype;
          const methods = ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'];
          const originals = Object.fromEntries(methods.map(method => [method, api[method]]));
          const draws = {calls: 0, triangles: 0, instances: []};
          for (const method of methods) {
            api[method] = function (...args) {
              const instanced = method.endsWith('Instanced');
              const instances = instanced ? args.at(-1) : 1;
              const vertices = method.startsWith('drawElements') ? args[1] : args[2];
              draws.calls++;
              if (this.TRIANGLES === args[0]) draws.triangles += vertices * instances / 3;
              if (instanced) draws.instances.push(instances);
              return originals[method].apply(this, args);
            };
          }
          window.collectSiegeDraws = () => {
            Object.assign(api, originals);
            delete window.collectSiegeDraws;
            return draws;
          };
        }''')
        try:
            self.advance(100)
        finally:
            drawn = self.page.evaluate('window.collectSiegeDraws()')
        assert drawn['calls'] and drawn['instances'], drawn
        return drawn

    def fight(self, attackers, defend, encoder):
        if self.phase.inner_text().startswith('Dawn'):
            self.watch.click()
        night = self.number()
        expect(self.phase).to_have_text(f'First light · {night}')
        self.open_garrison()
        defenders = sum(count for _, count, _ in self.companies())
        if attackers in (8, 100):
            assert defenders == (4 if attackers == 8 else 50), (attackers, defenders)
        if defend:
            self.close_garrison()
            self.post_companies(night, defenders)
        else:
            self.close_garrison()
            self.post_away_from_first_front(night)
        self.record(f'watch-{night}-plan', photo=attackers in (8, 100))

        with TemporaryDirectory(prefix='alder-battle-frames-') as temporary:
            frames = Path(temporary)
            frame = 0

            def capture():
                nonlocal frame
                if encoder:
                    self.page.screenshot(path=frames / f'{frame:04d}.jpg', quality=85)
                    frame += 1

            if attackers == 8 and defend:
                from compare import capture as matched_capture
                matched_capture(self.page, self.canvas, self.output / 'matched', frame=capture if encoder else None)
                self.canvas.press('=')
                self.canvas.press('=')
                self.advance(1300)
            else:
                capture()
                self.watch.click()
                expect(self.phase).to_have_text(re.compile(rf'^Siege · {attackers}/{attackers} attackers'))
                if attackers == 14:
                    self.live_mixed_order(night)
                for iteration in range(220):
                    if self.phase.inner_text().startswith('Dawn'):
                        break
                    if iteration in (6, 16, 26):
                        self.record(f'watch-{night}-field-{iteration}', photo=attackers in (8, 100))
                    if attackers == 100 and iteration == 6:
                        drawn = self.measure_draws()
                        (self.output / 'large-battle-draws.json').write_text(json.dumps(drawn, indent=2) + '\n')
                    capture()
                    self.advance(500)
                expect(self.phase).to_have_text(f'Dawn · {night}')
                capture()
            self.encode(frames, encoder, f'watch-{night}-battle')

        result = self.record(f'watch-{night}-result', photo=attackers in (8, 100))
        if attackers == 8:
            assert ('Siege held' if defend else 'Yard breached') in result['resources']['dawn'], result
        self.open_garrison()
        self.record(f'watch-{night}-survivors', photo=attackers == 100)
        self.close_garrison()

    def restock(self):
        self.open_garrison()
        for hall in ('garrison', 'barracks', 'range', 'stable'):
            button = self.page.locator(f'[data-recruit="{hall}"]')
            while button.is_enabled():
                label = button.locator('b').inner_text()
                price = int(re.search(r'(\d+) gold', button.inner_text()).group(1))
                self.buy(label, price, f'restock-{self.number()}-{hall}')

    def encode(self, frames, encoder, event):
        if not encoder:
            return
        subprocess.run([
            encoder, '-nostdin', '-v', 'error', '-framerate', '2', '-i', str(frames / '%04d.jpg'),
            '-vf', 'fps=24,format=yuv420p', '-c:v', 'libx264', '-crf', '21', '-threads', '2',
            '-movflags', '+faststart', str(self.output / f'{event}.mp4'),
        ], check=True)


def play_siege(game, branch, encoder):
    game.acquire('Guardroom', 4, 'guardroom', photo=True)
    guards = 0
    army = [
        ('Barracks', 6, 'barracks'),
        ('Archery Range', 6, 'range'),
        ('Stable', 7, 'stable'),
        *[('Recruit infantry', 3, f'infantry-{i}') for i in range(1, 5)],
        *[('Recruit archers', 4, f'archers-{i}') for i in range(1, 4)],
        *[('Recruit knights', 5, f'knights-{i}') for i in range(1, 3)],
    ]
    first_done = False
    for _ in range(90):
        while guards < 4 and game.gold():
            guards += 1
            game.acquire('Recruit guard', 1, f'guard-{guards}', photo=guards == 4)
        if first_done:
            while army and game.gold() >= army[0][1]:
                project, price, name = army.pop(0)
                game.acquire(project, price, name, photo=name in ('barracks', 'range', 'stable'),
                             plot=2 if name == 'range' else 1)
            if not army:
                game.restock()
        game.close_garrison()

        if not first_done and game.watch.inner_text().startswith('Prepare first light'):
            game.repair_spans(('Stone gatehouse',))
        forecast = game.siege_forecast()
        if not forecast:
            game.end_ordinary_watch(intercept=first_done)
            continue
        attackers = int(forecast.group(1))
        if not first_done:
            assert attackers == 8 and guards == 4, (attackers, guards)
        else:
            game.repair_spans()
        if attackers >= 100:
            assert not army, f'Recruitment incomplete at the hundred-strong siege: {army}'
        game.fight(attackers, branch != 'misposted', encoder if attackers in (8, 100) else None)
        first_done = True
        if branch != 'full' or attackers >= 100:
            return
    raise AssertionError('The hundred-strong siege did not arrive')


def replay(url, output, branch, encoder):
    output.mkdir(parents=True, exist_ok=False)
    with TemporaryDirectory(prefix='alder-siege-') as temporary:
        setup = Path(temporary) / 'settlement'

        def after_castle(page, canvas, _folder):
            game = SiegeReplay(page, canvas, output)
            canvas.press('Escape')
            canvas.press('Escape')
            game.advance(1000)
            game.record('earned-castle', photo=True)
            play_siege(game, branch, encoder)

        try:
            run(url, setup, after_castle=after_castle)
        except Exception:
            for name in ('last-view.jpg', 'last-view.txt'):
                if (setup / name).is_file():
                    shutil.copy2(setup / name, output / name)
            raise
        finally:
            for name in ('actions.json', 'model-responses.json', 'page-errors.json', 'asset-errors.json'):
                source = setup / name
                if source.is_file():
                    destination = f'campaign-{name}' if name == 'actions.json' else name
                    shutil.copy2(source, output / destination)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('branch', choices=('misposted', 'posted', 'full'))
    parser.add_argument('--ffmpeg', help='Encode the selected battle capture as H.264')
    args = parser.parse_args()
    replay(args.url, args.output, args.branch, args.ffmpeg)
