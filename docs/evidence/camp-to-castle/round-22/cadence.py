"""Film the next encounter after buying the same Track gate at dawn five in both games."""

import argparse
import base64
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic, sleep

from playwright.sync_api import sync_playwright

CAMPAIGN = Path(__file__).resolve().parent.parent / 'round-17' / 'campaign.py'


def film(page, folder, temp, ffmpeg):
    phase = page.locator('[data-phase]')
    watch = page.locator('[data-watch]')
    canvas = page.locator('canvas')
    assert page.locator('[data-gold] b').inner_text() == '4'
    assert page.locator('[data-folk] b').inner_text() == '4/4'
    assert page.locator('[data-stage]').inner_text() == 'Timber yard'
    assert '5' in phase.inner_text()
    canvas.press('e')
    page.mouse.move(8, 680)
    client = page.context.new_cdp_session(page)
    frames, events = [], []

    def receive(event):
        client.send('Page.screencastFrameAck', {'sessionId': event['sessionId']})
        stamp = event['metadata']['timestamp']
        if frames and stamp <= frames[-1][0]:
            return
        file = temp / f'{len(frames):05d}.jpg'
        file.write_bytes(base64.b64decode(event['data']))
        frames.append((stamp, file))

    def note(name):
        events.append({'event': name, 'seconds': round(monotonic() - start, 2),
                       'hud': page.locator('main').inner_text()})

    client.on('Page.screencastFrame', receive)
    client.send('Page.startScreencast', {'format': 'jpeg', 'quality': 86, 'everyNthFrame': 2})
    start = monotonic()
    note('fortified')
    page.wait_for_timeout(1500)
    watch.click()
    page.wait_for_timeout(800)
    note('next encounter')
    # Follow the visible instruction in each version. Daylight prep permits
    # posting before the manual start. A live night cue permits the same order.
    siege_cue = page.locator('button[data-pin^="siege-"]').first
    night_cue = page.locator('button[data-pin="threat"]')
    if watch.is_visible():
        if siege_cue.is_visible():
            siege_cue.click()
            note('order')
        page.wait_for_timeout(1500)
        watch.click()
        note('begin')
    ordered = any(event['event'] == 'order' for event in events)
    while not watch.is_visible() and monotonic() - start < 95:
        if not ordered and night_cue.is_visible():
            night_cue.click()
            ordered = True
            note('order')
        page.wait_for_timeout(180)
    assert watch.is_visible(), phase.inner_text()
    note('settled')
    page.wait_for_timeout(1500)
    client.send('Page.stopScreencast')
    client.detach()
    assert len(frames) > 100
    manifest = temp / 'timeline.txt'
    with manifest.open('w') as stream:
        for (first, shot), (second, _) in zip(frames, frames[1:]):
            stream.write(f"file '{shot.name}'\nduration {second - first:.5f}\n")
        stream.write(f"file '{frames[-1][1].name}'\n")
    subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-f', 'concat', '-safe', '1', '-i', str(manifest),
                    '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-threads', '2', '-crf', '21',
                    '-movflags', '+faststart', str(folder / 'encounter.mp4')], check=True)
    (folder / 'events.json').write_text(json.dumps(events, indent=2, ensure_ascii=False) + '\n')


def capture(url, output, port, ffmpeg):
    output.mkdir(parents=True, exist_ok=False)
    with TemporaryDirectory(prefix='alder-cadence-') as tmp:
        temp = Path(tmp)
        route = temp / 'gate'
        setup = subprocess.Popen([sys.executable, str(CAMPAIGN), url, str(route), '--player-port', str(port)])
        try:
            deadline = monotonic() + 180
            while not (route / 'ready.json').exists():
                if setup.poll() is not None or monotonic() > deadline:
                    raise RuntimeError('The matching ordinary gate route did not finish.')
                sleep(.2)
            shutil.copyfile(route / 'actions.json', output / 'opening.json')
            with sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(f'http://127.0.0.1:{port}')
                page = browser.contexts[0].pages[0]
                try:
                    film(page, output, temp, ffmpeg)
                finally:
                    page.close()
            if setup.wait(timeout=120):
                raise RuntimeError('The ordinary-entry capture failed.')
        finally:
            if setup.poll() is None:
                setup.terminate()
                setup.wait()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('port', type=int)
    parser.add_argument('ffmpeg')
    args = parser.parse_args()
    capture(args.url, args.output, args.port, args.ffmpeg)
