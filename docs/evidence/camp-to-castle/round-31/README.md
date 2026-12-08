# A clear handoff from tent to guard

At `49ce4ba847b713c3ee6a970f8b02ede3ac3882eb` the local production entry is `index-BmpwiyR7.js`. All 90 tests and the production build passed. [Play](http://127.0.0.1:17643/)

| Player question | What happened in the running game |
| --- | --- |
| Where is Hire guard? | Pitch and Hire use the same lower-left control position. The first tap buys one guard. With another coin and an empty berth, the button stays there, below the purchase receipt. When the last coin is spent, the tent yields to the selected guard and his grain order. [Opening hire](controls/blind/B/opening/02-immediate-hire.jpg) · [Funded follow-up](controls/blind/B/funded/03-funded-second-hire-option.jpg) |
| Whom am I sending? | The named soldier and the Garrison report his march and arrival at the grain cart. The portrait player's ordinary touch inputs and the separate matched controls exercise the selection. [Daytime post](controls/blind/B/opening/04-daytime-guard-posted.jpg) |
| Can I still get there? | With Maud and the guard at the rear, the threatened rails give the selected guard a single countdown. Sending him in the last displayed second saved three sacks and credited the guard. Leaving him at the rear cost one sack. [Send](deadline/send/run.json) · [Hold](deadline/hold/run.json) |
| When is time running? | The night meter is hidden while building. It appears at Nightfall, advances through Midwatch and Near dawn, and disappears at sunrise. First light is marked briefly before the compact day display returns. The first-light army attack has no night meter. [Six game states](clock/night-to-dawn.webp) · [HUD readings](clock/stages.json) · [Daylight siege](clock/first-light-siege.json) |
| Does the castle campaign still work? | A missed day-seven defense cost two sacks. Repairing the gate and reposting held day eight. The ordinary branch paid its way to a developed castle and held day sixteen with 50 defenders against 100 attackers. [Recovery](campaign/recovery/trajectory.json) · [Castle](campaign/castle/trajectory.json) |

The comparison uses matched 390 × 844 Chrome sessions with native touch input. The blind critic preferred the new arrangement for recruiting and selecting a guard. Their remaining distinction concerned identifying one of two hires standing close together. [Blind verdict](critic.md)

The fresh portrait player completed the ordinary opening without help. They verified Maud's rear post at dawn, kept all three sacks and received explicit credit for the guard. They would play on. The actual interception was harder to see than its sunrise result. This slice is held for owner review. [Played critique and recording](player/critique.md) · [Portrait measurements](controls/results.md)

## Reproduce the checks

Build the pinned revision with `npm run build` and serve `dist` over loopback. From this directory, use Python Playwright, Chrome, Pillow and fresh output directories.

```sh
python3 clock.py "$GAME_URL" "$OUT/clock"
python3 ../round-29/controls.py capture "$GAME_URL" "$OUT/first-light" daylight
python3 ../round-29/deadline.py "$GAME_URL" "$OUT/send" send
python3 ../round-29/deadline.py "$GAME_URL" "$OUT/hold" hold
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/castle" castle
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/recovery" recovery
```

The independent player starts at the tents in the [game recorder](../record-newcomer.py) with `--touch portrait --agent-port`. The [portrait driver](controls/portrait.py) reproduces the paid openings for the matched comparison.
