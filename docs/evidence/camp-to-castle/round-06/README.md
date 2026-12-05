# First masonry at Alder Bend

**Round opened 6 December.** The prior playable revision is `4f4f2d4`. Its independent player ended day nine with a repaired timber gate settlement and five gold, enough for Stores. They wanted to see where Maud would first spot an approaching group during a live order. The critic could read the gate preview and ninth-dawn income. They lost sight of the completed gate behind the panel and of the moment Maud's intervention took effect. [Played report](../round-05/player/playtest.md) · [Blind comparison](../round-05/critic.md)

The next playable goal is to commission masonry with earned gold, rebuild the player's existing entrance and upgrade the chosen palisade in sections. The ledger requires independent funding, a recognizable mixed-material phase, a connected circuit, retained gate behavior and usable posts on the original site. A later round will give the same settlement its inner refuge.

## Candidate and independent checks

The [frozen game](http://127.0.0.1:14828/) is revision `42f4658bc171acd828caba8c0d00bdf2509c5b6c`. A clean archive passed [53 tests](test-results.txt) and the [production build](build-results.txt). Tests include the closed/open gate, paid repair, a future stair obstructed by placement, a late signal, and the first point on a walking route from which Maud spots the prowler.

The [alternate progression](curtain-first.json) earns the work yard, then a meadow enclosure and a mason’s yard. It purchases all four stone runs before building any gate. The completed circuit still supports a new timber gate with a separate four-gold stone conversion. Trying to rebuild the wrong span as the gatehouse preserves the treasury. Reproduce with `node docs/evidence/camp-to-castle/round-06/curtain-first.mjs /path/to/pinned-checkout`.

The independent player received a single running game prepared entirely through ordinary input. At watch seven this settlement has a wide meadow line, a barred Track gate, six gold, all four residents and all three sacks. Both the Track and Meadow spans carry paid repair decisions. [Every action to reach the start](player-start/start.json) · [Starting view](player-start/timber-yard.jpg). The handoff left the game running in a private Chrome session with its prepared state in memory.

## Ordinary campaign

The [continuous recording](ordinary/masonry.webm) begins with the two tents, Maud, Nell, Bram, two gold and three sacks on the fixed Alder Bend map. The [opening account](ordinary/start.json) records the work yard, hall, meadow line, Track gate and Rowan's cottage. The [subsequent choices](ordinary/masonry.json) bring that same settlement to a connected stone circuit at the eleventh dawn. The river, cart and campfire stay in place throughout.

| Decision | Visible result |
| --- | --- |
| Try a Mason’s yard outside the enclosed site. Cancel and select a clear marked plot instead. | The invalid site cannot be confirmed. Cancel keeps six gold. The three-gold purchase leaves three and commissions two independently priced masonry jobs. [Rejected plot](ordinary/invalid-mason.jpg) · [Preview](ordinary/mason-preview.jpg) · [New yard](ordinary/working-mason.jpg) |
| Repair the Track gate, put Maud on its deck and preview the four-gold gatehouse. Cancel once, then commit. | The gatehouse replaces only the existing entrance. Maud holds the higher deck in the same spot. The gate remains barred until the player opens it, and bars again before first light. The adjoining runs remain timber. [Quote](ordinary/gatehouse-preview.jpg) · [Occupied gatehouse](ordinary/mixed-gatehouse.jpg) · [Open leaves](ordinary/stone-gate-open.jpg) |
| At first light on watch eight, send Maud from the gate toward Back. | The game estimates first sight in fifteen seconds while moving. Maud follows the route and turns the group back. Four people, three sacks and six gold carry into settlement. [Live estimate](ordinary/first-light-preview.jpg) · [Along the route](ordinary/crossing-the-yard.jpg) · [Result](ordinary/dawn-8.jpg) |
| Rebuild Back, River, Track and Meadow in that order, paying three gold per run. | Each intermediate purchase changes one section. The river-side timber splits on watch nine. The stone gatehouse chips on watch ten. Both cost one gold to repair and both bills persist until paid. The fourth purchase closes the circuit with all four residents, three sacks and three gold. [First run](ordinary/stone-back.jpg) · [Finished circuit](ordinary/completed-circuit.jpg) |

A second [ordinary replay](response/session.json) repeats round five's wide meadow yard, chosen Track gate and live fourth-watch order. At the first warning the map locates Maud’s estimated first sight roughly thirteen seconds along her path. The actual sight marker appears before she arrives at the post. [Before the order](response/live-cue.jpg) · [Order](response/live-order.jpg) · [Full motion](response/gate-watch.webm)

Reproduce the ordinary run with `python3 docs/evidence/camp-to-castle/round-06/masonry-run.py http://127.0.0.1:14828/ /private/tmp/new-masonry-run`. Use a new output directory. To recreate the player's in-memory start, run `python3 docs/evidence/camp-to-castle/round-06/timber_start.py http://127.0.0.1:14828/ /private/tmp/new-timber-start --review-port 14829` with a free loopback port. The matched response uses the preceding round's `gate-watch.py` with `--respond --expect hold`. Both recordings use ordinary Chrome WebGL at 1280 × 720. The independent player had a 1440 × 900 game window.

## Independent player

The fresh player received the running settlement and “Rebuild Alder Bend's timber gate in stone, complete a stone wall around the settlement, and keep its people safe.” Their first choice was the Mason’s yard. They mistook the translucent model for a confirmed site, then discovered that clicking its ring enabled the purchase. They paid for two repairs and the gatehouse before rebuilding the curtain. They completed all four spans after watch eleven with the gate barred, four residents, three sacks and three gold.

On watch seven the twelve-second approach looked reachable, but six seconds later the same order could no longer prevent a split. On watch nine they staged Maud by the central fire. At the river cue she could gain sight six seconds into her walk and turned back the prowler. They valued choosing a starting position and wanted an explicit deadline on the order itself. From watch nine they clicked the visible button automatically when the cue appeared. These later reactions establish that the outcome worked; their watch-seven decision better captures the uncertainty of a first-time response. They would continue to try a staffed platform and test how much time their stone walls bought them. [Full critique](player/critique.md) · [First impressions](player/first-impressions.md) · [Actions](player/actions.md) · [River order](player/22-watch-nine-ordered.png) · [Finished fort](player/27-finished-overview.png)

## Blind comparison and next round

The critic watched six complete, independently labeled clips at normal speed. **A placement, A gate, B watch** all identify this candidate under their separate keys. The placement pair matches the cost, site and confirmation of a new construction with Nordfels. The gate and watch pairs use the same layout, normal inputs and roster on the previous timber build. The two watch orders both succeed. Their comparison measures explanation of a hold; the late-order failure has separate model and played evidence. Distinctive art and menus can reveal the game to a familiar viewer.

- At 0:01 the yard preview and three-gold button identify the project and price. By 0:02 the receipt shows six gold becoming three. The panel partly hides the completed yard. [A](placement-review/blind/A.mp4) · [B](placement-review/blind/B.mp4) · [Key](placement-review/key.json)
- At 0:03.5 the stakes become doors, deck and pennants without losing the selected view. The watch panel still covers the gate when play resumes. [A](gate-review/blind/A.mp4) · [B](gate-review/blind/B.mp4) · [Key](gate-review/key.json)
- At 0:01 the candidate predicts first sight on the route in thirteen seconds. Around 0:15–0:17 the actual sight marker stays at the corner while Maud continues toward the post. The panel eventually hides her body. [A](watch-review/blind/A.mp4) · [B](watch-review/blind/B.mp4) · [Key](watch-review/key.json)

[Unedited verdict](critic.md). Carry both reviews into the inner-refuge round. Players need the order’s available window where they commit, unambiguous plot selection, and an unobscured view of the people and place they are trying to protect.
