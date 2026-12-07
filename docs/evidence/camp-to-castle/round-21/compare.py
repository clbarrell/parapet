"""Capture the same Track-gate castle and first-light watch through the regular UI."""

import argparse
import json
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'round-17'))
from campaign import run


def capture(page, canvas, folder, frame=None):
    """Start in watch 18 preparation at ordinary zoom. Finish at dawn 18."""
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    phase = page.locator('[data-phase]')
    watch = page.locator('[data-watch]')
    assert '18' in phase.inner_text() and watch.is_visible(), phase.inner_text()
    canvas.press('-')
    canvas.press('-')
    page.mouse.move(16, 680)
    page.clock.run_for(2000)
    readings = []

    def record(name, seconds):
        page.screenshot(path=folder / f'{name}.jpg', quality=92)
        readings.append(dict(frame=name, seconds=seconds, hud=page.locator('main').inner_text()))
        (folder / 'readings.json').write_text(json.dumps(readings, indent=2, ensure_ascii=False) + '\n')

    record('01-before', 0)
    if frame:
        frame()
    watch.click()
    page.mouse.move(16, 680)
    elapsed = 0
    for index, time in enumerate([3, 8, 13, 18], start=2):
        while elapsed < time:
            page.clock.run_for(500)
            elapsed += 0.5
            if frame:
                frame()
        record(f'{index:02d}-{time:02d}s', time)
    for _ in range(360):
        if phase.inner_text() == 'Dawn · 18':
            break
        page.clock.run_for(500)
        elapsed += 0.5
        if frame:
            frame()
    assert phase.inner_text() == 'Dawn · 18', phase.inner_text()
    record('06-after', elapsed)


def control(url, output, ffmpeg=None):
    with TemporaryDirectory(prefix='alder-fort-control-') as tmp:
        def through_first_light(page, canvas, _folder):
            from replay import SiegeReplay
            phase = page.locator('[data-phase]')
            watch = page.locator('[data-watch]')
            canvas.press('Escape')
            canvas.press('Escape')
            for number in (15, 16, 17):
                assert phase.inner_text() == f'Dawn · {number - 1}', phase.inner_text()
                watch.click()
                for _ in range(200):
                    if phase.inner_text() == f'Dawn · {number}':
                        break
                    page.clock.run_for(500)
                assert phase.inner_text() == f'Dawn · {number}'
            game = SiegeReplay(page, canvas, _folder)
            game.repair_spans(('Stone gatehouse',))
            watch.click()
            frames = Path(tmp) / 'frames'
            frames.mkdir()
            sequence = 0

            def film_frame():
                nonlocal sequence
                page.screenshot(path=frames / f'{sequence:04d}.jpg', quality=86)
                sequence += 1

            capture(page, canvas, output, frame=film_frame if ffmpeg else None)
            if ffmpeg:
                subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-framerate', '2',
                                '-i', str(frames / '%04d.jpg'), '-vf', 'fps=24,format=yuv420p',
                                '-c:v', 'libx264', '-crf', '21', '-threads', '2', '-movflags',
                                '+faststart', str(output / 'watch.mp4')], check=True)
        run(url, Path(tmp) / 'fort', after_castle=through_first_light)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('--ffmpeg', help='Save the watch at half-second intervals at simulation speed')
    args = parser.parse_args()
    control(args.url, args.output, args.ffmpeg)
