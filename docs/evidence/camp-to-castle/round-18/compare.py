"""Package matched Alder Bend captures for a blind art review."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
from secrets import randbelow
from shutil import copyfile

from PIL import Image, ImageDraw, ImageFont


VIEWS = {
    'camp': ('01-daylight.jpg', 'Opening camp'),
    'camp-night': ('02-night.jpg', 'First night watch'),
    'rough-hall': ('03-rough-hall.jpg', 'Main tent upgraded to a rough hall'),
    'timber-yard': ('04-timber.jpg', 'Timber yard at dawn six'),
    'mixed-masonry': ('05-masonry.jpg', 'The new stone gate at first light'),
    'watch-8-cue': ('06-threat.jpg', 'Watch eight threat cue'),
    'developed-castle': ('07-castle.jpg', 'Developed Castle at dawn fourteen'),
}
APPROACH_VIEWS = {
    'camp': ('01-daylight.jpg', 'Opening camp'),
    'track-gate-preview': ('02-track-planned.jpg', 'Track gate placement'),
    'track-gate-settled': ('03-track-built.jpg', 'Track gate after construction'),
    'watch-6-approach': ('04-timber-night.jpg', 'Approach to Track on night six'),
    'watch-8-cue': ('05-first-light.jpg', 'Approach to Back at first light'),
    'developed-castle-wide': ('06-castle.jpg', 'Developed Castle at dawn fourteen'),
    'watch-15-cue': ('07-castle-night.jpg', 'Approach to Track on night fifteen'),
}
PHASE = re.compile(r'^(?:On watch |Day watch |Watch |Dawn · |First light · )\d+$')
VIEWPORT = 1280, 720


def state(action):
    hud = action['visible'].splitlines()
    return {
        'event': action['event'],
        'gold': action['gold'],
        'stage': hud[hud.index('Alder Bend') + 1],
        'phase': next(line for line in hud if PHASE.fullmatch(line)),
        'grain': hud[hud.index('Grain') - 1],
        'beds': hud[hud.index('Beds') - 1],
    }


def states(folder, views):
    campaigns = json.loads((folder / 'actions.json').read_text())
    selected = {action['event']: state(action) for action in campaigns if action['event'] in views}
    assert selected.keys() == views.keys(), (folder, selected.keys())
    assert campaigns[-1]['event'] == 'settlement-after-breach', folder
    complete = [(action['event'], action['gold']) for action in campaigns]
    return selected, complete


def make_overview(before, after, dest, views):
    picture_width, picture_height = 640, 360
    label_height = 34
    gap = 12
    sheet = Image.new('RGB', (2 * picture_width + gap, len(views) * (picture_height + label_height + gap)), '#172320')
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default(size=17)
    for index, (event, (_, title)) in enumerate(views.items()):
        top = index * (picture_height + label_height + gap)
        for column, (folder, version) in enumerate(((before, 'Before'), (after, 'After'))):
            left = column * (picture_width + gap)
            draw.text((left + 10, top + 8), f'{version} · {title}', font=font, fill='#f1eee4')
            with Image.open(folder / (event + '.jpg')) as source:
                sheet.paste(source.resize((picture_width, picture_height), Image.Resampling.LANCZOS), (left, top + label_height))
    sheet.save(dest, quality=92, optimize=True)


def package(before, after, dest, control_revision, candidate_revision, views):
    baseline_state, baseline_actions = states(before, views)
    candidate_state, candidate_actions = states(after, views)
    assert baseline_state == candidate_state, (baseline_state, candidate_state)
    assert baseline_actions == candidate_actions, 'Different ordinary route or treasury in the two runs'
    dest.mkdir(parents=True, exist_ok=False)
    sides = [(before, control_revision), (after, candidate_revision)]
    if randbelow(2):
        sides.reverse()
    key = {}
    for letter, (folder, revision) in zip('AB', sides, strict=True):
        blind_dir = dest / 'blind' / letter
        blind_dir.mkdir(parents=True)
        shots = {}
        for event, (filename, _) in views.items():
            source = folder / (event + '.jpg')
            with Image.open(source) as shot:
                assert shot.size == VIEWPORT, (source, shot.size)
            copyfile(source, blind_dir / filename)
            shots[filename] = sha256(source.read_bytes()).hexdigest()
        key[letter] = {'revision': revision, 'sha256': shots}
    (dest / 'key.json').write_text(json.dumps(key, indent=2) + '\n')
    (dest / 'matched-state.json').write_text(json.dumps({
        'viewport': VIEWPORT,
        'captured_hud': candidate_state,
        'matching_actions_and_gold': len(candidate_actions),
    }, indent=2) + '\n')
    make_overview(before, after, dest / 'before-after.jpg', views)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before', type=Path)
    parser.add_argument('after', type=Path)
    parser.add_argument('output', type=Path)
    parser.add_argument('control_revision')
    parser.add_argument('candidate_revision')
    parser.add_argument('--approach', action='store_true', help='Package the gate and night approach captures')
    args = parser.parse_args()
    views = APPROACH_VIEWS if args.approach else VIEWS
    package(args.before, args.after, args.output, args.control_revision, args.candidate_revision, views)
