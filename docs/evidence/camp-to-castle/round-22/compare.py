"""Shuffle two films of the next attack at an identically built timber fort."""

import argparse
import hashlib
import json
import random
import shutil
from pathlib import Path


def package(before, after, previous, candidate, output):
    entries = [(before, previous), (after, candidate)]
    controls = []
    for source, _ in entries:
        actions = json.loads((source / 'opening.json').read_text())
        controls.append([(a['event'], a['gold']) for a in actions])
    assert controls[0] == controls[1], 'The opening purchases or treasury differed.'
    random.Random(f'{previous}/{candidate}').shuffle(entries)
    key = {}
    for label, (source, revision) in zip(('A', 'B'), entries):
        review = output / 'review'
        review.mkdir(parents=True, exist_ok=True)
        movie = review / f'{label}.mp4'
        shutil.copyfile(source / 'encounter.mp4', movie)
        key[label] = dict(revision=revision, sha256=hashlib.sha256(movie.read_bytes()).hexdigest())
        trace = output / ('prior' if revision == previous else 'candidate')
        trace.mkdir(exist_ok=True)
        for name in ['events.json', 'opening.json']:
            shutil.copyfile(source / name, trace / name)
    (output / 'key.json').write_text(json.dumps(key, indent=2) + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('previous')
    parser.add_argument('candidate')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    package(args.before, args.after, args.previous, args.candidate, args.output)
