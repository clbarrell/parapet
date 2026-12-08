"""Replay Track fence picking and the live world warning on ordinary Alder Bend."""

import argparse
import importlib.util
import json
from pathlib import Path
import random
from shutil import copyfile
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


sys.dont_write_bytecode = True
helper_path = Path(__file__).resolve().parents[1] / 'round-24' / 'controls.py'
helper_spec = importlib.util.spec_from_file_location('round24_controls', helper_path)
previous = importlib.util.module_from_spec(helper_spec)
helper_spec.loader.exec_module(previous)
VIEWPORT = previous.VIEWPORT
capture, difference, focus_map, load, pin = (
    previous.capture, previous.difference, previous.focus_map, previous.load, previous.pin
)

RAIL = (590, 520)
RAIL_DIRECT = (590, 522)
RAISED = (590, 465)
MOTION = (1100, 530)
TENT = (763, 270)
RED_TENT = (456, 320)
NELL = (557, 352)
LOW_BOX = (420, 445, 567, 516)
WALL_BOX = (425, 402, 566, 500)


def gold(page):
    return int(page.locator('[data-gold] b').inner_text())


def read(page, key):
    return ' '.join(pin(page, key).all_inner_texts()).replace('\n', ' · ')


def track(page):
    canvas = page.locator('canvas')
    focus_map(page, 'Lay low fence')
    canvas.press('Enter')
    canvas.press('Enter')
    expect(pin(page, 'quote')).to_contain_text('Track yard · 1 gold')
    pin(page, 'confirm').click()
    expect(page.locator('[data-stage]')).to_have_text('Fenced camp')
    assert gold(page) == 3
    page.mouse.move(*MOTION)
    expect(page.locator('.alder-notice')).not_to_have_class('alder-notice shown', timeout=8000)


def inspect_steps(page, output, title, point, box):
    page.mouse.move(*MOTION)
    page.wait_for_timeout(250)
    neutral = capture(page, output, f'{title}-01-rest')
    page.mouse.move(*point)
    page.wait_for_timeout(250)
    hovered = capture(page, output, f'{title}-02-hover')
    before = {'cursor': page.locator('canvas').evaluate('e => getComputedStyle(e).cursor'),
              'hoverCard': read(page, 'object-hint'), 'selection': read(page, 'span-name')}
    page.mouse.move(point[0] + 2, point[1] + 1, steps=3)
    page.wait_for_timeout(200)
    jitter = capture(page)
    page.mouse.move(*MOTION)
    page.wait_for_timeout(250)
    exited = capture(page)
    before.update({'railChange': difference(neutral, hovered, box),
                   'smallPointerMoveChange': difference(hovered, jitter, box),
                   'pointerExitChange': difference(neutral, exited, box)})
    page.mouse.click(*point)
    page.wait_for_timeout(250)
    capture(page, output, f'{title}-03-click')
    actions = {name: read(page, name) for name in ('raise', 'span-gate', 'repair-span') if pin(page, name).count()}
    selected = read(page, 'span-name')
    return {'pointer': point, 'hover': before, 'selection': selected, 'actions': actions, 'gold': gold(page)}


def neighbors(page):
    before = gold(page)
    page.mouse.click(*NELL)
    expect(pin(page, 'resident')).to_contain_text('Nell')
    page.mouse.click(*RED_TENT)
    expect(pin(page, 'object-name')).to_contain_text('Red tent')
    page.mouse.click(*MOTION)
    expect(pin(page, 'resident')).to_have_count(0)
    expect(pin(page, 'object-name')).to_have_count(0)
    page.mouse.click(*TENT)
    expect(pin(page, 'quote')).to_contain_text('Rough hall')
    page.mouse.click(*MOTION)
    expect(pin(page, 'quote')).to_have_count(0)
    assert gold(page) == before
    return {'resident': 'Nell', 'building': 'Red tent', 'groundClearsSelectionAndQuote': True, 'gold': before}


def work_yard(page):
    canvas = page.locator('canvas')
    focus_map(page, 'Work yard')
    canvas.press('Enter')
    expect(pin(page, 'quote')).to_contain_text('Work yard · 2 gold')
    pin(page, 'confirm').click()
    assert gold(page) == 1
    expect(pin(page, 'construction-receipt')).to_contain_text('Work yard built')


def ring_pixels(image):
    # The warning ring is the orange ellipse nearest the south track opening.
    region = (625, 521, 716, 576)
    pixels = image.load()
    return [(x, y) for y in range(region[1], region[3]) for x in range(region[0], region[2])
            if pixels[x, y] == (242, 179, 119)]


def ring_center(image):
    points = ring_pixels(image)
    assert len(points) > 30, ('warning ring pixels', len(points))
    xs, ys = zip(*points)
    bounds = (min(xs), min(ys), max(xs), max(ys))
    assert 22 < bounds[2] - bounds[0] < 65 and 10 < bounds[3] - bounds[1] < 40, bounds
    return round((bounds[0] + bounds[2]) / 2), round((bounds[1] + bounds[3]) / 2)


def warning(page, output, touch=False):
    if touch:
        page.locator('[data-watch]').tap()
    else:
        page.locator('[data-watch]').click()
    threat = pin(page, 'threat')
    expect(threat).to_contain_text('Guard grain with Maud', timeout=15000)
    phase = page.locator('[data-phase]')
    expect(phase).to_have_text('On watch 1')
    page.wait_for_timeout(700)
    ring = ring_center(capture(page, output, 'warning-01-rest'))
    if not touch:
        page.mouse.move(*ring)
        page.wait_for_timeout(250)
        capture(page, output, 'warning-02-hover')
    under_pointer = page.evaluate('([x,y]) => document.elementFromPoint(x,y).tagName', ring)
    assert under_pointer == 'CANVAS', under_pointer
    pointer = None if touch else page.locator('canvas').evaluate('e => getComputedStyle(e).cursor')
    click = page.touchscreen.tap if touch else page.mouse.click
    click(*ring)
    page.wait_for_timeout(250)
    notice = page.locator('.alder-notice')
    ordered = 'Maud ordered to guard the grain' in notice.inner_text()
    after = capture(page, output, 'warning-03-click')
    dimmed = not ring_pixels(after) and not threat.count()
    repeat_stays_posted = False
    if ordered:
        original_order = notice.inner_text()
        click(*ring)
        page.wait_for_timeout(250)
        repeat_stays_posted = notice.inner_text() == original_order and read(page, 'resident').startswith('Maud')
        expect(phase).to_have_text('On watch 1')
    if not ordered:
        threat.click()
    expect(notice).to_contain_text('Maud ordered to guard the grain')
    results = {'ringCenter': ring, 'hoverCursor': pointer, 'clickedCanvas': True, 'issuedOrder': ordered,
               'cueDimmedAndCardCleared': dimmed, 'repeatKeptMaudPosted': repeat_stays_posted,
               'usedTextForRouteAfterMiss': not ordered}
    if touch:
        expect(pin(page, 'resident')).to_contain_text('On guard', timeout=10000)
        capture(page, output, 'warning-touch-repeat')
    else:
        expect(phase).to_have_text('Dawn · 1', timeout=85000)
        results['dawn'] = page.locator('[data-dawn]').inner_text()
    return results


def raise_track(page):
    canvas = page.locator('canvas')
    canvas.press('Escape')
    focus_map(page, 'Track span')
    canvas.press('Enter')
    expect(pin(page, 'span-name')).to_contain_text('Track rails')
    pin(page, 'raise').click()
    expect(pin(page, 'quote')).to_contain_text('Bank and palisade · 2 gold')
    pin(page, 'confirm').click()
    expect(page.locator('[data-stage]')).to_have_text('Timber yard')
    page.mouse.move(*MOTION)
    expect(page.locator('.alder-notice')).not_to_have_class('alder-notice shown', timeout=8000)
    # Let the sunrise lighting settle before measuring the timber hover tint.
    page.wait_for_timeout(4500)


def replay(url, output, candidate, touch):
    assert not urlsplit(url).query, 'Use the ordinary game entry'
    output.mkdir(parents=True, exist_ok=True)
    results = {'url': url, 'viewport': VIEWPORT}
    errors = []

    def write():
        (output / 'results.json').write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n')

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=VIEWPORT, reduced_motion='no-preference', has_touch=touch)
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            load(page, url)
            track(page)
            if touch:
                results['warning'] = touch_result = warning(page, output, touch=True)
                assert touch_result['issuedOrder'] and touch_result['cueDimmedAndCardCleared'] and touch_result['repeatKeptMaudPosted'], touch_result
                assert not errors, errors
                return
            low = inspect_steps(page, output, 'low', RAIL, LOW_BOX)
            results['low'] = low
            page.locator('canvas').press('Escape')
            page.mouse.click(*RAIL_DIRECT)
            results['directLowRail'] = {'pointer': RAIL_DIRECT, 'selection': read(page, 'span-name')}
            expect(pin(page, 'span-name')).to_contain_text('Track rails')
            assert gold(page) == 3
            results['neighbors'] = neighbors(page)
            write()
            work_yard(page)
            results['warning'] = warning(page, output)
            write()
            raise_track(page)
            raised = inspect_steps(page, output, 'raised', RAISED, WALL_BOX)
            results['raised'] = raised
            if candidate:
                assert low['selection'] == 'Track rails' and 'raise' in low['actions'], low
                assert low['gold'] == 3 and raised['gold'] == 2
                assert 'Track span' in raised['selection'] and 'span-gate' in raised['actions'], raised
                for evidence in (low, raised):
                    hover = evidence['hover']
                    assert not hover['hoverCard'] and not hover['selection'], hover
                    assert hover['railChange'] > .6 and hover['smallPointerMoveChange'] < .3, hover
                    assert hover['pointerExitChange'] < .3, hover
                check = results['warning']
                assert check['issuedOrder'] and check['cueDimmedAndCardCleared'] and check['repeatKeptMaudPosted'], check
            assert not errors, errors
        except Exception:
            capture(page, output, 'last-view')
            results['lastView'] = page.locator('main').inner_text()
            raise
        finally:
            results['pageErrors'] = errors
            write()
            browser.close()


def pair(baseline, candidate, output, revision, touch):
    samples = [(baseline, '70fcff4'), (candidate, revision)]
    random.Random(revision).shuffle(samples)
    key = {}
    for letter, (sample, ref) in zip('AB', samples):
        target = output / 'blind' / letter
        target.mkdir(parents=True, exist_ok=True)
        for scene in ('low', 'raised', 'warning'):
            for step in ('01-rest', '02-hover', '03-click'):
                frame = f'{scene}-{step}.jpg'
                copyfile(sample / frame, target / frame)
        copyfile(sample / 'results.json', output / f'{ref}.json')
        key[letter] = {'revision': ref, 'readings': f'{ref}.json'}
    (output / 'key.json').write_text(json.dumps(key, indent=2) + '\n')
    if touch:
        copyfile(touch / 'results.json', output / 'touch.json')
        copyfile(touch / 'warning-touch-repeat.jpg', output / 'touch-repeat.jpg')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    capture_command = commands.add_parser('capture')
    capture_command.add_argument('url')
    capture_command.add_argument('output', type=Path)
    capture_command.add_argument('--candidate', action='store_true')
    capture_command.add_argument('--touch', action='store_true')
    pair_command = commands.add_parser('pair')
    pair_command.add_argument('baseline', type=Path)
    pair_command.add_argument('candidate', type=Path)
    pair_command.add_argument('output', type=Path)
    pair_command.add_argument('revision')
    pair_command.add_argument('--touch', type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        replay(args.url, args.output, args.candidate, args.touch)
    else:
        pair(args.baseline, args.candidate, args.output, args.revision, args.touch)
