# Taking the meadow wall

**Candidate `60ddef471f4f80584d168fd0724798a16f8014ca`.** A clean archive passed all 40 tests and the TypeScript and production build. The distribution from that archive matched the served files byte for byte. Play from the ordinary entry at [the wall-order build](http://127.0.0.1:14810/).

## What changed for a player

Click a resident and right-click reachable ground or a palisade walk. Click open ground to deselect. Maud continues walking after deselection and her marker changes to “holding” when she reaches the post. On touch, tap a person and destination. A resident can stand on a span independently of which span the player chose for the gate. The game also gives a directional cue during a later watch that a player can act on in real time.

## Replaying the newcomer's wall order

All three recorded runs began on fixed Alder Bend. The player bought a work yard, kept the grain through two watches, chose the wide meadow enclosure, missed watch three, repaired the meadow span for one gold and converted the separate track span into a gate for one gold. At the start of watch four there were three original residents, three sacks and no gold. The camera, position, construction, watch and starting treasury matched. These shortened replays isolate the wall order from the nine-watch newcomer's other purchases.

| Build and input | What happened |
| --- | --- |
| Previously reviewed build, right-click meadow span then primary-click open ground | Maud stayed near the tents. The primary click attempted a new ground order outside the barred enclosure. The next dawn showed a split meadow span with a one-gold repair. [Actions](prior/session.json) · [Dawn](prior/fourth-dawn.jpg) |
| Candidate, same inputs | Maud started walking to the meadow span. The primary click cleared selection. Her marker continued counting down and then read “Maud holding” on the wall. She turned the prowler back, preserving all three sacks and the repaired span. [Order](candidate/issued.jpg) · [Arrival](candidate/before-watch.jpg) · [Dawn](candidate/fourth-dawn.jpg) · [Full run](candidate/wall-order.webm) |
| Candidate, omit only the right-click | Maud stayed near the tents. The prowler split the same repaired meadow span. The next dawn offered a one-gold repair and awarded the same two gold. [Actions](unguarded/session.json) · [Dawn](unguarded/fourth-dawn.jpg) |

A fourth ordinary run built the smaller track yard and left it ungated. Maud was at home until the third watch showed “Footsteps by the meadow span.” A right-click on the ordinary walk during the warning sent her up. The next dawn credited Maud with the hold and offered no repair. [Cue](live-order/footsteps.jpg) · [Live order](live-order/live-order.jpg) · [Dawn](live-order/dawn.jpg) · [Recording](live-order/live-order.webm)

Separate input checks confirmed that a ground order survives deselection, Escape clears the selection, tapping issues a touch order, and a secondary click during a building preview leaves the purchase unconfirmed. Both checks cancelled the build and kept both starting gold. [Mouse](controls/mouse.json) · [Touch](controls/touch.json)

## Reproduce

Serve the candidate's production distribution and the previous candidate `5ca1394`. The following commands run isolated Chrome sessions. Each output directory must be fresh.

```sh
out=$(mktemp -d)
r=docs/evidence/camp-to-castle/round-03
python "$r/wall-orders.py" http://127.0.0.1:14810/ "$out/candidate" --expect hold
python "$r/wall-orders.py" http://127.0.0.1:14810/ "$out/unguarded" --no-order --expect split
python "$r/wall-orders.py" http://127.0.0.1:14785/ "$out/prior" --expect split
python "$r/watch-response.py" http://127.0.0.1:14810/ "$out/live"
python "$r/pointer-check.py" http://127.0.0.1:14810/ "$out/controls"
```

## Independent reviews

The independent player received the clean opening and the goal “Grow a timber fort on Alder Bend and keep its wall standing through a watch.” The separate benchmark critic received only the anonymized clips and the order-readability question. Both excerpts begin immediately before the attempted order and follow the fourth watch to dawn, at full speed. The different durations include the time it takes each watch to resolve. [A](wall-review/blind/A.mp4) · [B](wall-review/blind/B.mp4) · [Source times and randomization](wall-review/key.json)

The player grew the fort through six watches and finished with Rowan, all three sacks and an intact wall. They liked moving Maud from a post that missed the footprints to the meadow wall, then seeing the red hood outside it while Nell and Bram sheltered. They would stop at dawn six. They had enough information to pick an effective post, but that same post solved four successive watches. They also mistook “commission a palisade” for an affordable purchase and found a marked cottage site that rejected the click. [Played critique](player/critique.md) · [Actions and six screenshots](player/action-notes.md)

The critic chose A, the candidate. They saw the order register at 0:02, Maud reach the marked spot at 0:14 and the dawn report at 0:26. In B she stayed by the tent and the wall split. The critic found deselection too subtle, particularly while an order was still running. After a browser interruption they replayed both clips at native size and 1× through the end. They confirmed the same choice and found the distant prowler easy to miss at night. [Blind verdict](critic.md)
