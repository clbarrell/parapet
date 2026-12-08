"""Replay the fixed pitch-to-hire handover and verify a double-click hires once."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import secrets
from shutil import copyfile
import sys
from time import monotonic
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
spec = spec_from_file_location('controls29', root / 'round-29' / 'controls.py')
previous = module_from_spec(spec)
spec.loader.exec_module(previous)


def trace(page):
    page.evaluate("""() => {
      window.guardInputLog = []
      for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup']) {
        document.addEventListener(type, event => {
          const key = event.target.closest('[data-pin]')?.dataset.pin
          if (key) window.guardInputLog.push({type, key, detail: event.detail, repeated: event.repeat,
            x: event.clientX, y: event.clientY, pointer: event.pointerType,
            keyboardKey: event.key, timeStamp: Math.round(event.timeStamp)})
        }, true)
      }
    }""")


def events(page):
    return page.evaluate('window.guardInputLog')


def touch_setup(page, output, portrait):
    track, plot = ((109,353), (211,380)) if portrait else ((225,219), (377,137))
    tap = page.touchscreen.tap
    game = previous.prior.later.Campaign(page, output, 'round30-touch')
    page.locator('[data-build]').tap()
    page.locator('[data-build-category="timber"]').tap()
    page.locator('[data-build-project="fence"]').tap()
    tap(*track)
    expect(game.pin('quote')).to_contain_text('Track yard · 1 gold')
    game.pin('confirm').tap()
    assert game.gold() == 3
    page.locator('[data-build]').tap()
    page.locator('[data-build-category="military"]').tap()
    page.locator('[data-build-project="guard-tent"]').tap()
    tap(*plot)
    expect(game.pin('quote')).to_contain_text('Guard tent · 2 gold')
    return game


def same_pixel(page, output, records, portrait):
    assert page.evaluate("matchMedia('(pointer: coarse)').matches")
    game = touch_setup(page, output, portrait)
    trace(page)
    point = tuple(round(value) for value in previous.center(game.pin('confirm')))
    previous.read(page, output, '01-pitch', records, point=point, target=previous.hit(page,point))
    first_tap = monotonic()
    page.touchscreen.tap(*point)
    assert game.gold() == 1
    expect(game.pin('hire-guard')).to_contain_text('1 gold')
    target = previous.hit(page,point)
    assert target and target['key']=='hire-guard', (point,target)
    previous.read(page, output, '02-hire-at-same-point', records, point=point, target=target)
    gap_ms = round((monotonic() - first_tap) * 1000)
    page.touchscreen.tap(*point)
    previous.read(page, output, '03-first-hire-tap', records, point=point, hostGapMs=gap_ms,
                  nativeEvents=events(page))
    clicks = [event for event in events(page) if event['type'] == 'click']
    assert [event['key'] for event in clicks] == ['confirm','hire-guard'], clicks
    assert [(event['x'],event['y']) for event in clicks] == [point,point], clicks
    if clicks[-1]['detail'] < 2:
        raise AssertionError(f'Chromium emitted independent clicks at the same point: {clicks}')
    if game.gold() == 1:
        page.wait_for_timeout(650)
        page.clock.run_for(650)
        page.touchscreen.tap(*point)
        previous.read(page, output, '04-separate-hire-tap', records, point=point, nativeEvents=events(page))
    assert game.gold() == 0
    expect(page.locator('[data-army-count]')).to_have_text('1')


def funded_tent(page, output):
    game = previous.prior.later.Campaign(page, output, 'round30-desktop')
    game.build('fence','Track yard')
    game.canvas.press('e')
    game.canvas.press('c')
    game.night(1)
    assert game.gold() == 5
    previous.choose_tent(game)
    return game


def desktop(page, output, records, keyboard):
    game = funded_tent(page, output)
    trace(page)
    if keyboard:
        game.canvas.press('Enter')
    else:
        page.mouse.click(*previous.center(game.pin('confirm')))
    hire = game.pin('hire-guard')
    expect(hire).to_contain_text('1 gold')
    assert game.gold() == 3
    point = previous.center(hire)
    previous.read(page, output, '01-desktop-hire', records, point=point,
                  target=previous.hit(page,point), activeElement=page.evaluate('document.activeElement.dataset.pin'))
    if keyboard:
        expect(hire).to_be_focused()
        page.keyboard.down('Enter')
        previous.read(page, output, '02-desktop-first-enter', records, nativeEvents=events(page))
        page.clock.run_for(350)
        page.keyboard.down('Enter')
        page.keyboard.up('Enter')
    else:
        page.wait_for_timeout(650)
        page.mouse.dblclick(*point)
    previous.read(page, output, '02-desktop-after-input', records, nativeEvents=events(page),
                  input='Enter and a held-key repeat' if keyboard else 'Genuine double-click on Hire guard')
    first = game.gold()
    count = int(page.locator('[data-army-count]').inner_text() or 0)
    assert first == 3-count and count in (1,2), (first,count)
    if count == 1:
        page.wait_for_timeout(650)
        page.clock.run_for(650)
        if keyboard:
            if not hire.evaluate('node => document.activeElement === node'):
                page.keyboard.press('Tab')
            expect(hire).to_be_focused()
            page.keyboard.press('Enter')
        else:
            page.mouse.click(*point)
        previous.read(page, output, '03-desktop-deliberate-second-hire', records, nativeEvents=events(page))
    assert game.gold() == 1
    expect(page.locator('[data-army-count]')).to_have_text('2')


def daytime_grain(page, output, records, keyboard):
    game = previous.prior.later.Campaign(page, output, 'round30-daytime')
    game.build('fence', 'Track yard')
    game.build('guard-tent', 'Plot 1')
    game.hire('garrison')
    assert game.gold() == 0
    game.canvas.press('e')
    expect(game.pin('resident')).to_contain_text('Maud')
    page.mouse.click(*previous.prior.MAUD, button='right')
    game.advance(7000)
    previous.read(page, output, '01-daytime-maud-at-rear', records)
    game.canvas.press('m')
    game.close_garrison()
    page.mouse.click(*previous.prior.GUARD, button='right')
    game.advance(6500)
    game.canvas.press('Escape')
    page.mouse.click(*previous.GUARD_BODY)
    expect(game.pin('resident')).to_be_hidden()
    map_actions = page.locator('.alder-pins button:visible').evaluate_all(
        "nodes => nodes.map(node => ({key:node.dataset.pin, text:node.innerText}))")
    previous.read(page, output, '02-daytime-guard-actions', records, mapActions=map_actions)
    guard_grain = game.pin('guard-grain')
    if guard_grain.is_visible():
        expect(guard_grain).to_have_text('Guard grain')
        if keyboard:
            game.canvas.press('c')
            input_notes = {'input': 'C while the selected guard has a daytime Guard grain action'}
        else:
            point = previous.center(guard_grain)
            input_notes = {'input': 'Click Guard grain', 'point': point, 'target': previous.hit(page,point)}
            page.mouse.click(*point)
    else:
        point = (894,384)
        page.mouse.click(*point, button='right')
        input_notes = {'input': 'Right-click open ground beside the cart', 'point': point}
    page.clock.run_for(120)
    previous.read(page, output, '03-daytime-order', records, **input_notes)
    game.advance(6500)
    game.open_garrison()
    previous.read(page, output, '04-daytime-posted-guard', records)
    game.close_garrison()
    game.watch.click()
    expect(game.phase).to_have_text('On watch 1')
    previous.prior.until(page, lambda: game.phase.inner_text() == 'Dawn · 1', step=250)
    page.clock.run_for(500)
    previous.read(page, output, '05-daytime-order-dawn', records)
    game.canvas.press('Escape')
    page.mouse.click(*previous.MAUD_BODY)
    previous.read(page, output, '06-maud-remains-at-rear', records)


MODES = ('touch','portrait','mouse','keyboard','grain','grain-keyboard')


def capture(url, output, mode):
    assert urlsplit(url).path == '/' and not urlsplit(url).query
    output.mkdir(parents=True, exist_ok=True)
    records, errors = [], []
    touch = mode in ('touch','portrait')
    dimensions = previous.PORTRAIT if mode == 'portrait' else previous.PHONE if touch else previous.DESKTOP
    failure = None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        motion = 'no-preference' if mode.startswith('grain') else 'reduce'
        page = browser.new_page(viewport=dimensions, has_touch=touch, is_mobile=touch, reduced_motion=motion)
        page.set_default_timeout(3000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=8))
        page.evaluate("""() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100)
          window.cancelAnimationFrame = id => clearTimeout(id)
        }""")
        page.wait_for_load_state('networkidle')
        page.clock.run_for(1300)
        try:
            if touch:
                same_pixel(page,output,records,mode=='portrait')
            elif mode.startswith('grain'):
                daytime_grain(page,output,records,mode=='grain-keyboard')
            else:
                desktop(page,output,records,mode=='keyboard')
            assert not errors, errors
        except Exception as error:
            failure = str(error)
            previous.read(page, output, 'last-view', records)
            raise
        finally:
            previous.prior.save(output / 'run.json', {'url':url, 'method':mode, 'viewport':dimensions,
                'bundle':page.locator('script[type="module"][src]').first.get_attribute('src'),
                'errors':errors, 'failure':failure, 'records':records})
            browser.close()


def pair(base, candidate, output):
    output.mkdir(parents=True, exist_ok=True)
    key_path = output / 'key.json'
    labels = ['baseline','candidate']
    secrets.SystemRandom().shuffle(labels)
    key = json.loads(key_path.read_text()) if key_path.exists() else dict(zip('AB',labels))
    sources = {'baseline':base,'candidate':candidate}
    for letter, version in key.items():
        source = sources[version]
        other = sources[key['B' if letter=='A' else 'A']]
        for mode in MODES:
            source_dir = source / mode
            target = output / 'blind' / letter / mode
            target.mkdir(parents=True, exist_ok=True)
            if (source_dir / 'run.json').is_file():
                copyfile(source_dir / 'run.json', output / f'{version}-{mode}.json')
            for image in sorted(source_dir.glob('[0-9][0-9]-*.jpg')):
                if (other / mode / image.name).is_file():
                    copyfile(image,target / image.name)
    previous.prior.save(key_path,key)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    run = commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output',type=Path)
    run.add_argument('mode',choices=MODES)
    package = commands.add_parser('pair')
    for field in ('base','candidate','output'):
        package.add_argument(field,type=Path)
    args = parser.parse_args()
    if args.command=='capture':
        capture(args.url,args.output,args.mode)
    else:
        pair(args.base,args.candidate,args.output)
