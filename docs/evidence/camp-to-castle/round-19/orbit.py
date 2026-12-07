"""Record a real-time pointer orbit of the castle earned in the normal campaign."""

import argparse
from pathlib import Path
import subprocess
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'round-17'))
from campaign import run


def capture(page, canvas, folder):
    canvas.press('Escape')
    canvas.press('Escape')
    canvas.press('-')
    canvas.press('-')
    page.clock.run_for(5000)
    page.evaluate('''() => {
        window.requestAnimationFrame = callback => setTimeout(() => callback(performance.now()), 1000 / 30);
        const stream = document.querySelector('canvas').captureStream(30);
        const recorder = new MediaRecorder(stream, {mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:8000000});
        const chunks = [];
        recorder.addEventListener('dataavailable', event => chunks.push(event.data));
        recorder.addEventListener('stop', () => {
            for (const track of stream.getTracks()) track.stop();
            const download = document.createElement('a');
            download.href = URL.createObjectURL(new Blob(chunks, {type:'video/webm'}));
            download.download = 'castle-orbit.webm';
            download.click();
        });
        window.orbitRecorder = recorder;
    }''')
    page.clock.resume()
    page.mouse.move(386, 369)
    page.evaluate('window.orbitRecorder.start()')
    page.wait_for_timeout(450)
    page.mouse.down()
    for step in range(1, 61):
        page.mouse.move(386 + step * 4.1, 369)
        page.wait_for_timeout(82)
    page.mouse.up()
    page.wait_for_timeout(550)
    with page.expect_download(timeout=15000) as pending:
        page.evaluate('window.orbitRecorder.stop()')
    pending.value.save_as(folder / 'castle-orbit.webm')


def export(source, destination, ffmpeg):
    subprocess.run([
        ffmpeg, '-nostdin', '-v', 'error', '-ss', '0.8', '-i', str(source), '-t', '8', '-an', '-vf', 'fps=30',
        '-c:v', 'libx264', '-threads', '2', '-crf', '19', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', str(destination),
    ], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('output', type=Path)
    parser.add_argument('ffmpeg')
    args = parser.parse_args()
    run(args.url, args.output, after_castle=capture)
    export(args.output / 'castle-orbit.webm', args.output / 'castle-orbit.mp4', args.ffmpeg)
