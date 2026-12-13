# Alder Bend campaign progress

This is the public record of the development rounds. The short commit IDs describe the local playtest builds. The full recordings, raw participant data and historical capture bundles stay in the local archive. The current build includes the [retrospective](Parapet-retrospective.md), the [coverage ledger](#coverage-ledger) and reproducible checks below.

## Replaying the campaign

The ordinary castle replay began with four gold and finished Day 16 with 31 after earning 200 and spending 173. Fifty paid defenders held against 100 attackers. The recovery run lost two sacks on Day 7, spent one gold on a repair and held on Day 8. [Castle account](evidence/camp-to-castle/round-34b/campaign/castle/trajectory.json) · [Recovery account](evidence/camp-to-castle/round-34b/campaign/recovery/trajectory.json)

| Developed Castle on Day 16 | Recovery on Day 8 |
| --- | --- |
| ![Day 16 hold](evidence/camp-to-castle/round-34b/campaign/castle/day-16-result.jpg) | ![Day 8 hold after a breach](evidence/camp-to-castle/round-34b/campaign/recovery/day-8-result.jpg) |

Run `npm ci`, `npm test` and `npm run build`, then serve the production game with `npm exec vite -- preview --host 127.0.0.1 --port 4173 --strictPort`. With Chrome, Python Playwright and Pillow installed, run these commands in a second terminal from the repository root. Choose fresh output folders for each run.

```sh
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:4173/ /tmp/parapet-castle castle
python3 -B docs/evidence/camp-to-castle/round-27/campaign.py http://127.0.0.1:4173/ /tmp/parapet-recovery recovery
python3 -B docs/evidence/camp-to-castle/round-34/controls/hammer.py --port 4173 --alias B --output /tmp/parapet-menu --first-light
```

<a id="round-34b"></a>

## Round thirty-four follow-up reviewed · Comparing project prices

On `4a75d0a` the fresh portrait player used their four starting gold to build a Track fence, pitch a guard tent and hire the guard. They posted the guard to the cart. At night the construction controls disappeared, the player read the coverage cue, and all three sacks survived. The blind reviewer preferred the priced portraits on desktop and phone. The player wanted names and prices on both fence outlines before choosing a line, and saw two tent placement controls overlap on their phone. All 92 tests, the ordinary Day 16 castle and the Day 8 recovery passed. The build is ready for owner review.

<a id="round-34"></a>

## Round thirty-four reviewed · Choosing what to build

On `66a6bc8` the fresh player set their cottage entrance toward the path, saw Rowan fill the fourth bed and could explain the extra gold expected next dawn. The open menu, tooltip and hammer disappeared on the first night and at the start of the Day 7 siege. The ordinary campaign held Day 16 with 50 defenders against 100 attackers. The recovery replay repaired the Day 7 breach and held Day 8.

<a id="round-33b"></a>

## Round thirty-three follow-up reviewed · Seeing the two lines meet

On `99c7024` the fresh player recognized the field order immediately, watched six knights ride into the attackers while twelve archers fired, and held Track at full strength. Their next order moved 32 defenders to Track, exposing the flanks. They lost two sacks and three soldiers and wanted to try Day 13. The blind critic preferred B for showing the broader contact, individual losses and retreat in the ordinary camera. The exposed Back wall was easier to see in the previous wider view. In the matched 28-soldier deployment, six defenders fell. The ten-soldier field deployment held all three sacks with four casualties. All 92 tests, the ordinary Day 16 castle and the paid recovery passed. Next feedback for the builder concerns showing the size of a wall order before committing it and keeping the threatened rear in view.

<a id="round-33"></a>

## Round thirty-three reviewed · Armies at first light

On `64bf4d0` a fresh player fielded six knights and twelve archers, reinforced the rear with eight infantry and held Day 12 with all fifty defenders and three sacks. The gate order worked at the first click, but the player missed the acknowledgement. A separate all-melee deployment won at Track and lost two sacks at Back. The blind critic chose B and could see mounted and foot troops engage, a cart fall and the attackers retreat. The contact was small and low in the frame. Both reviews went back to the builder for a broader front and clearer camera framing. All 92 tests, the ordinary castle and recovery branches passed.

<a id="round-32b"></a>

## Round thirty-two follow-up reviewed · Through the fence opening

On `5fd0516` a fresh player chose **Guard grain**. At 90 percent of the watch, before any sunrise message, they described the raised lantern, prowler turning and running through the opening, and guard holding his post. They were sure about the retreat and missed the entry. The blind critic chose the longer visible escape. The uncovered game still lost one sack. All 91 tests, the ordinary castle campaign and paid recovery passed. The next slice applies the same ground-level readability to the earned fifty-versus-one-hundred first-light battle.

<a id="round-32"></a>

## Round thirty-two reviewed · The guard’s lantern

On `3fcad3a` a fresh player built the fence and tent, hired a guard and kept Maud at the rear. Held at 82 percent of the first watch, they could identify the red hood and the guard's lantern but missed how the figure left. Dawn confirmed all three sacks were safe. The blind critic preferred B and could follow the brief retreat frame by frame. Both observations went back to the builder for a longer visible withdrawal. The next army trial will begin at an earned first-light siege with fifty defenders and a hundred attackers.

<a id="round-31"></a>

## Round thirty-one reviewed · Reading the hire on a narrow screen

On `49ce4ba` a fresh portrait player turned the four starting gold into a fence, tent and guard, chose **Guard grain**, and posted Maud at the rear fence. Dawn credited the hired guard, paid two gold and showed three sacks. A separate live warning replay sent him with less than a second left; waiting cost a sack. The blind critic preferred the clean handoff from tent to guard with and without money for a second recruit. The clock appeared at nightfall, advanced in darkness and disappeared at sunrise. All 90 tests, the ordinary castle and the missed-defense recovery passed. The player would continue, although the prowler turning away was harder to see than the sunrise verdict. Both reviews went to the builder. This slice is ready for owner review; human sign-off is open.

<a id="round-30"></a>

## Round thirty reviewed · The first tap and the grain post

The fresh landscape touch player recruited with the starting four gold, sent the hire to **Guard grain**, and posted Maud inside the rear fence. Dawn credited the guard for driving off the prowler and paid two gold with all three grain intact. The blind critic preferred the first-tap purchase and named assignment. A portrait comparison still showed transaction feedback overlapping the selected soldier's controls.

<a id="round-29"></a>

## Round twenty-nine reviewed · Hiring and posting the first guard

At the starting tents a fresh player hired the first guard, posted him beside the grain, and held the first watch with Maud at the track opening. A separate player-input replay issued the order with less than one second displayed and received explicit guard credit at dawn. The blind critic preferred the stable desktop hire, named soldier, live warning and clock that appears for night. An immediate phone tap from Pitch to Hire still missed, and the fresh player wanted the grain cart to be available as a named daytime post. Both findings went into the follow-up.

<a id="round-28"></a>

## Round twenty-eight reviewed · Sending the guard to the grain

The wooden-fort player selected their first paid guard, pressed F at the warning and watched Maud leave her own post. In `ae18a99`, the blind critic saw the guard march to the grain while Maud kept her rear post and chose that build for the command. The fresh player assigned Nell to the grain and kept all three sacks, but initially mistook Maud for the hired guard and missed the warning window. Their first ground order reached the guard at dawn. The player would try posting him earlier on another watch. The ordinary castle and missed-defense recovery replays passed. Soldier identification and warning timing went back to the builder for owner review. Human sign-off is open.

<a id="round-27"></a>

## Round twenty-seven reviewed · Building a wooden garrison

The fresh player used the bottom hammer, spent the opening four gold on a Track fence, Guard tent and first guard, then invested in the work yard and timber hall. Two guards kept the grain safe through dawn four. The player wanted to save for the seven-gold palisade. A separate castle replay paid 59 gold for the gatehouse and four stone spans and held 100 attackers on day sixteen. The blind reviewer preferred the new construction and recruiting controls. One night shortcut still dispatched Maud when a guard was selected.

In the prior ordinary replay, one preparation phase on day twelve funded the mason's yard, stone gatehouse, all four stone curtain spans and the Shell keep. The gatehouse and four spans together cost sixteen gold.

<a id="round-26"></a>

## Round twenty-six reviewed · Turning a building

New buildings snap to eight directions on `5c77a08`. A fresh player placed a cottage facing the hearth and watched Rowan move in at the first dawn. The blind reviewer preferred the repeatable facing and the match between the ghost and the finished house. Both found the doorway harder to read in the ghost. The touch control returned to the starting image after eight turns. The ordinary replay still earned fifty soldiers and held the castle against a hundred.

<a id="round-25"></a>

## Round twenty-five reviewed · Finding the fence and the warning ring

The previous player missed Track rails at (590, 520) and found them two pixels lower. On `0931f5c` both clicks selected the rails. The wood warmed under the pointer on the low fence and finished palisade. A fresh player found **Raise fence**, paid for its work yard, posted Maud by the cart and kept all three grain. They read the sunrise payout and wanted a second watch to try the palisade. They could follow the footprints but missed seeing who turned the prowler away. The blind critic chose B for its visible timber response, separate actions and acknowledged order at the warning ring.

<a id="round-24"></a>

## Round twenty-four reviewed · Reading the map

The owner found several overlays competing with the settlement. In the recorded opening, hovering over the fence added a rails card, clicking the fence while the rough hall quote was open left the quote on screen, and moving the pointer moved Maud's displayed range. On `70fcff4` the range followed Maud, the hall offer yielded to a fence click, and the player raised the palisade and identified all three gold of daily earnings. The critic preferred the new HUD. The player still missed a rail with a near click, and the critic found hover too faint.

<a id="round-23"></a>

## Round twenty-three reviewed · Posting Maud to a threatened wall

The previous player selected **Post Maud** and saw Bram take her place on Back wall. Independently replaying their recorded purchases and inputs reproduced the failure. The tested correction sends Maud when the warning names her, finds a nearby free spot on the same span and marks her as en route or posted. The fresh review started at the same earned day-seven fort, with Bram selected and two fronts forecast.

The fresh player posted Maud to Back beside Bram and could see her reach the wall. They moved Bram to Track, started the siege and lost two sacks. They wanted to try day eight and could read the timers, but struggled to tell whether Bram helped or when the wall would break. The final-build campaign replay held a Developed Castle against 100 attackers and three siege engines on day thirteen. Player's wall order · Played critique · Castle remains held The blind critic chose the corrected order. Both critiques went to the builder. The remaining combat-feedback questions are the villager’s role, visible wall damage and the timing of the fallback.

<a id="round-22"></a>

## Round twenty-two reviewed · From probing watches to daylight battles

The fresh player grew the tents into a fort and held the first daylight army on day six. Days seven through nine were two-front daylight sieges. They lost the grain, built a timber strongpoint and kept all three residents. The independent replay funded a 50-person garrison and a Developed Castle, then held against 100. Surprise night raids are deferred.

| Check | Observable result | Status |
| --- | --- | --- |
| Opening and transition | The small camp sees at most six probing nights. A timber hall and gated palisade can bring the army earlier. | Day six at the earned fort, day seven at the untouched camp. |
| Subsequent defenses | After the first army, every subsequent attack opens at first light with untimed preparation. | Six consecutive daylight battles on days seven through twelve. |
| Earnings and stakes | Pay once per completed battle. A hold advances the army. A breach preserves the loss and repeats the tier the next day. | Fifty defenders held against 100. Posting the first four guards to the wrong side lost two sacks. A paid repair and new order saved the next day. |
| Pacing and feedback | A fresh player experiences the transition, and a separate critic compares the same earned timber fort on both builds. | The fresh player held day six and lost the following three sieges. Clicking **Post Maud** sent Bram. The independent critic narrowly preferred the new encounter. |

<a id="round-21"></a>

## Round twenty-one reviewed · Raising a garrison

The frozen campaign `950a437` supports a paid garrison, six escalating armies and siege engines on the same bend. Its ordinary replay earned the castle on dawn fourteen and fielded 50 soldiers against 100 attackers and three engines on watch 33. A fresh player earned Developed Castle at dawn thirteen. On watch sixteen they split six archers, four guards and Maud between Track and River and stopped all fourteen attackers.

| Project or system | Observable check | Status |
| --- | --- | --- |
| Guardroom and first recruits | The paid gate and Stores unlock the room. Paying recruits puts troops in the settlement. | Paid four gold for the room and one for each of four guards. |
| Wall orders | A selected company reaches its chosen span. Posting it changes that span's defense. | Posting four guards on Meadow stopped the attack. Sending them to River cost two grain. |
| Barracks, archery range and stable | The player can fund each building, recruit its unit type and distinguish the units in play. | All three built with earned gold. |
| Escalating first-light siege | A visible formation arrives in daylight. The player can identify pressure, issue an order and account for the result. | Six waves verified. A castle that skipped the Guardroom still saw an army on watch 20. |
| Large battle and siege engines | Reach 50 friendly troops and a 100-strong enemy through play. Show the units, an engine, and the outcome at ordinary zoom. | The garrison held three fronts at watch 33. |
| Fresh play and blind review | An independent player starts at the tents and attempts the defense. A separate critic judges matched gameplay evidence. | Independent player earned and defended the castle. Blind critic chose Alder Bend against the previous campaign and against Nordfels for cue to command to visible response. |

<a id="round-20"></a>

## Round twenty reviewed · The river bend

The forked alder, limestone shelf and river channel now mark the same site from the opening tents to the earned castle. A fresh player used the hearth and the track through their gate to orient at night. They finished the stone curtain at dawn nine with five residents and all three grain. The blind critic preferred the new bend in nine matched views and identified the uniform foreground cliff as the next art gap. The landscape build is ready for owner review.

<a id="round-19"></a>

## Round nineteen · Gate roads and approaches

The frozen build at `11a7708` brings the road through the chosen gate and shows footprints along the visible approach when the warning appears. The fresh critic chose it in seven matched views. The fresh player held Track and Back, repaired a missed Meadow strike, and reached dawn nine with four residents, three grain and five gold. Both castle branches separately reached dawn eighteen with five residents intact. The reviews went to the builder, and the build is held for human art review.

<a id="round-18"></a>

## Round eighteen reviewed · Settlement art

The authored build at `417abb8` and frozen Round 17 control reached Developed Castle at dawn fourteen and brought all five residents through the watch-eighteen breach. The fresh art critic chose the authored build, and the fresh player grew the camp from two tents to five residents by dawn nine. Both reviews went into Round 19. The critic wanted a clearer approach from the treeline to Back. The player wanted distinct refuge previews and a readable Stores prerequisite.

## Earlier progression reviews

<a id="round-17"></a>

**Round seventeen reviewed.** The construction build assembles a paid yard, hall and rails on their footprints in front of the player. The blind critic picked the candidate against both the prior build and Nordfels. A fresh player built the cottage and rough hall, welcomed Rowan and reached dawn three. The ordinary replay reached Developed Castle at dawn fourteen and kept all five residents through watch eighteen.

<a id="round-16"></a>

**Round sixteen reviewed.** The current build gives the rough hall a plank door and canvas gables. A fresh player bought the hall on the tent site after the first watch. The blind critic preferred the repaired model from the front and rear.

<a id="round-15"></a>

**Round fifteen reviewed.** On the night-clock build a fresh player used Midwatch and Near dawn to judge when the payout would arrive after Maud turned someone back. By dawn three they could identify Rowan’s cottage income and wanted a second home. They reached dawn nine, repaired the Back span, and stopped with five residents, three grain and six gold. They would keep playing. The blind critic picked the new clock. Watch three felt passive, and on watch nine the player first saw Back’s warning too late to send Maud.

<a id="round-14"></a>

**Round fourteen reviewed.** On the frozen build, a fresh player found Maud’s order, kept all three sacks, bought a second cottage, and put Bram into the work yard’s second job. They reached dawn nine with five residents, eight gold and six earned that dawn. The blind critic preferred the candidate. Both reviews found the small dial difficult to read against dawn.

<a id="round-13"></a>

**Round thirteen reviewed · owner decision on the first order.** The timber build gave a fresh player a reason to move Maud. They guarded their new Track gate on watch seven, then redirected her to Meadow to turn back the first-light group. They reached dawn nine with five residents, seven gold and two grain. They found the fence upgrade that eluded the previous player. Both players lost grain before discovering how to post Maud. This repeat meets the two-round review boundary.

<a id="round-12"></a>

**Round twelve played through dawn nine.** The four-gold opening passed its dawn-three agent playtest. The player identified Rowan’s cottage work and bought the second home for its bed and recurring income. At dawn nine they had 20 gold and still wanted to strengthen the meadow fence. They had found the mason’s yard and missed the upgrade on the fence itself.

**By dawn three, a fresh player can point to a resident they brought to Alder Bend, show what that person does, and name the next purchase they are saving for.** The player chooses what to save for. Wanting another cottage is a design hypothesis to test.

Start the next economy round with four gold. A cottage makes room for a named arrival. A work yard and a low fence offer productive work and early protection. Show a worker taking up the job in the settlement and its expected dawn earnings beside the gold total. Keep each arrival tied to a paid bed and settle the actual earnings at dawn.

Give a fresh player only the running build and “Grow Alder Bend and keep its people safe.” Record their unaided session through day nine. Use the recording and the player's account to identify their first desired upgrade, what prompted it, and any watch spent solely waiting to afford it. Capture whether they want another cottage and whether they choose to continue. A separate critic picks between matched, unlabeled opening clips. Feed both critiques into the next change.

After the opening passes in play, test the hall's second crew and how the next watch responds to the player's gate. The campaign's existing art review, failure replays, human pilots and owner sign-off still apply.

## Reviewed builds

<a id="round-11"></a>

**Round eleven watch-button review · 7 December 2026.** The playable build puts Begin watch at the bottom center and keeps the hearth clickable. A fresh player started the watch there, saved all three grain and used the same button at dawn to prepare the second watch. The blind critic preferred the visible button.

<a id="round-10"></a>

**Round ten placement review · 7 December 2026.** The playable build fixes the footprint on the first click and turns the building to face the pointer. The next map click commits the building and its entrance. One fresh player aimed the work yard at the campfire and earned Nell’s extra gold at dawn two. The critic chose this gesture over the previous build and its purchase feedback over the Nordfels excerpt. Staff assignment feedback confused the player.

<a id="round-9"></a>

**Round nine reviewed · paused at the perimeter art boundary · 7 December 2026.** In the playable build, select a building on its model. Affordable construction stakes sit in the scene. A fresh player earned the Great tower and protected four people and one sack through watch fourteen. They spent two dawns looking for the tent upgrade and learned late that their fence ruled out the Shell keep. A separate eighteen-watch run earned the Shell keep and Developed Castle. The blind critic preferred the taller keep and first-light approach, and preferred Thronefall’s placement. The gate and perimeter composition still fail the art review across rounds.

<a id="round-8"></a>

**Round eight reviewed · 6 December 2026.** The frozen HUD is `5246965`. Gold, grain and beds sit across the top. The tent, timber stack, hearth and marked plots take input directly. Desktop, touch and keyboard checks passed. One uninterrupted replay reached Developed Castle and brought all four residents through the eighteenth-watch breach. A fresh player chose Track and reached the ninth dawn with four residents, three sacks and seven gold. The blind critic preferred the HUD on all five tasks. The wider campaign is paused at the art review boundary. Two consecutive independent reviews found that the keep and gate sit too low to define the mature castle.

<a id="round-7"></a>

**Round seven owner review · 6 December 2026.** The playable castle is `7823b0f`. A continuous run from the tents earned Developed Castle, and an independent player kept Maud, Nell, Bram and Rowan safe through watch eighteen. The blind critic preferred the new siting and live-order cues, and narrowly preferred the previous gate conversion. Across rounds six and seven the ordinary preparation and dawn panels still obscured the gate. This triggers the two-round review boundary. The owner rejected both a permanent side panel and the card as the primary interface.

<a id="round-newcomer"></a>

**First newcomer reached day nine and requested changes · 5 December 2026.** The session on `5ca1394` ended with four residents, three sacks, three gold and a fifth split at the meadow span. The player's gate was on the track. They asked to send Maud onto the threatened wall, upgrade the main tent in place, build a short fence first, and have something worth earning and spending gold on after the early watches.

<a id="round-5"></a>

**Ninth-watch review · 6 December 2026.** A fresh player finished watch nine with all four residents and three sacks. They repaired the back wall and had five gold left for Stores. They called the first-light raid the high point and wanted to see where Maud could first intercept a threat before ordering her to move. The blind critic chose the candidate for the gate, ninth-dawn decision and live watch.

**Pinned revisions.** Campaign base `6e992020846f7fae3758bdd8b09d2986d5cc765c` is the fetched `origin/main`. The regression comparison is the PR #13 merge `f0f0c42dc8d9eae7a69f0831ba5e6aafd64548d2` (PR head `a526e659683aed4c9714692d2192d2ee04143563`). The game source and committed project graph match between these starting revisions.

## Sources

- The [Crestfall brief](references/crestfall-game-design-brief.md) supplies the settlement's look, how residents spend their day and the preparation, watch and dawn rhythm. Measure the proposed 20–30 minute duration in ordinary play.
- The [architecture tree](parapet-tech-tree.json) supplies the unlock rule and physical effects. The [research note](medieval-fort-defence-research.md) informs places, materials and the difference between yard and refuge. The encounter design uses fictional game rules.
- The [original pre-round mockup](references/crestfall-castle-concept.png) shows how a sandstone circuit follows the bluff and how a tower, courtyard residents and approach road read at play zoom. The original-named PNG supplied alongside the checks matches the image fetched from Git (1672 × 941, SHA-256 `6235903f6d49be2ad881828bbe76d090a38435ea21c2b1d1cb209318521fac6f`).
- Two continuous Nordfels excerpts show a footprint and three-coin commitment at **0:10.50–0:14.50**, then a river-bend warning and response at **0:21.25–0:34.75**. [Nordfels source](https://www.youtube.com/watch?v=VVkJpOCJ34Y)
- The baseline playbacks and reproduction commands cover the default entry, both watches, the old chapter button, a missed opening and the study cottage. Baseline checks passed 35/35 and the production bundle built from a clean archive after `npm ci`.

## Playable slices

Each slice below can take more than one round. Each round changes one primary gap, keeps the previous playable build, and ends only after an independent played critique and a separate blind comparison. The coordinator uses Astra. Each builder, fresh player and fresh benchmark critic runs on the local Mac with explicit Sol high selection.

| Slice | An in-world goal | Exit evidence |
| --- | --- | --- |
| 1 · Make room | Keep the grain or absorb a theft, build a home and welcome a neighbor. | Follow the first three dawns on the same bend. Show a housing purchase, empty bed before arrival, named arrival, and the gold and sacks carried through the old handoff. |
| 2 · Timber yard | Bring everyone under a roof and keep the timber fort standing. | Place hall and yard, enclose and expand, convert a span, staff the lookout, use Stores, survive a missed watch and pay for a repair. Pause for an unaided newcomer at the first complete opening-to-timber review. |
| 2a · Stand on the threatened wall | Choose a resident, send them to the split span after repairing it and protect the grain. | Right-click ground or any intact raised walk. Follow a named resident to the chosen spot. Primary-click clear ground to deselect. Compare an attended and unattended watch. |
| 2b · Grow the original camp | Improve the main tent and enclose the yard a little at a time. | Buy a primitive hall on the main tent site, then the timber hall. Build a low wooden fence, then raise the chosen enclosure into a walkable palisade. Show each stage at play zoom. |
| 2c · Give the ninth dawn a decision | Earn the next improvement through the people and places you kept safe. | Play at least nine watches, reconcile changing income and repair costs, and make a consequential purchase after the timber gate. |
| 3 · Rebuild in stone | Rebuild a familiar entrance and give the settlement a refuge. | Fund the gatehouse and individual curtain spans in place. Compare the two strongpoint conversions on compatible sites, including a rejected shell site. Fit either refuge and earn the castle milestone. |
| 4 · Defend a changed settlement | Use a recruit, protect the people during a breach and recover at dawn. | Exercise group orders and outer works, choose between posting and fallback, see an actual defeat, and replay the same fictional encounter across layout and cosmetic controls. |
| 5 · Full journey | Grow the camp into a castle and keep its people safe. | Uninterrupted ordinary run, branch and failure replays, blind interaction and four-stage art reviews, four first-time human sessions and owner sign-off on the reviewed build. |

## Coverage ledger

Every system and project below is required unless its Scope cell says optional. A dash means no player-observable evidence on a candidate revision yet. For each pass, replace the dash with the exact candidate SHA and an action, time or frame a reviewer can reproduce. Recheck affected rows and attach final-build evidence before sign-off.

| System | Scope | Slice | Observable pass | Status | Local test revision |
| --- | --- | --- | --- | --- | --- |
| Early progression | Required | 1, 2c | By dawn three an unaided player identifies their new resident, that resident’s job and a desired next purchase. Follow the same run through day nine and report watches spent waiting for gold. | Rowan arrived at dawn two. The player understood the extra gold and bought a second paid bed at dawn three. Watch seven was a wait; ten gold remained after it and 20 at dawn nine. The next intended fence upgrade was hard to find. | `8125a80` |
| Starting settlement | Required | 1 | Open the default entry to Maud, Nell, Bram, two tents and a recognizable river bend. | The two tents start beside a forked alder above the bend, with the original residents, four gold and three occupied beds. | `91b487b` |
| Continuous site and people | Required | 1–5 | A landmark, named survivors, a chosen post and build positions match across the old second dawn through the castle. | The wide Meadow yard, Track gate, both cottages and five named people carried through the eighteenth-watch breach. | `8125a80` |
| Continuous accounts and damage | Required | 1–5 | Reconcile treasury, inventory, projects, theft, damage and repairs at each key dawn. | The same five residents, paid works, damaged spans and grain accounts persisted into watch nineteen. | `8125a80` |
| Housing | Required | 1 | Pay for a home, see its footprint and an empty place before another person arrives. | Each four-gold cottage opened one empty bed, followed by a named arrival at dawn. | `8125a80` |
| Arrivals and civilian life | Required | 1–2 | A named newcomer takes a vacant place at dawn and joins the working settlement. At capacity the population stays put. | Rowan and Tess moved into separate homes and earned recurring income. Five occupied beds remained through watch eighteen. | `8125a80` |
| Shelter and fallback | Required | 1–4 | Observe civilians take shelter, remain at risk as the yard opens, and use an available refuge. | All five sheltered and recovered one protected sack in the ordinary breach. Both refuge branches and a missed fallback were exercised. | `8125a80` |
| Earned and spent gold | Required | 1 | Idle during preparation, record unchanged balance, finish a watch and reconcile income, purchase and remaining gold. | Waiting in first-light preparation left the treasury unchanged. Settlement earnings, daytime supplies and defense reward paid once after battle. Six wins paid 9 through 26 gold and funded the expanded army. | `5910406` |
| Direct resident orders | Required | 2a | Right-click a destination on ground or a raised ordinary span. See a named resident walk there, deselect with a primary click, observe the post influence a watch. | The first cue offers a direct order for Maud and the manual right-click alternative. A neutral ground click deselects. Once she holds the threatened span the cue confirms coverage. On the daylight build the fresh player also posted Maud beside another resident on Back and saw her reach the wall. Wall order and arrival. | `8010ea4` |
| Main tent to hall | Required | 2b | The main tent itself becomes a primitive first hall, then a full timber hall, retaining its site, people and shelter. | The player upgraded the original main tent to the rough and finished hall after discovering the tent itself could be selected. Finding the first upgrade took them two dawns. | `9dcaefd` |
| Fence to palisade | Required | 2b | Start with a visibly low wooden fence and raise the same chosen enclosure to a walkable palisade. | The independent player built low rails, lost a sack over them, then bought a yard and raised the original enclosure. | `ed9e206` |
| Income and choice through day nine | Required | 2c | Housing and useful work support new spending decisions. Show a reachable, functional investment beyond repeated repairs at the ninth dawn. | Both fresh players wanted a second home for its bed and income and went on to masonry. The first hired a second yard worker and reported no watch spent solely saving. The second spent watch three waiting for the cottage payout. | `8010ea4` · `67e709f` |
| Preparation and manual start | Required | 1–4 | Issue a preparation order, wait, start the watch by choice and see spending close during action. | The night watch starts in one click. Daylight preparation held the same treasury and army for 40 simulated seconds. An order to a threatened span preceded the manual start. | `5910406` |
| First watch | Required | 1 | Face one prowler, show a timely response and separately miss it for a limited, explained loss. | Loss and hold verified | `5ca1394` |
| Live individual orders | Required | 1 | Order a named resident after dusk and see movement affect the outcome. | At first light, the Back span showed one send deadline. In matched Track controls, an order after four seconds held that gate. Five seconds damaged it. | `9dcaefd` |
| Dawn resolution | Required | 1–4 | Explain the result, residents, losses, income and next affordable action on the next preparation screen. | Ninth dawn itemizes earnings, damage and affordable choices | `4f4f2d4` |
| Placement and rejection | Required | 1–3 | See price, effect and valid footprint. Hover an invalid location, reject, cancel and verify no charge. A confirmed placement costs once and appears in the chosen spot. | The first stake or site click fixes the footprint. Aiming rotates the entrance and the second map click spends once. Invalid sites, blocked facings, cancellation and a camera drag preserve the treasury. | `85f454e` |
| Conversion and upgrades | Required | 2–3 | Preview an eligible structure, convert it in place, identify the visible material change and reconcile the cost. | A paid rotated strongpoint on the fixed shelf kept its approach stair and door through the stone Shell keep conversion and shelter order. | `85f454e` |
| Perimeter expansion | Required | 2 | Pay to extend a connected yard around a chosen area, retaining compatible structures and posts. | Untested | — |
| Persistent damage and paid repair | Required | 2–4 | A damaged component remains visible into preparation. Observe the quoted price, pay and use the repaired component next watch. | A first-light breach at Track cost two sacks. The player repaired the timber gate for one gold the next day and successfully defended it. | `5910406` |
| Recovery economy | Required | 2 | Miss the opening watch and pay for an affordable repair once offered, then reach a defensible timber fort without recruitment or a restart. | Opening to timber verified | `5ca1394` |
| Architectural unlocks | Required | 2–3 | Demonstrate all prerequisites and at least one member of each nonempty alternatives list. Explain locks and insufficient funds in the UI. | Both eligible refuge routes and the Stores requirement verified. Paid Guardroom verified in round 21. Outer works outstanding | `7823b0f` |
| Recruitment and group orders | Required | 4 | Recruit through the Guardroom, combine the recruit with another resident, issue a live group order and see both respond. | Issued an accepted live order to Maud and one paid guard during the fourteen-strong attack. | `950a437` |
| Daylight and night encounters | Required | 2c–4 | Record a lone night prowler and a larger first-light group, with readable light, cues, live orders and a coherent end-of-watch account. | The camp faced its opening prowlers after dark. A gated timber hall brought the first army on day six. An untouched camp transitioned on day seven. Later defenses stayed in daylight. | `5910406` |
| Layout-sensitive escalation | Required | 4 | At fixed seed, round, roster and budget, move the opening and observe the next round change. Repeated and cosmetic-only layouts reproduce the original pressure. | Two low fences directed the group through different physical openings. Moving a gate changed the warning. Repetition and a repaint reproduced the original approach. | `8010ea4` |
| Coordinated groups and readable cues | Required | 4 | Distinguish two fictional groups in a later wave, see a directional cue before contact and issue a useful live order. Match the visible cue to a replay trace. | Watch 33 split across Track, Back and Meadow, with separate counts, contact times and shared consequences. | `950a437` |
| Hold and recoverable breach | Required | 4 | Capture a hold and a breach with people still at risk, a live response and a dawn bill that affects the following choice. | Open-gate evacuation and loss in ordinary play. Forced chipped gate, named response and paid repair in rules replay | `7823b0f` |
| Population defeat | Required | 4 | Lose the remaining population in play, see the cause and survival record, and choose whether to retry. | Untested | — |
| Developed Castle journey | Required | 3–5 | Reach the milestone from the tents through timber and mixed masonry on one uninterrupted default-entry run, without fixtures or optional recruits. | An uninterrupted ordinary replay earned Developed Castle at dawn fourteen and evacuated the same five people on watch eighteen. | `8010ea4` · `67e709f` |
| Alternate build replays | Required | 3–4 | From reachable states, exercise both mutually exclusive refuge routes, usable outer works, a staffed watch, Stores and the recruit. | Low-site tower and raised shell, staffed lookout and Stores exercised. Recruit exercised on the military build. Outer enclosure outstanding | `7823b0f` |
| Interaction review | Required | 1–5 | Win task-matched blind placement and raid-feedback comparisons with Thronefall. Audit an invalid placement and a non-default late raid. Capture independent live input impressions. | The critic chose this build for rotation against the preceding revision and the four-second purchase against Nordfels. The player completed the placement unaided. On the army build the fresh critic preferred the live four-guard command against Nordfels, and preferred the first-light battle against the preceding campaign. | `85f454e` · `950a437` |
| Art review | Required | 5 | Fresh critic checks camp, timber, mixed and developed views including active night at play zoom. Record each criterion, frame and biggest gap against the brief and mockup. | A fresh critic preferred the new landscape across stages. They recognized the alder, paid roads and nighttime threat cues. The foreground bluff still has long, uniform bands. Whole-campaign art and owner review remain open. | `91b487b` |
| Newcomer review | Required | 2 | Observe a real newcomer playing opening to timber unaided, document actions and address the review before expanding. | Played through day nine. Changes requested. | `5ca1394` |
| Final pilot and owner review | Required | 5 | Four new players, full unaided attempts, at least three of four meeting the four pilot tasks, and at least one unaided castle. Owner reviews the evidence and signs off. | Awaiting campaign | — |
| Sandbox | Optional | After core | Deferred to focus on the ordinary campaign. If tried, demonstrate unlimited construction on compatible sites and complete campaign save isolation. | Deferred | — |
| Sourced unlock cards | Optional | After core | Deferred. If tried, test one dismissible card with a direct source and record keep/defer after play. | Deferred | — |

### Architecture projects

| Project ID | Scope | Slice | Observable pass | Status | Local test revision |
| --- | --- | --- | --- | --- | --- |
| `camp` · Bluff camp | Required | 1 | Begin on the bluff with basic timber work, an open yard and Maud. | Verified on timber candidate | `5ca1394` |
| `hall` · Timber hall | Required | 2 | Build from camp and see villagers shelter inside. | In-place timber hall and shelter in use | `e3fff12` · `4cf3321` |
| `yard` · Work yard | Required | 2 | Build from camp and see structural timber become available. Basic paid repairs are available independently. | The player staffed the second paid job from the yard itself, earned one gold each for Nell and Bram, and another two from the cottages. | `8010ea4` |
| `wall` · Bank and palisade | Required | 2 | Use the work yard to enclose a defended space with the bluff and connected timber spans. | Chosen low fence raised on its line | `e3fff12` |
| `gate` · Timber gate | Required | 2 | Convert one palisade span into a working entrance with a post at the selected location. | Verified on timber candidate | `5ca1394` |
| `lookout` · Lookout platform | Required | 2 | Build after the palisade, choose an approach and post a defender there. | Paid platform and occupied raised post verified. Directional coverage still needs review | `4f4f2d4` |
| `watch` · Assign a watch | Required | 2 | Staff the lookout with an existing defender and compare earlier warning against the unstaffed case. | Bram reached the platform. Same first-light warning rose from 16 to 19 seconds | `4f4f2d4` |
| `store` · Stores | Required | 2 | Build after the hall, stage a reserve near yard or refuge and observe its contribution at dawn. | Five-gold Stores banked a sack and recovered a theft | `4f4f2d4` |
| `hold` · Timber strongpoint | Required | 2 | Build after hall and palisade and use this distinct fallback destination. | Four-gold strongpoint built on a chosen plot and used as shelter | `7823b0f` |
| `mason` · Mason’s yard | Required | 3 | Build after the work yard and unlock separately priced masonry projects. | Placed with earned gold. Both masonry jobs unlocked | `42f4658` |
| `stonegate` · Stone gatehouse | Required | 3 | Convert the existing timber gate with the mason's yard and see its identity and position carry over. | Bought in place for four gold. Original gate and post remain usable | `42f4658` |
| `stonewall` · Stone curtain | Required | 3 | Upgrade selected spans after yard masonry and palisade. See partial completion until the connected stone circuit closes against appropriate terrain. | Four paid runs complete a closed stone circuit on the existing line | `42f4658` |
| `tower` · Great tower | Required | 3 | With mason and hold, convert that timber strongpoint to a compact stone refuge on the same site. | The fresh player converted the original low-site strongpoint and defended the next watch. The peak can overlap the fixed HUD at the default Track framing. | `9dcaefd` |
| `shell` · Shell keep | Required | 3 | With mason and hold on suitable raised ground, convert that strongpoint to a walled precinct. Reject an unsuitable site. | The raised shelf accepts the in-place five-gold shell. Its width stayed 4.96 and its height increased to 8.97. The lower site still rejects the shell. | `9dcaefd` |
| `garrison` · Guardroom | Required | 4 | With timber gate and Stores, build a room beside the gate and see an available recruitment slot. | Built after a paid gate and Stores. | `950a437` |
| `guard` · Recruit a defender | Required | 4 | Fill the available Guardroom slot with a paid recruit, then use them on watch. | Paid one gold for each guard and held Meadow through the first siege. | `950a437` |
| `barracks` · Barracks | Required | 4 | Fund barracks after the Guardroom, train infantry and give the company a wall order. | Built for six gold. Sixteen infantry joined the earned force. | `950a437` |
| `range` · Archery range | Required | 4 | Fund the range, train archers and use them to defend an approach. | Built for six gold. Eighteen archers joined and fired on the incoming formations. | `950a437` |
| `stable` · Stable | Required | 4 | Fund the stable after the barracks and range, train knights and see them ride out. | Built after the barracks and range. Twelve knights joined the earned force. | `950a437` |
| `ready` · Self-contained inner refuge | Required | 3 | Fit out Stores plus either stone refuge. On both branches, show protected water and reserve and shelter during an exposed-yard night. | Both conversions accept the Stores-backed fit-out and shelter the villagers. The protected reserve restores a stolen sack during a breach | `7823b0f` |
| `ward` · Outer works | Required | 4 | With stone gatehouse and curtain on a compatible site, build and use an outer enclosure. | Untested | — |
| `castle` · Developed castle | Required | 3–5 | Complete the gatehouse, connected stone curtain and fitted refuge, retain timber service buildings and earn the milestone with recruitment and outer works unbuilt. | The fitted Shell keep, connected curtain and converted Track gate earned the milestone with four original or earned residents and the timber services still in use. | `9dcaefd` |

## Rounds and human evidence

| Round / revision | Slice, seed and actions | Build / replay / recording | Played critique and evidence | Blind verdict and reason | Next gap | Human status |
| --- | --- | --- | --- | --- | --- | --- |
| <a id="round-baseline"></a>Setup · `f0f0c42` | Fixed Alder Bend. First watch at starting posts, then move Maud to the cart. Repeat with Maud west of the fire on night one. | 35/35 tests, production build passed. At 0:46.7 Maud's second watch ends with three sacks. At 0:48.6 the chapter opens with 12 defenders, four civilians and 10 gold. The missed-watch replay records the two-sack control. | — | — | First funded home on the same bend. | No human sessions |
| <a id="round-1"></a>1 · `e2d5581` · reviewed | Make room. Fixed Alder Bend from the ordinary entry. Miss first watch, reject and cancel a plot, pay four gold, post Maud on watch two, continue through dawn three. | 37/37 tests and production build passed. Replay, stills and reproduction | Played report, actions and second dawn. Nell spotted the prowler from the meadow prints. Choosing her post felt like guessing her sight. Player wanted to continue to a shared hall. | A, candidate. Explicit site, price and confirmation won. Other valid plots were hard to discover. Games were recognizable. | Make the first timber yard usable. Show buildable ground and the reach of a proposed watch post. | No human sessions |
| 2 · `5ca1394` · reviewed | Build and defend the first timber yard. | 39/39 tests and production build passed. Seven-watch recovery and open/barred gate control | Five-watch played critique · actions · gate watch. Player kept three sacks, paid to mend the wide yard and posted Maud above the repaired span. | B, candidate, in both independently randomized pairs. Alternative sites and projected sight were clearer. | See whether a newcomer loses the chosen plot or expects seeing prints to prevent contact with the wall. | One unaided timber session. Player requested revisions. |
| 3 · `60ddef4` · reviewed | Repair the meadow, convert a different span to the gate, and send Maud to the threatened wall. | 40/40 tests, matched holds, split control, mouse, touch and live response | Player stopped at dawn six. The wall felt useful but the same post solved four watches. | A, candidate. Countdown, arrival and hold were readable at 1×. Deselect and the prowler in darkness were easy to miss. | Upgrade the original tent and fence. Show the next affordable choice. Vary a later watch so the old post stops solving it. | Newcomer revisions in progress. |
| <a id="round-4"></a>4 · `e3fff12` · reviewed | Buy a rough hall on the main tent site and a low fence, then raise both in place. | 41/41 tests, five-watch recovery, day-nine replay | Player reached dawn seven. Recognized the shared shelter and used the meadow wall. Requested an exact gate sightline and a reason to change post. | B for both pairs. Candidate won for shelter. Prior enclosure was easier to see than the candidate's low rails. | Two-round stall on later choices and income. Await owner direction before the next build. | Owner review requested. Original human session and both independent critiques preserved. |
| 5 · `4f4f2d4` · reviewed | Work a yard and cottage, fund Stores and a lookout, choose a gate, protect the same camp in darkness and at first light. | 47 tests, nine watches, three gate controls and Stores recovery | Independent session. Four safe, three sacks, five gold after the final repair. First light was the high point. The movement ETA left interception uncertain. | B gate, B dawn, A watch, all candidate. The completed gate and the instant Maud turned the group back were harder to see. | Carry the readable choice and cue into the first masonry investment. Show when an order can intercept the approach. | Original unaided timber session retained. Final human pilot outstanding. |
| 6 · `42f4658` · reviewed | Fund a Mason’s yard, convert the original occupied Track gate and buy four curtain runs. | 53 tests, uninterrupted tents-to-stone run and curtain-first alternative | Fresh player’s watch-eleven report. Finished with four residents, three sacks and three gold. Mid-route first sight made the staging decision meaningful. The player wanted the last useful order time on the button. | A placement, A gate, B watch, all candidate. The panel still sometimes covered construction and Maud. | Add a functioning inner refuge on the same site, earn Developed Castle and show those choices on the map. | Final human pilot outstanding. |
| 7 · `7823b0f` · reviewed, paused | Grow the chosen strongpoint into a fitted refuge and bring the residents inside when the yard is exposed. | 56 tests, full ordinary campaign, both branches, missed refuge and forced-gate repair | Player reached the castle and sheltered all four on watch eighteen. They wanted an all-residents order and headcount. | B site, A watch favored the candidate. B for the exact gate conversion narrowly favored the preceding build. Different conversions were not judged. | Two-round visibility stall in the ordinary gate view. The art review also found the mature silhouette too low and uniform. | Awaiting owner direction on the obscured gate. Final human pilot outstanding. |
| 8 · `5246965` · reviewed, paused | Replace the full watch card with a top resource HUD. Select the main tent, log stack, hearth and wall spans in the settlement. | 57 tests, mouse, touch and keyboard, recorded castle and eighteenth-watch breach | Player reached the ninth dawn with four residents, three sacks and seven gold. Chose Track on the wall and intercepted en route to River. The warning and sight clocks conflicted. | A tent, B plot, A gate, B watch, B approach, all HUD. The shorter approach comparison ends before contact. | Preserve site selection. A single actionable time, visible work assignment, night contrast and the gate/keep silhouette remain. Art review | Fresh agent session archived. Two-round mature-silhouette stall requires owner direction. Final human pilot outstanding. |
| 9 · `9dcaefd` · reviewed, paused | Select buildings directly, place affordable stakes, raise the existing refuge, send Maud before a single span deadline. | 59 tests, direct input, three timing outcomes, both branches and the 18-watch ordinary campaign | Fresh player chose Track and the Great tower. Four people and one sack survived watch fourteen. Tent discovery and late shelf restrictions cost them time. | B opening, A plot, B watch, A approach, B keep. New keep and short approach won. Previous opening and full watch won. Nordfels won new placement. | Preserve direct picks and the one deadline. Show a fence’s refuge consequence before purchase. The recurring uniform perimeter and low gate still miss the concept. | Fresh agent play archived. Awaiting owner direction at the art boundary. Four human pilots and final sign-off outstanding. |
| 10 · `85f454e` · placement reviewed | Select a funded work-yard stake, turn its entrance toward the hearth and click to build. | 62 tests, five working door orientations, rotated shelf refuge, desktop/mobile placement and eighteen ordinary watches | Fresh player paid two gold at the aimed site. Nell walked to the yard and earned one gold. The player would continue. | A gesture, A purchase, both candidate. The exact payment input was ambiguous on video. The recorded pointer log resolves it. | Show when a villager starts work. The broader gate and perimeter art boundary remains open. | Independent agent play archived. Four human pilots and owner sign-off outstanding. |
| 11 · `6374c83` · watch button reviewed | Keep the camp through its first watch and prepare for the second. | 62 tests, desktop and mobile input, dawn and first light | Fresh player used both button states and built a work yard after keeping all three grain. A click near the prowler gave unclear feedback. | B, candidate, 95%. The control was visible from the first frame. The watch number alone did not identify the transition. | Both reviews went to the builder. Clarify order feedback and the change to active watch. | Independent agent play archived. The gate and perimeter art review, four human pilots and owner sign-off remain open. |
| 12 · `8125a80` · early progression reviewed | Grow Alder Bend and keep its people safe through day nine. | 64 tests, both openings, five-person castle and missed evacuation | Player chose the second cottage for its income. Watch seven felt idle; the fence upgrade stayed undiscovered despite 20 gold. They would play on for an encounter that makes Maud change post. | A, candidate, high confidence. Job, projected pay and next prices were readable. Starting balances differed by design. | Make the timber hall’s second crew and the existing fence upgrade worth finding. Recheck live forecasts during evacuation. | Agent playtest recorded. Wider campaign reviews and human sign-off remain open. |
| 13 · `ed9e206` · reviewed, paused | Raise the existing fence, staff the timber hall’s second yard job and test the next watch after fitting a gate. | 67 tests, two-worker earnings, three gate runs, five-person castle and recovery | Player raised the palisade, bought the second cottage, held their new gate and redirected Maud at first light. They reached dawn nine, missed the second job and would continue. | A, candidate. Hall capacity and fence price were visible. How to fill the open job remained unclear. | Both reviews went to the builder. Two fresh players lost grain before discovering the early guard order. The first-order cue is awaiting owner direction. | AI play recorded. Final human pilots, art review and owner sign-off remain open. |
| 14 · `8010ea4` · reviewed | Post Maud, fill the second job at the yard and read the watch. | 72 tests, two legal openings, paid wages, one-click nights, castle and recovery | Fresh player used the order and the yard hire, protected all grain through dawn nine, and wanted to continue. Lookout coverage remained unclear. | B, candidate. The critic rejected a mismatched excerpt and rejudged corrected clips. The moving clock lacked a clear dawn endpoint. | Make the passage toward dawn legible while the single tactical deadline stays on its span. | Independent agent session recorded. Art and final human review remain open. |
| 15 · `67e709f` · reviewed | Follow the night through the payout, then grow the settlement through dawn nine. | 72 tests, matching first watches, recovery controls, ordinary castle and eighteenth watch | Fresh player recognized Midwatch after Maud’s interception and Near dawn before payment. They bought the second cottage, repaired Back and wanted another watch. | B, candidate, high confidence. Night and Dawn stayed legible on the phone and after the order. | Watch three felt like waiting for income. The player wanted to judge which neighboring span Maud could reach before committing her. Both reviews went to the builder. | Independent agent session recorded. The existing art and human review boundaries remain open. |
| 16 · `4cf3321` · reviewed | Raise the original tent into a rough hall with a solid front. Orbit, inspect and upgrade again. | 72 tests, matching front and rear views, two paid upgrades | Fresh player reached the first dawn, bought the hall, and wanted another watch. Discovering the tent upgrade took some searching. | A, candidate. The finished front and rear read clearly. The gable still looked flat up close. | Keep the repaired front. Tent upgrade discovery and roof-edge finish were recorded for future review. | Independent agent session recorded. Wider art and human review remain open. |
| 17 · `86bbc5c` · reviewed | Watch paid work assemble in place. Match the rotated work yard, rough hall and Track rails against the prior build. | 74 tests, matched films and ordinary eighteen-watch replay | Fresh player built the cottage and hall, welcomed Rowan and wanted another watch at dawn three. One sack was lost after a late Meadow order on watch two. | A for settlement and B for placement, both the candidate. The built receipt preceded the yard’s visibly finished roof. | Keep the assembly and readable preview. Review the completion receipt timing when construction feedback is next in scope. | Independent agent session recorded. Wider art and human review and owner sign-off remain open. |
| 18 · `417abb8` · reviewed | Give the four settlement stages a coherent handcrafted appearance. | Seven matched views, pointer and eighteen-watch replay. Both builds reached Developed Castle at dawn fourteen. | Fresh player grew the opening to five residents by dawn nine. Treasury and pre-posting helped. Refuge previews and reserve timing were unclear. | B, candidate. The work yard and successive materials were easier to recognize. The first-light route was still hard to read. | Both reviews went to Round 19. Make approaches readable and distinguish refuge choices. | Independent agent session archived. Human review and owner sign-off remain open. |
| 19 · `11a7708` · reviewed, held | Follow the raised riverbank and the road through the paid Track or River gate. Read the live nighttime and first-light approach. | 76 tests, seven matched views, both ordinary castle branches, River control and real-time orbit. Both branches evacuated on watch eighteen. | Fresh player retained four residents and three grain through dawn nine. They held Track and Back and repaired Meadow after a late order. | B, candidate. Footprints connect the attackers to the warning. The nighttime camera crops the approach's start. | Review the approach framing, gate preview and damaged-span discovery. Both critiques went to the builder. | Independent agent session archived. The build is held for human art review and owner sign-off. |
| 20 · `91b487b` · reviewed | Follow the river bend from tents to castle, staff a relocated work yard and follow the road through the chosen gate. | 76 tests, nine paired views, both castle branches and a second yard and gate layout. | Fresh player housed five residents, held all three grain and reached the stone curtain at dawn nine. | B, candidate, high confidence. The alder identifies the site and the watch routes stay legible. | Break up the long cliff bands. Preserve the hearth and gate-trail sightlines. The player missed the order ring and lit gate line as click targets. Both reviews went to the builder. | Independent agent session archived. Owner landscape review and broader human pilot sign-off are open. |
| 21 · `950a437` · reviewed | Fund recruits in the same settlement and defend the walls at first light. | 79 tests, controls and full campaign · 50 vs. 100 at browser speed | Fresh player earned Developed Castle on dawn thirteen, held two fronts on watch sixteen and wanted another army composition. | Critic chose the candidate in both pairs. Moving defenders and the contact countdown explained the order. | Both accounts went to the builder. Make guards’ contribution between sieges clear, show Stores’ price and location when the player needs it, and keep deployment and wall condition legible. | Independent agent session recorded. Owner review and human pilot remain open. |
| 22 · `5910406` · reviewed | End night probes once the camp fortifies. | 79 tests and ordinary, recovery and castle replays | Fresh player held eight at first light on day six, built a stone circuit and ended day nine with all three residents and no grain. | Critic chose the daylight encounter narrowly. The forecast offered an order before the army arrived. | Both reviews went to the builder. Make **Post Maud** send Maud, permit a nearby free wall post and show when she is already covering. | Independent agent session recorded. Human pilots and owner sign-off remain open. |
| 23 · `5fb9e7a` · reviewed | Send Maud to the named wall even when another resident is selected or has reserved its center. | 80 tests, matched orders and final-build replays | Fresh player posted Maud to the larger front and could see her arrive. They lost two sacks and wanted another day. | Critic chose B for the named command, visible march and confirmed arrival. | Both reviews went to the builder. The remaining gap is the fight at contact, including a villager’s contribution, visible wall damage and fallback. | Independent agent session at an earned day-seven fort. Human pilots and owner sign-off remain open. |
| 24 · `70fcff4` · reviewed | Read resident range, refocus between buildings and walls, notice dawn and inspect daily earnings. | 81 tests, castle and repair, desktop and touch | Player raised the palisade and identified the next income as +3. | Critic chose B for focus, sunrise and daily income. | Both reviews went to the builder. Improve physical fence hover and picking, including the active warning ring. | Independent player recorded. Human pilots and owner sign-off remain open. |
| 25 · `0931f5c` · reviewed | Find and inspect the fence on the map and respond to the grain warning. | 83 tests, matched mouse and touch input, castle and recovery | Fresh player found the upgrade and kept three grain. | Critic chose B for both fence tiers and the warning order. | Both reviews went to the builder. The guard post and the approach are distinct, and the player missed the interception. | Recorded from a paid Track enclosure. Wider human pilots and owner sign-off remain open. |
| 26 · `5c77a08` · reviewed | Place a cottage with its door toward the hearth. | 83 tests, mouse, keyboard, touch, castle and repair | Fresh player chose an open site and saw Rowan move in. | Critic chose B for repeatable turns and the matching built roofline. | Both reviews went to the builder. Make the doorway easier to read from the translucent model. | Independent agent opening. Wider human pilots and owner sign-off remain open. |
| 27 · `c9acd8e` · reviewed | Find construction, hire two soldiers in a wooden fort and save for stone. | 85 tests, posted/away watches, regulated spending, castle and recovery | Player hired two guards and saved three sacks. | Critic chose A for discovery, meaningful costs and immediate recruitment. | The night F command sent Maud with the guard selected. The hire pin also moved after a new tent was built. | Independent opening recorded. Wider human pilots and owner sign-off remain open. |

At each candidate handoff record its SHA and any dirty patch, a clean local build URL, starting save if used, and viewport. Preserve the player's actions, screenshots, expectations, outcomes and biggest improvement. Give the critic only anonymized matched clips and a rubric. Keep the randomized key away from the critic until the verdict. Name both critiques in the next builder handoff. Two consecutive rounds without meaningful improvement on the same gap trigger an owner review.

At the early human gate record the newcomer's unaided attempt. For the final four participants use “Grow this camp into a castle and keep its people safe. Think aloud.” Record device, preparation and action time, first useful placement within one minute of the first opportunity, explanation of the housing/income choice, independent masonry start and purposeful response to a late threat. Keep mistaken clicks, hints, quit points, actual quotes, preferred upgrade, ownership comments and the choice to continue or retry. Record full-run and shared pre-breach observations separately. Review pacing deviations with the owner.
