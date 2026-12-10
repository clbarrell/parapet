# Gold prices on the project portraits

The first [player](../round-34/player/critique.md) wanted to know how a low fence protected the grain. The first [reviewer](../round-34/critic.md) could compare costs more quickly in the previous text list. On `4a75d0a0ab77352962b897555054381f7b288735` every unbuilt project has a price on its portrait. The fence shows both layout prices, and its tooltip explains that the rails delay a prowler who tries to climb them. This gives the guard more time and leaves the track open.

## Choosing and spending

The final build is `index-DxdGpMA2.js`. The 21 tiles use one 86,706-byte WebP made from the game's building models. On both desktop and portrait the control replay compared prices, a shortfall, a missing prerequisite and a completed hall. Canceling preserved 4 gold and confirmation spent exactly 2. On a phone, tapping opens details and the button inside those details begins placement or an upgrade. A fresh portrait player used all four gold for a Track fence, guard tent and guard, then held all three sacks through dawn. The player and critic both saw a benefit to the visible prices. Both reports went back to the builder, including the player's request for names and prices on the two fence outlines and their report of overlapping placement controls on a narrow screen. [Played critique](player/critique.md) · [Final control results](controls/results.md) · [Fresh blind comparison](critic.md)

## Construction between encounters

Opening the catalogue and starting the first watch hid the catalogue, tooltip and hammer. The shortcut stayed inactive. The hammer returned at dawn. The same three elements were available at first light and disappeared as the eight attackers started the Day 7 siege. [First watch and dawn](controls/B-portrait.json) · [First light and siege](controls/B-first-light/phases.json)

## Campaign and reproduction

All 92 tests and the production build passed. Independent ordinary runs held the Developed Castle on Day 16 with 50 defenders against 100 attackers, and recovered from a two-sack loss with a paid repair and a Day 8 hold. The first recovery run wrote its passing results and then hung while closing Chrome. A second recovery run on the published preview exited normally with an identical action and treasury log. [Castle replay](campaign/castle/trajectory.json) · [Recovery replay](campaign/recovery/trajectory.json) · [Published preview check](campaign/recovery/published-preview.json)

Serve `dist` after building this revision. The commands below assume port 17689 and use Python with Playwright and Chrome installed. Pick empty output directories. The controls use visible game actions and instrument the clock on the long replay.

```sh
npm test
npm run build
python3 -B docs/evidence/camp-to-castle/round-34/controls/hammer.py --port 17689 --alias B --output /tmp/parapet-priced-controls --first-light
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:17689/ /tmp/parapet-priced-castle castle
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:17689/ /tmp/parapet-priced-recovery recovery
```
