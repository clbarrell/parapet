"""Replay day-one HUD controls and the first cottage arrival in ordinary Alder Bend."""

import argparse
from io import BytesIO
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright


VIEWPORT = {'width': 1280, 'height': 720}
MEADOW_RAIL = (924, 527)
MAIN_TENT = (776, 318)
RED_TENT = (531, 360)
NELL = (614, 391)
GROUND = (1050, 545)


def pin(page, name):
    return page.locator(f'[data-pin="{name}"]')


def capture(page, output=None, label=None):
    image = Image.open(BytesIO(page.screenshot())).convert('RGB')
    if label:
        image.save(output / f'{label}.jpg', quality=85)
    return image


def difference(first, second, box):
    signal = ImageStat.Stat(ImageChops.difference(first.crop(box), second.crop(box)))
    return round(sum(signal.mean) / 3, 2)


def around(x, y, radius=6):
    return (x - radius, y - radius, x + radius + 1, y + radius + 1)


def focus_map(page, name):
    for _ in range(24):
        page.locator('canvas').press(']')
        if pin(page, 'map-focus').locator('b').all_text_contents() == [name]:
            expect(pin(page, 'map-focus')).to_contain_text('Enter inspect')
            return
    raise AssertionError(f'Bracket navigation did not reach {name}')


def load(page, url):
    page.goto(url)
    expect(page.locator('[data-stage]')).to_have_text('Canvas camp')
    expect(page.locator('[data-gold] b')).to_have_text('4')
    page.wait_for_load_state('networkidle')


def range_controls(page, output, results):
    plain = capture(page)
    page.locator('canvas').press('e')
    expect(pin(page, 'resident').locator('b')).to_have_text('Maud')
    page.wait_for_timeout(300)
    selected = capture(page)
    page.mouse.move(844, 408)
    page.wait_for_timeout(300)
    hover = capture(page, output, 'range-hover')
    start, nearby, far = around(550, 491), around(858, 465), around(961, 460)
    held = [difference(selected, hover, patch) for patch in [start, nearby, far]]
    assert difference(plain, selected, start) > 6 and max(held) < 2, held

    page.mouse.click(844, 408, button='right')
    expect(pin(page, 'resident')).to_contain_text('Moving to post')
    page.wait_for_timeout(640)
    moving = capture(page, output, 'range-walking')
    advance = [difference(plain, moving, patch) for patch in [start, nearby, far]]
    assert advance[0] > 5 and advance[1] > 5 and advance[2] < 3, advance
    expect(pin(page, 'resident')).to_contain_text('On guard', timeout=10000)
    arrived = capture(page, output, 'range-arrival')
    landed = [difference(plain, arrived, patch) for patch in [start, nearby, far]]
    assert landed[0] < 3 and min(landed[1:]) > 6, landed
    expect(pin(page, 'destination')).to_have_count(0)
    expect(page.get_by_text(re.compile(r'^Maud holding$', re.I))).to_have_count(0)
    results['residentRange'] = {'sampleSites': ['original footprint', 'intermediate footprint', 'destination footprint'],
                                'hoverChange': held, 'tintWhileWalking': advance, 'tintOnArrival': landed}


def rails_and_quotes(page, output, results):
    canvas = page.locator('canvas')
    expect(page.locator('.alder-map-help')).to_have_count(0)
    expect(canvas).to_have_attribute('aria-label', re.compile('Bracket keys .* Enter inspects'))
    focus_map(page, 'Lay low fence')
    canvas.press('Enter')
    canvas.press('[')
    canvas.press('Enter')
    expect(pin(page, 'quote')).to_contain_text('Wide meadow yard')
    pin(page, 'confirm').click()
    expect(page.locator('[data-stage]')).to_have_text('Fenced camp')
    expect(page.locator('[data-gold] b')).to_have_text('2')
    page.wait_for_timeout(1800)

    neutral = capture(page)
    page.mouse.move(*MEADOW_RAIL)
    page.wait_for_timeout(250)
    hover = capture(page, output, 'rail-hover')
    page.mouse.move(928, 534, steps=4)
    page.wait_for_timeout(250)
    jitter = capture(page)
    expect(pin(page, 'object-hint')).to_have_count(0)
    expect(pin(page, 'span-name')).to_have_count(0)
    patch = (987, 373, 1120, 469)
    hover_change = difference(neutral, hover, patch)
    hover_stability = difference(hover, jitter, patch)
    assert hover_change > .18 and hover_stability < .15, (hover_change, hover_stability)

    # Selection switches directly from the quote to ordinary map targets.
    quote = pin(page, 'quote')
    for point, target, expected in [
        (NELL, 'resident', 'Nell'),
        (RED_TENT, 'object-name', 'Red tent'),
        (MEADOW_RAIL, 'span-name', 'Meadow rails'),
    ]:
        page.mouse.click(*MAIN_TENT)
        expect(quote).to_contain_text('Rough hall · 2 gold')
        page.mouse.click(*point)
        expect(quote).to_have_count(0)
        expect(pin(page, target)).to_contain_text(expected)
        expect(page.locator('[data-gold] b')).to_have_text('2')
    expect(pin(page, 'raise')).to_contain_text('Raise fence')
    capture(page, output, 'rail-selected')
    pin(page, 'raise').click()
    expect(quote).to_contain_text('Bank and palisade · 2 gold')
    expect(quote).to_contain_text('Build a work yard')
    canvas.press('Escape')
    page.mouse.click(*MAIN_TENT)
    expect(quote).to_contain_text('Rough hall')
    page.mouse.click(*GROUND)
    expect(quote).to_have_count(0)
    expect(page.locator('[data-gold] b')).to_have_text('2')
    results['railsAndQuotes'] = {'railHighlightChange': hover_change, 'railHighlightJitter': hover_stability,
                                 'quoteSwitchedTo': ['Nell', 'Red tent', 'Meadow rails'],
                                 'groundDismissed': True, 'goldAfterSwitches': 2}


def watch_one(page, output, results):
    watch = page.locator('[data-watch]')
    phase = page.locator('[data-phase]')
    watch.click()
    expect(phase).to_have_text('On watch 1')
    threat = pin(page, 'threat')
    expect(threat).to_contain_text('Guard grain with Maud', timeout=15000)
    capture(page, output, 'night-order')
    threat.click()
    expect(page.locator('.alder-notice')).to_contain_text('Maud ordered to guard the grain')
    expect(pin(page, 'resident')).to_contain_text('On guard', timeout=10000)
    expect(phase).to_have_text('On watch 1')
    expect(threat).to_have_count(0)
    night = capture(page, output, 'night-guarding')

    # The resident can still be sent to another point while the warning stays quiet.
    page.mouse.click(883, 437, button='right')
    expect(page.locator('.alder-notice')).to_contain_text('Maud ordered to guard this spot')
    expect(phase).to_have_text('On watch 1')
    expect(page.get_by_text(re.compile(r'turned them back|Maud guarding grain'))).to_have_count(0)
    expect(phase).to_have_text('Dawn · 1', timeout=65000)
    dawn = page.locator('[data-dawn]')
    expect(dawn).to_contain_text('Sunrise')
    expect(page.locator('[data-phase-icon]')).to_be_visible()
    expect(page.locator('[data-night-stage]')).to_be_hidden()
    expect(page.locator('[data-gold] b')).to_have_text('4')
    page.wait_for_timeout(1800)
    day = capture(page, output, 'sunrise')
    light_change = difference(night, day, (960, 540, 1050, 610))
    assert light_change > 20, light_change
    results['watchAndSunrise'] = {'warningClearedDuringWatch': True, 'acceptedNewOrder': True,
                                 'dawn': dawn.inner_text(), 'terrainLightingChange': light_change}


def cottage(page, output, touch=False):
    if touch:
        page.touchscreen.tap(558, 239)
    else:
        page.mouse.click(615, 287)
    expect(pin(page, 'quote')).to_contain_text('Cottage · 4 gold')
    if touch:
        before = capture(page)
        pin(page, 'turn-building').tap()
        page.wait_for_timeout(350)
        after = capture(page)
        changed = difference(before, after, (480, 150, 630, 350))
    else:
        before = capture(page, output, 'placement-before')
        page.mouse.move(642, 205)
        page.wait_for_timeout(350)
        after = capture(page, output, 'placement-rotated')
        changed = difference(before, after, (535, 210, 680, 338))
    assert changed > .35, changed
    expect(page.locator('[data-gold] b')).to_have_text('4')
    button = pin(page, 'confirm')
    expect(button).to_have_text('Build')
    if touch:
        button.tap()
    else:
        page.mouse.click(642, 205)
    expect(page.locator('[data-gold] b')).to_have_text('0')
    expect(page.locator('[data-folk] b')).to_have_text('3/4')
    if not touch:
        capture(page, output, 'placement-built')
    return changed


def arrival(page, night):
    expect(page.locator('[data-phase]')).to_have_text(f'Dawn · {night}', timeout=65000)
    notice = page.locator('[data-pin^="arrival-"]:visible')
    expect(notice).to_have_count(1)
    expect(page.locator('[data-folk] b')).to_have_text('4/4')
    return notice


def desktop(page, url, output, results):
    range_controls(page, output, results)
    load(page, url)
    rails_and_quotes(page, output, results)
    watch_one(page, output, results)
    results['rotatedCottage'] = {'footprintChange': cottage(page, output), 'goldAfterCommit': 0,
                                 'bedsAfterCommit': '3/4'}
    page.locator('[data-watch]').click()

    notice = arrival(page, 2)
    arrival_name = notice.locator('b').inner_text()
    dismiss = notice.get_by_role('button', name=re.compile('dismiss', re.I))
    if not dismiss.count():
        dismiss = notice
        expect(dismiss).to_have_accessible_name(re.compile('dismiss', re.I))
    capture(page, output, 'arrival-notice')
    dismiss.click()
    expect(notice).to_have_count(0)
    page.locator('[data-gold]').click()
    treasury = page.locator('[data-receipt]')
    expect(treasury).to_be_visible()
    income = treasury.inner_text()
    assert 'Daily income' in income and 'Camp work' in income and 'Cottage work' in income, income
    assert not re.search(r'last purchase|build prices|last payout|wide meadow yard|cottage built|−\d', income, re.I), income
    capture(page, output, 'daily-income')
    page.keyboard.press('Escape')
    expect(treasury).to_be_hidden()
    page.mouse.move(1100, 500)
    page.wait_for_timeout(1200)
    expect(notice).to_have_count(0)
    results['arrivalDismissal'] = {'notice': arrival_name, 'income': income.splitlines(),
                                   'absentAfterTreasuryAndPointerInput': True}


def touch(page, output, results):
    assert page.evaluate("matchMedia('(pointer: coarse)').matches && matchMedia('(prefers-reduced-motion: reduce)').matches")
    page.touchscreen.tap(763, 270)
    expect(pin(page, 'quote')).to_contain_text('Rough hall')
    page.touchscreen.tap(557, 352)
    expect(pin(page, 'quote')).to_have_count(0)
    expect(pin(page, 'resident').locator('b')).to_have_text('Nell')
    footprint = cottage(page, output, touch=True)
    page.locator('[data-watch]').tap()
    notice = arrival(page, 1)
    arrival_name = notice.locator('b').inner_text()
    capture(page, output, 'arrival-touch')
    expect(notice).to_have_count(0, timeout=10000)
    expect(page.locator('[data-folk] b')).to_have_text('4/4')
    results['touchAndReducedMotion'] = {'quoteSwitchedTo': 'Nell', 'footprintChange': footprint,
                                        'expiredNotice': arrival_name, 'bedCountAfterExpiry': '4/4'}


def replay(url, output, profile):
    assert not urlsplit(url).query, 'Use the ordinary game entry'
    output.mkdir(parents=True, exist_ok=True)
    results = {'url': url}
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=VIEWPORT, has_touch=profile == 'touch',
                                reduced_motion='reduce' if profile == 'touch' else 'no-preference')
        page.on('pageerror', lambda error: errors.append(str(error)))
        try:
            load(page, url)
            if profile == 'desktop':
                desktop(page, url, output, results)
            else:
                touch(page, output, results)
            assert not errors, errors
        except Exception:
            capture(page, output, f'{profile}-last-view')
            results['lastView'] = page.locator('main').inner_text()
            raise
        finally:
            results['pageErrors'] = errors
            (output / f'{profile}.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('--profile', choices=('desktop', 'touch'), default='desktop')
    args = parser.parse_args()
    replay(args.url, args.output, args.profile)
