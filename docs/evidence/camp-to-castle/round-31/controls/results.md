# Portrait guard controls

Baseline `33760ff` (`index-CkafEllo.js)) and candidate `49ce4ba` (`index-BmpwiyR7.js`) used the same regular game entry and 390 × 844 touch viewport. The driver records visible bounds, text intersections and nine hit-test points per control. Each tested action was also tapped on the game screen. [Matched photos](blind/README.md)

## Immediate hire with zero gold

In the baseline, the soldier card overlapped the Guard tent and berth card by 210 × 20 CSS pixels. The disabled Hire dock overlapped the recruitment toast by 94 × 25 pixels. Guard grain intersected the construction receipt by 54 × 16 pixels.

In the candidate, the tent and construction receipt stayed readable after pitching. Hiring handed the view over to the soldier card, Guard grain and the one-gold recruitment toast. The construction receipt and automatic berth card closed, and the disabled Hire dock cleared. The remaining cards had no measured overlap. Tapping Guard grain immediately after the hire still issued the named order in both builds. The candidate screen showed “Marching to Grain cart” and then “Posted at Grain cart.” [Baseline opening](baseline-opening.json) · [Candidate opening](candidate-opening.json)

## Funded second hire

This route earned a dawn payout before pitching. After hiring the first guard, two gold remained and the candidate kept the enabled Hire button at the original position, a 179 × 44 pixel target. The toast sat eight pixels above it. All nine hit-test points landed on Hire, and a separate real tap reduced gold from two to one and raised the headcount from one to two. Both builds accepted that tap. The baseline still showed the intersecting berth, soldier and construction cards at the funded step. [Baseline funded hire](baseline-funded.json) · [Candidate funded hire](candidate-funded.json)

## First live warning

Both builds showed Track rails with 20 seconds left and kept the selected guard label and warning apart. The whole warning was within the viewport and all nine hit-test points landed on its button. Tapping ordered the guard to the grain. His label showed him marching and then posted at the cart. The dawn receipt read “Grain safe,” with all three sacks and two gold earned. [Baseline first watch](baseline-warning.json) · [Candidate first watch](candidate-warning.json)

## Reproduce

Serve each production build on loopback and run this from the controls directory with local Chrome, Python Playwright and Pillow.

```sh
for mode in opening funded warning; do
  python3 portrait.py capture "$BASELINE_URL" "$OUT/baseline/$mode" "$mode"
  python3 portrait.py capture "$CANDIDATE_URL" "$OUT/candidate/$mode" "$mode"
done
python3 portrait.py pair "$OUT/baseline" "$OUT/candidate" "$OUT/controls"
```
