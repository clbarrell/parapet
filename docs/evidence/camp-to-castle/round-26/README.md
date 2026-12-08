# Placing a building in eight directions

Gameplay revision `5c77a087fd21f3a7b7138f6f85406cbd7644ed19` uses the nearest 45° facing for new buildings. The first click fixes the site. Aiming chooses a facing and a second click builds. The bracket keys and touch **Turn 45°** control step through the same eight directions. Clearance, the ghost, the finished building and its working entrance use the same angle. The rough hall and timber hall inherit the original building's facing when upgraded in place.

The previous gameplay revision is `0931f5c842175040c65fa8f77c25a012ba9dfc74`. All 83 tests passed on the new revision and the production build matched the served bundle. A raised-shelf check feeds a 75° aim into the new placement rules, builds at 90° and verifies the stair through a stone conversion. The camp's existing structures limit which angles fit on that shelf.

In the desktop comparison the ghost stayed still during both movements within a sector, turned after each boundary crossing, and recovered its earlier facing with a single bracket press. Eight taps on **Turn 45°** returned the touch ghost to its initial image. The constructed roof matched the ghost on both input paths. The blind critic chose B and identified the entrance arrow as hard to distinguish from the ghost at some angles. [Controls and measurements](controls/results.md) · [Touch cycle](controls/touch-cycle.jpg) · [Blind review](critic.md)

The fresh player found an open site above the hearth, faced the cottage toward the fire, and saw Rowan arrive at dawn. They wanted to keep playing. Both the player and critic found the entrance difficult to see in the ghost. Both reports went back to the builder for the next placement review. [Played account](player/critique.md) · [Session](player/session.mp4)

## Recruitment in this build

The Guardroom requires a timber gate and Stores, costs four gold, and opens recruitment at one gold per guard. The roster appears with the raised palisade or an impending daylight battle. Barracks and Archery range can follow the Guardroom in either order. The Stable needs both. In the ordinary campaign replay the first four guards joined on dawn six. [Architecture tree](../../../parapet-tech-tree.json) · [Earlier player finding the Guardroom](../round-21/player/critique.md)

The replay bought the Barracks on day eight, the Archery range on day nine and the Stable on day ten. Fifty soldiers held the castle against 100 attackers and three engines on day thirteen. The failure replay lost two sacks on day seven, repaired the gate and held on day eight. [First four guards](campaign/castle/guard-4.jpg) · [Castle held](campaign/castle/day-13-result.jpg) · [Breach](campaign/recovery/day-7-result.jpg) · [Repair](campaign/recovery/repair-day-8-timber-gate.jpg) · [Recovery](campaign/recovery/day-8-result.jpg)

## Reproduction

Serve production builds of the two revisions on separate loopback ports. Run these commands from this directory using local Chrome, Playwright and Pillow. The desktop captures use the same footprint, five pointer aims, keyboard turn and purchase. The touch run checks the turn control and full revolution.

```sh
python3 controls.py capture "$OLD" "$OUT/prior"
python3 controls.py capture "$NEW" "$OUT/candidate"
python3 controls.py capture "$NEW" "$OUT/touch" --touch
python3 controls.py pair "$OUT/prior" "$OUT/candidate" "$OUT/touch" "$OUT/comparison"
python3 ../round-22/replay.py "$NEW" "$OUT/castle" castle
python3 ../round-22/replay.py "$NEW" "$OUT/recovery" away
```
