"""Compare the ordinary route and alternate yard, then blind the landscape captures."""

import argparse
import hashlib
import importlib.util
import json
import secrets
import shutil
from pathlib import Path

from PIL import Image

previous = Path(__file__).resolve().parent.parent / "round-18" / "compare.py"
spec = importlib.util.spec_from_file_location("art_review", previous)
review = importlib.util.module_from_spec(spec)
spec.loader.exec_module(review)

views = [
    ("ordinary", "camp"),
    ("bend", "day-bend"),
    ("bend", "turned-bend"),
    ("bend", "night-bend"),
    ("ordinary", "timber-yard"),
    ("river", "river-gate-settled"),
    ("ordinary", "mixed-masonry"),
    ("ordinary", "developed-castle-wide"),
    ("ordinary", "watch-15-cue"),
]


def compare(args):
    before, after, out = args.before, args.after, args.output
    counts = {}
    for route, last in (("ordinary", "settlement-after-breach"), ("river", "river-watch")):
        runs = [json.loads((root / route / "actions.json").read_text()) for root in (before, after)]
        assert all(run[-1]["event"] == last for run in runs)
        matched = [[review.state(action) for action in run] for run in runs]
        assert matched[0] == matched[1], route
        counts[route] = len(matched[0])
    for root in (before, after):
        assert json.loads((root / "bend/errors.json").read_text()) == []
        assert "On watch 1" in (root / "bend/watch.txt").read_text()
    sides = [(before, args.before_rev), (after, args.after_rev)]
    if secrets.randbelow(2):
        sides.reverse()
    out.mkdir(parents=True, exist_ok=False)
    key = {}
    for letter, (root, revision) in zip("AB", sides, strict=True):
        dest = out / "review" / letter
        dest.mkdir(parents=True)
        hashes = {}
        for index, (route, event) in enumerate(views, 1):
            path = root / route / f"{event}.jpg"
            with Image.open(path) as picture:
                assert picture.size == (1280, 720), path
            name = f"{index:02}-{event}.jpg"
            shutil.copyfile(path, dest / name)
            hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
        key[letter] = {"revision": revision, "sha256": hashes}
    (out / "key.json").write_text(json.dumps(key, indent=2) + "\n")
    (out / "matched.json").write_text(json.dumps(counts, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("before", "after", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("before_rev")
    parser.add_argument("after_rev")
    compare(parser.parse_args())
