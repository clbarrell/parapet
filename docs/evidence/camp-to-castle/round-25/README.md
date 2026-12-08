# Picking the fence on Alder Bend

The previous player clicked two pixels above the Track rails and missed. They also tried to send Maud to the glowing ring by the grain cart. The next build lets the player use both spots. Hover warms the timber of the span under the pointer, including the new palisade after construction. The actionable ring sends Maud to guard the grain. Once covered, it dims and ignores a second tap.

Gameplay revision `0931f5c842175040c65fa8f77c25a012ba9dfc74` passed all 83 tests and the production build. The comparison revision is `70fcff44b2009f4aee699051f51db001cc382ef5`. Both start at the tents in an ordinary game. [Play the reviewed candidate](http://127.0.0.1:17643/) · [Previous round and requests](../round-24/README.md)

At 1280 × 720 the previous player's missed click at (590, 520) selected **Track rails** and exposed **Raise fence · 2 gold**. A move of two pixels produced no measurable flicker. After construction and sunrise had settled, (590, 465) warmed the raised wall and selected **Track span**. Moving away returned the wood to its original color. Neither inspection spent gold. [Rail under the pointer](controls/blind/B/low-02-hover.jpg) · [Raised wall selected](controls/blind/B/raised-03-click.jpg) · [Measurements](controls/0931f5c.json)

Clicking or tapping the center of the night warning sent Maud to the grain. A second input on the dimmed ring kept her order intact. [Mouse](controls/0931f5c.json) · [Touch](controls/touch.json)

The final map replay switched focus directly from a hall offer to Nell, the red tent and the Meadow fence, preserving the two gold in hand. Maud's range stayed at her feet through pointer movement, travel and arrival. Clicking Rowan's notice dismissed it, and a separate reduced-motion touch run let it expire. The treasury showed the current three-gold income, including Rowan's contribution. [Desktop](map/desktop.json) · [Touch](map/touch.json) · [Sunrise](map/sunrise.jpg) · [Treasury](map/daily-income.jpg)

The fresh player discovered the fence upgrade, built a work yard and protected all three grain through dawn. They wanted to raise the palisade next. They saw the approach and the payout but missed the moment the defense succeeded. The blind critic preferred B for fence discovery and order feedback. Both critiques went back to the builder. [Recorded player](player/critique.md) · [Blind verdict](critic.md)

In the ordinary campaign replay, 50 defenders held the Developed Castle against 100 attackers and three engines on day thirteen. In the failure replay, a day-seven breach cost two sacks. The gate repair and revised orders held day eight with the remaining sack intact. [Castle](campaign/castle/day-13-result.jpg) · [Breach](campaign/recovery/day-7-result.jpg) · [Gate repair](campaign/recovery/repair-day-8-timber-gate.jpg) · [Recovery](campaign/recovery/day-8-result.jpg)

## Reproduction

Serve the two revisions' production builds separately on loopback. Use local Chrome, Python Playwright and Pillow. Run from this round directory, with fresh output directories.

```sh
python3 controls.py capture "$OLD" "$OUT/earlier"
python3 controls.py capture "$NEW" "$OUT/revised" --candidate
python3 controls.py capture "$NEW" "$OUT/touch" --candidate --touch
python3 controls.py pair "$OUT/earlier" "$OUT/revised" "$OUT/comparison" 0931f5c --touch "$OUT/touch"
python3 ../round-24/controls.py "$NEW" "$OUT/map"
python3 ../round-24/controls.py "$NEW" "$OUT/map" --profile touch
python3 ../round-22/replay.py "$NEW" "$OUT/castle" castle
python3 ../round-22/replay.py "$NEW" "$OUT/recovery" away
```

For the focused playtest, the recorder starts at the tents. In a second terminal, the handoff buys the one-gold Track fence using normal controls. The player takes over on day one with the original three residents, three grain and three gold. The earlier [unaided opening](../round-24/player/critique.md) covers choosing and buying the enclosure.

```sh
python3 ../record-newcomer.py "$NEW" 0931f5c842175040c65fa8f77c25a012ba9dfc74 "$OUT/player" --agent-port 17665
python3 handoff.py http://127.0.0.1:17665 "$OUT/player"
```
