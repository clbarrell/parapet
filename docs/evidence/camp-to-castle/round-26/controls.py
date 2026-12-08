"""Compare cottage placement on two builds of the ordinary game."""

import argparse
import importlib.util
import json
from pathlib import Path
import secrets
from shutil import copyfile
import sys
from urllib.parse import urlsplit

from PIL import Image, ImageDraw
from playwright.sync_api import expect, sync_playwright


sys.dont_write_bytecode = True
helper = Path(__file__).resolve().parents[1] / 'round-24' / 'controls.py'
spec = importlib.util.spec_from_file_location('controls24', helper)
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)
capture, difference, load, pin = previous.capture, previous.difference, previous.load, previous.pin
PLOT = (558, 239)
CROP = (451, 147, 679, 330)
# Ground-plane aim around the cottage in the default 1280 by 720 camera.
# The first pair falls inside 180°, then the next two inside 225°, then 270°.
AIMS = [(731, 180), (679, 153), (561, 133), (501, 137), (416, 159)]
STEPS = ['01-aim', '02-move', '03-move', '04-move', '05-move', '06-key', '07-confirm', '08-built']
TOUCH = ['00-start'] + [f'{n:02d}-turn' for n in range(1, 9)]


def save_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')


def compare_roof(plain, ghost, built):
    # Compare the upper roof silhouette over the same previously empty grass.
    # The patch excludes the ground guide, shadow and completed-building receipt.
    box = (485, 153, 639, 225)
    ground = list(plain.crop(box).getdata())
    def changed(image):
        return {index for index, (before, after) in enumerate(zip(ground, image.crop(box).getdata()))
                if max(abs(a - b) for a, b in zip(before, after)) > 32}
    a, b = changed(ghost), changed(built)
    width = box[2] - box[0]
    def upper_edge(mask):
        edge = {}
        for pixel in sorted(mask):
            edge.setdefault(pixel % width, pixel // width)
        return edge
    e1, e2 = upper_edge(a), upper_edge(b)
    shared = sorted(e1.keys() & e2.keys())
    assert len(shared) > 80, len(shared)
    return {'changedPixelOverlap': round(len(a & b) / len(a | b), 3),
            'columnsCompared': len(shared),
            'upperEdgeWithinTwoPixels': round(sum(abs(e1[x] - e2[x]) <= 2 for x in shared) / len(shared), 3)}


def capture_controls(url, output, touch):
    assert not urlsplit(url).query, 'Use the ordinary game entry'
    output.mkdir(parents=True, exist_ok=True)
    data = {'url': url, 'viewport': previous.VIEWPORT, 'plot': PLOT, 'mode': 'touch' if touch else 'desktop'}
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome')
        page = browser.new_page(viewport=previous.VIEWPORT, reduced_motion='reduce', has_touch=touch)
        page.on('pageerror', lambda e: errors.append(str(e)))
        try:
            load(page, url)
            data['bundle'] = page.locator('script[type="module"][src]').first.get_attribute('src')
            plain = capture(page)
            if touch:
                assert page.evaluate("matchMedia('(pointer: coarse)').matches")
                page.touchscreen.tap(*PLOT)
            else:
                page.mouse.click(*PLOT)
            expect(pin(page, 'quote')).to_contain_text('Cottage · 4 gold')
            frames = []
            if touch:
                turn = pin(page, 'turn-building')
                data['turnControl'] = turn.inner_text()
                for step, label in enumerate(TOUCH):
                    if step:
                        turn.tap()
                    page.wait_for_timeout(180)
                    frames.append(capture(page, output, label))
                data['changeFromInitial'] = [difference(frames[0], image, CROP) for image in frames]
                data['adjacentChanges'] = [difference(a, b, CROP) for a, b in zip(frames, frames[1:])]
                assert min(data['adjacentChanges']) > 1 and data['changeFromInitial'][-1] < .3, data
                pin(page, 'confirm').tap()
            else:
                data['aims'] = AIMS
                for point, label in zip(AIMS, STEPS):
                    assert page.evaluate('([x,y]) => document.elementFromPoint(x,y).tagName', point) == 'CANVAS'
                    page.mouse.move(*point, steps=4)
                    page.wait_for_timeout(180)
                    frames.append(capture(page, output, label))
                page.locator('canvas').press('[')
                page.wait_for_timeout(180)
                frames.append(capture(page, output, STEPS[5]))
                expect(page.locator('[data-gold] b')).to_have_text('4')
                expect(pin(page, 'confirm')).to_have_text('Build')
                data['keyboard'] = '[ then Enter'
                data['adjacentChangesBeforeBuild'] = [difference(a, b, CROP) for a, b in zip(frames, frames[1:])]
                data['keyboardComparedToEarlierAims'] = [difference(frames[-1], image, CROP) for image in frames[:-1]]
                page.locator('canvas').press('Enter')
            expect(page.locator('[data-gold] b')).to_have_text('0')
            expect(page.locator('[data-folk] b')).to_have_text('3/4')
            expect(pin(page, 'construction-receipt')).to_contain_text('Cottage built')
            data['receipt'] = pin(page, 'construction-receipt').inner_text()
            if not touch:
                capture(page, output, STEPS[-2])
            expect(pin(page, 'construction-receipt')).to_have_count(0, timeout=6500)
            built = capture(page, output, 'touch-built' if touch else STEPS[-1])
            data['roofComparison'] = compare_roof(plain, frames[-1], built)
            assert data['roofComparison']['upperEdgeWithinTwoPixels'] > .90, data['roofComparison']
            assert not errors, errors
        except Exception:
            capture(page, output, 'last-view')
            data['lastView'] = page.locator('main').inner_text()
            raise
        finally:
            data['pageErrors'] = errors
            data['differenceRegion'] = CROP
            save_json(output / 'results.json', data)
            browser.close()


def sheet(source, steps, labels, target):
    width, height = CROP[2] - CROP[0], CROP[3] - CROP[1]
    result = Image.new('RGB', (width * 3, (height + 24) * ((len(steps) + 2) // 3)), '#242822')
    draw = ImageDraw.Draw(result)
    for index, (step, label) in enumerate(zip(steps, labels)):
        left, top = (index % 3) * width, (index // 3) * (height + 24)
        with Image.open(source / f'{step}.jpg') as frame:
            result.paste(frame.crop(CROP), (left, top))
        draw.text((left + 8, top + height + 5), label, fill='white')
    result.save(target, quality=94)


def pair(base, candidate, touch, output):
    # Enforce two stable sectors, both boundary crossings and a one-sector key reversal.
    evidence = json.loads((candidate / 'results.json').read_text())
    changes = evidence['adjacentChangesBeforeBuild']
    assert max(changes[0], changes[2]) < .3 and min(changes[1], changes[3], changes[4]) > 1, changes
    assert evidence['keyboardComparedToEarlierAims'][3] < .3
    samples = [('prior', base), ('candidate', candidate)]
    secrets.SystemRandom().shuffle(samples)
    key = {}
    for letter, (name, source) in zip('AB', samples):
        folder = output / 'blind' / letter
        folder.mkdir(parents=True, exist_ok=True)
        for step in STEPS:
            copyfile(source / f'{step}.jpg', folder / f'{step}.jpg')
        labels = ['Aim 1', 'Aim 2', 'Aim 3', 'Aim 4', 'Aim 5', 'One [ turn', 'Enter to build', 'Placed cottage']
        sheet(source, STEPS, labels, folder / 'sequence.jpg')
        key[letter] = name
        copyfile(source / 'results.json', output / f'{name}.json')
    save_json(output / 'key.json', key)
    sheet(touch, TOUCH, ['Start'] + [f'Turn {n}' for n in range(1, 9)], output / 'touch-cycle.jpg')
    copyfile(touch / 'results.json', output / 'touch.json')
    copyfile(touch / 'touch-built.jpg', output / 'touch-built.jpg')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    run = commands.add_parser('capture')
    run.add_argument('url')
    run.add_argument('output', type=Path)
    run.add_argument('--touch', action='store_true')
    compare = commands.add_parser('pair')
    for field in ('base', 'candidate', 'touch', 'output'):
        compare.add_argument(field, type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        capture_controls(args.url, args.output, args.touch)
    else:
        pair(args.base, args.candidate, args.touch, args.output)
