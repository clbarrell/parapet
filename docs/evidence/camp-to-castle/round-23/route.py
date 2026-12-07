"""Recreate the recorded Day 7 no-garrison order from the ordinary game entry."""

import argparse
import base64
from contextlib import contextmanager, nullcontext
from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


FILM_SECONDS = 24


PLAYER_INPUTS = (
    (75611, 710, 544, ''),
    (81789, 744, 630, ''),
    (86747, 336.8, 591, 'Confirm'),
    (101819, 549, 201, ''),
    (106414, 693.93, 685.87, 'Build'),
    (110531, 640, 684, 'Begin night watch 1'),
    (127521, 601, 627, ''),
    (132508, 598, 514, ''),
    (152199, 533, 274, ''),
    (156709, 667.73, 685.87, 'Build'),
    (163443, 640, 684, 'Begin night watch 2'),
    (177227, 610, 528.85, 'Track rails · Guard grain with Maud · 12s left\nClick to order · Or select Maud and right-click a post'),
    (210230, 'Escape'),
    (214946, 533, 256, ''),
    (220694, 278, 422, ''),
    (220903, 573, 627, ''),
    (221113, 521, 372, ''),
    (225769, 573, 627, ''),
    (233274, 419.3, 586, 'Raise fence\n2 gold'),
    (237958, 418.8, 586, 'Confirm'),
    (249591, 897, 473, ''),
    (249802, 687, 605, ''),
    (250009, 310, 469, ''),
    (254073, 640, 684, 'Begin night watch 3'),
    (286046, 947, 499, ''),
    (290922, 942.83, 554, 'Rebuild in stone'),
    (296005, 943.23, 529, 'Cancel'),
    (296009, 947, 499, 'Repair'),
    (304803, 942.8, 498, 'Confirm'),
    (305212, 947, 499, ''),
    (309804, 942.83, 554, 'Rebuild in stone'),
    (314406, 1019.8, 395, 'Confirm'),
    (322753, 640, 684, 'Begin night watch 4'),
    (331278, 861.19, 87, 'Back span · Send Maud · 2s left'),
    (352825, 687, 605, ''),
    (365463, 629, 594, ''),
    (371937, 419.07, 413, 'Fit timber gate'),
    (379200, 630, 599, ''),
    (384365, 621, 596, ''),
    (395135, 'Enter'),
    (400499, 418.8, 528, 'Confirm'),
    (405868, 640, 684, 'Begin night watch 5'),
    (409219, 433.2, 425, 'Track span · Send Maud · 2s left'),
    (444316, 892.75, 25, 'Garrison'),
    (450067, 892.75, 25, 'Garrison'),
    (495521, 661, 25, '5\nGold\n+3\nDawn'),
    (525076, 661, 25, '5\nGold\n+3\nDawn'),
    (525080, 764, 312, ''),
    (530212, 766.8, 373, 'Confirm'),
    (538040, 760, 316, ''),
    (550378, 766.8, 373, 'Confirm'),
    (555072, 758, 316, ''),
    (560563, 640, 684, 'Prepare Day 6'),
    (576988, 698, 368, ''),
    (577250, 420, 540, ''),
    (581978, 219.09, 450, 'Build gatehouse'),
    (588544, 419.23, 352, 'Cancel'),
    (588578, 639.99, 684, 'Begin siege · 8 attackers'),
    (612677, 423, 534, ''),
    (618642, 419.09, 394, 'Build gatehouse'),
    (618859, 264.8, 486, 'Confirm'),
    (619420, 756, 311, ''),
    (628043, 640, 684, 'Prepare Day 7'),
    (641474, 343, 210, ''),
    (645683, 286, 407, ''),
    (654358, 855.59, 685.87, 'Cancel'),
    (654365, 343, 210, ''),
    (654625, 331.83, 246, 'Rebuild in stone'),
    (654842, 331.8, 220, 'Confirm'),
)

MILESTONES = {
    86747: ('wide-fence', 'Watch 1', 2),
    106414: ('work-yard', 'Watch 1', 0),
    156709: ('masons-yard', 'Dawn · 1', 0),
    237958: ('raised-palisade', 'Dawn · 2', 1),
    314406: ('stone-meadow', 'Dawn · 3', 0),
    400499: ('timber-track-gate', 'Dawn · 4', 2),
    550378: ('timber-hall', 'Dawn · 5', 1),
    618642: ('occupied-gate-quote', 'Day 6 · Held', 9),
    618859: ('stone-gatehouse', 'Day 6 · Held', 5),
    628043: ('day-7-before-river-masonry', 'Day 7 · First light', 5),
    654842: ('day-7-after-river-masonry', 'Day 7 · First light', 2),
}


def record(page, output, readings, event, screenshot=False, **details):
    row = {
        'event': event,
        'phase': page.locator('[data-phase]').inner_text(),
        'gold': int(page.locator('[data-gold] b').inner_text()),
        'hud': page.locator('main').inner_text(),
        **details,
    }
    readings.append(row)
    (output / 'actions.json').write_text(json.dumps(readings, ensure_ascii=False, indent=2) + '\n')
    if screenshot:
        page.screenshot(path=output / f'{event}.jpg', quality=87)
    return row


def earn_scene(page, output, readings):
    phase = page.locator('[data-phase]')
    last_time = PLAYER_INPUTS[0][0]
    for original_elapsed, *action in PLAYER_INPUTS:
        gap = original_elapsed - last_time
        if gap > 15:
            page.clock.run_for(gap)
        last_time = original_elapsed
        if len(action) == 1:
            if original_elapsed == 395135:
                # The original recorder did not include the bracket keys that cycled the gate sites.
                for _ in range(5):
                    page.locator('canvas').press(']')
                    page.clock.run_for(250)
                    if 'Track span' in page.locator('main').inner_text():
                        break
            page.keyboard.press(action[0])
        else:
            x, y, label = action
            on_button = page.evaluate('''([x,y]) => document.elementFromPoint(x,y)
              ?.closest('button')?.innerText ?? '' ''', [x, y])
            warning_prefix = label.split(' · Send Maud · ')[0]
            same_warning = ' · Send Maud · ' in label and on_button.startswith(f'{warning_prefix} · Send Maud · ')
            if label and label != on_button and not same_warning:
                page.get_by_role('button', name=label.replace('\n', ' '), exact=True).click(timeout=3000)
            else:
                page.mouse.click(x, y)
            page.clock.run_for(100)
        if original_elapsed in MILESTONES:
            name, heading, gold = MILESTONES[original_elapsed]
            row = record(page, output, readings, name, original_elapsed=original_elapsed)
            assert (row['phase'], row['gold']) == (heading, gold), row
    page.clock.run_for(14600)
    expect(phase).to_have_text('Day 7 · First light')
    expect(page.locator('[data-stage]')).to_have_text('Mixed masonry')
    expect(page.locator('[data-army-count]')).to_be_empty()
    expect(page.locator('[data-pin="resident"] b')).to_have_text('Bram')
    expect(page.locator('[data-pin="destination"]')).to_contain_text('Maud holding')
    expect(page.locator('[data-pin="siege-back"]')).to_contain_text('Back span · 9 attackers')
    expect(page.locator('[data-pin="siege-track"]')).to_contain_text('Track span · 5 attackers')
    record(page, output, readings, 'pre-order', screenshot=True, original_elapsed=669790)


def native_speed(page):
    page.evaluate('''() => {
      window.requestAnimationFrame = window.replayAnimationFrame;
      window.cancelAnimationFrame = window.cancelReplayAnimationFrame;
      delete window.replayAnimationFrame;
      delete window.cancelReplayAnimationFrame;
    }''')
    page.clock.resume()


@contextmanager
def film_order(page, output, ffmpeg):
    with TemporaryDirectory(prefix='alder-order-frames-') as temporary:
        frames = Path(temporary)
        client = page.context.new_cdp_session(page)
        stamps = []

        def receive(event):
            client.send('Page.screencastFrameAck', {'sessionId': event['sessionId']})
            stamp = event['metadata']['timestamp']
            if not stamps or stamp > stamps[-1]:
                (frames / f'{len(stamps):05d}.jpg').write_bytes(base64.b64decode(event['data']))
                stamps.append(stamp)

        client.on('Page.screencastFrame', receive)
        client.send('Page.startScreencast', {'format': 'jpeg', 'quality': 86, 'everyNthFrame': 2})
        try:
            yield
        finally:
            client.send('Page.stopScreencast')
            client.detach()
        assert len(stamps) > 90, f'Only {len(stamps)} compositor frames recorded'
        timeline = frames / 'timeline.txt'
        with timeline.open('w') as stream:
            for index, (start, end) in enumerate(zip(stamps, stamps[1:])):
                stream.write(f"file '{index:05d}.jpg'\nduration {end - start:.5f}\n")
            stream.write(f"file '{len(stamps) - 1:05d}.jpg'\n")
        subprocess.run([
            ffmpeg, '-nostdin', '-v', 'error', '-f', 'concat', '-safe', '1', '-i', str(timeline),
            '-vf', 'fps=30,tpad=stop_mode=clone:stop_duration=2,format=yuv420p', '-t', str(FILM_SECONDS),
            '-c:v', 'libx264', '-crf', '21', '-threads', '2', '-movflags', '+faststart',
            str(output / 'order.mp4'),
        ], check=True)


def click_warning(page, output, readings, ffmpeg):
    warning = page.locator('button[data-pin="siege-back"]')
    notice = page.locator('.alder-notice')
    capture = film_order(page, output, ffmpeg) if ffmpeg else nullcontext()
    with capture:
        page.wait_for_timeout(900)
        warning.click()
        first = record(page, output, readings, 'first-warning-order', screenshot=True,
                       announcement=notice.inner_text())
        page.wait_for_timeout(FILM_SECONDS * 1000 - 1500)
        if first['announcement'] == 'Maud ordered to guard back span':
            expect(warning).to_contain_text('Maud posted', timeout=6000)
        record(page, output, readings, 'first-order-arrival', screenshot=True,
               announcement=notice.inner_text())
    if first['announcement'] == 'Bram ordered to Back span':
        page.mouse.click(421, 482)
        expect(page.locator('[data-pin="resident"] b')).to_have_text('Maud')
        warning.click()
        record(page, output, readings, 'selected-maud-warning', screenshot=True,
               announcement=notice.inner_text())
        page.mouse.click(851, 169, button='right')
        record(page, output, readings, 'selected-maud-point', screenshot=True,
               announcement=notice.inner_text())
        page.get_by_role('button', name='Guard grain', exact=True).click()
        record(page, output, readings, 'maud-grain-order', announcement=notice.inner_text())
        page.wait_for_timeout(9000)
        page.mouse.click(935, 272, button='right')
        record(page, output, readings, 'maud-alternate-ground-order',
               announcement=notice.inner_text())


def handoff(page, output, port, row):
    with (output / 'player-actions.jsonl').open('w') as stream:
        def observe(source, event):
            if source['frame'] == page.main_frame:
                stream.write(json.dumps(event, ensure_ascii=False) + '\n')
                stream.flush()

        page.expose_binding('observeDaySeven', observe)
        page.evaluate('''() => {
          const report = (event, fields) => window.observeDaySeven({event, t:performance.now(), ...fields});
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
        ready = {'url': page.url, 'cdp': f'http://127.0.0.1:{port}', **row}
        (output / 'ready.json').write_text(json.dumps(ready, ensure_ascii=False, indent=2) + '\n')
        print(f'Day 7 player scene is ready at {ready["cdp"]}', flush=True)
        page.wait_for_event('close', timeout=0)


def replay(url, output, handoff_port=None, ffmpeg=None):
    assert not urlsplit(url).query, 'Use the ordinary game entry'
    output.mkdir(parents=True, exist_ok=False)
    readings = []
    with sync_playwright() as playwright:
        flags = [] if handoff_port is None else [
            '--remote-debugging-address=127.0.0.1', f'--remote-debugging-port={handoff_port}',
        ]
        browser = playwright.chromium.launch(channel='chrome', headless=True, args=flags)
        size = {'width': 1280, 'height': 720}
        recording = {} if handoff_port is None else {'record_video_dir': output, 'record_video_size': size}
        context = browser.new_context(viewport=size, reduced_motion='no-preference', **recording)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        origin = datetime.now(timezone.utc)
        page.clock.install(time=origin)
        page.goto(url)
        page.locator('canvas').wait_for()
        page.wait_for_load_state('networkidle')
        page.clock.pause_at(origin + timedelta(seconds=15))
        page.evaluate('''() => {
          window.replayAnimationFrame = window.requestAnimationFrame;
          window.cancelReplayAnimationFrame = window.cancelAnimationFrame;
          window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 220);
          window.cancelAnimationFrame = id => clearTimeout(id);
        }''')
        expect(page.locator('[data-gold] b')).to_have_text('4')
        try:
            earn_scene(page, output, readings)
            native_speed(page)
            if handoff_port is None:
                click_warning(page, output, readings, ffmpeg)
            else:
                handoff(page, output, handoff_port, readings[-1])
            assert not errors, errors
        except Exception:
            if not page.is_closed():
                record(page, output, readings, 'last-view', screenshot=True, page_errors=errors)
            raise
        finally:
            video = page.video
            context.close()
            if video:
                Path(video.path()).rename(output / 'session.webm')
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--handoff-port', type=int)
    mode.add_argument('--ffmpeg')
    args = parser.parse_args()
    replay(args.url, args.output, args.handoff_port, args.ffmpeg)
