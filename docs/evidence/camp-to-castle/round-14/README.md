# Maud’s first order and the night watch

Round thirteen’s [fresh player](../round-13/player/critique.md) discovered how to post Maud after losing grain. Later they saw “Send Maud” while she already held the named span. The [blind critic](../round-13/critic.md) could see an open yard job but could not tell how to fill it. The owner reopened the review with Maud’s order first and direct yard staffing second. The game control revision is `ed9e206`. The [candidate](http://127.0.0.1:17543/) is `8010ea49b02a424070c5c75d980cd966a680040e`. It passed [72 tests](unit.txt) and the clean [production build](build.txt).

## First order and a covered span

Start from the ordinary tents. Observe what the player can do before selecting Maud and during their first watch. Compare a useful order, a held post, a post elsewhere and a missed opportunity. Preserve one actionable deadline and actual travel time. In the [control capture](before/held-span.jpg), the same screen showed “Holding track span” and “Track span · Send Maud · 23s left.” She [held the gate](before/held-result.jpg) without another order.

On the frozen candidate the [first night cue](checks/first-order.jpg) offered the grain order with 23 seconds left in this layout. The original select-and-right-click gesture was available at the same time. Selecting the cue sent Maud to the grain. She kept all three sacks.

In the [unfenced opening](checks/unfenced-order.jpg), selecting Maud and right-clicking the cart gave the same grain order. A primary click on open ground deselected her. At the paid Track gate, the [arrival tag](after/post-after-walk.jpg) updated without touching the controls, and the [next cue](after/held-span.jpg) confirmed her existing coverage. Reproduce the mouse and phone checks with `python3 input-check.py BUILD_URL NEW_DIRECTORY`.

## Work yard and treasury

Build the yard, raise the original tent into the timber hall, and inspect the yard with nobody selected. Fill an available job and compare the worker’s old assignment, forecast and dawn receipt. Compare the same receipt, fence inspection and payment at the same zoom on both builds.

The [empty second job](checks/job-offer.jpg) offered Bram while Nell worked the first. The forecast went from three gold to four. The [next dawn receipt](checks/two-wages.jpg) itemized two gold from camp, one from Nell and one from Bram. The player could also inspect the passive [Track rails name and priced construction action](checks/raise-fence.jpg) and open the preview.

The [phone treasury](checks/phone-treasury.jpg) opens from the resource bar. At 390 × 844 the whole panel fit horizontally and tapping the gold total dismissed it.

## Watch clock and transitions

Read the watch dial at two points in a night. After dawn, count the inputs needed to begin the next night, then repeat before a first-light encounter. Verify that building time remains player-controlled and that starting a watch never pays a second dawn.

The dial [advanced during the night](checks/night-advances.jpg) and disappeared at dawn. One click on [Begin night watch 2](checks/single-night-start.jpg) started the next watch. At [dawn seven](checks/prepare-daylight.jpg) one click opened first-light preparation and the next began the daylight encounter. Both clicks preserved the treasury balance. Dawn eight again offered a [single start for the night](checks/night-follows-first-light.jpg). Reproduce with `python3 watch-check.py BUILD_URL NEW_DIRECTORY`. [States, payments and dial readings](checks/states.json)

## Enclosure entrance

Compare the authored fence openings across different yards. Repeat the same game state, make a cosmetic change and change an actual entrance. Check that the warning, animated approach and result agree.

On the control, the night-two token climbed Meadow rails in both yards. At first light on watch eight, the lead character entered through the same side in both layouts. Repeating the run and repainting the tent gave identical results. The [route trace](before-entrances.json) includes both visible opening positions, the animated lead character’s crossing and the eight watch outcomes. Run `node entrances.mjs /path/to/checkout` from this evidence directory.

On the [candidate replay](entrances.json), the lead character passed through the center of the actual opening in each yard. Across eight watches per layout, neither recorded any contact with solid low rails. Add `--require-opening` to the command above to assert both results. At the same budget and roster on watch eight, moving a paid gate moved the [target and warning](layout.json) from Track to Back. The unchanged and cosmetic controls agreed. The [refuge and recovery replays](refuge.json) also passed on this revision, including the intentionally missed fallback and the damaged gate.

The [first-light crossing](checks/track-entrance.mp4) shows the group approach from outside the Track yard, pass between the two rail ends and continue inside. This is a stepped-clock browser capture at ten frames per simulated second. Repeat with `python3 passage.py BUILD_URL NEW_DIRECTORY /path/to/ffmpeg`.

The [control film](before/watch.webm) and [visible game text](before/actions.json) record a four-gold opening, the manual grain post, the following dawn, the [treasury](before/treasury.jpg), the [vacant second job](before/open-job.jpg) and the [rails action](before/fence-action.jpg). Run `python3 review-run.py BUILD_URL NEW_DIRECTORY` to repeat the same purchases and orders.

## Ordinary castle and breach

The default-entry [campaign replay](ordinary/ordinary.mp4) reached [Developed Castle at dawn fourteen](ordinary/developed-castle.jpg) after buying both cottages. The five people sheltered together on watch eighteen. The [treasury](ordinary/income-18.jpg) recorded two gold paid, a protected sack recovered and five expected at the following dawn. The [interactive dawn view](ordinary/settlement-after-breach.jpg) retained 21 gold, two grain and one reserve sack. [All purchases, orders and dawns](ordinary/actions.json)

To repeat, reconstruct the [round-twelve campaign driver](../round-12/README.md), apply `patch -o /tmp/campaign14.py /tmp/alder-five-campaign.py < night-transition.patch` in this directory, then run `python3 /tmp/campaign14.py BUILD_URL NEW_DIRECTORY`. The only driver change accounts for the single night-start click.

## Independent day-nine playtest

Use a clean session from the default entry with only “Grow Alder Bend and keep its people safe.” Observe the player’s choices through dawn nine. Record what they did, understood, missed, waited for and wanted to do next. Give a separate fresh critic only the matched anonymous comparison. The [player’s report](player/critique.md) and [corrected blind verdict](critic.md) are in.

The player saved for a cottage on the first watch, identified Rowan’s one-gold cottage work by dawn three and deliberately bought another home. They clicked the guard action on watch two, held all three grain, and redirected Maud at first light with 17 seconds to spare. Before watch nine they used **Put Bram to work** at the work yard. The ninth dawn paid six gold, left eight in hand and reported damage to the Back span. They would play on to repair it. They remembered no watch spent solely waiting for a purchase.

The first guard cue and job assignment each worked in the fresh session. The [critic](critic.md) preferred the candidate for both. The player could identify the order deadline, but could not judge the distance to dawn. The critic saw the hand move but could not find a dawn endpoint. The next playable change is confined to making the watch’s passage toward dawn legible. The player also found lookout coverage and some upgrade locations unclear. The art and final human review boundaries remain open.
