# Selecting the settlement and reading the watch

The owner approved raising the existing keep on its earned site and asked for one deadline on the threatened span. Select built structures on their geometry. Show new construction only when eligible and affordable. Keep the fixed resource HUD. The accepted camp, earlier playtest and reference composition are the [previous build](../round-08/README.md), [ninth-dawn playtest](../round-08/player/critique.md) and [original concept](../../../references/crestfall-castle-concept.png).

The baseline is `5246965`. Its coins, grain and beds live in a fixed HTML header. The map's resting house and construction icons are also HTML. The renderer projects their anchors through the current camera; the HUD then finds a free place on screen for each label. A screenshot records that arrangement, but cannot measure input lag.

Check a two-gold camp, the zero-gold site immediately after a purchase and new availability after dawn. Select a roof, gate, occupied post and refuge with ordinary inputs. Reconcile the span countdown with an early dispatch, a late or missed dispatch, an order already in motion and first sight. At normal play zoom compare the same paid refuge site before and after the work. The player receives a running build and an in-world goal; independent review material stays separate.

## Frozen build

[Play the ordinary entry](http://127.0.0.1:17493/). Revision `9dcaefdaf774bfd6366c56fd65ef42b47461c88c` was built from a clean archive with the locked dependencies. The production bundle matched the builder’s byte for byte, and all [59 tests](unit.txt) passed. [Build output](build.txt)

The [desktop roof purchase](opening/actions.json) and [touch purchase](phone/actions.json) spend two gold on the same occupied site. The [map checks](map-input/inputs.json) select a real fence sign before and after orbiting on desktop and phone. The keyboard cycles through the same world targets. Two gold exposes Work yard and Low fence. After a two-gold purchase both disappear. The first dawn restores both when the purse reaches two. The four-gold cottage stays hidden throughout. [Opening](opening/two-gold.jpg) · [Zero gold](opening/zero-gold.jpg) · [Phone after orbit](map-input/touch-camera-turned.jpg)

In a fixed Track-gate control, Maud starts on the meadow wall. Independent replays hold the roster, geometry and four gold fixed while varying only the moment she is sent. At the first warning the model gives 4.59 seconds to issue the order. Sending immediately or waiting four seconds turns the group back while moving. Waiting five seconds, or missing the order, damages Track. [Actual outcomes](orders.json) · [Replay](order-boundary.mjs) · [Gate and cosmetic controls](layout.json)

The timbers of the original strongpoint reach 5.21 world units. On the raised site, the prior Shell keep reached 2.59; the new keep reaches 8.97. Its width remains 4.96. The Great tower on the lower site reaches 10.21. These are extents of the complete local mesh, including its finial or pennant. The game captures carry the composition judgment. [Previous measurements](before/keep-dimensions.json) · [New measurements](keep-dimensions.json) · [Both earned branches and exposed-yard controls](branches.json)

## Replay the checks

Serve a production build of the frozen revision and use its ordinary root as the URL. From the repository root, substitute the path to the clean checkout for `/path/to/parapet`. Chrome and Python Playwright are used for input and recording. Give each replay a new output folder.

```sh
node docs/evidence/camp-to-castle/round-09/order-boundary.mjs /path/to/parapet
node docs/evidence/camp-to-castle/round-09/keep-dimensions.mjs /path/to/parapet
node docs/evidence/camp-to-castle/round-05/layout-controls.mjs /path/to/parapet
node docs/evidence/camp-to-castle/round-07/refuge-branches.mjs /path/to/parapet
python3 docs/evidence/camp-to-castle/round-09/opening.py http://127.0.0.1:17493/ /tmp/alder-nine-roof
python3 docs/evidence/camp-to-castle/round-09/opening.py http://127.0.0.1:17493/ /tmp/alder-nine-touch --phone
python3 docs/evidence/camp-to-castle/round-09/map-input.py http://127.0.0.1:17493/ /tmp/alder-nine-map
python3 docs/evidence/camp-to-castle/round-09/reject.py http://127.0.0.1:17493/ /tmp/alder-nine-invalid
python3 docs/evidence/camp-to-castle/round-09/campaign.py http://127.0.0.1:17493/ /tmp/alder-nine-castle
```

Attempting to place the work yard in the river showed an invalid footprint and kept the two gold. Cancelling an affordable roof upgrade also kept the two gold. Right-clicking posted Maud, and a primary click on open ground deselected her. [Recorded controls](placement-control/actions.json) · [Invalid site](placement-control/invalid-footprint.jpg)

The one-gold [fence control](map-input/one-gold-fence.jpg) offered Track, which costs one. The two-gold Meadow alignment stayed unavailable. A [tap 13 CSS pixels beside the sign](map-input/touch-near-sign.jpg) also reached the affordable fence. After moving the camera, tapping its new location selected the same project. These are hit and attachment checks, not a frame-rate benchmark.

The first-light [Back-span warning](ordinary/watch-8-cue.jpg) showed a four-second window. After dispatch, the [same marker](ordinary/watch-8-order.jpg) described Maud moving to intercept. The matched, stepped-clock Track controls separately captured [sending in time](watch-controls/sent-in-time.json) and [waiting through expiry](watch-controls/waited.json). The [late marker](watch-controls/window-missed.jpg) named the missed opportunity before the hit. The visible outcome and numeric deadline are also checked against the ordinary model replay above.

## Art review

The independent reviewer could see Maud, her destination and the incoming group in the same first-light frame. At night the reviewer located Maud and the threatened River span but could not make out approaching figures before the send deadline expired. Both stone refuges rise higher on their original sites. The full castle composition still falls short of the concept in its long, even curtain and modest gate. On the lower Track-yard layout the uppermost part of the Great tower can also sit behind the resource strip at the default framing. [Five art criteria and captures](art-review.md) · [Great tower framing](art/great-tower.jpg)

## The ordinary campaign

The [uncut real-time recording](ordinary/campaign.webm) and [visible actions and balances](ordinary/actions.json) cover eighteen watches on one ordinary game session. Maud held the original Track gate after its four-gold conversion and crossed to Back on the eighth watch. The same working yard, beds, four residents and chosen curtain carried into the raised refuge.

The [Shell keep preview](ordinary/shell-keep-preview.jpg) cost five gold. After the [purchase](ordinary/shell-keep-built.jpg) the tower rose over the same doorway and sheltered yard. The fitted refuge, connected stone curtain and gatehouse earned [Developed Castle](ordinary/developed-castle.jpg) before watch sixteen. The first-light eighteenth watch exposed the yard. One order moved Nell, Bram and Rowan to join Maud in the refuge. The [dawn account](ordinary/income-18.jpg) named all four sheltered, charged two lost sacks and returned one protected sack. [Watch nineteen](ordinary/settlement-after-breach.jpg) began with fourteen gold, two grain and one reserve.

## Blind comparisons

The taller paid keep won its same-site comparison with 95% confidence. The new threatened-span deadline won the short approach against Thronefall. The critic preferred the previous full-watch explanation of first sight and found the old opening easier to discover. Thronefall’s payment pips and construction effect made its new building easier to see than the partly screened Mason’s yard. [Five verdicts with timestamps, both clips and source keys](critic.md)

## Unaided play and review boundary

The fresh player bought a cottage first. Rowan moved in and later worked for the settlement. The player lost two sacks, then used Maud to defend the last one. They spent two dawns looking for another stake before trying the main tent. The compact Track fence crowded the raised shelf, a consequence they discovered after paying for the wall. Their stone conversion of the existing low strongpoint gave them the Great tower. At the following dawn, after the River interception, all four residents and one sack remained. The player would try the wider yard on a second run. [Independent critique](player/critique.md) · [Uncut agent playtest](player/playtest.mp4) · [Dawn fourteen](player/13-dawn-14.png)

The recorder also caught one misleading state. At 29:59 on the page clock Maud was already holding River, but the marker still offered “Send Maud” until she gained sight. An order issued through the span marker has the correct in-transit state. A manual order before the watch can leave this redundant prompt. [Visible game-text changes](player/events.jsonl)

The tester chose a compact yard and the Great tower. The ordinary integration replay independently chose the wide yard and the Shell keep. Together they show how a paid early choice persisted through both outcomes.

The recurring perimeter and gate composition gap reached the owner review boundary. The taller keep improved in this round. Rounds seven, eight and nine still show a uniform curtain and a gate too slight to anchor the approach in the reference. The campaign is paused for direction on the existing gatehouse and perimeter towers. The interaction review also remains open after losing the Thronefall placement comparison. The builder received the played and blind critiques, with the next interaction work identified as making the tent discoverable through the model and previewing the fence’s refuge consequence before purchase. The final four human pilots and owner sign-off are outstanding. [Previous review](../round-08/art-review.md) · [Current art review](art-review.md) · [Campaign ledger](../../../Alder-Bend-progress.md)
