# Guard tent handover and daytime grain post

The baseline was `6c4b2cd` (`index-Cel2qrRk.js`). The follow-up was `33760ff` (`index-CkafEllo.js`). All 12 runs opened the ordinary game in Chrome. The paired photos use the same viewport and contain no build labels. [Matched photos](blind/README.md)

## First touch after pitching

Each phone run paid one gold for the Track fence and two for the Guard tent. A tap on Pitch guard tent was followed by a tap on Hire guard at the exact same screen coordinate. Chromium reported click details 1 and 2 in both builds. The first Hire tap took place 80 to 263 ms after the Pitch tap across the four runs.

| Viewport and point | Baseline after the first Hire tap | Follow-up after the first Hire tap |
| --- | --- | --- |
| Landscape, 844 × 390 at (89, 298) | One gold, zero guards | Zero gold, one guard |
| Portrait, 390 × 844 at (89, 752) | One gold, zero guards | Zero gold, one guard |

A separated tap recruited in the baseline. In the follow-up portrait result, the disabled Hire control partially overlays the recruit toast, and Guard grain covers the right part of the construction receipt. The gold and guard counts remain visible. [Baseline landscape](baseline-touch.json) · [Follow-up landscape](candidate-touch.json) · [Baseline portrait](baseline-portrait.json) · [Follow-up portrait](candidate-portrait.json)

## Desktop mouse and keyboard hiring

Each desktop hire run earned an extra dawn payout and had three gold left after pitching, enough to fill both berths. A real mouse double-click sent click details 1 and 2 to Hire guard and bought one guard in both builds. A separate click bought the second guard.

Pitching with Enter focused Hire guard in both builds. Pressing Enter paid for one guard. After 350 ms of game time, a repeated keydown while Enter was still held bought a second guard in the baseline. The follow-up kept one guard and two gold until Enter was released and pressed separately. [Baseline mouse](baseline-mouse.json) · [Follow-up mouse](candidate-mouse.json) · [Baseline keyboard](baseline-keyboard.json) · [Follow-up keyboard](candidate-keyboard.json)

## Daytime grain order

One guard and Maud started at different posts. With the guard selected, the baseline offered no map button for grain. A right-click on cart-side ground gave the order “1 soldier ordered to ground” and the guard’s label stayed “Posted at Yard ground.”

The follow-up offered Guard grain while the guard was selected in daytime. Clicking it and pressing C in separate runs gave “1 soldier ordered to guard the grain.” The guard’s label changed from “Marching to Grain cart” to “Posted at Grain cart.” Both builds completed the night with three sacks and a two-gold dawn receipt crediting the guard. The player issued no order during the watch. Maud remained at the rear. [Baseline manual order](baseline-grain.json) · [Follow-up button](candidate-grain.json) · [Follow-up C](candidate-grain-keyboard.json)

## Reproduce

Serve each production build on loopback. Run from this round’s directory with local Chrome, Python Playwright and Pillow.

```sh
for mode in touch portrait mouse keyboard grain grain-keyboard; do
  python3 controls.py capture "$BASELINE_URL" "$OUT/baseline/$mode" "$mode"
  python3 controls.py capture "$CANDIDATE_URL" "$OUT/candidate/$mode" "$mode"
done
python3 controls.py pair "$OUT/baseline" "$OUT/candidate" "$OUT/controls"
```
