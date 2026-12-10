# Extended withdrawal controls

Both builds started in clean Chrome sessions at the default 1280 × 720 view. Each run spent four gold on the Track yard fence, guard tent and one guard. Maud held the same rear post. The guard either took the grain-cart post or stayed at the rear. All orders completed before Watch 1. [Blind clips](blind/README.md) · [Comparison key](key.json)

| Build and post | Near dawn | 90% clock | First sunrise | Grain after sunrise |
| --- | ---: | ---: | ---: | ---: |
| Baseline, grain cart | 27.25 s | 31.65 s | 34.60 s | 3 |
| Candidate, grain cart | 27.25 s | 31.45 s | 34.45 s | 3 |
| Baseline and candidate, rear | 28.65 s | 33.45 s | 36.65 s | 2 |
| Candidate with reduced motion, grain cart | 26.40 s | 30.60 s | 33.70 s | 3 |

At ordinary zoom, the candidate shows the guard raising the lantern at about 22 seconds, the prowler recoiling and turning, then running down the track and through the opening. The guard’s map label returns at 30.45 seconds, four seconds later than the baseline. Both rear controls show the guard holding position with no lantern or guard sight marker. Their later receipts record one lost sack. The reduced-motion capture retains the light and visible path through the opening with a simpler pose. All five captures reached the expected result with zero page errors. [Baseline grain cart](baseline-posted-hud.json) · [Baseline rear](baseline-miss-hud.json) · [Candidate grain cart](candidate-posted-hud.json) · [Candidate rear](candidate-miss-hud.json) · [Reduced motion video](candidate-reduced.mp4) · [Reduced motion log](candidate-reduced-hud.json)

Each blind clip has 306 frames at 20 fps. The game remains at **On watch 1** with zero gold and no sunrise receipt at every captured frame, from watch seconds 19.00 through 34.25. The revised grain-cart watch had 3.00 seconds between the 90% clock and sunrise. Hold the live observation at 90% to leave the player time to see the withdrawal before asking what happened.

## Reproduce

Use the [Round 32 capture driver](../../round-32/controls/watch.py) with Chrome, Python Playwright and FFmpeg. Serve baseline `3fcad3a` (`index-BRoYv4VO.js`) and candidate `5fd0516` (`index-CUp9TJmd.js`) over loopback. Run `capture` with `--clip 19000 34300` for `posted` and `miss` on each build. Run candidate `posted` with `--reduced --clip 19000 32000` for the separate motion check. Use `blind` to generate fresh comparison labels. The driver samples the whole game viewport at 50 ms intervals and checks the receipt separately after the clip.
