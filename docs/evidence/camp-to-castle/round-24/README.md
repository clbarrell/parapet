# Reading the settlement

This pass uses gameplay revision `70fcff44b2009f4aee699051f51db001cc382ef5`. All 81 tests passed. The default map supports direct refocusing during inspection and keeps the established two-click placement gesture. [Play this revision](http://127.0.0.1:17654/)

| Owner request | What the browser showed |
| --- | --- |
| Character range and orders | The range stayed put across three pointer positions, followed Maud on her walk, and cleared on deselection. The secondary holding nameplate was removed. [Range in motion](controls/range-walking.jpg) · [Measurements](controls/desktop.json) |
| Quiet fences and watch cues | A steady in-world rail cue replaced the hover card and flash. Selecting a rail exposed the upgrade. The night countdown offered Maud's order while useful and was removed once she covered it. [Fence selected](controls/rail-selected.jpg) · [Guarding](controls/night-guarding.jpg) |
| Refocus and placement | From the open hall offer, clicks selected Nell, the red tent and the Meadow fence. Clicking clear ground closed the offer and left two gold. A separate test rotated a cottage preview and built it with the second ground click or tap. [Desktop](controls/desktop.json) · [Touch and reduced motion](controls/touch.json) |
| Arrivals | Rowan's arrival could be dismissed and stayed dismissed during treasury and map interactions. An untouched notice expired after seven seconds while Rowan remained in the settlement. [Arrival](controls/arrival-notice.jpg) |
| Keyboard hints and building actions | Bracket keys and Enter still inspected sites. The generic map-target banner was removed. The mason's name and its curtain-span action have different treatments. [Mason's yard](campaign/castle/masonry-actions.jpg) |
| Night to dawn and gold | Sunrise warmed the field and marked the payout on the HUD. Clicking gold showed only the current earnings total and sources. [Sunrise](controls/sunrise.jpg) · [Daily income](controls/daily-income.jpg) |

The fresh player raised the palisade and read +3 gold correctly. The blind critic chose the revised build. Both found fence hover hard to discover and the player missed the rails by two pixels. This is the next playable change. [Played critique](player/critique.md) · [Blind verdict](critic.md)

The core campaign replay earned the Developed Castle and held day thirteen against 100 attackers. The failure branch lost two sacks, repaired the gate and held the following day. One first-night image on the initial failure-branch run still showed the daytime world as the HUD changed. The isolated rerun passed the full lighting and recovery checks. [Castle](campaign/castle/day-13-result.jpg) · [Repair](campaign/recovery/repair-day-8-timber-gate.jpg) · [Recovery](campaign/recovery/day-8-result.jpg)

## Reproduction

Serve the two pinned production builds on loopback. The controls use local Chrome, Python Playwright and Pillow. For the comparison, set FFMPEG to an H.264-capable FFmpeg executable. Use fresh output directories. Run these commands from this round directory. The desktop and touch controls use the same viewport; the touch run also requests reduced motion.

```sh
python3 controls.py "$NEW" "$OUT/controls"
python3 controls.py "$NEW" "$OUT/controls" --profile touch
python3 ../round-22/replay.py "$OLD" "$OUT/old-castle" castle
python3 ../round-22/replay.py "$NEW" "$OUT/new-castle" castle
python3 ../round-22/replay.py "$NEW" "$OUT/new-recovery" away
python3 compare.py capture "$OLD" "$OUT/18eb048" "$FFMPEG"
python3 compare.py capture "$NEW" "$OUT/70fcff4" "$FFMPEG"
python3 compare.py pair "$OUT/18eb048" "$OUT/70fcff4" "$OUT/old-castle" "$OUT/new-castle" "$OUT/blind"
```
