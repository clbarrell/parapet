# Watch controls

The two builds ran from clean Chrome contexts at the ordinary 1280 × 720 view. Each run paid one gold for the Track yard, two for the guard tent and one for the hire. The same ground order kept Maud on guard at the rear. The paid guard either took the named grain-cart post or held on ground at the rear. Both orders completed before beginning Watch 1. No further orders were issued during the watch. [Blind clips](blind/README.md) · [Comparison key](key.json)

| Motion and post | Baseline first Near dawn / sunrise | Candidate first Near dawn / sunrise | Sunrise grain |
| --- | --- | --- | --- |
| Normal, grain cart | 26.40 s / 33.70 s | 27.20 s / 34.55 s | 3 in both |
| Normal, rear ground | 28.70 s / 36.70 s | 28.65 s / 36.65 s | 2 in both |
| Reduced, grain cart | | 26.50 s / 33.80 s | 3 |

In the candidate’s grain-post clip, the guard’s lantern appears near the cart around watch second 22. The red hood recoils, pivots, then runs back down the track as the light fades. The grain post and sight marker return around 26.4 seconds. The rear-post clip shows no guard sight marker or lantern response. The later receipt confirms guard credit in the posted scenario and one sack lost in the rear scenario. Both normal-motion matches are 260 frames at 20 fps, span watch seconds 19.00 through 31.95 and end on **On watch 1**. Each capture asserts that every encoded frame still has zero gold and an empty sunrise receipt, then checks the result after the clip. All five runs had zero page errors. [Baseline grain cart](baseline-posted-hud.json) · [Baseline rear](baseline-miss-hud.json) · [Candidate grain cart](candidate-posted-hud.json) · [Candidate rear](candidate-miss-hud.json) · [Candidate reduced motion](candidate-reduced-hud.json)

For a live observation after the action and before any sunrise result, hold the game when **Near dawn** first appears. The clock uses 76% for that stage. On the candidate’s successful normal-motion watch, that leaves about 7.35 seconds before the result. Ask what the player saw before releasing the clock.

## Reproduce

Use Chrome, Python Playwright and FFmpeg. Serve the production bundles at loopback URLs. The baseline entry is `index-BmpwiyR7.js` from `49ce4ba847b713c3ee6a970f8b02ede3ac3882eb`. The captured candidate entry is `index-BRoYv4VO.js`. `$OUT` should be a fresh output location.

```sh
python3 watch.py capture "$BASE_URL" "$OUT/base/posted" posted --clip 19000 32000
python3 watch.py capture "$BASE_URL" "$OUT/base/miss" miss --clip 19000 32000
python3 watch.py capture "$CANDIDATE_URL" "$OUT/candidate/posted" posted --clip 19000 32000
python3 watch.py capture "$CANDIDATE_URL" "$OUT/candidate/miss" miss --clip 19000 32000
python3 watch.py capture "$CANDIDATE_URL" "$OUT/candidate/reduced" posted --reduced
python3 watch.py blind "$OUT/base" "$OUT/candidate" "$OUT/review"
```

The capture driver steps Chrome’s virtual clock by 50 ms per normal-motion frame and uses 100 ms samples for the reduced-motion check. The footage keeps the whole game viewport without cuts within the recorded window. Timing observations are sampled browser readings.
