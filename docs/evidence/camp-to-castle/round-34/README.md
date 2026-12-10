# Choosing what to build

On game `66a6bc8c7942b641c42fac5b0f97236809a90e3f`, the hammer opens 21 square project portraits rendered from the same art as the settlement. Desktop players inspect by hovering or focusing and choose an available project with a click or Enter. Touch players tap to inspect, then choose the placement or upgrade action. Project details come from the same prices, effects and requirements used to build. The opening starts with 4 gold, three residents, two tents and the full grain cart.

## Controls and encounters

The comparison uses the previous game `99c7024` and candidate bundle `index-D6JR-xfO.js`. The matched captures cover 1280×720 desktop, 390×844 portrait and 844×390 landscape. Confirming a rough hall changes the treasury from 4 to 2. The hall then shows as built, timber hall unlocks, and the cottage quote gives the missing 2 gold. Declining the purchase leaves 4 gold. [Matched views](controls/blind/README.md) · [Desktop observations](controls/A-desktop.json) · [Blind verdict](critic.md)

During the first night and the first-light army encounter, starting with the menu open immediately hides the hammer, the catalogue and the tooltip. Pressing B while the encounter runs leaves them hidden. Construction opens again at dawn and during first-light preparations. [Night and dawn](controls/A-desktop.json) · [First-light preparation and active siege](controls/A-first-light/phases.json)

## Campaign replays

All 92 unit tests and the production build passed. From ordinary opening camps, one campaign developed a castle on Day 16 and held against 100 attackers with 50 defenders. The other lost two sacks on Day 7, paid 1 gold to repair the damage and held Day 8 with two guards. Both browsers loaded all four model files and recorded zero page errors. [Castle treasury and actions](campaign/castle/trajectory.json) · [Recovery treasury and actions](campaign/recovery/trajectory.json)

The [fresh player](player/critique.md) recognized the costs and chose a cottage, then named a work yard for dawn. They wanted to know how the low fence protected the grain. The [blind reviewer](critic.md) found it faster to compare costs on the previous text catalogue. Both observations went to the builder for a price printed on the picture and a clearer fence tooltip.

Serve the production build at `127.0.0.1:17687`, then run these commands from the repository root using Python with Playwright and Chrome installed. Choose fresh output folders.

```sh
npm test
npm run build
python3 -B docs/evidence/camp-to-castle/round-34/controls/hammer.py --port 17687 --alias A --first-light --output /tmp/parapet-menu-replay
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:17687/ /tmp/parapet-castle-replay castle
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:17687/ /tmp/parapet-recovery-replay recovery
```
