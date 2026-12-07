"""Make two normal-speed comparisons and three matched stills from ordinary game recordings."""
import argparse
import hashlib
import json
import re
import secrets
import shutil
import subprocess
from pathlib import Path


def prepare(ffmpeg, takes, out):
    out.mkdir(parents=True, exist_ok=False)
    key = {}
    secrets.SystemRandom().shuffle(takes)
    for letter, (take, arrival, earnings) in zip(("A", "B"), takes):
        raw = take / "ordinary.webm"
        probe = subprocess.run([ffmpeg, "-hide_banner", "-i", str(raw)], capture_output=True, text=True)
        h, m, s = map(float, re.search(r"Duration: (\d+):(\d+):([\d.]+)", probe.stderr).groups())
        duration = 3600 * h + 60 * m + s
        dest = out / "blind" / letter
        dest.mkdir(parents=True)
        for name, start, length in (("arrival", arrival, 3), ("earnings", earnings, 2)):
            assert 0 <= start <= duration - length
            subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-ss", str(start), "-i", str(raw), "-t", str(length),
                            "-an", "-c:v", "libx264", "-threads", "2", "-crf", "19", "-map_metadata", "-1",
                            "-movflags", "+faststart", str(dest / (name + ".mp4"))], check=True)
        for index, name in enumerate(("arrival", "resident", "earnings"), start=1):
            shutil.copyfile(take / (name + ".jpg"), dest / f"{index}.jpg")
        key[letter] = {"source": take.name, "arrival_start": arrival, "earnings_start": earnings,
                       "sha256": {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(dest.iterdir())}}
    (out / "key.json").write_text(json.dumps(key, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ffmpeg")
    parser.add_argument("before", type=Path)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--arrival-start", type=float, nargs=2, required=True, metavar=("BEFORE", "AFTER"))
    parser.add_argument("--earnings-start", type=float, nargs=2, required=True, metavar=("BEFORE", "AFTER"))
    args = parser.parse_args()
    prepare(args.ffmpeg, list(zip((args.before, args.candidate), args.arrival_start, args.earnings_start)), args.out)
