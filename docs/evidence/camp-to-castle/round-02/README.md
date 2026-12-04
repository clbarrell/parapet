# The first timber yard

**Candidate `5ca1394035ac4b16a60e12522e2a57b42aad98f0`.** A clean archive passed 39/39 tests, TypeScript and the production build on the local Mac. The shared 3D scene still produces Vite’s bundle-size warning. The served bundle has no uncommitted game changes. The campaign uses the fixed Alder Bend site. No debug controls, injected state, recruitment or prepared save were used.

## The ordinary recovery run

The [uninterrupted WebGL recording](run/timber-yard.webm) and [19 timed UI observations](run/session.json) follow one set of two tents, three original residents, a chosen cottage and its newcomer through a timber fort. The river bend, common tent, fire and cart remain recognizable after enclosure.

| Watch and action | What the player can see |
| --- | --- |
| 1 · Move Maud west and miss the watch. | At the [first dawn](run/dawn-1.jpg), one stolen sack leaves two. Two gold earned brings the treasury to four. |
| 2 · Buy a cottage for four, then send Maud to the cart. | The [new cottage](run/built-cottage.jpg) initially has an empty place. At the [second dawn](run/dawn-2.jpg), Rowan arrives. Maud holds the grain, all four beds are occupied and the treasury has two gold. |
| 3 · Spend two on the timber hall. | The [preview](run/hall-footprint.jpg) shows a proposed hall and other valid sites. On watch, [Nell, Bram and Rowan shelter there](run/shelter.jpg). Two more gold arrives at dawn. |
| 4–5 · Build the work yard for two and save the following earnings. | The [work yard](run/built-yard.jpg) commissions the palisade. At dawn five, four gold buys either offered layout. The [chosen enclosure preview](run/yard-preview.jpg) quotes three for the smaller yard. |
| 6 · Build that yard. Leave Maud west for a missed approach. | The [timber circuit](run/timber-fort.jpg) encloses the existing settlement. The [meadow span splits](run/dawn-6.jpg) and the grain holds. At dawn the treasury is three gold. A [paid repair](run/paid-repair.jpg) restores that span and leaves two. |
| 7 · Convert the repaired meadow span for one. Post Maud there. | The [targeted span](run/selected-span.jpg) becomes a gate at the same location. [Maud takes the post](run/gate-watch.jpg) while the villagers shelter. The [seventh dawn](run/dawn-7.jpg) shows four residents, two sacks and three gold. |

## Gate-state control

Two additional default-entry runs bought the same work yard, track enclosure and meadow gate. The third watch began with the same three residents, three sacks, no gold, one prowler and Maud stationed west. Only the gate leaves changed. The [barred-gate dawn](gate-control/barred-dawn.jpg) kept three sacks and offered a one-gold repair. The [open-gate dawn](gate-control/open-dawn.jpg) had two sacks and an undamaged gate. [Barred observations](gate-control/barred.json) · [Open observations](gate-control/open.json)

This demonstrates a working entrance and a consequence of its state. Coordinated later waves and choosing a new approach on a changed layout remain outstanding.

## Reproduce

Serve the pinned candidate's production distribution. The playtest URL on the local Mac is [port 14785](http://127.0.0.1:14785/).

```sh
review_dir=$(mktemp -d)
git archive 5ca1394035ac4b16a60e12522e2a57b42aad98f0 -- src docs/parapet-tech-tree.json index.html package.json package-lock.json tsconfig.json | tar -x -C "$review_dir"
cd "$review_dir"
npm ci
npm test
npm run build
python -m http.server 14785 --bind 127.0.0.1 --directory dist
```

From the campaign checkout, use Python Playwright and Chrome to repeat the [recovery run](replay.py) and [gate control](gate-control.py). Each expects an empty output directory.

```sh
out=$(mktemp -d)
url=http://127.0.0.1:14785/
python docs/evidence/camp-to-castle/round-02/replay.py "$url" "$out/timber"
python docs/evidence/camp-to-castle/round-02/gate-control.py "$url" "$out/gates"
```

## Independent reviews

The player received the ordinary build and the goal “Grow this camp into a timber fort and keep its people safe through a watch.” The benchmark critic received separate masked, full-speed pairs with independent random assignments, comparing this candidate with the last reviewed candidate `e2d5581`. The critic received no player notes, source key or builder rationale.

- **Lookout post.** In both captures, select Nell after watch one, hover over two identical ground positions, then give the same order at the second spot. Compare what the player can see about sight and movement. [Capture script](post-review.py) · [A](post-review/blind/A.mp4) · [B](post-review/blind/B.mp4) · [Source times and key](post-review/key.json)
- **Buildable plots.** In both captures, use the same camera, hover path, clear site and four-gold cottage purchase. Compare alternate-site discovery before commitment and visual confirmation. [Capture script](../round-01/placement.py) · [A](plot-review/blind/A.mp4) · [B](plot-review/blind/B.mp4) · [Source times and key](plot-review/key.json)

**Verdict.** The critic picked B, the candidate, for both jobs. The rings helped them find alternate sites. Nell’s sight feedback changed before she moved. At the wider zoom the chosen plot was still easy to lose, and the lookout clips ended before Nell reached her destination. The critic recognized the game from a browser title. These pairs establish early-game communication only. The separate [opening regression](opening-control/session.json) includes a [rejected hearth placement](opening-control/03-invalid.jpg), cancellation with four gold intact and a confirmed cottage. [Original critic report](critic.md)

**Played critique.** The player chose the hall first, saved for the wide meadow yard, lost a span on watch four and spent their remaining two gold on a repair and a meadow gate. They liked seeing Maud turn back the next prowler from that very gate with Nell and Bram sheltered. They had expected the ground post that could see prints to prevent the earlier wall damage. They would keep playing to see how a different approach would affect their layout. [Played report](player/critique.md) · [Actions](player/actions.md) · [Fourth dawn](player/21-fourth-dawn.png) · [Gate watch](player/28-gate-watch-5.png) · [Fifth dawn](player/29-final-dawn.png)

## First newcomer review

Round 2 closes at the requested human boundary. The next evidence is a real newcomer's unaided attempt at this build. Observe whether they can distinguish sight of a trail from intervening before the wall is hit, whether they can follow a chosen footprint at normal zoom, and whether the damaged span changes their next decision. Preserve the named callouts, useful shelter, explicit price and in-place conversion the player and critic could read. Feed the human observation and these two reviews into the next change. Masonry, later raids, population defeat, remaining branches and final reviews remain open in the [campaign ledger](../../../Alder-Bend-progress.md).
