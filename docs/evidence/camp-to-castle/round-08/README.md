# Playing from the settlement

The owner reopened the review at `061050e`. They want a game HUD with resources across the top and construction, commands and the watch embedded in the environment. The previous build used a project grid and ordinary buttons in one large watch card. Moving it aside during a live order helped Maud’s visibility for an instant. It still covered the original gate during preparation and dawn. [Previous opening](../round-07/art/camp.jpg) · [Matched gate review](../round-07/critic.md) · [Player’s first view](../round-07/player/01-arrival.png)

Use the same camp seed, ordinary entry and starting two gold. Check that a player can identify their supplies, improve the original tent, commit a new building to a chosen plot and start the watch in the scene. Follow the same controls through an actual gate placement, repair, first-light order and refuge. Inspect compact and desktop framing, keyboard access, touch selection, and the view during an active raid. Judge perception from normal-speed recorded play. The player began from a fresh opening. The comparison clips use matched actions, neutral labels and a separate reviewer.

## Frozen interface

The [playable HUD](http://127.0.0.1:17483/) is `524696580863905e0e788abe964ba883cb04683a`. The isolated production build matched the builder’s bundle byte for byte. [57 passing tests](unit.txt) · [Clean build](build.txt)

The first design checkpoint still put five text labels on stems above the opening. On a phone these looked like a vertical menu in front of the tents. The final candidate uses a crest and inventory strip across the top, a fire medallion at the hearth and small site glyphs connected to physical objects. A selected site shows its proposed change and price. Dawn income can be inspected from the gold counter. [Desktop](responsive/desktop.jpg) · [Phone](responsive/phone.jpg) · [Landscape touch](responsive/landscape.jpg)

The [direct-input replay](world-input.py) hits the canvas geometry of the main tent, logs, Maud and hearth at 1280 × 720. Selecting the roof quotes two gold, and rejecting an invalid work-yard site preserves the two starting gold. A secondary click orders Maud to ground and a primary click clears her selection. The 390 × 844 replay taps the tent, cancels, then spends two gold. A separate keyboard run tabs to the tent and confirms the upgrade. Each check used a fresh ordinary entry. [Inputs and displayed state](world-input/actions.json) · [Rejected plot](world-input/desktop-invalid-site.jpg) · [Touch purchase](world-input/phone-touch-upgrade.jpg)

The previous fixed-seed [layout control](layout-controls.json) and both [earned refuge branches](refuge-controls.json) also passed against this candidate. Reproduce with the scripts from rounds five and seven, passing the path to the frozen checkout.

## Reproduce the HUD checks

Serve a production build of the frozen revision at the ordinary root. From this folder run the commands below with Python Playwright and Chrome installed. Use a fresh output directory for each run. The campaign uses visible inputs and waits for each real watch to finish. The opening-only option makes the matched original-tent purchase.

```sh
python3 world-input.py http://127.0.0.1:17483/ /tmp/alder-world-input
python3 responsive.py http://127.0.0.1:17483/ /tmp/alder-viewports
python3 hud-run.py http://127.0.0.1:17483/ /tmp/alder-ordinary
python3 hud-run.py http://127.0.0.1:17483/ /tmp/alder-opening --opening
```

The [opening receipt](opening/actions.json) shows the original main tent at two gold, the quoted rough hall, and the same occupied site at zero gold after confirmation. The [initial desktop](responsive/desktop.json), [portrait](responsive/phone.json) and [landscape](responsive/landscape.json) records include the bounds and hit-test result for each visible action. The timber stack and main roof can also be selected on the canvas itself.

## Art review

A fresh reviewer passed the handcrafted look and the continuity of landmarks. The opening archer was difficult to see in darkness, a raider was clipped at the right edge during the first-light order, and the mature castle still lacked the hierarchy of the original concept. [Five findings with game captures](art-review.md)

## Through the eighteenth dawn

The [uncut ordinary campaign](ordinary/campaign.webm) starts with two gold, three people and two tents. Everything after the opening purchase was earned on this site. [All inputs and visible receipts](ordinary/actions.json)

| Moment | What the HUD and settlement showed |
| --- | --- |
| Original Track entrance | The four-gold [conversion quote](ordinary/gatehouse-preview.jpg) and [completed gatehouse](ordinary/gatehouse-built.jpg) are at the same opening. The gate remains available for posting Maud. |
| Eighth watch | The [Back-span warning](ordinary/watch-8-cue.jpg) appears at first light, with Maud still at Track. The [live order](ordinary/watch-8-order.jpg) moves her toward Back and forecasts first sight en route. |
| Ninth dawn | Nell working the yard and Rowan at the cottage added one gold each to two from camp work. Seven gold, three sacks and four occupied beds remained. The receipt named two damaged spans. [Ninth-dawn account](ordinary/income-9.jpg) |
| Castle | Four paid runs closed the [stone circuit](ordinary/closed-circuit.jpg). The [strongpoint](ordinary/hold-built.jpg) became a [Shell keep](ordinary/shell-keep-built.jpg) on the same raised plot. Paying for the Stores-backed fit-out earned [Developed Castle](ordinary/developed-castle.jpg) before watch sixteen. |
| Eighteenth watch | The player tried to move the damaged gate's leaves. The game requested a repair. At first light a marker named the vulnerable entrance. The [refuge showed one of four inside](ordinary/residents-outside.jpg) and named the other three. One [shelter order](ordinary/evacuation.jpg) sent those villagers to the refuge. |
| After the breach | The [dawn receipt](ordinary/income-18.jpg) named Maud, Nell, Bram and Rowan as sheltered. Two sacks were taken, the protected reserve returned one and the outer stores lost one. The [same settlement entered watch nineteen](ordinary/settlement-after-breach.jpg) with fourteen gold, two grain and one reserve. |

## Independent play through day nine

A fresh Sol high player received a new Chrome session on the ordinary entry and one in-game goal. “Grow the tents into a timber fort with a gate of your choosing, and keep its people and grain safe through the morning after the ninth watch.” The player chose the Track gate, a lower strongpoint and a cottage. They left four people, all three sacks and seven gold at dawn nine. They wanted another watch after Maud spotted the River raiders while moving. The pre-order timing on watches six and nine and Nell's work assignment were difficult to read. They discovered Nell's one-gold contribution in the fifth-dawn receipt. [Firsthand critique](player/critique.md) · [Session notes](player/action-notes.md) · [Uncut 14:34 silent recording](player/playtest.mp4) · [Timestamped input log](player/events.jsonl) · [Gate choice](player/05-gate-choice.png) · [Ninth dawn](player/10-dawn-after-watch-nine.png)

This was a player-agent session. The human newcomer's earlier day-nine session is preserved in the [timber trial](../human/timber-01/README.md). No final human pilot has signed off on this revision.

## Benchmark and review boundary

The [blind reviewer](critic.md) preferred the map HUD in five independently shuffled pairs. The three-gold site choice and the first-light response won against the Nordfels excerpts. Against the previous campaign, the reviewer could follow the original tent and Track gate as they changed, and saw Maud move, call out and turn the raiders back. The shorter Nordfels response pair ends before the HUD order resolves.

Both critiques went back to the builder. Preserve direct selection of a span, the uninterrupted view during upgrades, and Maud’s first sight while moving. The player needs one dependable interception deadline at the threatened span and a way to see who is working the yard. The critic saw competing forecast and sighting labels and a gate preview that highlighted too much wall. The art reviewer also saw the approaching raider clipped at the right edge.

The mature silhouette failed two successive independent art reviews. The gauntlet pauses here for owner direction on the existing keep, gatehouse and wall heights. Perimeter expansion, recruitment and group orders, outer works, coordinated groups, population defeat and final human sessions still have open ledger rows. The HUD build remains playable at the ordinary entry.
