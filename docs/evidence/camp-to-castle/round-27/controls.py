"""Compare construction and early recruitment through ordinary player controls."""

import argparse
import importlib.util
import json
from pathlib import Path
import re
import secrets
from shutil import copyfile
import sys
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright


sys.dont_write_bytecode = True
helper = Path(__file__).resolve().parents[1] / 'round-24' / 'controls.py'
spec = importlib.util.spec_from_file_location('controls24', helper)
common = importlib.util.module_from_spec(spec)
spec.loader.exec_module(common)
pin = common.pin
PLOT = (558, 239)
GROUND = (1050, 535)


def save(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + '\n')


def gold(page):
    return int(page.locator('[data-gold] b').inner_text())


def reading(node):
    return ' · '.join(node.inner_text().splitlines())


def tab_to(page, selector):
    for n in range(45):
        if page.evaluate('(s) => document.activeElement.matches(s)', selector):
            return n
        page.keyboard.press('Tab')
    raise AssertionError(f'Could not reach {selector} with Tab')


def scene(page, output, name, results, **notes):
    page.wait_for_timeout(160)
    page.screenshot(path=output / f'{name}.jpg', quality=81)
    results[name] = {'gold': gold(page), 'phase': reading(page.locator('[data-phase]')),
                     'stage': reading(page.locator('[data-stage]')), **notes}


def project(page, name):
    return page.locator(f'[data-build-project="{name}"]')


def category(page, name):
    return page.locator(f'[data-build-category="{name}"]')


def open_menu(page):
    page.locator('[data-build]').click()
    expect(page.locator('#alder-build-menu')).to_be_visible()


def cottage(page, output, result, menu):
    canvas = page.locator('canvas')
    common.load(page, result['url'])
    scene(page, output, '01-camp', result)
    if menu:
        steps = tab_to(page, '[data-build]')
        page.keyboard.press('Enter')
        expect(project(page, 'cottage')).to_be_enabled()
        expect(project(page, 'hall')).to_be_disabled()
        scene(page, output, '02-find-construction', result, tabsToBuild=steps,
              affordable=reading(project(page, 'cottage')),
              locked=reading(project(page, 'hall')))
        tab_to(page, '[data-build-project="cottage"]')
        page.keyboard.press('Enter')
    else:
        page.mouse.move(*PLOT)
        expect(pin(page, 'object-hint')).to_contain_text('Cottage')
        scene(page, output, '02-find-construction', result, sign=reading(pin(page, 'object-hint')))
        page.mouse.click(*PLOT)
        expect(pin(page, 'quote')).to_contain_text('Cottage · 4 gold')
        pin(page, 'change-site').click()
    expect(pin(page, 'build-instruction')).to_be_visible()
    canvas.press(']')
    expect(pin(page, 'build-instruction')).to_contain_text('Plot 1')
    scene(page, output, '03-choose-footprint', result, instruction=reading(pin(page, 'build-instruction')))
    canvas.press('Enter')
    expect(pin(page, 'quote')).to_contain_text('Cottage · 4 gold')
    if menu:
        expect(pin(page, 'confirm')).to_contain_text(re.compile('cottage', re.I))
    scene(page, output, '04-fix-footprint', result, quote=reading(pin(page, 'quote')),
          confirmation=reading(pin(page, 'confirm')))
    canvas.press(']')
    expect(pin(page, 'confirm')).to_be_enabled()
    scene(page, output, '05-face-building', result, input='One clockwise 45° turn')
    assert gold(page) == 4
    canvas.press('Enter')
    expect(pin(page, 'construction-receipt')).to_contain_text('Cottage built')
    expect(page.locator('[data-folk] b')).to_have_text('3/4')
    scene(page, output, '06-pay', result, receipt=reading(pin(page, 'construction-receipt')))
    assert gold(page) == 0
    if menu:
        page.keyboard.press('b')
        tab_to(page, '[data-build-project="yard"]')
        yard = project(page, 'yard')
        expect(yard).to_be_disabled()
        page.keyboard.press('Enter')
        expect(page.locator('#alder-build-menu')).to_be_visible()
        result['keyboardAfterPurchase'] = {'blocked': reading(yard), 'gold': gold(page)}
        page.keyboard.press('Escape')
        expect(page.locator('[data-build]')).to_be_focused()
        expect(page.locator('[data-watch]')).to_be_visible()


def map_open(page, title):
    common.focus_map(page, title)
    page.locator('canvas').press('Enter')


def fort(page, output, result, menu):
    common.load(page, result['url'])
    canvas = page.locator('canvas')
    treasury = page.locator('[data-gold] b')
    if menu:
        open_menu(page)
        category(page, 'timber').click()
        project(page, 'fence').click()
    else:
        map_open(page, 'Lay low fence')
    canvas.press('Enter')
    expect(pin(page, 'quote')).to_contain_text('Track yard · 1 gold')
    pin(page, 'confirm').click()
    expect(treasury).to_have_text('3')
    expect(page.locator('[data-stage]')).to_have_text('Fenced camp')
    if menu:
        open_menu(page)
        category(page, 'camp').click()
        project(page, 'yard').click()
        canvas.press(']')
        canvas.press('Enter')
    else:
        map_open(page, 'Work yard')
    expect(pin(page, 'quote')).to_contain_text('Work yard · 2 gold')
    pin(page, 'confirm').click()
    expect(treasury).to_have_text('1')
    canvas.press('Escape')
    canvas.press('e')
    expect(pin(page, 'resident')).to_contain_text('Maud')
    canvas.press('c')
    expect(pin(page, 'resident')).to_contain_text('On guard', timeout=10000)
    page.locator('[data-watch]').click()
    expect(page.locator('[data-phase]')).to_have_text('On watch 1')
    if menu:
        open_menu(page)
        offers = {}
        for tab in ['camp','military','timber','stone']:
            category(page, tab).click()
            rows = page.locator('[data-build-project]').all()
            assert rows and all(not row.is_enabled() for row in rows), [reading(row) for row in rows]
            offers[tab] = [reading(row) for row in rows]
        result['duringWatch'] = {'catalog': offers, 'gold': gold(page)}
        page.keyboard.press('Escape')
    expect(page.locator('[data-phase]')).to_have_text('Dawn · 1', timeout=80000)
    expect(treasury).to_have_text('4')
    expect(page.locator('[data-dawn]')).to_contain_text('Grain safe')
    canvas.press('Escape')
    page.mouse.move(*GROUND)
    page.wait_for_timeout(7200)
    scene(page, output, '07-wooden-camp', result, purchases=['Track yard · 1 gold', 'Work yard · 2 gold'],
          income=reading(page.locator('[data-dawn]')), residents=reading(page.locator('[data-folk] b')))

    # The same physical rail offers a quote in both builds.
    map_open(page, 'Track span')
    pin(page, 'raise').click()
    expect(pin(page, 'quote')).to_contain_text('Bank and palisade')
    scene(page, output, '08-price-the-wall', result, quote=reading(pin(page, 'quote')),
          canBuy=pin(page, 'confirm').is_visible())
    canvas.press('Escape')
    canvas.press('Escape')
    if menu:
        open_menu(page)
        category(page, 'military').click()
        expect(project(page, 'guard-tent')).to_be_enabled()
        scene(page, output, '09-find-soldiers', result, tent=reading(project(page, 'guard-tent')))
        project(page, 'guard-tent').click()
        canvas.press(']')
        canvas.press('Enter')
        expect(pin(page, 'quote')).to_contain_text('2 gold')
        pin(page, 'confirm').click()
        expect(treasury).to_have_text('2')
        tent = reading(pin(page, 'construction-receipt'))
        map_open(page, 'Guard tent')
        first = pin(page, 'hire-guard')
        expect(first).to_contain_text('1 gold')
        costs = [reading(first)]
        first.click()
        expect(treasury).to_have_text('1')
        page.locator('[data-garrison]').click()
        hire = page.locator('[data-recruit="garrison"]')
        expect(hire).to_contain_text('1 gold')
        costs.append(reading(hire))
        hire.click()
        expect(treasury).to_have_text('0')
        expect(page.locator('[data-army-count]')).to_have_text('2')
        expect(hire).to_be_disabled()
        scene(page, output, '10-recruitment-result', result, tent=tent, purchases=costs,
              roster=reading(page.locator('#garrison-roster')))
    else:
        expect(page.locator('[data-garrison]')).to_be_hidden()
        map_open(page, 'Track span')
        scene(page, output, '09-find-soldiers', result, actions=reading(pin(page, 'raise')),
              garrisonVisible=False)
        # Spend toward the same two-guard goal via the existing palisade route.
        pin(page, 'raise').click()
        pin(page, 'confirm').click()
        expect(treasury).to_have_text('2')
        page.locator('[data-garrison]').click()
        guardroom = page.locator('[data-muster-build="garrison"]')
        expect(guardroom).to_be_disabled()
        scene(page, output, '10-recruitment-result', result, soldiers=0, spentSinceDawn=2,
              guardroom=reading(guardroom.locator('..')), roster=reading(page.locator('#garrison-roster')))


def capture(url, output, menu):
    assert not urlsplit(url).query and urlsplit(url).path == '/'
    output.mkdir(parents=True, exist_ok=True)
    results = {'url': url, 'viewport': common.VIEWPORT}
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=common.VIEWPORT, reduced_motion='reduce')
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            cottage(page, output, results, menu)
            results['script'] = page.locator('script[type="module"][src]').first.get_attribute('src')
            fort(page, output, results, menu)
            assert page.locator('script[type="module"][src]').first.get_attribute('src') == results['script']
            assert not errors, errors
        except Exception:
            page.screenshot(path=output / 'failure.jpg')
            results['lastView'] = page.locator('main').inner_text()
            raise
        finally:
            results['pageErrors'] = errors
            save(output / 'observations.json', results)
            browser.close()


def touch_controls(url, output):
    assert not urlsplit(url).query and urlsplit(url).path == '/'
    output.mkdir(parents=True, exist_ok=True)
    dimensions = {'width': 844, 'height': 390}
    results = {'url': url, 'viewport': dimensions}
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=dimensions, has_touch=True, is_mobile=True, reduced_motion='reduce')
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            common.load(page, url)
            results['script'] = page.locator('script[type="module"][src]').first.get_attribute('src')
            assert page.evaluate("matchMedia('(pointer: coarse)').matches")
            build = page.locator('[data-build]')
            cottage_row = project(page, 'cottage')
            build.tap()
            expect(cottage_row).to_be_enabled()
            category(page, 'military').tap()
            locked = project(page, 'guard-tent')
            expect(locked).to_be_disabled()
            locked.scroll_into_view_if_needed()
            box = locked.bounding_box()
            page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
            expect(locked).to_be_visible()
            assert gold(page) == 4
            scene(page, output, 'touch-locked', results, row=reading(locked))
            build.tap()
            expect(page.locator('#alder-build-menu')).to_be_hidden()
            expect(page.locator('[data-watch]')).to_be_visible()
            assert gold(page) == 4
            build.tap()
            category(page, 'camp').tap()
            cottage_row.tap()
            expect(pin(page, 'build-instruction')).to_be_visible()
            page.touchscreen.tap(323, 184)  # Occupied red tent.
            expect(pin(page, 'quote')).to_contain_text('Cottage')
            expect(pin(page, 'confirm')).to_be_hidden()
            scene(page, output, 'touch-occupied', results, quote=reading(pin(page, 'quote')))
            pin(page, 'cancel').tap()
            expect(pin(page, 'quote')).to_be_hidden()
            expect(page.locator('[data-watch]')).to_be_visible()
            assert gold(page) == 4
            build.tap()
            cottage_row.tap()
            page.touchscreen.tap(377, 137)  # Marked cottage plot behind the hearth.
            expect(pin(page, 'confirm')).to_be_visible()
            turn = pin(page, 'turn-building')
            expect(turn).to_contain_text('45°')
            turn.tap()
            expect(pin(page, 'confirm')).to_be_enabled()
            expect(pin(page, 'confirm')).to_contain_text(re.compile('cottage', re.I))
            scene(page, output, 'touch-facing', results, quote=reading(pin(page, 'quote')),
                  facing=reading(turn))
            assert gold(page) == 4
            pin(page, 'confirm').tap()
            expect(page.locator('[data-gold] b')).to_have_text('0')
            expect(page.locator('[data-folk] b')).to_have_text('3/4')
            results['payment'] = reading(pin(page, 'construction-receipt'))
            build.tap()
            expect(project(page, 'yard')).to_be_disabled()
            results['insufficientFunds'] = reading(project(page, 'yard'))
            build.tap()
            expect(page.locator('[data-watch]')).to_be_visible()
            assert gold(page) == 0 and not errors, errors
        except Exception:
            page.screenshot(path=output / 'failure.jpg')
            results['lastView'] = page.locator('main').inner_text()
            raise
        finally:
            results['pageErrors'] = errors
            save(output / 'touch.json', results)
            browser.close()


def pair(base, candidate, touch, output):
    entries = [('prior', base), ('candidate', candidate)]
    secrets.SystemRandom().shuffle(entries)
    key = {}
    metrics = {}
    snapshot = '07-wooden-camp'
    observations = [json.loads((source / 'observations.json').read_text()) for source in (base, candidate)]
    assert observations[0][snapshot] == observations[1][snapshot]
    with Image.open(base / f'{snapshot}.jpg') as old, Image.open(candidate / f'{snapshot}.jpg') as new:
        scene_box = (120, 120, 1140, 550)
        change = common.difference(old, new, scene_box)
        assert change < 1.5, (change, scene_box)
        metrics['matchedLowCamp'] = {'sharedReading': observations[0][snapshot], 'worldCrop': scene_box,
                                     'meanAbsoluteRgbChangeOutOf255': change}
    for letter, (version, source) in zip('AB', entries):
        target = output / 'blind' / letter
        target.mkdir(parents=True, exist_ok=True)
        frames = sorted(source.glob('[0-9][0-9]-*.jpg'))
        assert len(frames) == 10, frames
        for frame in frames:
            copyfile(frame, target / frame.name)
        with Image.open(source / '04-fix-footprint.jpg') as fixed, Image.open(source / '05-face-building.jpg') as turned:
            roof = (450, 145, 665, 332)
            change = common.difference(fixed, turned, roof)
            assert change > 1
            metrics[version] = {'ghostCrop': roof, 'meanAbsoluteRgbChangeOnTurnOutOf255': change}
        key[letter] = version
        copyfile(source / 'observations.json', output / f'{version}.json')
    save(output / 'key.json', key)
    save(output / 'measurements.json', metrics)
    assert json.loads((touch / 'touch.json').read_text())['script'] == observations[1]['script']
    for artifact in ['touch.json', 'touch-locked.jpg', 'touch-occupied.jpg', 'touch-facing.jpg']:
        copyfile(touch / artifact, output / artifact)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    run = commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output', type=Path)
    run.add_argument('--menu', action='store_true')
    touch = commands.add_parser('touch')
    touch.add_argument('url')
    touch.add_argument('output', type=Path)
    compare = commands.add_parser('pair')
    for name in ('base', 'candidate', 'touch', 'output'):
        compare.add_argument(name, type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        capture(args.url, args.output, args.menu)
    elif args.command == 'touch':
        touch_controls(args.url, args.output)
    else:
        pair(args.base, args.candidate, args.touch, args.output)
