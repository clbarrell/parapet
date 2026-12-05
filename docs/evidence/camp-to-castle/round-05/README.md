# The ninth watch at Alder Bend

The owner reopened the two-round stall on 6 December 2026. This round asks whether a working settlement can earn and spend more, whether changing the gate alters the next watch, and whether night prowlers and a larger first-light encounter both read at ordinary play zoom.

## Previous build

At `e3fff12`, a work yard, four occupied beds and a full timber fort earned the same two gold per watch as the opening camp. The ninth dawn left five gold and no construction offer. Maud had turned back the prowler from one meadow post on five successive watches. [Reproduction and ninth-dawn account](../round-04/day-nine/session.json) · [Day-nine screen](../round-04/day-nine/dawn-9.jpg)

A separate ordinary run on the same build bought the yard, wide meadow fence, palisade and track gate, while Maud held the meadow walk. On the very next watch she stayed there and turned the same prowler back. This is the starting comparison for the gate decision. [Inputs and visible text](prior/session.json) · [Track gate preview](prior/gate-preview.jpg) · [Fourth dawn](prior/after-4.jpg)

## Run that exposed a late warning

On the first independently tested version, the new track gate drew pressure, but Maud's immediate response from the wide meadow walk still lost that span. Staying put cost the same repair. The UI recorded both the order and her arrival; it arrived too late to matter. The reproduction used the [source patch](timing-check/pre-fix.patch) with SHA-256 `d7a301a363df1982c233fe054d82ba6c738249ec87556ae3e9a9d065423e6ded` on base `c68e769`. [Immediate response](timing-check/ordered.json) · [Idle control](timing-check/idle.json) · [Live order](timing-check/live-order.jpg) · [Repair bill](timing-check/after-4.jpg)

An independent player finished this build from the tents. On watch four the warning gave roughly ten seconds. Maud's move from the gate to the meadow showed twelve seconds and the wall split. The player posted residents separately, and by sunrise on watch eight Maud could turn back a band from the meadow. At the ninth dawn all four people and three sacks survived. Bram held the back span, but with all four people posted the paid Stores had no one to fill them. The player wanted to try the lookout to free a worker. [Player’s unedited notes](timing-check/player/play-log.md) · [Order on watch four](timing-check/player/04-watch-4-travel-time.png) · [Ninth dawn](timing-check/player/07-watch-9-result.png)

## Frozen game and ordinary route

The [review build](http://127.0.0.1:14825/) is a production build of `4f4f2d414c0e1db7f42aa72acb1e8faf98c8a115` from a clean archive. All [47 tests passed](test-results.txt) and the [production build succeeded](build-results.txt). The fresh player started from the ordinary entry with an empty browser session. The fixed map is Alder Bend. Every recorded game began with two tents, Maud, Nell, Bram, two gold and three sacks.

| Watch | Decision and consequence |
| --- | --- |
| 1–3 | Spend the starting two gold on the work yard. Maud guards the cart while Nell works. The first night has one prowler. Each dawn pays two for camp work and one for Nell. Upgrade the main tent to the rough hall for two, then to the timber hall for two. [Night](day-nine/night-one.jpg) · [First receipt](day-nine/settled-1.jpg) |
| 4–6 | Buy the wide meadow fence for two, raise that same fence for two and convert the track span to a gate for one. Maud stays on the meadow. The next watch reaches the track gate and splits it. The sixth dawn brings the treasury to nine. Pay eight for a lookout platform and post Nell. [Platform purchase](day-nine/bought-lookout.jpg) · [Nell's order](day-nine/assigned-lookout.jpg) |
| 7–8 | Bram works the yard while Nell watches. Spend four on a cottage. At first light a band of three approaches the back span. Order Maud from the meadow when the marker shows sixteen seconds. She crosses the yard and drives the band away. Rowan moves into the cottage at settlement, with three sacks and three gold. [Live cue](day-nine/first-light-cue.jpg) · [Maud moving](day-nine/first-light-movement.jpg) · [First-light result](day-nine/settled-8.jpg) |
| 9 | The river span splits. Camp work pays two, Bram at the yard adds one and Rowan adds one. The treasury moves from three to seven. The player can repair either span for one or build Stores for five. Building Stores leaves two gold. [Dawn](day-nine/settled-9.jpg) · [Paid Stores](day-nine/bought-stores.jpg) |

The [uninterrupted route](day-nine/nine-watches.webm) and [visible game text and purchases](day-nine/session.json) preserve the same residents, shelter, track gate, damage, sacks and treasury through the ninth watch. Waiting during ninth-watch preparations left the treasury unchanged.

## Matched gate and Stores controls

- On the wide meadow layout, Maud starts on the meadow walk and the track becomes a gate after watch three. A live order at the next cue sends her across and saves it. With identical purchases and no order, the track splits and costs one gold to repair. Converting the back span instead sends the unattended watch there and that span splits. [Live order and hold](gate/session.json) · [Stationary control](stationary/session.json) · [Changed gate](changed/session.json)
- The first-light layout replay holds watch eight, all four named residents, seven gold, three sacks and a three-figure band constant. The track and back gates get different approach cues and different damage. Repeating the track layout and repainting only the hall both reproduce the original trace. In a separate watch-eight pair, both camps have the same three people, two gold and a purchased platform. Leaving it vacant gives sixteen seconds at the first track cue. Posting Bram gives nineteen. [Inputs](layout-controls.mjs) · [Results](layout-controls.json)
- On a separate ordinary route, workers stock the paid Stores. Leave the cart unguarded on watch six. The prowler takes a sack, Stores replaces it and a working villager banks another sack. The dawn shows three on the cart and one in reserve. [Observed accounts](stores/session.json) · [Sixth dawn](stores/settled-6.jpg)

This timber encounter sends one band along an approach. The later campaign still needs distinct cooperating groups, exposed civilians, a refuge decision and population defeat. The paid lookout accepts a player-chosen site and staff. Its current warning bonus applies to the active approach across the map.

## Reproduction

From a clean checkout of the pinned game, run `npm ci`, `npm test` and `npm run build`. Serve its `dist` on localhost. The Python scripts use Playwright with local Chrome, normal controls, production WebGL and a fresh 1280 × 720 viewport. Run the following from the checkout containing the evidence scripts.

```sh
r=docs/evidence/camp-to-castle/round-05
url=http://127.0.0.1:14825/
out=$(mktemp -d)
python3 "$r/nine-watches.py" "$url" "$out/nine"
python3 "$r/gate-watch.py" "$url" "$out/track" --respond --expect hold
python3 "$r/gate-watch.py" "$url" "$out/idle" --expect damage
python3 "$r/gate-watch.py" "$url" "$out/back" --gate back --expect damage
python3 "$r/stores.py" "$url" "$out/stores"
node "$r/layout-controls.mjs" /path/to/pinned-checkout
```

## Independent comparison

The critic watched six independently labeled, uncut excerpts at normal playback speed. Only the two videos in each pair and the job to judge were available in the review room. The games have recognizable visual styles. The gate and dawn comparisons use the prior ordinary timber game. The watch comparison uses the shipped Nordfels river encounter at 0:21.25–0:34.75. Each watch excerpt runs from its cue through the response at the original play zoom. The durations differ because the encounters resolve at different speeds.

| Job | Pick | Remaining difficulty |
| --- | --- | --- |
| Locate and buy the gate | **B, candidate.** At 0:02–0:03 bright uprights identify the opening, and one gold leaves the treasury on commitment. | After the camera pulls back, the panel partly covers the completed gate. [A](gate-review/blind/A.mp4) · [B](gate-review/blind/B.mp4) · [Key](gate-review/key.json) |
| Understand the ninth dawn and the next purchase | **B, candidate.** At 0:03 the three named income lines reconcile three gold becoming seven. Stores and two repairs have readable prices. | The consequences of postponing each repair are harder to judge. The ordinary replay separately shows the completed Stores purchase. [A](dawn-review/blind/A.mp4) · [B](dawn-review/blind/B.mp4) · [Key](dawn-review/key.json) |
| See the threat, response and outcome | **A, candidate.** At 0:01 the back span carries the countdown. At 0:04 the order marks Maud’s destination. By 0:22 the approaching figures have turned back. | The retreat message appears while Maud is still moving. The exact instant her intervention works could read more clearly. [A](watch-review/blind/A.mp4) · [B](watch-review/blind/B.mp4) · [Key](watch-review/key.json) |

[Unedited blind verdict](critic.md)

## Independent play on the frozen build

A second fresh Sol-high player received the ordinary build and “Grow Alder Bend into a working settlement with a defensible gate, and keep its people safe through the end of the ninth watch.” They chose their own positions and purchases. They ended watch nine with four residents safe, all three sacks, a staffed lookout and six gold. They repaired the back span for one and kept five for Stores. Their favorite moment was seeing three red hoods outside the wall in warm sunrise while Maud ran the deck. They would play again to try reserve grain.

On watch four they saw six seconds to contact against a twelve-second walk. Maud could see the prowler en route. On watch nine she was still moving when the back span split. The player said screenshot and input latency consumed some of the time, so these observations describe the decision they faced. The paired live controls above measure the immediate response. They asked for a route preview marking the first point with a clear view of the approach. The critic independently found the precise instant of intervention unclear. Carry both observations to the next builder, along with the gate preview, named income and sunny encounter that worked.

[Player’s report](player/critique.md) · [First impressions, decisions and reasons](player/playtest.md) · [Watch four](player/05-eta-and-footsteps.png) · [First light](player/06-first-light-raid.png) · [Ninth dawn](player/07-dawn-after-watch-9.png)

The changed-gate controls, paid work, usable purchases and independent play resolve the two-round timber stall. The early human review was recorded on the preceding timber build. The full castle journey, later raid systems, four-stage art review, final human pilot and owner sign-off remain open.
