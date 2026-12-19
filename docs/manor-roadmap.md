# The Manor · playtest priorities

19 December 2026 · [Design and controls](the-manor.md)

**Build a home worth defending.** Put the same market town in the path of two different raids. Does the scout's news change where you post the watch, what you build and when you ring the bell? Keep the same village in view as it grows into a castle. Add economic detail only when it changes what the player builds, protects or delegates.

## Ongoing playtests

- [ ] Recruit beyond nine guards before the gatehouse. Do wages and the loss of productive workers create enough tension? Revisit barracks later if accommodation adds a meaningful choice.
- [ ] Compare one fully staffed timber yard with two. Check deliveries, travel time and how quickly the nearby woodland thins.
- [x] Remove season breaks, allow the keep whenever funded and lift cottage and farm limits. Check 45 residents, five farms, a later raid and resuming older saves.

- [ ] Compare two inheritances on the same seed. Can you name a different first building or staffing choice in each? Keep Original Bramblewick as the fixed opening for comparisons.
- [ ] Follow a guard from hiring through several 30-second turns. Check that interruptions, duty, horse availability, pay and improvements are easy to explain. Try a specialist alongside regular guards, then switch jobs. Keep knighthood a personal appointment.
- [ ] Check the quiet stretches. Can you complete a project, rotate trainees and respond to the last raid before the next warning? Compare quiet and standard schedules over the first hour.
- [ ] Compare an unaided watch, a tower and a scout. Does seeing the camp grow or learning its objective change your next order? Try the same opening with fog off. Keep the village and planning ground readable.
- [ ] Let a raid reach a cottage or farm. Can you tell who lost their home, how work changed and how long you have to repair? Replay and protect that place. Check that a setback can be recovered from without turning the next few minutes into chores.
- [ ] Tune inherited resources, raid targets and training after hands-on feedback. If every opening rewards the same orders, change the tradeoffs before introducing permanent unlocks.

For each comparison record the replay link, first three orders, time of first qualification, a place saved or sacrificed and what you did in the next quiet stretch. A seeded opening reproduces the setup. Player decisions still matter.

### Continuous play review · 17 December

**First priority — playtest shelter.** Extend a fort around homes on the other side of the old gate. Call everyone in early, then replay with the automatic bell. Compare stopped work, arrivals and exposed workers. Does the old wall earn its place? Try filling the new yard with cottages and check the impact on shelter space. See [shelter planning](../src/manor-shelter.ts).

**Second priority — make later raids feel different.** The two camps, repeated approaches and 100-second withdrawal timer still come from the short scenario. Test the new growth curve against the same seed with a compact and a sprawling village. After the 48-person ceiling, vary objectives and behaviour before raising headcount again. Keep meaningful gaps for recovery. Give the player reasons to invest in more than one courtyard. See [raid planning](../src/manor-scenario.ts).

**Third priority — find the real growth bottleneck.** One store, one active building project and six builders serve the entire estate. There is one school of each kind, a four-horse stable, four quarry jobs and six market jobs. Compare a second store or work crew against simply raising job limits. Measure waiting time at the store, missed training turns and whether repair queues consume a whole quiet stretch. Keep individual knighthood and the cost of taking workers off production.

**Reliability before very large towns.** [Villager spacing](../src/manor-life.ts) still checks pairs up to five times per tick. [Path updates](../src/manor-routes.ts) and scene refreshes can run every second timber load after nearby trees run out. Measure 60 and 100 residents before changing either system. Forest thinning is visual and timber production continues. One local save slot is fragile for a multi-hour estate. Prioritise a rotating autosave separate from manual saves.

**Long-term goals.** Every raid is survivable in principle because guards recover, the household retains a core workforce and there is no defeat screen. Keep free building available. Test optional ambitions such as housing every family inside a working perimeter or holding a second courtyard through several raids. Avoid reintroducing a timed ending.

**Evidence.** A 40-minute automated Bramblewick run supported 45 named residents, five farms and 15 guards. The original benchmark has continuous production and no departures, so use generated holdings for economy tuning. In a separate Chrome run on Forest Clearing seed 9182, Woodland Fort with bandits, starting resources were supplied for an immediate keep test. The run resumed with 24 raiders marching at 31:14 and reached 1:01:05 with 12 raids resolved. These checks establish continuity. Balance still needs hands-on play.

### Village life

- [x] Make residents use the paths, gates and entrances when travelling between home, work and storage. Check that the journey has a readable purpose before changing production timings.
- [x] Animate taking supplies from storage, carrying them, putting them down and working on site. Make an empty-handed return leg distinct. Preserve simple household management.

- [ ] Playtest delivery gaps at low food and crowding at the stores. Follow a farmer and a guard through a full round.

## Castle programme

### Phase 1 · Survey the first palisade — playable

- [x] Draw a freeform timber circuit on the map, snap or move stakes, undo and cancel. Fit logs and gates to terrain. Preview road crossings, enclosed homes, real cost and invalid placements before commitment.
- [x] Verify queuing, worker access, save/resume, gate traffic and compatibility with existing estates. Preserve existing stone entrance progression.
- [x] Check the Hilltop Woodland Manor on seed 9182. The starter yard costs 58 timber and 12 gold. A seven-corner plan enclosing a cottage and three lanes costs 85 timber and 20 gold. Its two builders finish after the first raid interrupts work. Tested in Chrome through save and resume.
- [ ] Replay one unwalled seed. Compare a small hall yard with a larger enclosure including homes. Can players tell what they gave up for the extra space? Was the drawing itself enjoyable?
- [ ] Evaluate gentler curves, contour and frontage hints, movable road crossings and a peaceful building sandbox with unlimited supplies, seed and landscape selection.

### Phase 2 · Extend and remodel — playable

- [x] Suggest an extension, pull a stretch outward or draw between two points on the existing wall. Quote and queue only the addition. Keep the old yard working through construction and save/resume.
- [x] Keep the original divider and its gates, or review and salvage it in peacetime. Highlight the affected stretch before removal. Protect the stone gatehouse and reserve new gate approaches.
- [x] Replay Hilltop Woodland Fort, seed 9182. The southern suggestion encloses two cottages and six residents for 43 timber and 11 gold. Retain the divider, save and resume, then remove it for nine timber.
- [ ] Give individual spans persistent identities, condition and construction order. Support partial salvage and test retaining a gatehouse on its own.
- [ ] Playtest a market street through successive yards. Do players recognise the old settlement and understand why they might keep the inner gate?

### Phase 3 · Working courtyards

- [x] Free the inherited rectangular building reserve for player lots. Calculate shelter in the hall or keep and each usable courtyard. Route civilians through gates and record actual arrivals.
- [x] Show capacity, stragglers, gatehouse staff and a household report with names and damaged buildings. Resume evacuations from saves.
- [ ] Compare delivery times and patrol routes with a retained divider and after demolition. Check whether gate congestion and refuge locations are clear.
- [x] Track independent damage and repairs for the outer circuit and each retained divider. Reroute residents, guards and raiders on successive breaches. Test both a successful fallback and a second breach exposing the stores.
- [x] Give each timber gate and sufficiently long span independent damage and a physical opening. Compare opposite-side yards, a breached older yard, a save during retreat and one targeted repair.
- [x] Use marked cliff rims to close new and expanded yards. Route civilians and attackers around the drop and exclude rock from timber costs, posts and breach targets.
- [x] Trace downhill runoff, vary farm and quarry production by site and preview the yield before committing.
- [x] Vary cliffs between three sides of the estate. Trace river defences along either bank and interrupt them at the bridge approach.
- [x] Show open and barred timber gates, protected wall walks, bound corner posts and pennants at the ends of natural defences.
- [ ] Use drainage basins to shape river courses.
- [x] Survey the full rotated building pad for steep ledges. Let palisades follow steeper contours. Compare a cottage and wall at the same valley cliff.
- [ ] Playtest simultaneous breaches, very long spans and the choice between protecting two exposed yards. Tune the slope limits on hilltop and valley estates.

### Phase 4 · Masonry

- [x] Rebuild selected stretches while daily life continues. Add towers, high walls, parapets, stairs and staffed walks. Retain mixed materials. Make timber expansion much cheaper than upgrading an equivalent length.
- [x] Require stone for masonry repairs, including towers on timber walls.
- [ ] Test long spans and tower siting on tight bends.
- [ ] Compare spending the first stone on a gatehouse, tower or short stretch. Is the investment visible and satisfying?

### Phase 5 · Castle recognition

- [x] Separate the Great Hall’s household functions from an independent keep with refuge, residence, storage and recovery. Offer rebuilding on the hall site too.
- [x] Recognise the castle, offer a new name and record the occasion. Test multiple routes to this milestone.

- [ ] Compare the compact rebuild with a second courtyard on the same seed. Are 18 extra places and a second refuge worth defending a larger perimeter?

### Phase 5.5 · Making fortifications matter

- [x] Preview both keep choices before spending. Show the charter requirement, shelter lost during construction and capacity after completion.
- [x] Make the gatehouse a staffed and repairable defence. A breach must open the actual entrance and trigger the same fallback as a broken palisade.
- [x] Have raiders weigh gate strength, damaged spans and local defenders. Try another way in or raid exposed farms and homes when an assault stalls. Give battered parties a reason to disengage.
- [x] Make the last reserve vulnerable to raiders reaching the keep. Keep the shelter and garrison information readable during combat.
- [ ] Playtest the same raid with an unguarded gate, a defended gate and a weak side entrance. Can players see the threat shift and move the watch in time?
- [ ] Revisit the charter celebration and offer a follow-up ambition such as sheltering every household through a raid.

**Controlled assault check.** Seed 16, woodland, dry crossroads, stronghold. Eight raiders were directed towards stores from the southern lane. With the watch sent away, the gatehouse fell and the stores were looted. With Hold yard, the gatehouse took damage and the storehouse survived. With Gate orders, the watch intercepted the attack outside and suffered a wound. The weak side gate check uses a separate routing fixture. Repeat with players under normal raid schedules before settling the balance.

### Phase 6 · Wards and companies

- [x] **6.1 · Wards.** Inspect and name completed courtyards. Highlight their boundaries, show residents, buildings, shelter, guards and damaged defences. Preserve names across extensions and reassign companies on a merge.
- [x] **6.2 · Companies.** Form named groups from a selection or roster. Transfer guards, give shared orders and assign a ward. Cover entrances and wall walks, withdraw to a secure ward after a breach and return after repair. Keep individual orders and training available.
- [ ] Playtest two companies during one raid. Send a scout, divert the other guards to the fields, then recall them. Can you tell how many are on ward duty, how many have arrived and which gate needs repair? Try both retaining and removing the divider.
- [x] **6.3 · Captains.** Appoint a guard at 25 XP and explicitly delegate a ward. Stagger training, borrow a spare patrol for scouting or wounds, and honour direct orders.
- [ ] **Captain playtest.** Divert one member, then the captain. Can you see when command pauses and resume it without changing anyone else's orders? Test a solo captain, two competing relief requests and a breach while the captain is away.
- [x] **6.4 · Coordinated defence.** Respond to sustained pressure on one section per ward. Move a local guard to an exposed wall and request one spare from another delegated captain. Show travel, arrival, recall and requests without a spare. Test simultaneous approaches, breaches and a mid-raid save.
- [ ] **Reinforcement playtest.** Open `/?manor&drill=relief` on the development server and press P. Follow Agnes south, then Ivo back to High Court after the diversion. Try recalling help and resuming from the pennant. Repeat with both companies under manual command. Can you tell why an order changed, and which wall needs you? Check balance again on an ordinary estate before increasing raid sizes.

**Controlled comparison.** The rehearsal stages six raiders and two staffed wards. With no player intervention, delegated captains held both wards for 100 seconds. Replaying with delegation disabled and guards left at their original posts lost High Court. The simulation test checks the outcome and the difference in south gate damage. Balance across other layouts still needs playtesting.

**Review checks.** On dry Crossroads seed 16, Woodland Stronghold, form a company from Wards. Compare the posted and present counts while members train. Select the company and order Fields. The ward assignment should remain and the duty count should drop. In the opposite-side simulation test, a north gate breach moved only the northern company back to the hall.

### Phase 7 · Castle towns

- [x] **7.1 · Inhabited streets.** Grow cottages into five-person townhouses on the same plots. Show occupation, keep families in place during work and allow emergency repairs. Give each neighbourhood a chapel residents can visit.
- [x] **7.2 · Streets and market square.** Draw, pave, reshape and remove streets. Connect cottage paths and crossings to pedestrian routes and new gates. Build a walkable market square with working traders, idle visitors and surplus sales.
- [x] **Automatic paving.** Let masonry projects or a stone surplus establish a cobbled high street. Follow connected public roads and player lanes towards inhabited frontages in peacetime. Keep outlying tracks rural, honour earlier purchases and reserve the player's stone for explicit orders.
- [x] **Wall editing.** Join adjoining sides in one extension. Review the price of the highlighted spans before ordering a whole line in stone. Inspect the old courtyard and preview removal with its gates, towers and salvage.
- [x] **Rehearsal.** Open `/?manor&drill=town` on the development server. Press **P**. Dry Crossroads seed 229 opens with two townhouses and a third under construction. It now starts with 400 timber, 520 stone and 275 gold for testing a market, an expansion and masonry. There are thirty minutes before the warning. The rehearsal leaves personal saves untouched. Normal games keep their raid schedules.
- [ ] **Hands-on review.** Compare adding two beds behind a defended gate with three on a fresh plot. Follow a resident to the chapel. Try connecting two streets, then check which homes and walking routes the next wall should protect. After half an hour, does the player want to keep shaping the skyline?
- [x] **7.3 · Scout reports and recovery.** On return, show the scout's name, the raiders' initial targets, party sizes and likely first entry. Post selected guards or a small patrol straight from the map. Compare the orders with actual strikes in the Chronicle and approve a priced list of civilian repairs. Let players follow a named farmer or trader from the workplace. Snap street ends to doors.
- [ ] **Play the same town twice.** Open `/?manor&drill=fields` then `/?manor&drill=stores` on the development server. Press **P**, wait for Ada to return and press **I**. Both use seed 229, seven guards, a working square and eighteen raiders. Compare your first three orders, stone spent, time of recall, lost goods and farms still producing. Try changing only one order. Does posting the same pair at the gate help under both threats? Follow a trader from the square into shelter and back.
- [x] **7.4 · Working neighbourhoods.** Choose a resident to locate home, work and a reachable refuge. Trace the last delivery or retreat, find the busiest spot, reshape the street and return to the same person. Compare two loaded walks between the same sites. Keep the map clear when nobody is selected.
- [ ] **Street playtest.** Open `/?manor&drill=market` and `/?manor&drill=shortcut`. Follow Agnes. Would you trade a quicker delivery for more traffic at the stores? Try your own route, ring the bell while the square is busy and decide where the next refuge belongs.
- [ ] **7.5 · Plan the next ward.** Try laying out a street, plots for homes and a wall extension together before spending. Keep the existing gate working while players move the plan or fund it in stages. Let worn paths and the room behind each house shape gardens and yards. Test whether a busy bridge and a narrow hill gate produce different plans for the same market.
- [ ] **Economy and recovery checks.** Rehearse a first wage shortfall. Can players tell when selling wood buys time and when staffing the square sustains the watch? Compare a single repair queue with picking the first job and grouping the rest by ward. Track the displaced family until they move back in.
- [ ] **Later slices.** Expand buildable land, explore islands and lakeshores, and try gardens and architectural choices. Check the cost of crowded routes and rebuilding the ground before increasing the map size.

**Phase 7.4 checks.** In Woodland Fort 229, Agnes took 22.4 seconds on her first loaded walk. At 0.1-second simulation steps her second took 21.1 seconds around the green and 15.4 alongside the palisade. The shorter walk included more time giving way. A separate two-court test with 80 people placed six guards on duty and sent all 46 civilians with reservations to safety. Another 28 had no room. Odo spent 4.4 seconds queuing and the gate was his busiest spot. In a smaller live raid, twelve residents fled the breached court. Nine reached the inner court and three entered the hall. Other layouts and populations will give different results.

**Phase 7.3 controlled comparison.** Nine seconds into each rehearsal, change only Simon and Warin's orders. Leave the bell on automatic. Against the western party, Gate left two farms idle, Fields left one idle and posting them at Farm 1 kept all three producing. In the last case raiders escaped with ten food. Against the southern party the stores survived all three orders. Gate left two workers shaken, compared with four when the pair went to the fields. The southern attack needs another playtest on a less fortified estate before we draw conclusions about the balance.

**Phase 7.1 simulation check.** In a scripted half hour of the original rehearsal, builders completed the remaining upper floors on the original ten homes, ten new cottages, four farms, a timber yard and a second chapel. The population grew from 34 to 83 and the queue cleared. With workers assigned as households arrived, resources accumulated rapidly. Compare a defended run before changing the economy.

## Later campaign questions

- [ ] Give rival camps longer preparations, changing strategies and larger encounters. Revisit scouting and visibility at that scale.
- [ ] Decide when a household is overrun, what survives and how a run ends. Test ordinary replay variety before considering a roguelite layer.
- [ ] Leave militia and mercenaries aside until playtests show a need for emergency staffing.
