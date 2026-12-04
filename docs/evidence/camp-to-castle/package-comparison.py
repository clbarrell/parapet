"""Make a blind visual comparison from two uncut, full-speed gameplay excerpts."""
import argparse
import hashlib
import json
from pathlib import Path
import secrets
import subprocess

parser = argparse.ArgumentParser()
parser.add_argument("folder", type=Path)
parser.add_argument("ffmpeg")
parser.add_argument("--clip", nargs=3, action="append", metavar=("FILE", "START", "END"), required=True)
parser.add_argument("--hide-heading", action="append", default=[], metavar="FILE",
                    help="Blend out this source's upper-left game name. Repeat for multiple files.")
args = parser.parse_args()
if len(args.clip) != 2:
    parser.error("Exactly two excerpts are required")
blind = args.folder / "blind"
blind.mkdir(parents=True, exist_ok=False)
order = list(args.clip)
secrets.SystemRandom().shuffle(order)
key = {}
for label, (source, start, end) in zip("AB", order):
    media = blind / (label + ".mp4")
    length = float(end) - float(start)
    if length <= 0:
        parser.error("Each excerpt needs a positive runtime")
    mask = "delogo=x=25:y=22:w=157:h=24," if source in args.hide_heading else ""
    subprocess.run([args.ffmpeg, "-nostdin", "-v", "error", "-ss", start, "-i", source,
                    "-t", str(length), "-map_metadata", "-1", "-map_chapters", "-1", "-an",
                    "-vf", mask + "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1",
                    "-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(media)], check=True)
    key[label] = {"source": source, "start": start, "end": end,
                  "sha256": hashlib.sha256(media.read_bytes()).hexdigest()}
(args.folder / "key.json").write_text(json.dumps(key, indent=2) + "\n")
(blind / "index.html").write_text("""<!doctype html>
<meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Gameplay comparison</title>
<style>body{margin:0;background:#202021;color:white;font:16px system-ui}main{max-width:1280px;margin:auto}
nav{display:flex;justify-content:center;gap:1rem;margin:.6rem}button{font:inherit;padding:.4rem 1.6rem}
button[aria-pressed="true"]{outline:3px solid #9fd}video{display:block;width:100%;max-height:88vh}</style>
<main><nav aria-label="Choose a clip"><button aria-pressed="true">A</button><button aria-pressed="false">B</button></nav>
<video controls playsinline preload="auto" src="A.mp4"></video></main>
<script>const video=document.querySelector('video');for(const button of document.querySelectorAll('button')){
button.onclick=()=>{for(const other of document.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===button));
video.src=button.textContent+'.mp4';video.play()}}</script>""")
