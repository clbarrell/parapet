# Point a new building toward its entrance

The owner asked for the first placement click to fix a building's footprint, movement of the pointer to rotate its translucent model, and a second click on the map to confirm. The work starts from campaign revision `9dcaefd`. The prior round recorded two dawns spent looking for a construction cue. Its independent critic also found that the small finished Mason’s yard was hard to see behind the hall. [Played report](../round-09/player/critique.md) · [Blind benchmark](../round-09/critic.md)

In the earlier build, selecting the affordable Work yard sign and the indicated plot showed the ghost. Moving the pointer to the left, right and toward the camp left it facing in the same direction. Using Confirm then spent two gold. [Previous recording](before/placement.webm) · [Input sequence](before/actions.json)

The matched input replay uses the ordinary opening at 1280 × 720 and the same two-gold work yard. Its recorded cursor follows the actual pointer coordinates without intercepting input. Compare entrance direction, fixed position, purchase and resulting funds. Check cancellation, blocked facings, a second site and an orbit separately. The player receives only an in-game goal in a new Chrome session.

## Frozen placement build

[Play the ordinary opening](http://127.0.0.1:17503/). Game revision `85f454ea6e024174b45075d80f77dd926eb0331d` was rebuilt with the lockfile in a clean archive. Its assets matched the builder’s production bundle byte for byte. All [62 tests](unit.txt) passed. [Build output](build.txt)

Click a construction stake, aim the translucent building and click the map to pay. An arrow marks the entrance. The price and optional controls sit at the bottom edge. Change site opens other footprints and free ground. An invalid heading or location keeps the purchase open and leaves the treasury intact. Existing tent and masonry conversions retain the site’s facing. [Left-facing preview](after/face-left.jpg) · [Right-facing preview](after/face-right.jpg) · [Placed facing camp](after/purchased.jpg) · [Gesture recording](after/placement.webm)

At the same work-yard footprint Nell reached the matching doorway at 0°, 45°, 90°, 180° and 270°, earning one gold in each dawn account. A site at (−13, −6) failed at 0° because of the future fence line and stairs. Turning the ghost on that spot to 90° allowed a single two-gold purchase. [Five door locations and blocked control](doors.json)

The desktop check rejected the river footprint and cancelled without a charge, kept the ghost through a left-drag camera orbit and built it with one map click. On a 390 × 844 touch viewport a tap showed the ghost, the player could turn it in 15° steps, and a directional tap built it. The keyboard check used the brackets to turn the same ghost and Enter to buy. [Inputs and balances](controls/results.json) · [After the camera turn](controls/mouse-after-orbit.jpg) · [Touch facing](controls/touch-turned.jpg)

The raised refuge shelf uses the same gesture. In the builder’s stepped-clock input replay, one heading hit a wall and remained free. A valid turn put the approach stair on the selected side of the fixed rock. The resulting five-gold Shell keep kept that heading and sheltered residents. [Rejected angle](refuge/raised-blocked-facing.jpg) · [Turned preview](refuge/raised-turned-preview.jpg) · [Paid stone conversion](refuge/committed-shell.jpg) · [Shelter in use](refuge/rotated-refuge-in-use.jpg) · [Replay](refuge/check.py) · [Account](refuge/result.txt)

## Reproduce

Serve the frozen production bundle and pass its URL and a new output directory to each browser check. The model check takes the path of the corresponding checkout with its locked dependencies installed.

```sh
node docs/evidence/camp-to-castle/round-10/doors.mjs /path/to/parapet
python3 docs/evidence/camp-to-castle/round-10/placement.py http://127.0.0.1:17503/ /tmp/placement-angle
python3 docs/evidence/camp-to-castle/round-10/inputs.py http://127.0.0.1:17503/ /tmp/placement-inputs
```

## Unaided play and benchmark

The player found the yard stake by hovering, watched the actual steps swing toward the fire and bought the yard facing it. Clicking the yard later showed that Nell was working. At dawn the account paid her extra gold. Nell’s selected text still said “Trail out of sight” after the order, which made the player try her steps again. They would play another watch. [Played critique](player/critique.md) · [Input and receipt](player/events.jsonl)

The blind critic chose the candidate for the facing gesture against the preceding build and the two-gold purchase against Nordfels. The ground arrow and fixed footprint communicated direction. The on-site receipt and resource change distinguished the paid building. The exact payment input was ambiguous in the benchmark video. The player log shows the map click spent the gold. The critic reviewed timestamped full-size frames across each clip. [Two blind verdicts](critic.md)

The builder received both critiques. The next interaction issue is a clearer immediate work assignment. This focused placement review leaves the broader gate and perimeter art decision, outstanding campaign rows, human pilot and owner sign-off open. [Campaign ledger](../../../Alder-Bend-progress.md)

## Ordinary campaign regression

The frozen game also completed eighteen uninterrupted watches through the ordinary map. The wide yard, Track entrance, four residents, working yard and paid Shell keep carried through to Developed Castle before watch sixteen. On watch eighteen the residents sheltered together, two sacks were taken and one protected sack returned. Watch nineteen started with fourteen gold, two grain and one reserve. The run produced no page errors. [Uncut campaign](ordinary/ordinary.webm) · [Actions and accounts](ordinary/actions.json) · [Castle](ordinary/developed-castle.jpg) · [Dawn eighteen](ordinary/income-18.jpg)

To repeat the run, apply the [two-line input update](campaign.patch) to the previous round’s driver. It reopens the location selector before picking the same footprint. From the repository root:

```sh
patch -o /tmp/alder-facing-campaign.py docs/evidence/camp-to-castle/round-09/campaign.py < docs/evidence/camp-to-castle/round-10/campaign.patch
python3 /tmp/alder-facing-campaign.py http://127.0.0.1:17503/ /tmp/alder-facing-watch-18
```
