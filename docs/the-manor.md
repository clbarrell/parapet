# The Manor · Castle and household design

[Playtest priorities and castle roadmap](manor-roadmap.md)

A timber hall stands at the head of a busy lane. Later the lane still winds past the same cottages, but it leads through a stone gate beneath the keep. The player can point to each new piece of that castle and remember who built it, what it cost and what happened there.

**Build a home worth defending.** The castle is the visible record of a thriving settlement. Spend most of the quiet time on the map choosing where to grow, what to protect and who can be spared. Keep food, work and trade legible in a glance. Add detail when it creates a decision about the place or its people. Let households handle chores.

## Inheritances and repeatable starts

Open `/?manor` to preview a new holding. **Another inheritance** changes the opening problem. Settings can choose a landscape, threat, difficulty, seed and starting stage. The opening map is the actual village. The two-raider introduction is offered until you finish it or start a Manor run with it switched off. It can be selected again. Advanced starts bypass it.

| Inheritance | The first question |
| --- | --- |
| Breadbasket | Can I spare builders to establish a timber yard before expanding the well-fed village? |
| Woodland Manor | What will feed the next household with only one working farm? |
| River Crossing | Should trade and fishing fund new guards or housing? |
| Fallen Estate | Which damaged homes and timber defences deserve the first repairs? |
| Old Quarry | How do I cover a food shortage without losing stone production? |
| Border March | Can I pay a mounted watch on a small treasury? |

Start at Manor, Established village, Fortified manor, Stone stronghold or Developed castle to test a particular stage. Higher starts supply more infrastructure, experienced residents and larger threats. All starts still have a 15-minute first season and an optional second season. A travelling cart occasionally offers one exchange on the road. Open the wagon or use Journal. Raids interrupt visits.

**Replay** restarts the exact inheritance. **Journal → Game → Copy replay link** includes the seed and overrides for this game version. A plain `/?manor&seed=40293` gives the default draw without a tutorial. Add `&estate=border` to compare a different economy. Use **Journal → Game → Save game** for one local save in this browser. Load or Resume restores the simulation and camera paused. Saving replaces the previous slot. Replaying a seed creates a fresh village. It does not replay orders. The save preserves worn paths. A replay starts with fresh grass. Repeated trips expose soil and unused shortcuts grow back. Foot wear is cosmetic. Streets and entrance paths influence route choice without changing walking speed.

### Seeded landscapes

The seed shapes five different kinds of settlement. Change the landscape with the other settings held fixed to compare the cost of expanding in each direction. Keep the landscape selected and change the seed to vary the roads, terrain, crossing, woodland, house frontages and work sites. For a controlled comparison try `/?manor&seed=9182&estate=woodland&stage=fort&landscape=hill&threat=quiet` and switch only the landscape.

**Settings → River** defaults to **From seed**. Hilltop and Crossroads are usually dry, Forest clearing is about evenly split, and Valley usually has water. River bend and the fishing-based River Crossing inheritance always have a river. The seed and landscape determine the bank, curvature and direction of the channel. Force a choice with `water=west`, `water=east` or, where available, `water=dry`. Dry estates have extra building ground and omit the bridge, fishing dock and fishing jobs. Existing saves keep their eastern river when resumed.

| Landscape | What to look for |
|---|---|
| River bend · `bend` | A winding bank pushes into the village. The road turns along it and the dock follows the water. |
| Hilltop · `hill` | A high ridge drops in shelves to the lower pastures. Streets wind down through clusters of cottages. |
| Forest clearing · `forest` | Branch roads link openings in dense woodland. Every two completed timber loads thin one nearby tree while eligible trees remain. Building still clears a plot directly. |
| Crossroads · `crossroads` | Broad lanes and a market junction divide open farmland and orchards. |
| Valley · `valley` | A long settlement follows the valley floor between steep ridges. A pass cuts through the inland ridge. |

Roads and shorelines reserve space at placement. Hilltop and Valley reject plots requiring more than 3.1 units of cut or fill at a corner. Each accepted lot levels its own footprint. Workers favour roads over steep shortcuts and the wagon follows the local main road. The inner yard and the two external approaches remain fixed for now. Estate, stage and threat still set starting resources, jobs and raid strength.

Earlier local saves keep their former shoreline, roads and flat village ground when resumed. Replaying a seed generates the current map. The playtest figures recorded before this change describe the earlier layouts.

### Checking performance

Use **Journal → Game → FPS monitor** or **F3** to toggle the panel. **Shift+F3** or **Reset stats** starts a new sample. Add `&fps` to a Manor link to show it on launch. The monitor keeps its data in the current tab and ignores time spent in a hidden tab.

The headline covers roughly one second. P95 shows the frame time that 95% of the last 240 intervals met or beat. At 60 FPS the budget is 16.7 ms per frame. Peak and the count above 33 ms run from the last reset. The CPU rows measure simulation, scene preparation, renderer submission and interface work. GPU execution can continue after submission. Draw and triangle counts include shadows on frames that refresh them. Scale is the 3D render pixel ratio.

For comparisons, replay the same seed, stage and threat at the same window size. Let the scene warm up, reset, then sample a stationary view, panning, placement and 4× speed separately. Run `window.manorPerformance.report()` in the browser console for the rolling averages, percentiles and peaks by phase.

### Facing and access

During placement, press **R** or choose **Rotate** for a quarter turn. The gold dots preview a connection from the entrance to a road or another building’s path. Turn again to try a different approach. A faint path appears once construction begins and becomes permanent when the building is complete. Docks follow the bank and the palisade, gatehouse and keep have fixed sites. Rotation is a placement choice. Existing buildings keep their orientation.

Select a resident and choose **Follow** to watch a round. Pan to stop. Workers prefer roads and entrance paths, with shortcuts across open ground. Farmers enter through the field opening. The watch pauses at posts around the village or along the outside of the fields. Pursuit and scouting can take guards off the paths.

In generated estates, workers bring grain, fish, timber and stone to the store in batches. **Work** shows expected rates over time. Trade, wages and meals remain continuous. Reassigning a worker credits outstanding production immediately. A recall suspends deliveries until work resumes. Original Bramblewick keeps continuous production for comparison.

Builders fetch reserved supplies before starting work. A spare resident can supply the next queued project in advance. No second payment is needed. A new timber yard uses its own materials. Supplies already delivered stay on site through a recall.

## Raids and recovery in generated holdings

A normal 15-minute season has three raids, roughly five minutes apart. Quiet Valley has two at about 5 and 11½ minutes. The optional tutorial replaces the first with two raiders at 1½ minutes. The plan is seeded. Each new raid chooses a different objective among farms, cottages and stores. The approach and the objective are separate. Camps grow as the next group gathers. Their readiness measures time to departure, and their objectives are predetermined. They do not yet adapt to the player's choices.

Fog is on by default in generated holdings. It dims distant ground and hides parties outside local sight. Change it in **Journal → Game → Fog of war**. The setting persists on this device. It affects what you can see and select. Discovering an enemy camp still requires a report. A working tower extends sight, reports preparations two minutes before arrival and doubles the marching warning from 30 to 60 seconds. Send a guard to scout earlier for a head start. Select the warning to visit the camp, visible raiders or the reported approach.

**Call everyone in** early to trade production time for safety. Workers caught in the path of the raid need 45 seconds to recover afterward. Review the last raid in Journal, then use **Build → Repairs**. Farms at 55% condition or below stop yielding food. Cottages at that threshold displace their households to the hall. Affected producers work at 75%. Builders and guards keep their usual effectiveness.

Restore a cottage above 55% within two minutes of peace to prevent a departure. Fallen Estate allows an extra minute for inherited damage. The countdown pauses during warnings and raids. At most one civilian leaves per damaged home until it has been restored. Guards, the household knight and a minimum of four civilians remain. Restoring empty beds lets newcomers arrive.

## Original Bramblewick benchmark

Choose **Settings → Original Bramblewick** or open `/?manor&seed=original` for the original household, fixed raids, fog initially off and no trade visits. This benchmark keeps proportional farm yields and excludes departures. The timings in both tables below apply to this benchmark. Generated campaigns vary timing, numbers and approach. Select **Continue to season two** at the first summary to carry the village, treasury, horses and building queue forward.

| Time | Player experience |
| --- | --- |
| Opening | Eighteen residents, six cottages, a hall and three household guards. Choose a site for expansion. A builder has to reach it. See the street take shape as feet wear paths across the grass. |
| 1:30 | Two raiders teach the warning, response and return to work. The starting watch should cope. |
| To 5:40 | Choose fishing, trade, more homes or a watchtower. Five raiders give scouting and early hiring a purpose. |
| To 11:30 | Recover, specialise a few guards and decide how much labour and gold to reserve for the palisade, quarry and stone entrance. Twelve raiders test that choice. |
| To 15:00 | Inspect what still works. Can the surviving economy support both its garrison and a stone gatehouse? A village that needs repairs should still be fun to play. |

**1–4** open Build, Work, Garrison and Journal. Click a guard in the roster to issue orders. The back arrow or Escape restores the roster scroll position. Training changes that person’s role. Work reassigns a hired guard to civilian duties. Record holds age, wages, job experience and honours. The eye follows a resident. Open a training building to adjust its own rotation directly.

**Q/E** turn the map. **P** pauses or resumes. Click an idle marker or a resident to inspect their career. Select guards and right-click a raider to pursue or a resident to assist. Scout belongs to the selected guard. A stable enables the trip. Reaching camp reveals its location and returning reports numbers.

## Season two · The keep

The stone gatehouse increases the garrison limit from nine to fifteen. In the second season four extra cottages and a fourth farm allow a population of 42. The player can also commission a stone keep from **Build → Defence** or the hall itself. It needs a completed gatehouse, 60 timber, 80 stone, 70 gold and 520 units of builder work. The old hall stays in use until completion. The new keep doubles the speed of recovery from wounds during peace.

| Time from opening | Raid | Playtest question |
| --- | --- | --- |
| 18:00 | 14 from the west | Did the original village survive the transition with enough food and wages for riders? |
| 22:40 | 18 from the south | What did raising the keep cost in missed repairs and delayed housing? |
| 26:45 | 22 from the west | Which of the expanded village’s jobs and households still need protection? |
| 30:00 | Final summary | Compare the castle, returning workforce, treasury and repairs between runs. |

## Playable systems and tuning

Open **Garrison → Training** to swap regular guards into specialist roles. The plus and minus controls change the roster. Select a name to decide who trains. Each 30-second turn adds 20% proficiency. A lone trainee spends at least 30 seconds back on duty between sessions. Direct movement, scouting and alerts interrupt practice.

| Assignment | Gold per minute from assignment | Facility |
| --- | ---: | --- |
| Guard | 1.1 | Household |
| Archer | 1.5 | Archery range |
| Man-at-arms | 2.5 | Training yard |
| Mounted guard | 2.2 | Stable and one reserved horse |

The stable includes one named horse and houses four. Buy another for 12 gold and 8 food. Each eats 1.5 food per minute whether stationed or free. Mounted guards keep their horses while recovering. Standing down or changing role frees the horse. A scout borrows an idle horse or uses their own. A mounted guard responds from farther away on village or field patrol. Practice increases riding speed.

Click back into the map to close Build or Work. Build groups village and defence projects and surfaces repairs when needed. Work shows job capacity, net production and feed costs.

First enlistment costs 5 gold and 4 food. The forecast accounts for lost trade income when a trader joins. A staffed market buys 15 food for 2 gold, 10 timber for 3 or 6 stone for 4. Each click sells one lot and shows what will remain. A recall closes the market.

The stone gatehouse lists eligible guards. During peace the player can confirm one knighthood per household on a guard’s profile after 25 guard XP. This first version records an honour on the profile, roster, gatehouse and season summary. Pay and specialisation remain unchanged.

The following phases describe the broader design. The garrison, market sales, mounted service, first knighthood and stone keep are playable. Later castle stages, companies and the surrounding region are future work.

## From hall to castle

| Settlement | Landmark and decision | What changes in play |
| --- | --- | --- |
| Manor | Hall yard and timber gate | Keep a small paid household. Decide whether to cover outlying workplaces or accept losses while protecting the yard. |
| Village | Palisade, watchtower and stone entrance | Fund a few specialists. Expand along the main street, leaving space for the gate and market. |
| Fortified town | Market street, gate towers and outer enclosure | Choose which districts to bring inside. A longer boundary costs materials, labour and people to staff it. |
| Castle | Stone keep, high curtain walls, parapets, stairs and inhabited wards | Upgrade sections while daily life continues. Delegate several districts to trusted captains during larger sieges. |
| Lordship | A recognisable castle with banners, gardens, workshops, stables and a great hall | Decide which company can leave on a distant obligation while retaining a functioning home garrison. |

The hall yard becomes the inner ward. Leave room for service buildings and a second perimeter. In a later placement pass let the player draw the palisade, preview its cost, move a gate onto the road and see which buildings fall inside. Keep automatic posts, joins and terrain fitting. Preserve the original street and allow mixed timber and masonry through every stage.

## Phase 1 · The garrison

A resident keeps their name, trades, service record and accumulated skills. Separate paid occupation, current specialisation, current order and honours. Rowan can be a former builder serving as an archer, scouting today and back on gate duty tomorrow.

- Use Garrison like Work. Hire or stand down one person at a time. Adjust the number assigned to each specialisation or choose a particular guard on their card. Both views edit the same people.
- Ordinary guards need no school. An archery range supports archers and a training yard supports men-at-arms. Each facility takes one assigned guard at a time. No instructor job. A school alone never enrols the entire watch.
- One turn is 30 seconds of practice on site. Award a useful increment, send the person back to duty and rotate to the next eligible guard. Retain partial practice across interruptions. Stop for alerts and direct orders. Leave somebody available to guard the village.
- The first completed session qualifies a specialist. Further sessions improve that skill. Archers can still fight up close. Men-at-arms are costly professionals. A change of assignment preserves earned ability. Cross-training costs time away from duty.
- Show the current wage bill, net income and consequences of hiring or changing a role. Keep the top bar quiet. A trained specialist should be worth keeping, but a household of generalists should remain viable.

## Phase 2 · Paying for the castle

Gold competes with construction. Let the market turn a chosen surplus of timber, food or stone into coin in simple lots. Show the reserve left behind. Try explicit sales before automatic trade routes. Make a market interruption visible in the forecast. Test a short period of wage arrears before considering loyalty or desertion.

Extend the current horses to expeditions and mounted companies once command is in place. Keep care abstract unless it produces a worthwhile choice. A mounted guard can ride without a title.

Keep individual hiring as the default. **Militia is an open question.** Only trial a temporary muster if late defence involves repetitive hiring. Preview lost production and restore exact former jobs on dismissal. Compare it with a time-limited mercenary contract paid from the treasury. Avoid asking players to manage both systems until each has a distinct purpose.

## Phase 3 · People you remember

An experienced guard may be considered for command. The player appoints a captain, names a company and assigns a responsibility such as the outer ward. The captain organises movement and relief. Individual orders remain available. Begin with a roster, a shared order and a named leader before adding personalities or loyalty.

**Only the player can confer knighthood.** Experience may make a household member eligible. Neither rank, mounted service nor a full skill meter automatically grants it. Make the occasion visible in the great hall and record it in the resident’s life and the castle chronicle. An honour and a command are separate decisions.

## Phase 4 · Beyond the walls

Use the countryside already visible from home. Scouts discover persistent camps, neighbours and opportunities. A caravan or expedition takes real people away for a while. Pressure on several districts gives companies a purpose. Alternate calm building stretches, warnings, conflict and meaningful recovery. Grow the geography and length of a run before considering rewards between runs.

## Playtest criteria

Compare a builder-led run with a specialist-heavy one. Record when the first stone is laid, when the first guard qualifies, which posts remain covered, how quickly work resumes and what the player remembers about one person. Watch for long stretches at maximum speed, automatic choices and time spent in menus. If the player spends more time servicing the garrison than shaping the castle, simplify the garrison first.

## Review against the original vision

[The original Crestfall brief](references/crestfall-game-design-brief.md) is a preserved design snapshot. Its strongest test is whether players feel that they built a particular castle and got to use it. The Manor gives them a much clearer reason to care about the people who live there. It still gives them too little say over the shape of the castle and too little to lose.

| Original pillar | Where the playable Manor stands | Design judgement |
| --- | --- | --- |
| Build something you’re proud of | The same lane and people survive the change from hall to keep. Players choose house sites, but the courtyard, palisade, gate and keep have fixed footprints. The developed start still has timber perimeter walls. | **Partial.** The most consequential architectural choice is missing. |
| Command in real time | Select individuals or groups, pursue, assist and send a scout. Guard roles operate autonomously. Captains still lack delegated companies. | **Strong at small scale.** Test whether one order can coordinate the larger garrison. |
| Adapt to the landscape | Seeds change the shoreline, dock sites, roads, scenery and village layout. Individual sites cut into the slopes. Every estate still uses the same two approaches and inner yard. | **Partial.** A different-looking valley should also change which homes and jobs can fit inside a boundary. |
| Care about inhabitants | Prior careers, retained skills, injuries, repairs, named horses and personal honours make a household recognisable. An exposed worker needs rest. A damaged cottage can displace residents and cost a worker. | **Ready to test.** Can the player recognise a family at risk and recover in time? |
| Want another round | Six starting situations, a repeatable seed, two seasons and optional trade visits break up the opening. The clock ends the run regardless of whether the village functions. | **Partial.** Variety is much stronger than the survival challenge. Permanent bonuses can wait. |

### Baseline before raid consequences

On 16 December 2026 I ran the first season with no orders, one-second simulation updates, seed **40293**, Manor stage, standard difficulty, tutorial off and the same seeded threat. I changed only the estate. The table counts time spent in the raid state, excluding warnings. Damaged buildings include inherited damage.

| Estate | Starting food/min | Raid seconds out of 900 | Residents at start and finish | Damaged buildings at finish |
| --- | ---: | ---: | ---: | ---: |
| Breadbasket | +27.2 | 156 | 18 | 6 |
| Woodland | +1.0 | 184 | 15 | 4 |
| Crossing | +10.7 | 180 | 21 | 4 |
| Fallen | +1.6 | 155 | 18 | 9 |
| Quarry | −3.4 | 145 | 18 | 4 |
| Border | +3.6 | 128 | 18 | 4 |

The opening choices genuinely differ. The quarry starts with a food deficit while the farms offer a large surplus. Yet every household reaches the summary unaided. Those rules allowed injuries, lost production and stolen stock. There is still no population defeat state. The original target for a majority of time in encounters also needs revisiting. Here the raid state covered 14–20% of the first season. That measures simulation time, not player attention or enjoyment. One controlled seed cannot establish overall difficulty.

### Intentional changes to retain

The original decision log called for manual rounds, unknown encounters, no mid-round pause, instant builds, one resource and automatic civilian jobs. Recent playtests favour a continuous village, paid construction time, interruptible training, four shared stocks, pausing and intelligence earned through scouting. Keep the choices the player enjoyed. Watch how long they spend in Work and Garrison. A trade or job system earns its place when it helps the player make or use the castle.

### Recovery check and next playtest

A second simulation on seed **40293** compared the six Manor estates with the same watch orders. Across the six first seasons, the unassisted villages saw 23 departures and 60 instances of shaken workers. Calling everyone in 15 seconds before arrival and prioritising cottage repairs reduced those totals to four departures and zero shaken workers. All four departures were in Breadbasket. Opening with a timber yard and three woodcutters there prevented them. The time between a raid ending and the next warning ranged from 149 to 251 seconds.

That result gives the estates different recovery problems. It cannot establish whether the time feels well spent. Play the same opening twice with different specialist assignments. Record whether scouting changed an order, whether the next training turn was understandable and which household you saved. See the [playtest checklist](manor-roadmap.md) before moving on to enclosures.
