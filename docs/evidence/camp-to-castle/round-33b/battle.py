"""Compare the ordinary camera and acknowledgement for the earned 28-soldier field order."""

import argparse
import importlib.util
import json
from pathlib import Path
from shutil import copyfile
import subprocess
import sys

from PIL import Image
from playwright.sync_api import expect

sys.dont_write_bytecode = True
source = Path(__file__).resolve().parents[1] / 'round-33' / 'battle.py'
spec = importlib.util.spec_from_file_location('round33', source)
previous = importlib.util.module_from_spec(spec)
spec.loader.exec_module(previous)


def track_detail(encoder, folder, _focused):
    movie = folder / 'siege-04s-to-24s.mp4'
    detail = folder / 'track-06s-to-14s.webp'
    subprocess.run([encoder, '-nostdin', '-v', 'error', '-y', '-ss', '2', '-i', str(movie),
                    '-t', '8.2', '-vf', 'crop=650:420:260:300,fps=5',
                    '-c:v', 'libwebp_anim', '-quality', '85', '-loop', '0', str(detail)], check=True)
    with Image.open(detail) as clip:
        assert clip.size == (650, 420) and clip.n_frames == 41, (clip.size, clip.n_frames)


class NaturalBattle(previous.Battle):
    track_company = False

    def capture(self, records, encoder, field_order, mode):
        self.records = records
        super().capture(records, encoder, field_order, mode)

    def order_front(self, _mode, field_order):
        self.open_garrison()
        companies = [(unit, count) for unit, count, label in self.companies()
                     if label.startswith(('Infantry', 'Knights')) and (not self.track_company or label.endswith('Track span'))]
        expected = [4, 6] if self.track_company else [4, 4, 4, 6, 4, 6]
        assert [count for _, count in companies] == expected, companies
        soldiers = sum(expected)
        for index, (unit, _) in enumerate(companies):
            self.page.locator(f'[data-squad="{unit}"]').click(modifiers=['Shift'] if index else [])
        expect(self.page.locator('#garrison-roster header')).to_contain_text(f'{soldiers} selected')
        self.close_garrison()
        self.advance(250)

        command = self.page.locator(field_order)
        expect(command).to_be_visible()
        expect(command).to_be_enabled()
        label = command.inner_text()
        self.snapshot('click-before', self.records)
        command.click()
        self.snapshot('click-first-response', self.records)
        self.advance(100)
        self.snapshot('click-0100ms', self.records)
        self.advance(500)
        self.snapshot('click-0600ms', self.records)
        self.advance(600)
        notice = self.page.locator('.alder-notice').inner_text()
        self.entry('primary-front order', soldiers=soldiers, command=label, notice=notice)

        self.open_garrison()
        ids = {unit for unit, _ in companies}

        def posts():
            return [label for unit, _, label in self.companies() if unit in ids]

        self.until(lambda: all(label.endswith('Posted at Battle line') for label in posts()),
                   'The ordered companies did not reach the field', step=500, limit=25_000)
        formation = posts()
        assert len(formation) == len(ids), formation
        self.entry('companies reached the front', roster=formation)
        self.close_garrison()


def blind(baseline, candidate, output):
    previous.blind(baseline, candidate, output)
    names = json.loads((output.parent / f'{output.name}-key.json').read_text())
    sources = {'baseline': baseline, 'candidate': candidate}
    for letter, name in names.items():
        for frame in ('click-before.jpg', 'click-first-response.jpg', 'click-0100ms.jpg', 'click-0600ms.jpg'):
            copyfile(sources[name] / frame, output / letter / frame)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    capture = commands.add_parser('capture')
    capture.add_argument('url')
    capture.add_argument('output', type=Path)
    capture.add_argument('--handoff-port', type=int)
    capture.add_argument('--ffmpeg', default='ffmpeg')
    capture.add_argument('--track-company', action='store_true', help='Field only the four infantry and six knights posted at Track')
    pair = commands.add_parser('blind')
    pair.add_argument('baseline', type=Path)
    pair.add_argument('candidate', type=Path)
    pair.add_argument('output', type=Path)
    args = parser.parse_args()
    if args.command == 'capture':
        NaturalBattle.track_company = args.track_company
        previous.Battle = NaturalBattle
        previous.track_detail = track_detail
        # The shared recording path only changes the camera for its matched and formation modes.
        previous.run(args.url, args.output, args.handoff_port, args.ffmpeg, '[data-pin="field-army"]', 'natural')
    else:
        blind(args.baseline, args.candidate, args.output)
