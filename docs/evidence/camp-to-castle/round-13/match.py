"""Align normal-speed clips to captured frames from the same inspection, then blind their sources."""
import argparse
import hashlib
import json
import secrets
import shutil
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image


def cut(ffmpeg, take, dest):
    raw = take / "timber.webm"
    width, height, fps = 256, 144, 4
    video = subprocess.check_output([ffmpeg, "-nostdin", "-v", "error", "-i", str(raw), "-threads", "2",
                                     "-vf", f"fps={fps},scale={width}:{height}", "-f", "rawvideo", "-pix_fmt", "gray", "-"])
    frames = np.frombuffer(video, dtype=np.uint8).reshape(-1, height, width).astype(np.int16)
    dest.mkdir(parents=True)
    cuts = {}
    for name, seconds_before in (("inside-hall", 0.75), ("raised-fence", 1.75)):
        with Image.open(take / (name + ".jpg")) as shot:
            ref = np.asarray(shot.convert("L").resize((width, height), Image.Resampling.LANCZOS), dtype=np.int16)
        errors = np.abs(frames - ref).mean(axis=(1, 2))
        frame = int(errors.argmin())
        start = max(0, min(frame / fps - seconds_before, len(frames) / fps - 2.5))
        subprocess.run([ffmpeg, "-nostdin", "-v", "error", "-ss", str(start), "-i", str(raw),
                        "-t", "2.5", "-an", "-c:v", "libx264", "-threads", "2", "-crf", "19",
                        "-map_metadata", "-1", "-movflags", "+faststart", str(dest / (name + ".mp4"))], check=True)
        cuts[name] = {"source_frame_time": frame / fps, "clip_start": start, "duration": 2.5}
    for i, event in enumerate(("inside-hall", "inside-yard", "meadow-span", "fence-preview", "raised-fence"), 1):
        shutil.copyfile(take / (event + ".jpg"), dest / f"{i}.jpg")
    return {"source": take.name, "cuts": cuts,
            "sha256": {f.name: hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(dest.iterdir())}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ffmpeg")
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("out", type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    takes = [args.before, args.after]
    secrets.SystemRandom().shuffle(takes)
    key = {label: cut(args.ffmpeg, take, args.out / "blind" / label) for label, take in zip(("A", "B"), takes)}
    (args.out / "key.json").write_text(json.dumps(key, indent=2) + "\n")
