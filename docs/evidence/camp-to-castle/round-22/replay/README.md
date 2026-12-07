# Daylight campaign browser replay

Verified on gameplay build `5910406d83b3a69ec5efa5b7a94276dc3eb0f07d` from a fresh Alder Bend game. Both branches staffed two work-yard jobs, built the wide palisade and Stores, and paid for the Track gate, Guardroom, and four guards by Dawn 6. The first battle began on Day 7. [Opening tents](posted/initial-tents.jpg) · [Posted route](posted/actions.json) · [Wrong-span route](away/actions.json)

## Consecutive assaults

| Day | Garrison | Attackers | Engines | Gold before → after |
| --- | ---: | ---: | ---: | ---: |
| 7 | 4 | 8 | 0 | 1 → 10 |
| 8 | 8 | 14 | 0 | 1 → 12 |
| 9 | 14 | 24 | 0 | 2 → 15 |
| 10 | 24 | 40 | 1 | 0 → 16 |
| 11 | 44 | 64 | 2 | 2 → 22 |
| 12 | 50 | 100 | 3 | 17 → 43 |

The garrison held every assault. Battle payouts funded the Barracks, Archery Range, Stable, and enlistment. All 50 soldiers and three residents survived Day 12. [Day 8 deployment](posted/day-8-live.jpg) · [Day 12 in combat](posted/day-12-contact.jpg) · [Surviving garrison](posted/day-12-survivors.jpg)

## Developed Castle

A continuation spent 32 gold from its Day 12 treasury of 43 on a mason’s yard, repairs, a stone gatehouse and curtain, and a fitted Shell keep on the raised shelf. The settlement reached Developed Castle before preparing Day 13. The same 50 defenders held against 100 attackers and three engines, earned 26 gold, and received the Day 14 preparation prompt. [Developed Castle](castle/developed-castle.jpg) · [Day 13 in combat](castle/day-13-contact.jpg) · [Day 13 result](castle/day-13-result.jpg) · [Continuation log](castle/actions.json)

## Wrong-span control and recovery

Both Day 7 battles began with four guards, one gold, three grain, and zero reserve. Four guards posted at Track stopped all eight attackers and earned nine gold. Posting the guards at Back let the same attacking force breach Track and take two sacks. The six-gold payout included two gold for daytime supply work. Day 8 repeated the eight-soldier assault. The player paid one gold to repair the timber gate and posted four guards at Track. The repaired yard held and earned seven gold. [Track defense](posted/day-7-result.jpg) · [Back posting](away/watch-7-away-roster.jpg) · [Breach and receipt](away/day-7-treasury.jpg) · [Paid repair](away/repair-day-8-timber-gate.jpg) · [Recovery](away/day-8-result.jpg)

## Preparation and daylight

Entering preparation preserved the settlement stage, residents, grain, reserves, garrison, and gold. Waiting 40 simulated seconds on each of the first two preparation screens changed neither the treasury nor the forecast. Each settled battle paid exactly the amount shown on its receipt. The active night showed the night-to-dawn meter. The active siege removed it and rendered a brighter field, with mean image luminance rising from 52.13 to 118.72 on the posted route. [First active night](posted/first-night.jpg) · [Day 7 first light](posted/day-7-live.jpg) · [Day 7 treasury](posted/day-7-treasury.jpg)

## Reproduction

Serve the pinned production build and run from the round directory with Python Playwright, system Chrome, and Pillow. Use fresh output directories. The browser clock advances simulated time between visible inputs.

```sh
python3 replay.py "$URL" "$OUT/posted" posted
python3 replay.py "$URL" "$OUT/away" away
python3 replay.py "$URL" "$OUT/castle" castle
```
