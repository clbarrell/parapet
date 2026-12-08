# Paid guard controls

Original comparison of baseline `ae18a99` (`index-CArnZdGW.js`) with candidate `6c4b2cd` (`index-Cel2qrRk.js`). Each run opened the regular game in Chrome. Desktop runs used the same 1280 × 720 camera and normal motion. The player spent four gold on the Track fence, Guard tent and one guard, then posted Maud at the rear and selected the guard by clicking his figure. Each watch was a fresh game. [Matched view](blind/README.md)

## Stationary desktop hire

| Observation | Baseline | Candidate |
| --- | --- | --- |
| Immediately after pitching | Click the tent to see Hire guard | Hire guard is already available |
| Hire box with receipt, in CSS pixels | 365, 251, 179.31 × 36 | 12, 606, 179.31 × 44 |
| Hire box after receipt clears | 469, 223, 179.31 × 36 | 12, 606, 179.31 × 44 |
| Real click at the same position where the button first appeared | Hit the canvas. One gold and zero guards | Hit Hire guard. Zero gold and one guard |

The baseline run reopened the tent and hired at the new button position to keep the watch setup matched. The candidate spent the last gold in the initial attempt. [Baseline click log](baseline-click.json) · [Candidate click log](candidate-click.json)

## Touch hire on the original candidate

Landscape and portrait both opened the docked Hire action during the tent receipt. The original candidate ignored the first quick touch even though the button was its hit target. Chromium treated it as the second click in the same gesture sequence as Pitch. A fresh tap 650 ms later hired the guard and spent one gold.

| Viewport | Pitch and Hire click positions | First Hire click | Fresh Hire tap |
| --- | --- | --- | --- |
| 844 × 390 | (89, 298) and (102, 298) | Native click detail 2. One gold and zero guards | Native click detail 1. Zero gold and one guard |
| 390 × 844 | (89, 752) and (102, 752) | Native click detail 2. One gold and zero guards | Native click detail 1. Zero gold and one guard |

Both baseline touch runs required a tap on the tent to reveal Hire, then recruited at the first Hire tap with click detail 1. [Baseline landscape](baseline-touch.json) · [Candidate landscape](candidate-touch.json) · [Baseline portrait](baseline-portrait.json) · [Candidate portrait](candidate-portrait.json)

## Selected guard and live warning

The candidate labels the clicked figure “Hired guard · 1 soldier.” Selecting Maud shows her own name and “On guard.” With only the guard selected, one actionable Track warning identifies the selected guard and shows F. Its countdown drops from 21 to 20 seconds across the two captures.

Click and F both produce “1 soldier ordered to guard the grain.” The guard’s map label and company roster show “Marching to Grain cart,” then the map label says “Posted at Grain cart.” The warning changes from a button to the “Guard ordered” status. At dawn all three sacks remain, the camp earns two gold, and the receipt says “Guard drove off the prowler.” Clicking Maud’s original rear location still selects her.

The baseline presents a warning for Maud even with the guard selected. A click sends Maud to the grain, leaves the guard “In the yard,” and yields “Grain safe.” F sends the guard and yields his credited receipt. [Baseline click log](baseline-click.json) · [Candidate click log](candidate-click.json) · [Baseline F log](baseline-keyboard.json) · [Candidate F log](candidate-keyboard.json)

## Night clock and daylight siege

The baseline shows its Night-to-dawn meter at 0% while building and 100% after dawn settles. The candidate shows its short Watch 1 heading during building, then a moon, Nightfall and the live meter after starting. Midwatch and Near dawn are visible while the watch runs. At dawn a short First light state with the sunrise icon accompanies the receipt. The meter stays hidden, and the icon and First light state clear by the settled daylight sample.

The first daylight siege keeps the forecast of eight attackers on Meadow and shows Contact in 11s, then 10s as the attackers approach. F posts the one guard at Meadow in both versions. Neither daylight run showed the night meter during preparation or active siege. [Baseline siege log](baseline-daylight.json) · [Candidate siege log](candidate-daylight.json)

## Reproduce

Serve each pinned production build on loopback and give each capture a fresh output directory. The script uses local Chrome, Python Playwright and Pillow.

```sh
for mode in click keyboard touch portrait daylight; do
  python3 controls.py capture "$BASELINE_URL" "$OUT/baseline/$mode" "$mode"
  python3 controls.py capture "$CANDIDATE_URL" "$OUT/candidate/$mode" "$mode"
done
python3 controls.py pair "$OUT/baseline" "$OUT/candidate" "$OUT/controls"
```
