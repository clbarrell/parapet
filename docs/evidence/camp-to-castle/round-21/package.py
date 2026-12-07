"""Prepare a blind review of the same first-light watch from two local captures."""

import argparse
import hashlib
import json
import random
import shutil
import subprocess
import sys
from pathlib import Path


FRAMES = ['01-before', '02-03s', '03-08s', '04-13s', '05-18s', '06-after']


def package(inputs, folder):
    folder.mkdir(parents=True, exist_ok=True)
    review = folder / 'review'
    review.mkdir(exist_ok=False)
    seed = ':'.join(revision for _, revision in inputs)
    random.Random(seed).shuffle(inputs)
    key = {}
    for label, (source, revision) in zip(('A', 'B'), inputs):
        target = review / label
        target.mkdir()
        events = json.loads((source / 'readings.json').read_text())
        assert [event['frame'] for event in events] == FRAMES
        assert 'Developed Castle' in events[0]['hud'] and '18' in events[0]['hud']
        assert 'Dawn · 18' in events[-1]['hud']
        hashes = {}
        files = {frame + '.jpg': source / (frame + '.jpg') for frame in FRAMES}
        film = source / 'watch.mp4'
        files['watch.mp4'] = film if film.is_file() else source.parent / 'watch-18-battle.mp4'
        for filename, original in files.items():
            shutil.copyfile(original, target / filename)
            hashes[filename] = hashlib.sha256((target / filename).read_bytes()).hexdigest()
        key[label] = dict(revision=revision, sha256=hashes, dawnSeconds=events[-1]['seconds'])
    (folder / 'key.json').write_text(json.dumps(key, indent=2) + '\n')


def response_pair(candidate, reference, folder, ffmpeg):
    folder.mkdir(parents=True, exist_ok=False)
    clips = [(candidate, 'Alder Bend, live four-guard order'), (reference, 'Nordfels, source 00:21.250–00:34.750')]
    random.Random('950a437-first-light-response').shuffle(clips)
    key = {}
    for label, (source, name) in zip(('A', 'B'), clips):
        output = folder / f'{label}.mp4'
        subprocess.run([ffmpeg, '-nostdin', '-v', 'error', '-i', str(source), '-t', '13.5', '-an',
                        '-vf', 'fps=30,scale=1280:720,format=yuv420p', '-c:v', 'libx264',
                        '-crf', '20', '-threads', '2', '-movflags', '+faststart', str(output)], check=True)
        key[label] = {'source': name, 'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}
    (folder.parent / 'response-key.json').write_text(json.dumps(key, indent=2) + '\n')


if __name__ == '__main__':
    if sys.argv[1:2] == ['response']:
        parser = argparse.ArgumentParser(description='Make a blind pair of uncut threat and response excerpts')
        parser.add_argument('candidate', type=Path)
        parser.add_argument('reference', type=Path)
        parser.add_argument('output', type=Path)
        parser.add_argument('ffmpeg')
        args = parser.parse_args(sys.argv[2:])
        response_pair(args.candidate, args.reference, args.output, args.ffmpeg)
        sys.exit(0)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('control', type=Path)
    parser.add_argument('candidate', type=Path)
    parser.add_argument('control_revision')
    parser.add_argument('candidate_revision')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    package([(args.control, args.control_revision), (args.candidate, args.candidate_revision)], args.output)
