# Thronefall gameplay reference

The primary excerpts come from Jokefish's [Nordfels 12k+ Score, no commentary](https://www.youtube.com/watch?v=VVkJpOCJ34Y), a full run that played in Arc on the local Mac. Each local MP4 is one continuous source interval at the full 1920×1080, 60 fps game framing. The files omit audio and YouTube player chrome. The accompanying sheets sample the exported files and label frames with source time.

| Job | Source time | What is visible | Local evidence |
| --- | --- | --- | --- |
| Placement cue to commitment | [00:10.500–00:14.500](https://www.youtube.com/watch?v=VVkJpOCJ34Y&t=10s) | The rider approaches the empty road end. By 00:11.5 the `Build Castle Center` tooltip and translucent footprint with three price pips are visible. At 00:12 the pips are filling. By 00:13 a solid building and construction particles are visible, the purse has fallen from eight to five, and the rider leaves the building standing. | [Clip](placement.mp4) · [Verified frames](placement-verified.jpg) |
| Threat cue to visible response | [00:21.250–00:34.750](https://www.youtube.com/watch?v=VVkJpOCJ34Y&t=21s) | A red threat marker is readable at the river bend at 00:22. The rider crosses from the mill toward the marker during the night countdown through 00:24. The first wave appears around 00:25 on the dotted approach. The rider intercepts it at the crossing, with readable hit and reward effects through 00:33. | [Clip](threat.mp4) · [Verified frames](threat-verified.jpg) |

Match the placement test on recognition of the build site, price, and committed change. Thronefall builds on designated sites. Match the threat test on how early the player can see the threat and what the game shows after they act. The rider moves directly in Thronefall. Neither excerpt establishes how a free-placement rejection or a Parapet order feels. For the eventual blind review, compare equivalent in-play framing at the same playback speed with the audio muted on both sides and the files labeled A and B in randomized order. Keep this source sheet from the critic until after the verdict. The game can still be recognized visually.

## Uncut VOD alternate

[Thronefall, A City-Building Tower Defense Roguelike by ambiguousamphibian VODs](https://www.youtube.com/watch?v=wWevBBYkECE). Local excerpts preserve the full 1920×1080, 60 fps gameplay view and omit the commentary track.

| Job | Source time | What is visible | Local evidence |
| --- | --- | --- | --- |
| Placement | [00:13.500–00:21.000](https://www.youtube.com/watch?v=wWevBBYkECE&t=13s) | Rider approaches an empty road end. By 00:15 a translucent Castle Center, three empty coin pips and a `Build Castle Center` tooltip identify the project. Around 00:19 the pips turn gold. By 00:20 a solid castle and particles replace the preview, the purse drops from eight to five, and the tooltip switches to the upgrade. | [Clip](alternates/vod-placement.mp4) · [Verified frames](alternates/vod-placement-verified.jpg) |
| Threat | [00:27.000–00:44.500](https://www.youtube.com/watch?v=wWevBBYkECE&t=27s) | The red marker at the river bend is visible at 00:27.5 as the rider heads down from the settlement. By 00:31.5 dotted approaches frame the marker and the night countdown is visible. The rider waits at the crossing through the transition, then moves along the road and intercepts the advancing enemies, with hit feedback visible from about 00:35.5 onward. | [Clip](alternates/vod-threat.mp4) · [Verified frames](alternates/vod-threat-verified.jpg) |

## Official Steam gameplay alternates

Both excerpts are continuous shots from the [official Steam listing](https://store.steampowered.com/app/2239150/Thronefall/). The placement shot starts close to the cue, and the combat shot starts with enemies visible. The trailers are edited around these shots and their in-game playback speed is unverified. Use the longer play recordings for timing and pre-contact readability.

| Job | Trailer and source time | What is visible | Local evidence |
| --- | --- | --- | --- |
| Placement | [Launch Trailer, 00:16.04–00:17.57](https://video.akamai.steamstatic.com/store_trailers/2239150/1033196198/855cfe303145e167907aad81e2cc6eb05783c216/1794397132/dash_h264.mpd?t=1794405613) | Translucent house and build tooltip, coin pips fill, then the third house stands solid as the rider leaves. | [Clip](alternates/steam-house-placement.mp4) |
| Threat | [1.0 Trailer, 00:41.00–00:44.90](https://video.akamai.steamstatic.com/store_trailers/2239150/754662061/9367c32ab7e1e0abb6a6d199bf09340e37a283e0/1770043147/dash_h264.mpd?t=1794405616) | Enemy group on the upper road, then rider movement toward it, a targeting ring and allied-unit markers, followed by convergence. | [Clip](alternates/steam-threat-response.mp4) |

No local Steam or Thronefall installation was found. Steam source clips were reproduced from the listing's public DASH manifests at 1280×720. Each uses `dash_h264/init-stream1.m4s` plus consecutive `chunk-stream1-NNNNN.m4s` fragments relative to the manifest directory. For Launch Trailer use fragments 5–9 and seek 4.04 s in the assembled file. For 1.0 Trailer use fragments 6–16 and seek 26.00 s. Export the listed interval with H.264 at the original framing and without the trailer soundtrack.

## Reproduce the YouTube excerpts

The capture used yt-dlp 2026.11.23, yt-dlp-ejs 0.8.0, Node and FFmpeg 9.0. Fetch the opening windows from the canonical pages, then trim the single intervals. Both temporary source files start at source 00:00. The website may select a different format for later requests.

```sh
scratch=/private/tmp/parapet-reference
mkdir -p "$scratch"
yt-dlp --no-playlist --js-runtimes node --download-sections '*00:00:00-00:03:00' \
  --force-keyframes-at-cuts -f '299+140' -o "$scratch/nordfels-opening.%(ext)s" \
  'https://www.youtube.com/watch?v=VVkJpOCJ34Y'
yt-dlp --no-playlist --js-runtimes node --download-sections '*00:00:00-00:00:50' \
  --force-keyframes-at-cuts -f '299+140' -o "$scratch/vod-opening-hd.%(ext)s" \
  'https://www.youtube.com/watch?v=wWevBBYkECE'

trim() {
  ffmpeg -ss "$2" -i "$scratch/$1" -t "$3" -an -map_metadata -1 \
    -c:v libx264 -preset veryfast -crf 19 -pix_fmt yuv420p -movflags +faststart "$scratch/$4"
}
trim nordfels-opening.mp4 10.5 4 placement.mp4
trim nordfels-opening.mp4 21.25 13.5 threat.mp4
trim vod-opening-hd.mp4 13.5 7.5 vod-placement.mp4
trim vod-opening-hd.mp4 27 17.5 vod-threat.mp4
```
