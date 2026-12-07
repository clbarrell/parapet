"""Record the full garrison's first hundred-strong siege at browser speed."""

import argparse
import base64
import json
import statistics
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

sys.dont_write_bytecode = True
from replay import SiegeReplay, play_siege, run


def record(game, output, temp, ffmpeg, attackers):
    page = game.page
    night = game.number()
    if game.phase.inner_text().startswith('Dawn'):
        game.watch.click()
        night = game.number()
    assert f'{attackers} attackers' in game.watch.inner_text()
    if attackers == 100:
        game.post_companies(night, 50)
        game.close_garrison()
        game.canvas.press('Escape')
    else:
        game.canvas.press('m')
        game.close_garrison()
    page.mouse.move(18, 680)
    game.advance(1600)
    context = page.context.new_cdp_session(page)
    frames = []

    def receive(event):
        context.send('Page.screencastFrameAck', {'sessionId': event['sessionId']})
        time = event['metadata']['timestamp']
        if frames and time <= frames[-1][0]:
            return
        file = temp / f'frame-{len(frames):05d}.jpg'
        file.write_bytes(base64.b64decode(event['data']))
        frames.append((time, file))

    context.on('Page.screencastFrame', receive)
    context.send('Page.startScreencast', {'format': 'jpeg', 'quality': 87, 'everyNthFrame': 1})
    # The route replay uses simulated time. Return its original frame loop to
    # real speed before starting the battle and measure the compositor clock.
    page.evaluate('''() => {
      window.requestAnimationFrame = window.replayAnimationFrame;
      window.cancelAnimationFrame = window.cancelReplayAnimationFrame;
    }''')
    page.clock.resume()
    page.wait_for_timeout(500)
    game.watch.click()
    page.mouse.move(18, 680)
    started = monotonic()
    phase = game.phase.inner_text()
    assert f'{attackers}/{attackers}' in phase, phase
    if attackers == 8:
        page.wait_for_timeout(1100)
        cue = page.locator('[data-pin^="siege-"]').first
        cue.click()
    while not game.phase.inner_text().startswith('Dawn') and monotonic() - started < 100:
        page.wait_for_timeout(200)
    result = page.locator('main').inner_text()
    assert f'Dawn · {night}' in result, result
    page.wait_for_timeout(700)
    context.send('Page.stopScreencast')
    context.detach()
    assert len(frames) > 100
    durations = [b[0] - a[0] for a, b in zip(frames, frames[1:])]
    duration = sum(durations)
    manifest = temp / 'timeline.txt'
    with manifest.open('w') as cue:
        for (_, shot), dt in zip(frames, durations):
            cue.write(f"file '{shot.name}'\nduration {dt:.6f}\n")
        cue.write(f"file '{frames[-1][1].name}'\n")
    subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-f', 'concat', '-safe', '1', '-i', str(manifest),
                    '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-threads', '3', '-crf', '21',
                    '-movflags', '+faststart', str(output / 'first-light.mp4')], check=True)
    metrics = {'watch': night, 'viewport': page.viewport_size, 'initial': phase, 'final': result,
               'seconds': round(duration, 2), 'compositorFrames': len(frames),
               'capturedFramesPerSecond': round((len(frames) - 1) / duration, 2),
               'medianFrameIntervalMs': round(1000 * statistics.median(durations), 2),
               'method': 'Chrome DevTools screencast of the full window, with actual capture timestamps. '
                         'Includes capture overhead and the pause at dawn.'}
    (output / 'capture.json').write_text(json.dumps(metrics, indent=2, ensure_ascii=False) + '\n')


def film(url, output, ffmpeg, response):
    output.mkdir(parents=True, exist_ok=True)
    if any(output.iterdir()):
        raise ValueError(f'Choose an empty film directory: {output}')
    with TemporaryDirectory(prefix='alder-battle-film-') as tmp:
        temp = Path(tmp)

        class RecordedBattle(SiegeReplay):
            def fight(self, attackers, defend, encoder):
                if attackers == (8 if response else 100):
                    return record(self, output, temp, ffmpeg, attackers)
                return super().fight(attackers, defend, encoder)

        def journey(page, canvas, folder):
            game = RecordedBattle(page, canvas, folder)
            canvas.press('Escape')
            canvas.press('Escape')
            game.advance(1000)
            play_siege(game, 'posted' if response else 'full', None)

        run(url, temp / 'journey', after_castle=journey)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('ffmpeg')
    parser.add_argument('--response', action='store_true', help='Give four guards their wall order after the siege starts')
    args = parser.parse_args()
    film(args.url, args.output, args.ffmpeg, args.response)
