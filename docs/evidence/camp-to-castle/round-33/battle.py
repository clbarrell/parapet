"""Earn the first full-scale siege with ordinary controls and capture a matched playthrough."""

import argparse
from datetime import datetime, timedelta, timezone
import importlib.util
import json
from pathlib import Path
import re
import secrets
from shutil import copyfile
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
source = Path(__file__).resolve().parents[1] / 'round-27' / 'campaign.py'
spec = importlib.util.spec_from_file_location('paid_campaign', source)
paid = importlib.util.module_from_spec(spec)
spec.loader.exec_module(paid)


def track_detail(encoder, folder, focused=False):
    # Keep the clash at native framebuffer pixels in both camera positions.
    width, height, left, top = (600, 360, 250, 315) if focused else (444, 280, 275, 440)
    movie = folder / 'siege-04s-to-24s.mp4'
    detail = folder / 'track-06s-to-14s.webp'
    subprocess.run([encoder, '-nostdin', '-v', 'error', '-y', '-ss', '2', '-i', str(movie),
                    '-t', '8.2', '-vf', f'crop={width}:{height}:{left}:{top},fps=5',
                    '-c:v', 'libwebp_anim', '-quality', '85', '-loop', '0', str(detail)], check=True)
    with Image.open(detail) as clip:
        assert clip.size == (width, height) and clip.n_frames == 41, (clip.size, clip.n_frames)


class Prepared(Exception):
    pass


class Battle(paid.Campaign):
    def preparation(self, day):
        self.attackers = super().preparation(day)
        return self.attackers

    def post(self, day, defenders):
        if self.attackers == 100 and defenders == 50:
            return
        super().post(day, defenders)

    def field(self, day, attackers, defenders):
        if (attackers, defenders) != (100, 50):
            return super().field(day, attackers, defenders)
        self.day = day
        expect(self.phase).to_have_text(f'Day {day} · First light')
        expect(self.watch).to_have_text('Begin siege · 100 attackers')
        expect(self.page.locator('[data-army-count]')).to_have_text('50')
        self.open_garrison()
        roster = self.companies()
        composition = {role: sum(count for _, count, label in roster if label.startswith(role))
                       for role in ('Guards', 'Infantry', 'Archers', 'Knights')}
        assert composition == {'Guards': 4, 'Infantry': 16, 'Archers': 18, 'Knights': 12}, roster
        self.close_garrison()
        self.canvas.press('Escape')
        self.entry('earned full-scale siege', day=day, attackers=attackers, defenders=defenders,
                   composition=composition, roster=roster,
                   stage=self.page.locator('[data-stage]').inner_text(),
                   forecast=self.page.locator('[data-pin^="siege-"] b').all_inner_texts())
        raise Prepared

    def snapshot(self, name, records, elapsed=None):
        self.page.screenshot(path=self.output / f'{name}.jpg', quality=90)
        records.append({'frame': name, 'elapsed_ms': elapsed, 'hud': self.page.locator('main').inner_text()})

    def order_front(self, mode, field_order):
        self.open_garrison()
        companies = [(unit, count, label) for unit, count, label in self.companies()
                     if label.startswith(('Infantry', 'Knights')) and (mode == 'formation' or label.endswith('Track span'))]
        total = sum(count for _, count, _ in companies)
        assert total == (28 if mode == 'formation' else 10), companies
        for index, (unit, _, _) in enumerate(companies):
            self.page.locator(f'[data-squad="{unit}"]').click(modifiers=['Shift'] if index else [])
        expect(self.page.locator('#garrison-roster header')).to_contain_text(f'{total} selected')
        self.close_garrison()
        self.advance(250)
        command = self.page.locator(field_order) if field_order else self.pin('siege-track')
        expect(command).to_be_visible()
        expect(command).to_be_enabled()
        label = command.inner_text()
        command.click()
        self.advance(1200)
        notice = self.page.locator('.alder-notice').inner_text()
        expected_order = f'{total} soldiers ordered {"outside" if field_order else "to"} Track span'
        assert notice == expected_order, (expected_order, notice)
        self.entry('primary-front order', mode=mode, soldiers=total, command=label,
                   notice=notice)
        self.open_garrison()
        ids = {unit for unit, _, _ in companies}
        destination = 'Battle line' if field_order else 'Track span'

        def posts():
            return [label for unit, _, label in self.companies() if unit in ids]

        self.until(lambda: all(label.endswith(f'Posted at {destination}') for label in posts()),
                   'The ordered companies did not reach the front', step=500, limit=25_000)
        formation = posts()
        assert len(formation) == len(ids), formation
        self.entry('companies reached the front', roster=formation)
        self.close_garrison()

    def pan(self, dx, dy):
        self.page.mouse.move(680, 430)
        self.page.mouse.down(button='middle')
        self.page.mouse.move(680 + dx, 430 + dy, steps=10)
        self.page.mouse.up(button='middle')
        self.advance(1400)

    def capture(self, records, encoder, field_order, mode):
        self.snapshot('01-first-light', records)
        super().post(self.day, 50)
        if mode != 'walls':
            self.order_front(mode, field_order)
        if mode == 'formation':
            self.pan(62, -154)
            self.canvas.press('=')
            self.advance(2000)
        elif mode == 'matched' and field_order:
            # Restore the baseline framing with ordinary map controls after fielding zooms in.
            self.page.mouse.move(680, 430)
            self.page.mouse.wheel(0, 110)
            self.advance(1400)
            self.pan(-27, 59)
        self.snapshot('02-ordered', records)
        self.canvas.press('Escape')
        self.watch.click()
        expect(self.phase).to_have_text(re.compile(rf'^Day {self.day} · 100/100 attackers'))
        self.page.mouse.move(12, 703)
        self.snapshot('03-siege-start', records, 0)
        sampled = {4000, 8000, 10000, 12000, 14000, 18000, 24000}
        full = 0
        with TemporaryDirectory(prefix='parapet-full-siege-') as temp:
            for elapsed in range(100, max(sampled) + 100, 100):
                self.advance(100)
                if elapsed in sampled:
                    self.snapshot(f'field-{elapsed // 1000:02d}s', records, elapsed)
                if 4000 <= elapsed < 24000:
                    self.page.screenshot(path=Path(temp) / f'{full:03d}.jpg', quality=86)
                    full += 1
            assert full == 200
            movie = self.output / 'siege-04s-to-24s.mp4'
            subprocess.run([encoder, '-nostdin', '-v', 'error', '-framerate', '10',
                            '-i', str(Path(temp) / '%03d.jpg'), '-c:v', 'libx264', '-threads', '3',
                            '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(movie)], check=True)
            subprocess.run([encoder, '-nostdin', '-v', 'error', '-i', str(movie), '-f', 'null', '-'], check=True)
        track_detail(encoder, self.output, mode == 'formation')
        self.until(lambda: self.watch.is_visible() and self.watch.inner_text().startswith('Prepare'),
                   'Siege did not settle', step=500)
        self.snapshot('04-result', records)
        receipt = self.page.locator('[data-dawn]').inner_text()
        self.entry('target battle settled', mode=mode, income=paid.quoted_price(receipt), receipt=receipt,
                   survivors=int(self.page.locator('[data-army-count]').inner_text() or 0))


def handoff(page, output, url, port):
    with (output / 'player-actions.jsonl').open('x') as stream:
        def observe(source, event):
            if source['frame'] == page.main_frame:
                stream.write(json.dumps(event, ensure_ascii=False) + '\n')
                stream.flush()

        page.expose_binding('recordBattleInput', observe)
        page.evaluate('''() => {
          window.requestAnimationFrame = window.replayAnimationFrame;
          window.cancelAnimationFrame = window.cancelReplayAnimationFrame;
          delete window.replayAnimationFrame;
          delete window.cancelReplayAnimationFrame;
          const report = (event, details) => window.recordBattleInput({event, t:Math.round(performance.now()), ...details});
          addEventListener('pointerup', e => {
            const target = e.target.closest('button,canvas');
            if (target) report('pointer', {x:e.clientX,y:e.clientY,button:e.button,label:target.innerText});
          }, {capture:true,passive:true});
          addEventListener('keydown', e => report('key', {key:e.key}));
          let previous = '';
          setInterval(() => {
            const text = document.querySelector('main').innerText;
            if (text !== previous) { report('hud', {text}); previous = text; }
          }, 350);
        }''')
        page.clock.resume()
        endpoint = f'http://127.0.0.1:{port}'
        paid.save(output / 'ready.json', {'url': url, 'cdp': endpoint, 'hud': page.locator('main').inner_text()})
        print(f'Earned battle ready at {endpoint}', flush=True)
        page.wait_for_event('close', timeout=0)


def run(url, output, port, encoder, field_order, mode):
    address = urlsplit(url)
    assert address.hostname in ('127.0.0.1', 'localhost') and address.path == '/' and not address.query
    output.mkdir(parents=True, exist_ok=False)
    records, errors = [], []
    viewport = {'width': 1280, 'height': 720}
    flags = ['--remote-debugging-address=127.0.0.1', f'--remote-debugging-port={port}'] if port else []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=flags)
        recording = {'record_video_dir': output, 'record_video_size': viewport} if port else {}
        context = browser.new_context(viewport=viewport, reduced_motion='no-preference', **recording)
        page = context.new_page()
        video = page.video
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('console', lambda message: errors.append(message.text) if 'using fallback art' in message.text.lower() else None)
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.clock.pause_at(origin + timedelta(seconds=8))
        page.evaluate('''() => {
          window.replayAnimationFrame = window.requestAnimationFrame;
          window.cancelReplayAnimationFrame = window.cancelAnimationFrame;
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        page.wait_for_load_state('networkidle', timeout=35_000)
        expect(page.locator('[data-gold] b')).to_have_text('4')
        game = Battle(page, output, 'castle')
        game.advance(1800)
        bundle = page.locator('script[type="module"][src]').first.get_attribute('src')
        try:
            game.campaign()
        except Prepared:
            assert not errors, errors
            if port:
                game.snapshot('01-first-light', records)
                handoff(page, output, url, port)
            else:
                game.capture(records, encoder, field_order, mode)
            assert not errors, errors
        finally:
            if sys.exc_info()[0] not in (None, Prepared) and not page.is_closed():
                game.snapshot('last-view', records)
            paid.save(output / 'battle.json', {'url': url, 'bundle': bundle, 'errors': errors, 'frames': records})
            context.close()
            if video:
                Path(video.path()).rename(output / 'session.webm')
            browser.close()


def blind(baseline, candidate, output):
    checkpoints = []
    for source in (baseline, candidate):
        ledger = json.loads((source / 'trajectory.json').read_text())
        checkpoint = next(entry for entry in ledger if entry['action'] == 'earned full-scale siege')
        matching = {key: checkpoint[key] for key in
                    ('day', 'stage', 'attackers', 'defenders', 'composition', 'forecast', 'gold')}
        matching['plots'] = [(entry['action'], entry['site']) for entry in ledger if 'site' in entry]
        checkpoints.append(matching)
    assert checkpoints[0] == checkpoints[1], checkpoints
    output.mkdir(parents=True, exist_ok=False)
    versions = [baseline, candidate]
    secrets.SystemRandom().shuffle(versions)
    names = dict(zip('AB', versions))
    copies = ('01-first-light.jpg', '02-ordered.jpg', '03-siege-start.jpg', '04-result.jpg',
              *(f'field-{seconds:02d}s.jpg' for seconds in (4, 8, 10, 12, 14, 18, 24)),
              'track-06s-to-14s.webp', 'siege-04s-to-24s.mp4')
    for name, source in names.items():
        destination = output / name
        destination.mkdir()
        data = json.loads((source / 'battle.json').read_text())
        assert not data['errors'], data['errors']
        for filename in copies:
            copyfile(source / filename, destination / filename)
        paid.save(destination / 'hud.json', data['frames'])
    paid.save(output.parent / f'{output.name}-key.json',
              {name: 'baseline' if source == baseline else 'candidate' for name, source in names.items()})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    capture = commands.add_parser('capture')
    capture.add_argument('url')
    capture.add_argument('output', type=Path)
    capture.add_argument('--handoff-port', type=int)
    capture.add_argument('--ffmpeg', default='ffmpeg')
    capture.add_argument('--field-order', help='Selector for the candidate’s primary-front ground deployment button')
    capture.add_argument('--mode', choices=('matched', 'formation', 'walls'), default='matched')
    pair = commands.add_parser('blind')
    pair.add_argument('baseline', type=Path)
    pair.add_argument('candidate', type=Path)
    pair.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        if args.mode == 'formation' and not args.field_order:
            parser.error('Formation capture requires --field-order.')
        run(args.url, args.output, args.handoff_port, args.ffmpeg, args.field_order, args.mode)
    else:
        blind(args.baseline, args.candidate, args.output)
