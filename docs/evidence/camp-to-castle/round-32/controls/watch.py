"""Capture a paid guard's first watch in the ordinary game at the default map zoom."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[2]
spec = spec_from_file_location('controls29', root / 'round-29' / 'controls.py')
prior = module_from_spec(spec)
spec.loader.exec_module(prior)

READ = r"""() => {
  const view = selector => {
    const node = document.querySelector(selector);
    return node && !node.hidden && node.getClientRects().length ? node : null;
  };
  const text = selector => view(selector)?.innerText ?? null;
  const meter = view('[role="meter"][aria-label="Night to dawn"]');
  return {
    phase: text('[data-phase]'), nightStage: text('[data-night-stage]'),
    progress: meter ? Number(meter.getAttribute('aria-valuenow')) : null,
    dawn: text('[data-dawn]'), gold: Number(text('[data-gold] b')), grain: Number(text('[data-grain] b')),
    guard: text('[data-pin="selected-soldiers"]'), resident: text('[data-pin="resident"]'),
    warning: text('[data-pin="threat"]'), sight: view('[data-pin="first-sight"]')?.getAttribute('aria-label') ?? null,
    notice: text('.alder-notice.shown')
  };
}"""


def patrol(page, output, scenario):
    game = prior.prior.later.Campaign(page, output, 'round32-watch')
    game.build('fence', 'Track yard')
    game.build('guard-tent', 'Plot 1')
    game.hire('garrison')
    assert game.gold() == 0
    expect(page.locator('[data-army-count]')).to_have_text('1')
    game.canvas.press('e')
    expect(game.pin('resident')).to_contain_text('Maud')
    page.mouse.click(*prior.prior.MAUD, button='right')
    expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
    game.advance(7000)
    expect(game.pin('resident')).to_contain_text('On guard')
    maud = page.evaluate(READ)
    game.canvas.press('m')
    game.close_garrison()
    if scenario == 'posted':
        grain = game.pin('guard-grain')
        expect(grain).to_have_text('Guard grain')
        grain.click()
        expect(page.locator('.alder-notice')).to_contain_text('ordered to guard the grain')
        game.advance(7000)
        expect(game.pin('selected-soldiers')).to_contain_text('Posted at Grain cart')
    else:
        page.mouse.click(*prior.prior.GUARD, button='right')
        expect(page.locator('.alder-notice')).to_contain_text('soldier ordered to ground')
        game.advance(7000)
        expect(game.pin('selected-soldiers')).to_contain_text('Posted at Yard ground')
    return game, maud


def encode(encoder, frames, destination):
    subprocess.run([encoder, '-v', 'error', '-nostdin', '-framerate', '20',
                    '-i', str(frames / '%04d.jpg'), '-an', '-c:v', 'libx264', '-threads', '3',
                    '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(destination)], check=True)
    subprocess.run([encoder, '-v', 'error', '-nostdin', '-i', str(destination), '-f', 'null', '-'], check=True)


def capture(url, output, scenario, *, reduced=False, clip=None, encoder=None, local_bundle=None):
    address = urlsplit(url)
    assert address.path == '/' and not address.query and address.hostname in {'127.0.0.1', 'localhost', '::1'}
    output.mkdir(parents=True, exist_ok=False)
    observations, errors = [], []
    with sync_playwright() as pw, TemporaryDirectory(prefix='alder-watch-') as tmp:
        frames = Path(tmp)
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=prior.DESKTOP, reduced_motion='reduce' if reduced else 'no-preference')
        page.set_default_timeout(3000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        if local_bundle:
            def serve(route):
                path = urlsplit(route.request.url).path
                route.fulfill(path=local_bundle / ('index.html' if path == '/' else path.lstrip('/')))
            page.route(f'{address.scheme}://{address.netloc}/**', serve)
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=8))
        page.evaluate("""() => {
          window.watchSampleMs = 100;
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), window.watchSampleMs);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }""")
        page.wait_for_load_state('networkidle')
        page.clock.run_for(1500)
        bundle = page.locator('script[type="module"][src]').first.get_attribute('src')
        report = {'url':url, 'bundle':bundle, 'scenario':scenario, 'motion':'reduced' if reduced else 'normal',
                  'viewport':prior.DESKTOP, 'clipWindowMs':clip, 'samples':observations, 'pageErrors':errors}
        try:
            game, maud = patrol(page, output, scenario)
            report['maudRear'] = {'point': prior.prior.MAUD, **maud}
            report['guardOrder'] = 'Guard grain' if scenario == 'posted' else {'rearPoint': prior.prior.GUARD}
            report['beforeWatch'] = page.evaluate(READ)
            page.screenshot(path=output / 'before-watch.jpg', quality=86)
            if clip:
                page.evaluate('window.watchSampleMs = 50')
            page.mouse.move(55, 710)
            game.watch.click()
            expect(game.phase).to_have_text('On watch 1')
            page.mouse.move(55, 710)
            step = 50 if clip else 100
            frame_count = 0
            last = None
            for elapsed in range(0, 55_000, step):
                state = page.evaluate(READ)
                if state != last:
                    observations.append({'elapsedMs':elapsed, **state})
                    last = state
                if clip and clip[0] <= elapsed < clip[1]:
                    assert state['phase'] == 'On watch 1' and state['dawn'] is None and state['gold'] == 0, state
                    frame = {'elapsedMs':elapsed, **state}
                    report.setdefault('clipFirst', frame)
                    report['clipLast'] = frame
                    page.screenshot(path=frames / f'{frame_count:04d}.jpg', quality=87, timeout=5000)
                    frame_count += 1
                if state['phase'] == 'Dawn · 1':
                    report['firstDawnMs'] = elapsed
                    break
                page.clock.run_for(step)
            expect(game.phase).to_have_text('Dawn · 1')
            report['dawn'] = page.evaluate(READ)
            assert report['dawn']['grain'] == (3 if scenario == 'posted' else 2), report['dawn']
            assert ('Guard drove off the prowler' in report['dawn']['dawn']) == (scenario == 'posted'), report['dawn']
            guard_sights = [state for state in observations if (state['sight'] or '').startswith('Guard')]
            assert bool(guard_sights) == (scenario == 'posted')
            if guard_sights:
                report['firstGuardSightMs'] = guard_sights[0]['elapsedMs']
            if clip:
                assert frame_count == (clip[1] - clip[0]) // step, frame_count
                encode(encoder, frames, output / 'watch.mp4')
                report['clipFrames'] = frame_count
                report['fps'] = 20
            assert not errors, errors
        finally:
            (output / 'run.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
            browser.close()


def blind(baseline, candidate, output):
    output.mkdir(parents=True, exist_ok=True)
    entries = [('baseline', baseline), ('candidate', candidate)]
    secrets.SystemRandom().shuffle(entries)
    key = {}
    for letter, (version, source) in zip('AB', entries):
        key[letter] = {'build': version}
        destination = output / 'blind' / letter
        destination.mkdir(parents=True, exist_ok=False)
        for scenario, name in [('posted', 'grain-post'), ('miss', 'rear-post')]:
            report = json.loads((source / scenario / 'run.json').read_text())
            key[letter][scenario] = {'url':report['url'], 'bundle':report['bundle']}
            shutil.copyfile(source / scenario / 'watch.mp4', destination / f'{name}.mp4')
    (output / 'key.json').write_text(json.dumps(key, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest='action', required=True)
    run = actions.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output', type=Path)
    run.add_argument('scenario', choices=('posted', 'miss'))
    run.add_argument('--reduced', action='store_true')
    run.add_argument('--clip', nargs=2, type=int, metavar=('START_MS', 'END_MS'))
    run.add_argument('--ffmpeg', default='ffmpeg')
    run.add_argument('--local-bundle', type=Path, help='Use a pinned dist directly via Playwright routing')
    pair = actions.add_parser('blind')
    pair.add_argument('baseline', type=Path)
    pair.add_argument('candidate', type=Path)
    pair.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.action == 'capture':
        if args.clip and (args.clip[0] >= args.clip[1] or args.clip[0] < 0 or any(ms % 50 for ms in args.clip)):
            parser.error('Clip bounds must be increasing, nonnegative multiples of 50 ms.')
        capture(args.url, args.output, args.scenario, reduced=args.reduced, clip=args.clip,
                encoder=args.ffmpeg, local_bundle=args.local_bundle)
    else:
        blind(args.baseline, args.candidate, args.output)
