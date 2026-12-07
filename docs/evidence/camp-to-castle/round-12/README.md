# The first household

Round twelve starts from game revision `6374c83` and the progression goal recorded in `d516d12`. The control opens at the two tents with two gold. The candidate will open on the same bend with four. The builder owns the game changes. A fresh player and a separate benchmark critic will review the frozen build.

## Opening and comparison

Test a cottage as the first purchase, and a work yard plus low fence as the alternative. Follow the empty bed, arrival, resident’s work, income and next purchase. Make a second paid cottage available in ordinary play. Check the balance after assigning a productive resident to guard and again at dawn. Carry the revised income and new household into the wider campaign replay.

For the matched household comparison, start the first watch without spending in either build. In the second preparation, buy the same cottage on the same site, face it toward the fire and keep the ordinary camera. Capture arrival at the second dawn, selection of the new resident in the third preparation and inspection of the gold HUD. Keep starting gold and the resulting balances visible as part of the change. The blind critic receives labeled frames or clips with the source key withheld.

In the [previous build recording](before/ordinary.webm), the cottage took the purse from four gold to zero and opened a fourth bed. Rowan arrived at the second dawn. Selecting Rowan showed “Villager” and “Guard grain.” Opening the gold account showed the previous payment of two gold for camp work. [Captured actions and visible text](before/actions.json) · [Selected Rowan](before/resident.jpg) · [Gold account](before/earnings.jpg)

Reproduce from the repository root with Python Playwright, Chrome and a fresh output directory.

```sh
python3 docs/evidence/camp-to-castle/round-12/household.py http://127.0.0.1:17513/ /tmp/alder-household-before
```

## Independent session

Give the fresh player the ordinary entry and “Grow Alder Bend and keep its people safe.” Record the unassisted session through day nine. At each dawn, preserve what the player noticed, wanted next and chose to do. Use their account and the input log to distinguish deliberate saving from watches spent waiting. Take the first three dawns as observed, including any missed arrival or unclear job. After play, record why they would continue or stop. Housing interest must come from the player.

## Frozen build

[Play the four-gold opening](http://127.0.0.1:17523/). Revision `8125a80b0d1f60e0c61ce9f7180e45ff84388913` passed [64 tests](unit.txt) and the [production build](build.txt). The served build’s 30 source and build-input files matched the Git revision byte for byte. Rowan and Tess each have a paid bed and cottage work. The gold HUD shows next dawn’s expected payment and the contribution from each job.

| Opening on the frozen build | Dawn one | Dawn two | Dawn three |
| --- | --- | --- | --- |
| Cottage first, then save for a second home | Rowan arrives, two gold in hand | Rowan’s work brings the balance to five. Spend four on a second cottage. | Tess arrives. Four gold in hand and four expected next dawn. |
| Work yard and one-gold Track fence | Nell earns one of the three gold paid. Four in hand buys the first cottage. | Rowan arrives. Three gold in hand. | Nell and Rowan each earn one gold. The balance reaches seven. |

The builder captured the [two dawn accounts](controls/verify.log), [working yard](controls/yard-work-assigned.jpg), [second household](controls/cottage-tess-arrives.jpg), [guard reassignment](controls/cottage-rowan-guard.jpg) and [phone opening](controls/phone-opening.jpg). These checks stepped the simulation clock and used visible controls. The build assets matched the served bundle. To repeat them, run `python3 docs/evidence/camp-to-castle/round-12/controls/verify.py /path/to/dist /tmp/alder-dawn-controls` with a new output directory. The independent session uses the ordinary game clock.

Two more replays used the ordinary clock. The [housing-first run](routes/housing/actions.json) added a work yard after Rowan arrived. By dawn three it had two working households, five occupied beds, four gold in hand and five expected next dawn. The [yard-first run](routes/yard/actions.json) spent both remaining coins on the wide fence, earned three gold at each of the first two dawns and put Rowan in the first cottage by dawn three. Reproduce with [openings.py](openings.py), passing the build URL, a fresh output directory and either `housing` or `yard`.

The [matched candidate run](after/ordinary.webm) bought the cottage on the same site as the control, welcomed Rowan at the second dawn and selected Rowan in the third preparation. The [resident view](after/resident.jpg) names cottage work and its payment. The [gold account](after/earnings.jpg) separates the two gold just paid from the three expected next dawn. The [input record](after/actions.json) preserves the two-gold difference in starting treasuries.

To reproduce the two blind clips, run the following command in this round’s directory. The arrival cuts begin 1.5 seconds before the first clearly readable second-dawn frame. The earnings cuts capture the account opening at ordinary zoom. Three stills preserve each inspection at full resolution.

```sh
python3 match.py /path/to/ffmpeg before after /tmp/alder-household-review --arrival-start 56.5 86.25 --earnings-start 58.05 95.25
```

The [blind critic](critic.md) chose A, the candidate, for its named job, next payment and comparable prices. The [fresh player](player/critique.md) played from the tents through dawn nine. Rowan arrived at dawn two and the player identified the cottage job and its one-gold contribution. At dawn three they chose another paid bed for its future income. Tess arrived at dawn four.

The [dawn notes](player/dawns.md) capture the first desired investment, the work yard for recurring gold. The next desired defense came from seeing a grain sack lost on the meadow side. The player bought a mason’s yard hoping to reinforce that fence, then spent watch seven waiting. At dawn nine the settlement held 20 gold and the player still could not find how to raise the existing fence. The first-light encounter was their favorite moment. They wanted a reason to move Maud on the following watch.

## Castle and loss replays with both households

The [uncut ordinary replay](ordinary/ordinary.mp4) and its [input record](ordinary/actions.json) follow both households. The player bought the second cottage, carried five people to [Developed Castle](ordinary/developed-castle.jpg) and evacuated them during the eighteenth watch. The [dawn account](ordinary/income-18.jpg) names all five. Two exposed sacks were taken and one protected sack was restored. The player entered preparation for watch nineteen with 23 gold, two grain, one reserve sack and five occupied beds.

The [evacuation frame](ordinary/evacuation.jpg) also records a forecast discrepancy. Sending the villagers to the refuge dropped projected income to two gold during the watch. Their return to civilian work at settlement paid five. The early watch-post tradeoff has its own evidence. The later evacuation estimate needs a correction.

The [deterministic refuge replays](refuge-results.json) exercised both stone refuges with the larger household. At first light on watch 23, four civilians reached safety and a protected sack was used. Replaying with no fallback left all four resting and reduced the next payment from five gold to two. The following payment recovered to five. In a separate forced-gate encounter, Tess spotted the prowler and one gold repaired the same gate. These replays record a recoverable loss. The campaign defeat check is still open.

To reproduce from the repository root, use a clean build of the frozen revision and a fresh output directory.

```sh
patch -o /tmp/alder-five-campaign.py docs/evidence/camp-to-castle/round-09/campaign.py < docs/evidence/camp-to-castle/round-12/campaign.patch
python3 /tmp/alder-five-campaign.py http://127.0.0.1:17523/ /tmp/alder-five-watches
patch -o /tmp/alder-five-refuge.mjs docs/evidence/camp-to-castle/round-07/refuge-branches.mjs < docs/evidence/camp-to-castle/round-12/refuge-branches.patch
node /tmp/alder-five-refuge.mjs /path/to/parapet
```
