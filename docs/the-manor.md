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

Start at Manor, Established village, Fortified manor, Stone stronghold or Developed castle to test a particular stage. Higher starts supply more infrastructure, experienced residents and larger threats. All starts run continuously. The clock shows elapsed game time. Saving preserves the next raid and any work in progress, including when resuming an older save at a former season break. A travelling cart occasionally offers one exchange on the road. Open the wagon or use Journal. Raids interrupt visits.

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

Roads and shorelines reserve space at placement. On seeded landscapes, ordinary new foundations sample the entire rotated footprint at half-unit intervals. Local grades above 62% block placement, including ledges inside a plot. Palisades follow the contour and allow grades up to 155% along the wall. These are playtest thresholds. Inherited terraces and dock sites keep their own rules. Each accepted lot levels its own footprint. Workers favour roads over steep shortcuts and the wagon follows the local main road. The inner yard and the two external approaches remain fixed for now. Estate, stage and threat still set starting resources, jobs and raid strength.

Earlier local saves keep their former shoreline, roads and flat village ground when resumed. Replaying a seed generates the current map. The playtest figures recorded before this change describe the earlier layouts.

### Checking performance

Use **Journal → Game → FPS monitor** or **F3** to toggle the panel. **Shift+F3** or **Reset stats** starts a new sample. Add `&fps` to a Manor link to show it on launch. The monitor keeps its data in the current tab and ignores time spent in a hidden tab.

The headline covers roughly one second. P95 shows the frame time that 95% of the last 240 intervals met or beat. At 60 FPS the budget is 16.7 ms per frame. Peak and the count above 33 ms run from the last reset. The CPU rows measure simulation, scene preparation, renderer submission and interface work. GPU execution can continue after submission. Draw and triangle counts include shadows on frames that refresh them. Scale is the 3D render pixel ratio.

For comparisons, replay the same seed, stage and threat at the same window size. Let the scene warm up, reset, then sample a stationary view, panning, placement and 4× speed separately. Run `window.manorPerformance.report()` in the browser console for the rolling averages, percentiles and peaks by phase.

### Estate boundaries

The starting village stays compact. The estate extends 50 units from the centre in each direction. Zoom out with the wheel and pan with WASD to scout room for a second courtyard, a town wall and outlying fields. A dashed line marks the estate limit during placement. A building needs its whole foundation inside the line. The inhabited riverbank, roads, cliffs and steep slopes still constrain individual plots.

Camps lie beyond the boundary. Remote buildings reveal their surroundings, while a watchtower gives an earlier view of the approaches. Distant fields have longer journeys to the stores and to shelter. A field patrol can cover them even when they lie beyond the walls.

### Facing and access

During placement, press **R** or choose **Rotate** for a quarter turn. The gold dots preview a connection from the entrance to a road or another building’s path. Turn again to try a different approach. A faint path appears once construction begins and becomes permanent when the building is complete. Docks follow the bank. The stone entrance follows the main timber gate. The current keep replaces the hall. Rotation is a placement choice. Existing buildings keep their orientation.

Select a resident and choose **Follow** to watch a round. Pan to stop. Workers prefer roads and entrance paths, with shortcuts across open ground. Farmers enter through the field opening. The watch pauses at posts around the village or along the outside of the fields. Pursuit and scouting can take guards off the paths.

In generated estates, workers bring grain, fish, timber and stone to the store in batches. **Work** shows expected rates over time. Trade, wages and meals remain continuous. Reassigning a worker credits outstanding production immediately. A recall suspends deliveries until work resumes. Original Bramblewick keeps continuous production for comparison.

Builders fetch reserved supplies before starting work. A spare resident can supply the next queued project in advance. No second payment is needed. Each timber yard uses its own materials and provides six woodcutting jobs. Build additional yards on clear land and staff them through Work. Supplies already delivered stay on site through a recall.

## Raids and recovery in generated holdings

The opening 15 minutes usually include three raids, roughly five minutes apart. Quiet Valley has two at about 5 and 11½ minutes. The optional tutorial replaces the first with two raiders at 1½ minutes. The seed sets a broad aim and an approach for each raid. The party chooses specific working farms, homes or stores when a scout observes the camp, or at departure if unseen. A stores raid can detach a smaller party to sack an exposed keep. Building another farm after scouting leaves the original orders in place.

The first half hour retains the established seed timings. After that, each raid schedules the next one. Arrivals are 4½–6 minutes apart, or 6½–8 minutes apart in Quiet Valley. Peace is shorter because marching, fighting and withdrawal take time. A standard Manor start has a baseline of 23 raiders after the opening, rising gradually toward 39. Quiet Valley starts that stretch at 19 and rises toward 35. Threat, starting stage, difficulty and a small seeded variation adjust the numbers. After the first generated follow-up, each group has a 22% chance to be about a fifth smaller. The current ceiling of 48 is a tuning choice. The plan never reads the current guard count. Investing in a strong garrison should buy breathing room.

Fog is on by default in generated holdings. It dims distant ground and hides parties outside local sight. Change it in **Journal → Game → Fog of war**. The setting persists on this device. A working tower extends sight, reports the force and its broad aim two minutes before arrival and doubles the marching warning from 30 to 60 seconds.

**Read the scout's orders.** Between raids, choose a guard and **Scout**. The camp appears when the rider reaches it. The details arrive when they return. Click the warning or press **I**. Each row shows a target and the number originally sent there. Select one to see the place at risk, the direction of approach and the likely first gate or wall. Inspect that crossing to plan upgrades. The estimate changes as guards move and walls go up. Attackers can change course during the fight. **Locate** finds only enemies in sight.

**Post a patrol.** With no guards selected, the report suggests up to two free village guards, pairing a trained archer with an escort when available. It leaves companies and relief alone. Select guards yourself to override their orders. Pale rings preview the posts. A pennant counts assignments, while the nearby count tells you who is physically close. The patrol intercepts raiders on the approach until you redirect it or the all clear sounds. Press **I** or Escape to close the report. During a street or wall draft you can read the report and return to the same plan.

**Call everyone in** early to trade production time for safety. The bell rings automatically when the raid starts. Workers overtaken outside the perimeter or left without a refuge need 45 seconds to recover afterward. Open **Journal → Chronicle → Household report** to check arrivals, exposure and damage, then use **Build → Repairs**. Farms at 55% condition or below stop yielding food. Cottages at that threshold displace their households to the hall. Affected producers work at 75%. Builders and guards keep their usual effectiveness.

Restore a cottage above 55% within two minutes of peace to prevent a departure. Fallen Estate allows an extra minute for inherited damage. The countdown pauses during warnings and raids. At most one civilian leaves per damaged home until it has been restored. Guards, the household knight and a minimum of four civilians remain. Restoring empty beds lets newcomers arrive.

**Review the damage.** Choose **After the raid** or **Journal → Chronicle**. The scout's list shows which reported targets suffered a direct strike. Open a home to check on its residents. With two or more eligible civilian repairs, **Build → Repairs → Repair village** shows the total price and the order on the map. Select a row to locate the building. Approving adds the jobs behind existing work, starting with displaced households, then idle farms. For a different priority, order that repair individually first. Fortifications and military buildings remain separate.

## Original Bramblewick benchmark

Choose **Settings → Original Bramblewick** or open `/?manor&seed=original` for the original household, fixed raids, fog initially off and no trade visits. This benchmark keeps proportional farm yields and excludes departures. The timings in both tables below apply to this benchmark. Generated campaigns vary timing, numbers and approach. The same settlement continues through both tables without interruption.

| Time | Player experience |
| --- | --- |
| Opening | Eighteen residents, six cottages, a hall and three household guards. Choose a site for expansion. A builder has to reach it. See the street take shape as feet wear paths across the grass. |
| 1:30 | Two raiders teach the warning, response and return to work. The starting watch should cope. |
| To 5:40 | Choose fishing, trade, more homes or a watchtower. Five raiders give scouting and early hiring a purpose. |
| To 11:30 | Recover, specialise a few guards and decide how much labour and gold to reserve for the palisade, quarry and stone entrance. Twelve raiders test that choice. |
| To 15:00 | Inspect what still works. Can the surviving economy support both its garrison and a stone gatehouse? A village that needs repairs should still be fun to play. |

**1–4** open Build, Work, Garrison and Journal. Click a guard in the roster to issue orders. The back arrow or Escape restores the roster scroll position. Training changes that person’s role. Work reassigns a hired guard to civilian duties. Record holds age, wages, job experience and honours. The eye follows a resident. Open a training building to adjust its own rotation directly.

**Q/E** turn the map. **P** pauses or resumes. Click an idle marker or a resident to inspect their career. Select guards and right-click a raider to pursue or a resident to assist. A stable enables scouting. Press **I** to open the latest camp or raid report.

## Growth and the keep

The garrison can recruit any available, healthy worker. The stone gatehouse reinforces the entrance and unlocks knighthood. Cottages, farms and timber yards have no count limit. Build wherever the land and road network permit. A completed cottage has three beds. Newcomers arrive one at a time with 20 food in store and habitable space. Farmers spread across working fields, four per field at most. Spare farmers wait for repairs or reassignment.

Commission a stone keep from **Build → Defence** or the hall as soon as builders and resources are available. It costs 60 timber, 80 stone, 70 gold and 520 units of builder work. A gatehouse is optional. The old hall stays in use until completion. The new keep doubles the speed of recovery from wounds during peace.

| Time from opening | Raid | Playtest question |
| --- | --- | --- |
| 18:00 | 14 from the west | Did the original village grow with enough food and wages for riders? |
| 22:40 | 18 from the south | What did raising the keep cost in missed repairs and delayed housing? |
| 26:45 | 22 from the west | Which of the expanded village’s jobs and households still need protection? |
| 30:00 | Continue playing | Compare the castle, returning workforce, treasury and repairs between runs. |

## Playable systems and tuning

Open **Garrison → Training** to swap regular guards into specialist roles. The plus and minus controls change the roster. Select a name to decide who trains. Each 30-second turn adds 20% proficiency. A lone trainee spends at least 30 seconds back on duty between sessions. Direct movement, scouting and alerts interrupt practice.

| Assignment | Gold per minute from assignment | Facility |
| --- | ---: | --- |
| Guard | 1.1 | Household |
| Archer | 1.5 | Archery range |
| Man-at-arms | 2.5 | Training yard |
| Mounted guard | 2.2 | Stable and one reserved horse |

The stable includes one named horse and houses four. Buy another for 12 gold and 8 food. Each eats 1.5 food per minute whether stationed or free. Mounted guards keep their horses while recovering. Standing down or changing role frees the horse. A mounted guard responds from farther away on village or field patrol. Practice increases riding speed.

A scout on foot walks to the assigned stall and mounts. Allow time to follow the roads and pass through gates. The scout watches from outside the camp, rides back and dismounts before reporting. Qualified mounted guards use their own horse and stay mounted on return. Giving a new order cancels the patrol immediately and releases a borrowed horse. If the scout has already seen the camp, its position stays visible. The detailed orders still need a rider to deliver them.

Click back into the map to close Build or Work. Build groups village and defence projects and surfaces repairs when needed. Work shows job capacity, net production and feed costs.

First enlistment costs 5 gold and 4 food. The forecast accounts for lost trade income when a trader joins. A staffed market buys 15 food for 2 gold, 10 timber for 3 or 6 stone for 4. Each click sells one lot and shows what will remain. A recall closes the market.

The stone gatehouse lists eligible guards. During peace the player can confirm one knighthood per household on a guard’s profile after 25 guard XP. This first version records an honour on the profile, roster and gatehouse. Pay and specialisation remain unchanged.

The following phases describe the broader design. The garrison, market sales, mounted service, first knighthood and stone keep are playable. Named wards, companies and appointed captains are playable. Later castle stages and the surrounding region are future work.

## Castle design · a home worth defending

Inherit a small estate, grow a prosperous settlement, build a castle that is uniquely yours and raise a household you care about. Someone looking down on the finished town should be able to trace its history in the street, an old gate and the different generations of walls. Players choose the plan, investment and responsibilities. Residents handle joints, construction deliveries, routes and routine service.

### A possible lifetime of the estate

These are pacing hypotheses for an extended game. There are no compulsory ages.

| Elapsed play | What the player can see and decide |
| --- | --- |
| 0–5 min · Manor | A timber hall, store and a handful of households. Leave space for a future courtyard or put the next cottage close to the hall. |
| 5–12 min · Fortified household | Spend early timber on a close enclosure or delay to include homes. Reserve space for a stable or a training yard. |
| 12–25 min · Bailey | Extend a courtyard down the main street. Keep the first gate between the yards. Weigh market access against shelter and travel times. |
| 25–45 min · Castle | Commission a keep, a stone entrance or selected masonry stretches. A small stone household and a wider timber town should both work. |
| 45–90+ min · Castle town | Multiple inhabited wards, church, great hall, dense streets and an individual skyline. An old gate can survive as an arch on a daily walk to market. |

Historical touchstones include [Castle Acre’s early timber enclosure and stone gatehouse](https://www.english-heritage.org.uk/siteassets/home/visit/places-to-visit/castle-acre-priory/school-visits/accordion/castle-acre-priory_self-led-gcse-resource_final.pdf#page=13) and [Chepstow’s adjoining baileys on a slope](https://cadw.gov.wales/chepstow-castle-access-guide). The design borrows the emphasis on roads, terrain and growing plots from [Manor Lords](https://store.steampowered.com/app/1363080/Manor_Lords/). Keep the economy light enough to spend quiet stretches shaping the settlement.

### Reading the land

Rainfall drains downhill on the original ground. Concentrated runoff cuts shallow gullies, while flatter ground downstream and riverbanks favour crops. Exposed rock and buried seams favour quarries. Compare the **Harvest** or **Stone** percentage across the entire plot before placing it. Farms yield 100–123% and quarries 85–136% of base output. Grading a foundation leaves the underlying land quality intact. Original Bramblewick and saves from earlier versions keep their previous terrain and base production.

### Surveying the first enclosure

Start on an estate without an existing wall. Choose **Build → Defence → Palisade**. Stake out a circuit around the hall and store, then return to the first stake or press **Enter**. **Starter yard** gives an editable four-corner plan. Drag stakes to reshape it, hold **Shift** to bypass alignment, or click a closed span to insert another corner. **Add gate** lets you add or remove extra entrances on the wall. Road crossings keep their gates. Right-click or press **Backspace** to undo. **Escape** discards the survey. **Build** or **Queue** commissions the circuit. Save after commissioning to preserve the work. Let the terrain determine the log heights. Show the actual footprint and crossings on the ground. Quote timber and gold, count enclosed buildings and residents of enclosed cottages, and explain any invalid span. A plan should remain editable when the treasury runs short. Charge only when commissioned. The circuit is one construction project. Each timber gate and each span with enough clear timber for a gap has its own condition. The main gate on the hall road receives the stone upgrade. Established estates and player-built yards both accept extensions.

Blue lines mark defensible terrain. On new Hilltop and Valley estates, a seeded cliff lies north, east or west of the hall, away from any river. Choose **Cliff yard** or **River yard** where the ground and existing buildings allow. For a custom perimeter, start on a blue line, stake the timber sides around the hall and stores, then finish on that same line. The enclosure follows the bends automatically. The bridge breaks the river defence. Keep it outside the yard or build across its approach with a gate.

Only timber spans and gates cost materials and labour. Natural edges have no gate, wall walk or breach target. To expand to a natural edge, start on timber, touch the same blue line twice and return to timber. Original and previously saved estates retain their previous geography.

Timber gates swing inward in peacetime and close during raids, briefly admitting friendly traffic. The gate animation shows the watch controlling passage. Raiders still have to breach a gate or wall to enter.

Give roads priority. Suggest a gate wherever the proposed perimeter crosses a road, allow extra gates and keep the route to the hall intelligible. Later let players shape curved spans, slide gates and divert minor roads. Offer alignment with roads, neighbouring walls, frontages and contours with a modifier for free placement. Introduce a pedestrian wicket, timber entrance, inhabited timber gatehouse, stone gatehouse and ceremonial great gate as choices tied to traffic, duty and household accommodation.

### Growth without erasing history

Click a timber or stone span and choose **Extend here**, or choose **Build → Defence → Extend wall**. Click a gold arrow for a suggested yard or drag it to set the depth. Select a neighbouring gold arrow to turn the corner, for example from south to west. Green arrows resize the planned sides. Both sides share the corner, cost and construction job. Keep at least one original side on the perimeter. An automatic suggestion may step around nearby houses. If a section stays red, move a corner or insert a bend. Right-click undoes one change. For a custom shape, click the old wall, stake corners outside it and reconnect to a different point on the wall. Drag the stakes to refine the plan. Undo treats a continuous drag as one edit. The gold line marks the future divider. The quote counts only the addition and shows the extra buildings and residents brought inside.

Builders work on the extension as one queued project. The original yard stays in use until the last span is ready. Road crossings get gates. If the divider would block access between yards, builders add a connecting gate. The old wall stays by default. Select the completion notice or open **Build → Defence → Walls & towers** and choose the inner wall. Leave it alone to keep the courtyard. **Remove entire inner wall** previews the whole line in red, lists the gates and towers that would go and shows the timber return. Confirming in peacetime opens up the yard immediately and returns half the divider's timber value, rounded down. A divider supporting a stone gatehouse must stay. Extend again to add another courtyard.

### Phase 4 · Stone walls and towers

Select a span directly or open **Build → Defence → Walls & towers**. In peacetime, choose **Stone parapet** to rebuild its full length in stone, including a raised walk, stairs and battlements. **Place tower** highlights the selected span. Move the preview along the gold line or snap to either corner, then click to commission it. Red marks a blocked position. Right-click or press Escape to cancel. Each intact timber or stone span supports one tower. A corner tower belongs to the chosen span and keeps its position when the yard expands. Gates and natural defences stay separate. The gatehouse protects the main entrance. Repair damaged spans before upgrading.

**All to stone** highlights the eligible timber spans on the selected line. The quote separates the outer perimeter from each inner wall and skips damaged, finished and scheduled spans. It excludes gates, natural boundaries and short supports. The whole order must be affordable. One confirmation reserves all materials and queues each span separately. Cancel a waiting span in the build queue to reclaim its cost.

A nine-unit stretch costs 6 timber, 22 stone and 8 gold. Costs scale with length excluding gate openings, rounded up per resource. A tower costs 18 timber, 38 stone and 18 gold. Each project reserves materials on commission. Builders deliver supplies to the scaffold. The old defence stays in service until completion, and existing damage carries over. Queue different spans together. Finish masonry before changing the perimeter. Extensions preserve upgraded spans, including retained courtyard walls. A tower must stay in place when a wall joins its span.

Order trained archers to **Hold yard**. They favour towers, then stone walks, then timber walks, with respective ranges of 21, 18 and 15. Stone takes about 27% of the damage of timber. A tower reduces incoming damage to its span by another 30%. A breach takes the tower out of service until repaired. Repairing stone walls, keeps and stone gatehouses costs stone. Timber walls and timber gates use timber. A timber span with a stone tower uses both, with at least one unit of each. Repairs cost 15 units per 100 condition lost, rounded up. Pulling down a divider recovers only timber.

Timber expansion should remain affordable for much longer than equivalent masonry. The following estimates are balancing experiments for future sections, separate from current prices. Compare equivalent lengths, include labour, and check what other projects or wages each price displaces.

| Investment | Timber | Stone | Gold |
| --- | ---: | ---: | ---: |
| Cottage | 14 | 0 | 3 |
| Short timber stretch | 8 | 0 | 1 |
| Timber gate / tower / gatehouse | 10 / 18 / 24 | 0 | 3 / 6 / 10 |
| Equivalent stone stretch | 6 | 22 | 8 |
| Stone tower / gatehouse | 18 / 30 | 38 / 50 | 18 / 30 |
| Independent keep | 60 | 100 | 70 |

### A castle people use

### Phase 5 · The Great Hall and the castle charter

**Build → Defence → Stone keep** offers two choices for 60 timber, 80 stone and 70 gold. **Place separately** keeps the Great Hall and adds a second household and refuge with a path to its own door. **Rebuild hall** reuses the original site. The hall serves the household until the keep opens. Both choices add three permanent beds. A functioning keep doubles recovery speed for wounded guards in peace. It protects the last 25 units of each resource from looting. The household can still spend those reserves on meals, wages and building.

A completed keep inside a closed perimeter earns a castle charter once the household has a stone gatehouse, a tower or a stone curtain. Build those in any order. A keep beyond the palisade can earn recognition when a later extension encloses it. Recognition persists through subsequent breaches. The suggested name uses the settlement name. Rename on recognition or later at the keep. The Chronicle records the name and founding time. Inherited castles start with a charter.

**Working courtyards.** Inspect the hall, keep, palisade or gatehouse to check capacity before the bell. The Great Hall holds 18 civilians and the keep holds 30. Keeping both gives 48 indoor places. A completed palisade adds about one place per eight square units of usable ground. Building plots, wall edges, the well, hall entrance and gate approaches take space out of the yard. An extension adds refuge only once finished. Keeping the divider creates two gathering areas. Removing it lets the whole yard share the ground.

Workers prefer a place in their current yard, then the nearest reachable alternative. They stop their jobs, leave the fields and follow paths through real gates. Count them safe only on arrival. People stay visible in the courtyard and disappear indoors at the door. Select the shelter tally to find stragglers. Orange rings mark people without a place. If the outer palisade falls, residents of the lost yard run to free places in the next enclosed yard. Overflow heads indoors. Residents who still have a safe place stay put. If the final line fails, only indoor places remain. A worker who makes it home after being overtaken can still need rest.

**Defence in depth.** Raiders favour gates, existing gaps and weak sections. A timber span between survey corners can break at the centre of its longest clear run, away from gate supports. A gate breaks at its arch. Raiders must pass through an actual opening. Only yards connected to the outside by open breaches lose shelter. A north yard can fall while the south yard stays safe, even when the south yard is newer.

Residents with a safe place stay put. Displaced residents seek another secure courtyard, then indoor shelter. **Gate** guards respond at the threatened entrance or span. **Hold yard** guards regroup behind the surviving boundary and archers seek posts near it. Explicit movement orders remain in force. Watch the condition labels over damaged sections during a raid.

Afterward, select a damaged gate, span or gap, or open **Build → Repairs**. Builders travel to the selected section. One palisade repair runs at a time. Other damaged sections keep their condition. A stone gatehouse and the gate beneath it share condition and one stone repair bill.

### Phase 5.5 · Making fortifications matter

Preview either keep choice and confirm the site before paying. The forecast shows the charter requirement and total shelter now, during construction and after completion. A building pad can remove courtyard places before the doors open.

**At the gate.** Inspect a gatehouse to compare assigned duty with guards and attackers physically present. During a warning or raid, **Reinforce** calls up to two available village patrols to the inside of the gate until the all clear. Nearby defenders slow damage. A gatehouse can fall even when its stone towers still stand. Broken bars open the entrance to the next yard. A retained gatehouse keeps a place in the gate rotation.

**Raider decisions.** Parties weigh travel, the strength and condition of each crossing, and nearby guards. Three can batter a crossing at once. After eight seconds a stalled party can try another gate or weaker wall, raid an exposed farm or home, or leave with loot. An opening changes the route for everyone. Parties of five or more break off after losing 70% of their original number. These thresholds are initial tuning values.

**Last reserve.** A stores raid can split off a party to reach an exposed keep. Active raiders within six units in the same ward threaten the last 25 of each resource. Intercept them before they finish looting or stop the carriers on their way out. Shelter places remain available during the attack.

### Wards and companies

In **Garrison → Wards**, select a courtyard to highlight its boundary, rename it or inspect its buildings. Residents are counted at home. Shelter numbers show actual arrivals and available places. Guards here counts guards physically inside, including visitors from other companies. Select a damaged gate or span to inspect repairs. Retain a divider to keep two wards. Removing it combines them under the surviving inner name and brings both companies into the merged ward.

Choose **Assign company** to post an existing company or form one for this ward. You can also select guards on the map and choose **Form company**, or start in **Garrison → Companies**. Adding a guard who belongs to another company transfers them. Disbanding a company keeps its guards employed. Names, memberships and assignments persist in saves.

Choose **Select** or press **Shift + 1–9** in company list order. Give group orders as usual, or select a single member for a personal order. **Locate** moves the camera. **Return to** resumes ward duty after a diversion. Scouts finish their patrol. Guards still rotate through training. The duty count shows who is serving under the ward order, including guards walking to their posts.

Ground guards cover entrances. Trained archers take wall positions. When a ward falls, guards move to a secure ward and return after repairs. If every ward falls, they defend the hall ward. A delegated captain manages training rotations and relief within this assignment.

### Fighting at the gate

Three raiders can work abreast. Others wait behind, take a vacant place or seek another way in. A guard in pursuit closes to striking distance, sets a shield and steps through a cut. Nearby allies look for clear space around the same foe. Raiders answer at their own pace. Only a landed hit causes recoil. Trained archers switch to a blade in close quarters. The workshop studies `melee` and `assault` replay both encounters with live simulation rules.

### The shape of a town

**Build out or build up.** A new cottage costs 14 timber and 3 gold and houses three. Open a finished cottage and choose **Add storey** for 16 timber and 4 gold. Builders haul materials and work on the existing plot. A timber-framed upper floor adds two beds without moving the household, door or garden. The extra cost per bed buys space inside a defended ward. It also puts up to five residents at risk if one home is ransacked. A townhouse adds no shelter space to the castle.

Household names on the card open individual profiles. Escape returns to the house. New households settle one person at a time when at least 20 food remains. Firewood, washing and other signs of occupation appear as homes fill. A waiting extension can be cancelled for a full refund. At 55% condition or below, **Stop extension** also lets an occupied worksite release the builders for repairs. Only the unused share of materials comes back, rounded down. Completing an extension never heals damage.

**Set out streets.** Choose **Build → Village → Draw street**. Click the start and each bend. Drag a gold dot to move it or a pale midpoint to add a bend. Hold Shift for free placement. Snapping picks up roads, existing streets, the square and gates. Near a building a gold ring and **Entrance** mark where a new lane can meet its doorstep path. A dashed line previews the next bend. Right-click or Backspace undoes one edit. Enter or **Lay street** builds to the last placed dot. Choose **Edit street** to reshape, pave or remove a player-built route. The inherited roads and worn footpaths remain.

**Watch a high street form.** Masons begin paving with offcuts when the first market square, keep, stone gatehouse, tower or stone wall section is complete. A reserve of 60 stone also starts the work, or 30 with eight completed cottages. The high street runs from the manor through the village green. Every 20 seconds of peace another stretch can reach towards homes, stores, markets and chapels along the roads those buildings actually use. More cottages, upper floors and masonry let the work spread farther. Isolated tracks and roads beyond the last frontage stay earthen.

The town uses no stored stone or builder assignments for this work. Developed starts inherit their streets. Spending stone and raid damage keep past progress intact. Earlier saves retain purchased approaches. Villagers favour cobbles when choosing a route. Travel speed and production rates stay the same.

**Choose where lanes go.** The default **Auto** lays a free dirt lane that can join the paved network. **Pave now** covers a chosen route immediately for one stone per three uncovered units, rounded up per street. The quote allows for town paving, the finished square and cobbles already paid for on the same street. Shortening a paved street or removing the paving gives no refund. Select a walking villager to see the rest of the trip. Surveying a new wall across a street proposes a gate. On a standing wall the street must use an existing gate.

**Build the market square.** Set down a six-by-six paved square on open land or over the crossroads. It costs 22 timber, 12 stone and 8 gold. The central crossing stays walkable. The well can replace a corner stall. Builders deliver the supplies, traders bring goods from the storehouse and neighbours visit between assignments. The square adds two trader jobs, permits surplus sales with a working trader and offers a link to the visiting wagon. The existing market hall raises base capacity from three to six and increases income per trader. With both, the town can employ eight. Stalls share the village stocks. The cart still follows the main road.

**Follow a worker.** Choose a name in a home or workplace, or select someone on the street. **Journeys** locates the household, current workplace and likely refuge while keeping that person selected. The eye follows the resident. Pan to stop following. Escape returns to the building you started from. Available residents open on **Work** for quick assignment. Guards keep orders first and can locate home from **Record**.

**Read a street.** Gold dots mark the remaining walk. Select **Last delivery** for a blue trace of the actual loaded walk. The timer excludes gathering, loading and unloading. Compare the same worker carrying between the same sites on consecutive trips. **In traffic** counts time spent giving way and includes **queued** time when contact with other walkers almost stops forward progress. Click the row to find the busiest spot. Choose **Shape streets** to keep that trace on the ground while editing. Apply the change, return to the resident and watch another delivery. A quicker trader walk leaves the existing continuous trade income unchanged.

**Test the escape route.** Select **If called** to see where this resident would go. The preview checks reachable doors and courtyard spaces in the same order as a real recall. It can change as people move and reserves nothing. **Call everyone in** sounds the village bell. The card now shows the actual refuge, a full shelter or a blocked route. If a gate falls, a displaced resident can make a second run. The card retains the last completed escape until the next arrival. After the all clear, that walk can guide a street edit too.

**Mark a neighbourhood.** Choose **Build → Village → Chapel**. The chapel costs 18 timber, 6 stone and 6 gold. Rotate the doorway toward the street. Idle residents add the nearest finished, standing chapel to their rounds. The belfry gives the ward a landmark without adding another occupation.

**Further exploration.**

Test a compact hilltop court above a hillside village, a sweeping riverside quay, a valley high street, a clearing that expands with the timber trade and a crossroads market with several entrances. Grow buildable land ahead of large towns and explore lakeshores, islands and peninsulas. Give cottages plots with gardens, fences, washing, woodpiles or poultry where space allows. Test whether a new street changes the route to shelter when a gate falls. Offer inexpensive heraldry, roofs, parapet styles, wells, courtyard trees, gardens, monuments, arches, chapels and churches. Players should have reasons to keep building after the economy is secure.

## Household development 1 · The garrison

A resident keeps their name, trades, service record and accumulated skills. Separate paid occupation, current specialisation, current order and honours. Rowan can be a former builder serving as an archer, scouting today and back on gate duty tomorrow.

- Recruitment has no fixed headcount limit. Paying wages and losing civilian production are the ongoing costs. Hover over Hire guard to see the next recruit, their current occupation and the projected gold balance.
- Use Garrison like Work. Hire or stand down one person at a time. Adjust the number assigned to each specialisation or choose a particular guard on their card. Both views edit the same people.
- Ordinary guards need no school. An archery range supports archers and a training yard supports men-at-arms. Each facility takes one assigned guard at a time. No instructor job. A school alone never enrols the entire watch.
- One turn is 30 seconds of practice on site. Award a useful increment, send the person back to duty and rotate to the next eligible guard. Retain partial practice across interruptions. Stop for alerts and direct orders. Leave somebody available to guard the village.
- The first completed session qualifies a specialist. Further sessions improve that skill. Archers can still fight up close. Men-at-arms are costly professionals. A change of assignment preserves earned ability. Cross-training costs time away from duty.
- Show the current wage bill, net income and consequences of hiring or changing a role. Keep the top bar quiet. A trained specialist should be worth keeping, but a household of generalists should remain viable.

## Household development 2 · Paying for the castle

Gold competes with construction. Let the market turn a chosen surplus of timber, food or stone into coin in simple lots. Show the reserve left behind. Try explicit sales before automatic trade routes. Make a market interruption visible in the forecast. Test a short period of wage arrears before considering loyalty or desertion.

Extend the current horses to expeditions and mounted companies once command is in place. Keep care abstract unless it produces a worthwhile choice. A mounted guard can ride without a title.

Keep individual hiring as the default. **Militia is an open question.** Only trial a temporary muster if late defence involves repetitive hiring. Preview lost production and restore exact former jobs on dismissal. Compare it with a time-limited mercenary contract paid from the treasury. Avoid asking players to manage both systems until each has a distinct purpose.

## Household development 3 · People you remember

In Garrison → Companies, appoint a healthy member with 25 guard XP or more who is available for duty. You keep command until you assign a ward and choose Delegate. The handover recalls company members, allowing scouts to finish their trip. Replacing or relieving the captain returns command to you.

Captains schedule training so at least half the company, rounded up, stays on ward duty. Travel to practice counts as time away. A lone captain cannot train while leading. For a wound or scouting trip, a captain can borrow one unassigned village guard while leaving a patrol behind. The helper returns when the need ends. Duty counts describe orders. Check the ward to see who has arrived.

Direct orders override assignments. Sending the captain elsewhere, scouting or being wounded pauses delegated command. Resume ward duty recalls diverted members. Take command ends delegation and releases relief while keeping the appointment. Shift + 1–9 selects a company in list order. C opens the selected company or company list. Shift + C opens appointments for the current company. R returns selected diverted members of one company to ward duty. During placement R still rotates buildings.

### Coordinated defence

During a raid, at least two raiders must close within eight units of the same intact section and outnumber its nearby defenders for one second before a delegated captain requests help. Each ward deals with one request at a time. If the target is a wall span, a local guard can move to brace it. Guards within 4.5 units on the protected side reduce damage, including guards the player stations there. The stone gatehouse keeps its existing stronger defence.

A captain in another secure, unthreatened ward can send one available ground guard. The captain keeps at least half the company home, rounded up. Archers stay on their posts. The helper walks to the attacked section and remains on their original roster. A new attack at home, a breach, loss of command or the end of the raid releases the helper. A four-second delay after the attackers move away avoids repeated changes of direction.

Click the pennant report to locate the attack without changing the selection. In Companies or Wards, Recall sends the helper home and pauses that request. R does the same for a selected helper. Resume reopens the call. A captain never cancels a player's direct orders to fill a request.

**Only the player can confer knighthood.** Experience may make a household member eligible. Neither rank, mounted service nor a full skill meter automatically grants it. Make the occasion visible in the great hall and record it in the resident’s life and the castle chronicle. An honour and a command are separate decisions.

## Household development 4 · Beyond the walls

Use the countryside already visible from home. Scouts discover persistent camps, neighbours and opportunities. A caravan or expedition takes real people away for a while. Pressure on several districts gives companies a purpose. Alternate calm building stretches, warnings, conflict and meaningful recovery. Grow the geography and length of a run before considering rewards between runs.

## Playtest criteria

Compare a builder-led run with a specialist-heavy one. Record when the first stone is laid, when the first guard qualifies, which posts remain covered, how quickly work resumes and what the player remembers about one person. Watch for long stretches at maximum speed, automatic choices and time spent in menus. If the player spends more time servicing the garrison than shaping the castle, simplify the garrison first.

## Review against the original vision

[The original Crestfall brief](references/crestfall-game-design-brief.md) is a preserved design snapshot. Its strongest test is whether players feel that they built a particular castle and got to use it. The Manor gives them a much clearer reason to care about the people who live there. It still gives them too little say over the shape of the castle and too little to lose.

| Original pillar | Where the playable Manor stands | Design judgement |
| --- | --- | --- |
| Build something you’re proud of | The same lane and people survive the change from hall to keep. Players choose house sites, draw enclosures and keep or remove old inner walls. The developed start has a gatehouse and timber perimeter. A separate keep preserves the Great Hall. | **Partial.** Expansion and independent keeps remain to be tested. |
| Command in real time | Select individuals or groups, pursue, assist and send a scout. Guard roles operate autonomously. Named companies can defend a ward. Captains manage relief, training and mutual support during assaults. | **Strong at small scale.** Test whether one order can coordinate the larger garrison. |
| Adapt to the landscape | Seeds change the shoreline, dock sites, roads, scenery and village layout. Individual sites cut into the slopes. Every estate still uses the same two approaches and inner yard. | **Partial.** A different-looking valley should also change which homes and jobs can fit inside a boundary. |
| Care about inhabitants | Prior careers, retained skills, injuries, repairs, named horses and personal honours make a household recognisable. An exposed worker needs rest. A damaged cottage can displace residents and cost a worker. | **Ready to test.** Can the player recognise a family at risk and recover in time? |
| Want another round | Six starting situations, a repeatable seed and optional trade visits vary the opening. The player can keep building indefinitely. Long-term goals beyond the keep still need work. | **Partial.** Variety is much stronger than the survival challenge. Permanent bonuses can wait. |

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

That result gives the estates different recovery problems. It cannot establish whether the time feels well spent. Play the same opening twice with different specialist assignments. Record whether scouting changed an order, whether the next training turn was understandable and which household you saved. See the [playtest checklist](manor-roadmap.md) alongside the enclosure trial.
