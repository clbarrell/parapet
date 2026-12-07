# The timber hall and the meadow fence

The starting build is `8125a80`. A [fresh player](../round-12/player/critique.md) bought the second cottage for its worker, reached a timber hall, and still could not strengthen the meadow fence at dawn nine with 20 gold. In that player’s favorite encounter Maud defended the camp from the same post again. The [blind reviewer](../round-12/critic.md) preferred the existing job and income explanation. Both reports informed the builder handoff.

## Timber investment

Test a second work crew at the existing yard once the timber hall stands. Follow two named workers to their jobs, inspect the forecast, send one away and reconcile the next dawn. Check a resident moving between jobs and a civilian sheltering during a breach. Click the hall, yard and existing fence at ordinary zoom to see whether an eligible, priced fence upgrade can be found and committed on its original line. Keep the earlier cottage choices and the manual watch.

The fresh player gets the ordinary game and “Grow Alder Bend and keep its people safe.” Preserve what they choose to spend, how they find a better defense and whether they have a reason to move Maud. The separate blind comparison uses the same timber settlement and the same building inspections on the previous and candidate revisions. The paired gate check changes the chosen span and whether Maud receives an order on the following watch.

## Before the change

The [control recording](before/timber.webm) starts with four gold, buys the yard and Track fence, then improves the main tent twice. In the third preparation there are three gold in hand. Inspecting the [timber hall](before/inside-hall.jpg) gives only its name. The [work yard](before/inside-yard.jpg) shows Nell working for one gold. Inspecting the [meadow span](before/meadow-span.jpg) reveals Raise fence. Its two-gold preview raises the same line and leaves one gold. [Inputs and visible text](before/actions.json)

To repeat the control, run `python3 docs/evidence/camp-to-castle/round-13/timber.py http://127.0.0.1:17523/ /tmp/alder-timber-before` with a new output directory. The [candidate build](http://127.0.0.1:17533/) at `ed9e206d1cee3f601148fbce2e3c5a7a9054f188` passed [67 tests](unit.txt) and the [production build](build.txt). A fresh player has the ordinary recorded game and growth goal. The [blind critic](critic.md) chose the candidate on both tasks and asked how to fill the second job. The separate fresh player reached the ninth dawn and gave a [played critique](player/critique.md).

## Two paid yard jobs and the in-place fence upgrade

The builder’s stepped-clock check put [two named residents at the yard](controls/crew-two-workers.jpg). [Posting Bram to guard](controls/crew-guard-cost.jpg) reduced the forecast. After he returned, the [fourth dawn](controls/crew-two-payments.jpg) paid five gold, including one each for Nell and Bram at the yard and one for Rowan at the cottage. The recorded build assets matched the independent production build. [Dawn balances](controls/crew.log) · [Opening regression](controls/openings.log)

From the hall, the player could inspect the [meadow rails](controls/crew-fence-highlight.jpg), preview a [two-gold palisade](controls/crew-fence-preview.jpg), cancel it, then select the physical rails and raise the [original enclosure](controls/crew-raised-original-line.jpg). To repeat, run `python3 docs/evidence/camp-to-castle/round-13/controls/crew-and-rails.py /path/to/dist /tmp/alder-crew-check`.

The [ordinary-clock comparison](after/timber.webm) used the same hall, yard and original Track enclosure as the control. The [candidate hall](after/inside-hall.jpg) leads to the last crossing, the [yard inspection](after/inside-yard.jpg) shows an open job, and the [fence preview](after/fence-preview.jpg) explains that the whole enclosure will rise. [Visible inputs](after/actions.json)

## The gate and the following watch

The [matched gate simulations](layout-controls.json) moved the gate from Track to Back with the same four people, nine gold and three first-light raiders on watch eight. Both the approach target and the visible warning shifted to the new gate. Repeating the Track layout and repainting its hall reproduced the original result. Run `node docs/evidence/camp-to-castle/round-05/layout-controls.mjs /path/to/parapet` to reproduce.

Three ordinary browser runs bought the same hall, yard and palisade, then spent their last gold on a gate before watch three. The [Track gate](gates/track/warning.jpg) drew a Track cue with 14 seconds to send Maud. The [Back gate](gates/back/warning.jpg) drew a Back cue with nine seconds. With no order, the corresponding span was damaged in [Track](gates/track/result.jpg) and [Back](gates/back/result.jpg). In the third run a click on that same [Back cue sent Maud](gates/back-ordered/order.jpg). At dawn she held Back, the grain was safe and the span escaped damage. [Ordered result](gates/back-ordered/result.jpg)

Repeat with `timber.py` as above, adding `--gate track`, `--gate back` or `--gate back --dispatch`, with a fresh output directory per run. Each records the visible state and screenshots on the ordinary game clock. These are scripted input comparisons.

## Refuge and recovery

In the [five-person recovery replays](refuge-results.json), evacuating four villagers on watch 23 paid the two base gold, then ordinary work earned five at the next dawn. Leaving them exposed paid five at the first dawn and two while they recovered on the next watch. Both fitted refuges sheltered the villagers. To reproduce, run the [previous round’s refuge driver](../round-12/README.md) against this revision.

## Played result

The player chose a cottage first. By dawn three they could name Rowan, identify the cottage job and its one-gold wage, and explain why they wanted rails after buying that first home. A lost sack led them to build the work yard and raise the original fence at dawn two. When grain was safe again, they spent the fourth watch’s four gold on a second cottage. Tess arrived at dawn five. The player recalled no watch started solely to afford a purchase. They did describe stretches of waiting on watches one, four, five and six. [Their report and debrief](player/critique.md)

The player chose a Track gate, posted Maud there and held on watch seven. At first light on eight, they redirected her to Meadow and saw “Spotted en route” as the group retreated. On nine they missed the Back deadline. They finished with the full stone perimeter, a damaged Back span, two grain, seven gold and five residents. Their reason to continue was to repair Back and read the next approach earlier. The [watch-eight excerpt](player/watch-eight.mp4) starts at 20:37 in the screen recording and runs for 55 seconds. [Uncut screen recording](player/playtest.mp4) · [Dawn nine](player/end.jpg)

The [recorded UI log](player/events.jsonl) first shows player input at 1:35 on the page clock, Rowan’s arrival at 2:24, the raised fence at 6:02 and Tess at 9:14. At 8:18 the game simultaneously showed “Holding meadow span” and “Meadow span · Send Maud.” The first-light interception is at 14:03. Dawn nine is at 15:26. The player viewed the game through snapshots and missed some of the warning time. These times describe the agent session. The recorder captured the screen and inputs without microphone audio. The uncut player export preserved all 37,587 source video frames.

## Tents to Developed Castle

The [separate ordinary campaign](ordinary/ordinary.mp4) reached [Developed Castle before watch fifteen](ordinary/developed-castle.jpg). On watch eighteen the refuge sheltered all five. The evacuation forecast fell to two gold. The uncut campaign export preserved all 29,676 video frames. The treasury went from 18 to 20 and the next dawn’s forecast recovered to five. Two cart grain and one reserve sack remained after the breach. [Itemized dawn](ordinary/income-18.jpg) · [All inputs and outcomes](ordinary/actions.json). To reproduce, use the round-twelve [ordinary campaign driver instructions](../round-12/README.md) against this frozen build.

## Owner review boundary

The [round-twelve player](../round-12/player/critique.md) discovered Guard Grain after the first theft. In this round the player clicked the footprints expecting to send the archer, lost a sack, then discovered the right-click order by selecting Maud. The opening order remained hard to find across two independent reviews. This meets the gauntlet’s stall rule even though the player found the palisade and the gate changed their actions.

The next proposed slice is to make the first guard order discoverable where the threat appears and show when Maud already covers that span. Preserve right-click orders, primary-click deselection and the single deadline. Both critiques went to the builder at the review boundary. Staffing also needs work. The player identified one yard job. The blind critic could see a second vacancy but could not tell who could fill it. The two-worker payout has scripted evidence. Unaided discovery still needs a playtest after a change.

The broader art stall, Guardroom and group orders, perimeter expansion, coordinated groups, population defeat, the final human pilot and owner sign-off remain open. The independent player in this round was an agent.
