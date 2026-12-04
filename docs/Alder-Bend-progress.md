# Alder Bend campaign progress

**Timber yard in development · 4 December 2026.** Round 1 closed after independent play and blind review on `e2d5581`. The same camp has reached its third dawn with the earlier theft, paid cottage and named newcomer intact. Campaign base `6e992020846f7fae3758bdd8b09d2986d5cc765c` is the fetched `origin/main`. The regression comparison is the PR #13 merge `f0f0c42dc8d9eae7a69f0831ba5e6aafd64548d2` (PR head `a526e659683aed4c9714692d2192d2ee04143563`). The game source and committed project graph match between these revisions.

## Sources

- The [Crestfall brief](references/crestfall-game-design-brief.md) supplies the settlement's look, how residents spend their day and the preparation, watch and dawn rhythm. Measure the proposed 20–30 minute duration in ordinary play.
- The [19-project tree](parapet-tech-tree.json) supplies the unlock rule and physical effects. The [research note](medieval-fort-defence-research.md) informs places, materials and the difference between yard and refuge. The encounter design uses fictional game rules.
- The [original pre-round mockup](references/crestfall-castle-concept.png) shows how a sandstone circuit follows the bluff and how a tower, courtyard residents and approach road read at play zoom. The original-named PNG supplied alongside the checks matches the image fetched from Git (1672 × 941, SHA-256 `6235903f6d49be2ad881828bbe76d090a38435ea21c2b1d1cb209318521fac6f`).
- Two continuous Nordfels excerpts show a footprint and three-coin commitment at **0:10.50–0:14.50**, then a river-bend warning and response at **0:21.25–0:34.75**. The footage, sample frames, timecodes and alternate VOD and Steam captures are [available locally](evidence/camp-to-castle/reference/README.md). [Nordfels source](https://www.youtube.com/watch?v=VVkJpOCJ34Y)
- The [baseline playbacks and reproduction commands](evidence/camp-to-castle/baseline/README.md) cover the default entry, both watches, the old chapter button, a missed opening and the study cottage. Baseline checks passed 35/35 and the production bundle built from a clean archive after `npm ci`.

## Playable slices

Each slice below can take more than one round. Each round changes one primary gap, keeps the previous playable build, and ends only after an independent played critique and a separate blind comparison. The coordinator uses Astra. Each builder, fresh player and fresh benchmark critic runs on the local Mac with explicit Sol high selection.

| Slice | An in-world goal | Exit evidence |
| --- | --- | --- |
| 1 · Make room | Keep the grain or absorb a theft, build a home and welcome a neighbor. | Follow the first three dawns on the same bend. Show a housing purchase, empty bed before arrival, named arrival, and the gold and sacks carried through the old handoff. |
| 2 · Timber yard | Bring everyone under a roof and keep the timber fort standing. | Place hall and yard, enclose and expand, convert a span, staff the lookout, use Stores, survive a missed watch and pay for a repair. Pause for an unaided newcomer at the first complete opening-to-timber review. |
| 3 · Rebuild in stone | Rebuild a familiar entrance and give the settlement a refuge. | Fund the gatehouse and individual curtain spans in place. Compare the two strongpoint conversions on compatible sites, including a rejected shell site. Fit either refuge and earn the castle milestone. |
| 4 · Defend a changed settlement | Use a recruit, protect the people during a breach and recover at dawn. | Exercise group orders and outer works, choose between posting and fallback, see an actual defeat, and replay the same fictional encounter across layout and cosmetic controls. |
| 5 · Full journey | Grow the camp into a castle and keep its people safe. | Uninterrupted ordinary run, branch and failure replays, blind interaction and four-stage art reviews, four first-time human sessions and owner sign-off on the reviewed build. |

## Coverage ledger

Every system and project below is required unless its Scope cell says optional. A dash means no player-observable evidence on a candidate revision yet. For each pass, replace the dash with the exact candidate SHA and an action, time or frame a reviewer can reproduce. Recheck affected rows and attach final-build evidence before sign-off.

| System | Scope | Slice | Observable pass | Status | Candidate SHA / evidence |
| --- | --- | --- | --- | --- | --- |
| Starting settlement | Required | 1 | Open the default entry to Maud, Nell, Bram, two tents and a recognizable river bend. | Opening verified | `e2d5581` [Opening camp](evidence/camp-to-castle/round-01/run/01-camp.jpg) |
| Continuous site and people | Required | 1–5 | A landmark, named survivors, a chosen post and build positions match across the old second dawn through the castle. | Through dawn 3 | `e2d5581` [Same post, people and cottage](evidence/camp-to-castle/round-01/run/09-continuity.jpg) |
| Continuous accounts and damage | Required | 1–5 | Reconcile treasury, inventory, projects, theft, damage and repairs at each key dawn. | Grain and gold through dawn 3 | `e2d5581` [Two sacks and four gold](evidence/camp-to-castle/round-01/run/10-third-dawn.jpg) |
| Housing | Required | 1 | Pay for a home, see its footprint and an empty place before another person arrives. | Opening verified | `e2d5581` [Three of four beds occupied](evidence/camp-to-castle/round-01/run/06-committed.jpg) |
| Arrivals and civilian life | Required | 1–2 | A named newcomer takes a vacant place at dawn and joins the working settlement. At capacity the population stays put. | Arrival verified | `e2d5581` [Rowan at second dawn](evidence/camp-to-castle/round-01/run/08-arrival.jpg) |
| Shelter and fallback | Required | 1–4 | Observe civilians take shelter, remain at risk as the yard opens, and use an available refuge. | Untested | — |
| Earned and spent gold | Required | 1 | Idle during preparation, record unchanged balance, finish a watch and reconcile income, purchase and remaining gold. | Opening verified | `e2d5581` [Wait, earn, buy, earn again](evidence/camp-to-castle/round-01/run/session.json) |
| Preparation and manual start | Required | 1–4 | Issue a preparation order, wait, start the watch by choice and see spending close during action. | Opening verified | `e2d5581` [Second watch after manual start](evidence/camp-to-castle/round-01/run/07-live-order.jpg) |
| First watch | Required | 1 | Face one prowler, show a timely response and separately miss it for a limited, explained loss. | Loss and independent hold verified | `e2d5581` [One sack lost](evidence/camp-to-castle/round-01/run/02-missed-watch.jpg) |
| Live individual orders | Required | 1 | Order a named resident after dusk and see movement affect the outcome. | Opening verified | `e2d5581` [Maud moving to the cart](evidence/camp-to-castle/round-01/run/07-live-order.jpg) |
| Dawn resolution | Required | 1–4 | Explain the result, residents, losses, income and next affordable action on the next preparation screen. | Three opening dawns recorded | `e2d5581` [Dawn accounts](evidence/camp-to-castle/round-01/run/session.json) |
| Placement and rejection | Required | 1–3 | See price, effect and valid footprint. Hover an invalid location, reject, cancel and verify no charge. A confirmed placement costs once and appears in the chosen spot. | Cottage verified | `e2d5581` [Invalid at 0:35, paid commit at 0:38](evidence/camp-to-castle/round-01/run/session.json) |
| Conversion and upgrades | Required | 2–3 | Preview an eligible structure, convert it in place, identify the visible material change and reconcile the cost. | Untested | — |
| Perimeter expansion | Required | 2 | Pay to extend a connected yard around a chosen area, retaining compatible structures and posts. | Untested | — |
| Persistent damage and paid repair | Required | 2–4 | A damaged component remains visible into preparation. Observe the quoted price, pay and use the repaired component next watch. | Untested | — |
| Recovery economy | Required | 2 | Miss the opening watch and pay for an affordable repair once offered, then reach a defensible timber fort without recruitment or a restart. | Untested | — |
| Architectural unlocks | Required | 2–3 | Demonstrate all prerequisites and at least one member of each nonempty alternatives list. Explain locks and insufficient funds in the UI. | Untested | — |
| Recruitment and group orders | Required | 4 | Recruit through the Guardroom, combine the recruit with another resident, issue a live group order and see both respond. | Untested | — |
| Layout-sensitive escalation | Required | 4 | At fixed seed, round, roster and budget, move the opening and observe the next round change. Repeated and cosmetic-only layouts reproduce the original pressure. | Untested | — |
| Coordinated groups and readable cues | Required | 4 | Distinguish two fictional groups in a later wave, see a directional cue before contact and issue a useful live order. Match the visible cue to a replay trace. | Untested | — |
| Hold and recoverable breach | Required | 4 | Capture a hold and a breach with people still at risk, a live response and a dawn bill that affects the following choice. | Untested | — |
| Population defeat | Required | 4 | Lose the remaining population in play, see the cause and survival record, and choose whether to retry. | Untested | — |
| Developed Castle journey | Required | 3–5 | Reach the milestone from the tents through timber and mixed masonry on one uninterrupted default-entry run, without fixtures or optional recruits. | Untested | — |
| Alternate build replays | Required | 3–4 | From reachable states, exercise both mutually exclusive refuge routes, usable outer works, a staffed watch, Stores and the recruit. | Untested | — |
| Interaction review | Required | 1–5 | Win task-matched blind placement and raid-feedback comparisons with Thronefall. Audit an invalid placement and a non-default late raid. Capture independent live input impressions. | Untested | — |
| Art review | Required | 5 | Fresh critic checks camp, timber, mixed and developed views including active night at play zoom. Record each criterion, frame and biggest gap against the brief and mockup. | Untested | — |
| Newcomer review | Required | 2 | Observe a real newcomer playing opening to timber unaided, document actions and address the review before expanding. | Awaiting slice | — |
| Final pilot and owner review | Required | 5 | Four new players, full unaided attempts, at least three of four meeting the four pilot tasks, and at least one unaided castle. Owner reviews the evidence and signs off. | Awaiting campaign | — |
| Sandbox | Optional | After core | Deferred to focus on the ordinary campaign. If tried, demonstrate unlimited construction on compatible sites and complete campaign save isolation. | Deferred | — |
| Sourced unlock cards | Optional | After core | Deferred. If tried, test one dismissible card with a direct source and record keep/defer after play. | Deferred | — |

### Architecture projects

| Project ID | Scope | Slice | Observable pass | Status | Candidate SHA / evidence |
| --- | --- | --- | --- | --- | --- |
| `camp` · Bluff camp | Required | 1 | Begin on the bluff with basic timber work, an open yard and Maud. | Opening verified | `e2d5581` [Original settlement](evidence/camp-to-castle/round-01/run/01-camp.jpg) |
| `hall` · Timber hall | Required | 2 | Build from camp and see villagers shelter inside. | Untested | — |
| `yard` · Work yard | Required | 2 | Build from camp and see structural timber become available. Basic paid repairs are available independently. | Untested | — |
| `wall` · Bank and palisade | Required | 2 | Use the work yard to enclose a defended space with the bluff and connected timber spans. | Untested | — |
| `gate` · Timber gate | Required | 2 | Convert one palisade span into a working entrance with a post at the selected location. | Untested | — |
| `lookout` · Lookout platform | Required | 2 | Build after the palisade, choose an approach and post a defender there. | Untested | — |
| `watch` · Assign a watch | Required | 2 | Staff the lookout with an existing defender and compare earlier warning against the unstaffed case. | Untested | — |
| `store` · Stores | Required | 2 | Build after the hall, stage a reserve near yard or refuge and observe its contribution at dawn. | Untested | — |
| `hold` · Timber strongpoint | Required | 2 | Build after hall and palisade and use this distinct fallback destination. | Untested | — |
| `mason` · Mason’s yard | Required | 3 | Build after the work yard and unlock separately priced masonry projects. | Untested | — |
| `stonegate` · Stone gatehouse | Required | 3 | Convert the existing timber gate with the mason's yard and see its identity and position carry over. | Untested | — |
| `stonewall` · Stone curtain | Required | 3 | Upgrade selected spans after yard masonry and palisade. See partial completion until the connected stone circuit closes against appropriate terrain. | Untested | — |
| `tower` · Great tower | Required | 3 | With mason and hold, convert that timber strongpoint to a compact stone refuge on the same site. | Untested | — |
| `shell` · Shell keep | Required | 3 | With mason and hold on suitable raised ground, convert that strongpoint to a walled precinct. Reject an unsuitable site. | Untested | — |
| `garrison` · Guardroom | Required | 4 | With timber gate and Stores, build a room beside the gate and see an available recruitment slot. | Untested | — |
| `guard` · Recruit a defender | Required | 4 | Fill the available Guardroom slot with a paid recruit, then use them on watch. | Untested | — |
| `ready` · Self-contained inner refuge | Required | 3 | Fit out Stores plus either stone refuge. On both branches, show protected water and reserve and shelter during an exposed-yard night. | Untested | — |
| `ward` · Outer works | Required | 4 | With stone gatehouse and curtain on a compatible site, build and use an outer enclosure. | Untested | — |
| `castle` · Developed castle | Required | 3–5 | Complete the gatehouse, connected stone curtain and fitted refuge, retain timber service buildings and earn the milestone with recruitment and outer works unbuilt. | Untested | — |

## Rounds and human evidence

| Round / revision | Slice, seed and actions | Build / replay / recording | Played critique and evidence | Blind verdict and reason | Next gap | Human status |
| --- | --- | --- | --- | --- | --- | --- |
| Setup · `f0f0c42` | Fixed Alder Bend. First watch at starting posts, then move Maud to the cart. Repeat with Maud west of the fire on night one. | 35/35 tests, production build passed. [At 0:46.7](evidence/camp-to-castle/baseline/run/06-second-dawn.jpg) Maud's second watch ends with three sacks. [At 0:48.6](evidence/camp-to-castle/baseline/run/07-first-defence.jpg) the chapter opens with 12 defenders, four civilians and 10 gold. The [missed-watch replay](evidence/camp-to-castle/baseline/miss/session.json) records the two-sack control. | — | — | First funded home on the same bend. | No human sessions |
| 1 · `e2d5581` · reviewed | Make room. Fixed Alder Bend from the ordinary entry. Miss first watch, reject and cancel a plot, pay four gold, post Maud on watch two, continue through dawn three. | 37/37 tests and production build passed. [Replay, stills and reproduction](evidence/camp-to-castle/round-01/README.md) | [Played report](evidence/camp-to-castle/round-01/player/critique.md), [actions](evidence/camp-to-castle/round-01/player/actions.txt) and [second dawn](evidence/camp-to-castle/round-01/player/dawn.jpg). Nell spotted the prowler from the meadow prints. Choosing her post felt like guessing her sight. Player wanted to continue to a shared hall. | [A, candidate](evidence/camp-to-castle/round-01/placement-review/critic.md). Explicit site, price and confirmation won. Other valid plots were hard to discover. Games were recognizable. | Make the first timber yard usable. Show buildable ground and the reach of a proposed watch post. | No human sessions |
| 2 · candidate pending | Build and defend the first timber yard. | Builder implementing hall, work yard, connected palisade, timber gate and paid repair. | Awaiting candidate | Awaiting matched evidence | Show eligible space and the reach of a selected lookout. | Unaided newcomer due at first complete opening-to-timber review |

At each candidate handoff record its SHA and any dirty patch, a clean local build URL, starting save if used, and viewport. Preserve the player's actions, screenshots, expectations, outcomes and biggest improvement. Give the critic only anonymized matched clips and a rubric. Keep the randomized key away from the critic until the verdict. Name both critiques in the next builder handoff. Two consecutive rounds without meaningful improvement on the same gap trigger an owner review.

At the early human gate record the newcomer's unaided attempt. For the final four participants use “Grow this camp into a castle and keep its people safe. Think aloud.” Record device, preparation and action time, first useful placement within one minute of the first opportunity, explanation of the housing/income choice, independent masonry start and purposeful response to a late threat. Keep mistaken clicks, hints, quit points, actual quotes, preferred upgrade, ownership comments and the choice to continue or retry. Record full-run and shared pre-breach observations separately. Review pacing deviations with the owner.
