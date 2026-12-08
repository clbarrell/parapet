"""Capture paid guard recruitment, selection, watch orders and clocks in local Chrome."""

import argparse
from datetime import datetime, timedelta, timezone
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import secrets
from shutil import copyfile
import sys
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright

sys.dont_write_bytecode = True
root = Path(__file__).resolve().parents[1]
spec = spec_from_file_location('controls28', root / 'round-28' / 'controls.py')
prior = module_from_spec(spec)
spec.loader.exec_module(prior)


DESKTOP = prior.VIEWPORT
PHONE = {'width': 844, 'height': 390}
PORTRAIT = {'width': 390, 'height': 844}
TENT = (570, 255)
GUARD_BODY = (520, 397)
MAUD_BODY = (368, 215)
WATCH_PIN = '[data-pin="threat"]'


def read(page, output, step, records, *, photo=True, **details):
    reading = page.locator('main').evaluate(r"""main => {
      const find = selector => main.querySelector(selector)
      const shown = node => node && node.getClientRects().length &&
        getComputedStyle(node).visibility !== 'hidden'
      const item = node => {
        if (!shown(node)) return null
        const {x,y,width,height} = node.getBoundingClientRect()
        const half = (origin, size) => origin + size / 2
        const hit = document.elementFromPoint(half(x,width), half(y,height))
        return {text: node.innerText, box: [x,y,width,height].map(v => Math.round(v * 100) / 100),
          tag: node.tagName, enabled: !node.disabled && node.getAttribute('aria-disabled') !== 'true',
          receivesPointer: node.contains(hit), label: node.getAttribute('aria-label')}
      }
      const selectors = {
        phase: '[data-phase]', clock: '.alder-clock', icon: '[data-phase-icon]',
        stage: '[data-night-stage]', dawn: '[data-dawn]', watching: '[data-watch]',
        gold: '[data-gold] b', grain: '[data-grain] b', army: '[data-army-count]',
        receipt: '[data-pin="construction-receipt"]', tent: '[data-pin="object-name"]',
        hire: '[data-pin="hire-guard"]', resident: '[data-pin="resident"]',
        notice: '.alder-notice.shown', keys: '.alder-keys', roster: '#garrison-roster'
      }
      const meter = find('[role="meter"][aria-label="Night to dawn"]')
      const warnings = Array.from(main.querySelectorAll(
        '[data-pin="threat"], [data-pin*="warning"], [data-pin^="siege-"]')
      ).filter(shown).map(node => ({key: node.dataset.pin, ...item(node)}))
      return {time: Math.round(performance.now()),
        ...Object.fromEntries(Object.entries(selectors).map(([key,s]) => [key,item(find(s))])),
        clockClasses: find('.alder-clock').className,
        clockGlyphs: Array.from(main.querySelectorAll('[data-phase-icon] [data-glyph]'))
          .filter(shown).map(node => node.dataset.glyph),
        meter: shown(meter) ? {value: meter.getAttribute('aria-valuenow'),
          text: meter.getAttribute('aria-valuetext')} : null, warnings,
        warningRelatedText: Array.from(main.innerText.matchAll(/[^\n]*(?:s left|remaining|contact in)\b[^\n]*/gi),m=>m[0]),
        squads: Array.from(main.querySelectorAll('[data-squad]')).filter(shown).map(node =>
          ({text: node.innerText, id: node.dataset.squad, selected: node.getAttribute('aria-pressed') === 'true'})),
        identity: Array.from(main.querySelectorAll('[data-pin]')).filter(node =>
          shown(node) && /(?:^|\b)(?:guards?|maud)\b/i.test(node.innerText)).map(node =>
          ({key: node.dataset.pin, ...item(node)}))
      }
    }""")
    records.append({'step': step, **reading, **details})
    if photo:
        page.screenshot(path=output / f'{step}.jpg', quality=83)
    return reading


def center(locator):
    box = locator.bounding_box()
    assert box, locator
    return (box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


def hit(page, point):
    return page.evaluate("""([x,y]) => {
      const node = document.elementFromPoint(x,y)
      return node ? {tag: node.tagName, key: node.closest('[data-pin]')?.dataset.pin ?? null} : null
    }""", point)


def choose_tent(game):
    game.catalogue('guard-tent').click()
    for _ in range(9):
        game.canvas.press(']')
        if game.pin('build-instruction').locator('b').inner_text().startswith('Plot 1'):
            game.canvas.press('Enter')
            break
    expect(game.pin('quote')).to_contain_text('Guard tent · 2 gold')


def build_tent(page, output, records, game):
    game.build('fence', 'Track yard')
    assert game.gold() == 3
    read(page, output, '01-fenced-day', records)
    choose_tent(game)
    game.canvas.press('Enter')
    assert game.gold() == 1
    read(page, output, '02-tent-paid', records)
    if not game.pin('hire-guard').is_visible():
        page.mouse.click(*TENT)
    page.clock.run_for(180)
    hire = game.pin('hire-guard')
    target = center(hire) if hire.is_visible() else TENT
    page.mouse.move(*target)
    read(page, output, '03-tent-with-receipt', records, pointer=target, hit=hit(page,target))
    page.clock.run_for(2650)
    read(page, output, '04-tent-receipt-cleared', records, pointer=target, hit=hit(page,target))
    page.mouse.click(*target)
    read(page, output, '04-tent-stationary-click', records, pointer=target,
         input='Click at the original center of Hire guard')
    if game.gold() == 1:
        if not hire.is_visible():
            page.mouse.click(*TENT)
        expect(hire).to_contain_text('1 gold')
        hire.click()
    assert game.gold() == 0
    expect(page.locator('[data-army-count]')).to_have_text('1')
    read(page, output, '05-paid-hire', records, input='Click Hire guard on the tent')


def place_company(page, output, records, game):
    game.canvas.press('e')
    expect(game.pin('resident')).to_contain_text('Maud')
    page.mouse.click(*prior.MAUD, button='right')
    expect(page.locator('.alder-notice')).to_contain_text('Maud ordered')
    game.advance(7000)
    read(page, output, '06-maud-at-rear', records, input='Select Maud and right-click rear ground')
    game.canvas.press('m')
    game.close_garrison()
    page.mouse.click(*prior.GUARD, button='right')
    expect(page.locator('.alder-notice')).to_contain_text('soldier ordered to ground')
    game.advance(6500)
    game.canvas.press('Escape')
    page.mouse.click(*GUARD_BODY)
    read(page, output, '07-click-guard', records, input='Click the guard figure', pointer=GUARD_BODY)
    game.open_garrison()
    company = page.locator('[data-squad]').first
    read(page, output, '08-selected-company', records)
    if company.get_attribute('aria-pressed') != 'true':
        company.click()
    expect(company).to_have_attribute('aria-pressed', 'true')
    expect(game.pin('resident')).to_be_hidden()
    game.close_garrison()


def warning_watch(page, output, records, action):
    game = prior.later.Campaign(page, output, 'round29-controls')
    build_tent(page, output, records, game)
    place_company(page, output, records, game)
    game.watch.click()
    expect(game.phase).to_have_text('On watch 1')
    page.clock.run_for(700)
    read(page, output, '09-nightfall', records)
    cue = page.locator(WATCH_PIN)
    prior.until(page, cue.is_visible, step=100, limit=23000)
    page.clock.run_for(170)
    selected = read(page, output, '10-warning', records)
    page.clock.run_for(1100)
    later = read(page, output, '11-warning-counts-down', records)
    assert selected['warnings'] and later['warnings']
    if action == 'click':
        point = center(cue)
        before = hit(page, point)
        page.mouse.click(*point)
        input_notes = {'input': 'Click the live warning button', 'point':point, 'hit':before}
    else:
        game.canvas.press('f')
        input_notes = {'input': 'F with the hired guard selected'}
    page.clock.run_for(120)
    read(page, output, '12-order', records, **input_notes)
    game.open_garrison()
    read(page, output, '13-marching', records)
    game.close_garrison()
    page.clock.run_for(7500)
    read(page, output, '14-watch-in-progress', records)
    prior.until(page, lambda: game.phase.inner_text() == 'Dawn · 1' or
                int(page.get_by_role('meter', name='Night to dawn').get_attribute('aria-valuenow') or '0') >= 77,
                step=250)
    read(page, output, '15-near-dawn', records)
    prior.until(page, lambda: game.phase.inner_text() == 'Dawn · 1', step=250)
    page.clock.run_for(500)
    read(page, output, '16-dawn', records)
    page.clock.run_for(7400)
    read(page, output, '17-day-after-dawn', records)
    game.canvas.press('Escape')
    page.mouse.click(*MAUD_BODY)
    read(page, output, '18-revisit-mauds-rear-post', records, input='Click Maud’s original rear position')
    if not game.pin('resident').is_visible():
        game.canvas.press('e')
        read(page, output, '19-find-maud-after-watch', records, input='Select Maud via resident cycle')
    expect(page.locator('[data-gold] b')).to_have_text('2')


def touch_hire(page, output, records, portrait):
    assert page.evaluate("matchMedia('(pointer: coarse)').matches")
    tap = page.touchscreen.tap
    track, plot, tent = ((109,353), (211,380), (211,369)) if portrait else (
        (225,219), (377,137), (383,143))
    game = prior.later.Campaign(page, output, 'round29-touch')
    page.locator('[data-build]').tap()
    page.locator('[data-build-category="timber"]').tap()
    page.locator('[data-build-project="fence"]').tap()
    tap(*track)
    expect(game.pin('quote')).to_contain_text('Track yard · 1 gold')
    game.pin('confirm').tap()
    assert game.gold() == 3
    page.locator('[data-build]').tap()
    page.locator('[data-build-category="military"]').tap()
    expect(page.locator('[data-build-project="guard-tent"]')).to_be_enabled()
    page.locator('[data-build-project="guard-tent"]').tap()
    tap(*plot)
    expect(game.pin('quote')).to_contain_text('Guard tent · 2 gold')
    # Read native touch and click events without changing their delivery.
    page.evaluate("""() => {
      window.guardTouchLog = []
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        document.addEventListener(type, event => {
          const key = event.target.closest('[data-pin]')?.dataset.pin
          if (key) window.guardTouchLog.push({type, key, detail: event.detail,
            x: event.clientX, y: event.clientY, pointer: event.pointerType})
        }, true)
      }
    }""")
    confirm = game.pin('confirm')
    confirm_center = center(confirm)
    tap(*confirm_center)
    assert game.gold() == 1
    hire = game.pin('hire-guard')
    automatic = hire.is_visible()
    input_notes = {'tapPitch':confirm_center, 'autoInspected':automatic}
    read(page, output, '01-touch-tent-paid', records, **input_notes)
    if not automatic:
        tap(*tent)
    page.clock.run_for(180)
    expect(hire).to_contain_text('1 gold')
    point = center(hire)
    input_notes.update(tapHire=point, hit=hit(page,point))
    read(page, output, '02-touch-hire', records, **input_notes)
    tap(*point)
    read(page, output, '03-touch-first-tap', records, input='Tap the center of Hire guard',
         nativeEvents=page.evaluate('window.guardTouchLog'))
    if game.gold() == 1:
        # Chromium counts fast taps at the same position using its real click clock.
        # Let a separate touch gesture begin while game time is still paused.
        page.wait_for_timeout(650)
        tap(*point)
    expect(page.locator('[data-army-count]')).to_have_text('1')
    assert game.gold() == 0
    read(page, output, '03-touch-paid-hire', records,
         nativeEvents=page.evaluate('window.guardTouchLog'))
    page.locator('[data-garrison]').tap()
    page.locator('[data-squad]').first.tap()
    read(page, output, '04-touch-selected-company', records)


def daylight(page, output, records):
    game = prior.later.Campaign(page, output, 'round29-daylight')
    game.build('fence', 'Track yard')
    game.build('guard-tent', 'Plot 1')
    game.hire('garrison')
    game.canvas.press('e')
    game.canvas.press('c')
    for number in range(1,7):
        game.night(number)
        if number == 1:
            game.build('yard','Plot 1')
        if number == 4:
            game.build('palisade')
    game.watch.click()
    expect(game.phase).to_have_text('Day 7 · First light')
    forecast=page.locator('[data-pin^="siege-"]').first
    expect(forecast).to_be_visible()
    read(page, output, '01-daylight-forecast', records)
    game.canvas.press('m')
    game.close_garrison()
    game.canvas.press('f')
    game.advance(12000)
    game.open_garrison()
    read(page, output, '02-daylight-post', records, input='F on the first-light forecast')
    game.close_garrison()
    game.watch.click()
    expect(game.phase).to_contain_text('attackers')
    read(page, output, '03-daylight-siege', records)
    for _ in range(16):
        game.advance(500)
        warnings = page.locator('[data-pin^="siege-"]').all_inner_texts()
        if any('Contact in' in title for title in warnings):
            break
    read(page, output, '04-daylight-contact', records)


def capture(url, output, mode):
    assert urlsplit(url).path == '/' and not urlsplit(url).query
    output.mkdir(parents=True, exist_ok=True)
    records, errors = [], []
    touch = mode in ('touch','portrait')
    dimensions = PORTRAIT if mode == 'portrait' else PHONE if touch else DESKTOP
    failure = None
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        motion = 'reduce' if touch or mode == 'daylight' else 'no-preference'
        page = browser.new_page(viewport=dimensions, has_touch=touch, is_mobile=touch, reduced_motion=motion)
        page.set_default_timeout(3000)
        page.on('pageerror', lambda error: errors.append(str(error)))
        start = datetime.now(timezone.utc)
        page.clock.install(time=start)
        page.goto(url)
        page.clock.pause_at(start + timedelta(seconds=8))
        # Advance the regular simulation from a deterministic browser frame clock.
        page.evaluate("""() => {
          window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 100)
          window.cancelAnimationFrame = id => clearTimeout(id)
        }""")
        page.wait_for_load_state('networkidle')
        page.clock.run_for(1300)
        try:
            if touch:
                touch_hire(page, output, records, mode == 'portrait')
            elif mode == 'daylight':
                daylight(page, output, records)
            else:
                warning_watch(page, output, records, mode)
            assert not errors, errors
        except Exception as error:
            failure = str(error)
            read(page, output, 'last-view', records)
            raise
        finally:
            prior.save(output / 'run.json', {'url': url, 'method': mode, 'viewport': dimensions,
                'bundle': page.locator('script[type="module"][src]').first.get_attribute('src'), 'motion': motion,
                'errors': errors, 'failure': failure, 'records': records})
            browser.close()


def pair(base, candidate, output):
    output.mkdir(parents=True, exist_ok=True)
    key_path = output / 'key.json'
    key = json.loads(key_path.read_text()) if key_path.exists() else None
    sources = {'baseline': base, 'candidate': candidate}
    if key is None:
        labels = list(sources)
        secrets.SystemRandom().shuffle(labels)
        key = dict(zip('AB',labels))
    for version, source in sources.items():
        for mode in ('keyboard','click','touch','portrait','daylight'):
            folder = source / mode
            if not (folder / 'run.json').is_file():
                continue
            run = json.loads((folder / 'run.json').read_text())
            assert run['method'] == mode, run
            copyfile(folder / 'run.json', output / f'{version}-{mode}.json')
    for letter, version in key.items():
        source = sources[version]
        target = output / 'blind' / letter
        target.mkdir(parents=True, exist_ok=True)
        # Use the same paid watch and live warning click input in both comparisons.
        for frame in sorted((source / 'click').glob('[0-9][0-9]-*.jpg')):
            if (sources[key['B' if letter=='A' else 'A']] / 'click' / frame.name).is_file():
                copyfile(frame, target / frame.name)
        for mode in ('touch','portrait','daylight'):
            sub = target / mode
            sub.mkdir(exist_ok=True)
            for frame in sorted((source / mode).glob('[0-9][0-9]-*.jpg')):
                if (sources[key['B' if letter=='A' else 'A']] / mode / frame.name).is_file():
                    copyfile(frame, sub / frame.name)
        clock = ['07-click-guard', '09-nightfall', '14-watch-in-progress',
                 '15-near-dawn', '16-dawn', '17-day-after-dawn']
        if all((target / f'{frame}.jpg').is_file() for frame in clock):
            frames = []
            for frame in clock:
                with Image.open(target / f'{frame}.jpg') as photo:
                    frames.append(photo.resize((1024,576),Image.Resampling.LANCZOS))
            frames[0].save(target / 'watch-clock.webp', save_all=True, append_images=frames[1:],
                           duration=[1700,1500,1250,1250,1700,2000], loop=0, quality=83)
    prior.save(key_path, key)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    run = commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output',type=Path)
    run.add_argument('mode',choices=['keyboard','click','touch','portrait','daylight'])
    package = commands.add_parser('pair')
    for name in ('base','candidate','output'):
        package.add_argument(name,type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        capture(args.url,args.output,args.mode)
    else:
        pair(args.base,args.candidate,args.output)
