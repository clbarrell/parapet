# What to borrow for The Manor

**Let players draw a town, watch it work, then defend the choices they made.** Start with a lane running through a market to a castle gate. A family uses it in peacetime. When the alarm sounds, the same family needs a safe route through the gate to shelter.

These are design recommendations. Developer notes describe intended mechanics, reviews describe an experience and player reports flag things worth testing. Individual reports cannot tell us how common a problem is or whether a later patch fixed it.

## How the village loop works

1. Players read the land and choose a place worth serving. In The Manor that might be the crossing between an exposed farm and a protected hall.
2. A street changes whom a worker passes, where a cart can go and which gate receives traffic. Watching the result teaches the player about routes and gives the town a recognisable shape.
3. Growth puts pressure on the plan. New households can supply more guards and traders, yet those households need food, a gate and a place to shelter. A raid makes the weak point visible.
4. After the raid, players have a reason to edit their own town. They can try a shorter street, another ward or a stronger gate. The test is whether the next attack plays differently.

This is the proposed loop. Today the wagon stays on the inherited road, traders take goods to the square, street choice affects walking, and trade income still depends on staffing. A visible stall does not track separate inventory.

## Try in the town drill now

### Keep footpaths and let players choose the main streets

A [PC Gamer writer enjoyed Foundation’s worn paths](https://www.pcgamer.com/one-of-the-best-city-builders-around-is-getting-a-hefty-update/). Players also describe [villagers cutting through crops](https://steamcommunity.com/app/690830/discussions/2/657107714318575877/) and [crossing gardens despite an open street](https://steamcommunity.com/app/690830/discussions/0/600769423993748661/). [Banished’s developer explains why measuring a walk through real crossings matters](https://shiningrocksoftware.com/2013-11-21-more-bugs-pathfinding-problems/).

Preserve worn paths. Let players draw a preferred road through the square and snap its ends to an entrance, junction or gate. A trader taking the new road provides the first reward. Test a detour around an inner wall and a tempting shortcut through a field. On inspection, show the actual trip to the next destination.

### Give the square a visible purpose

[PC Gamer singled out Manor Lords stalls showing their actual wares](https://www.pcgamer.com/games/city-builder/i-tried-to-make-a-medieval-paradise-in-manor-lords-but-now-its-just-full-of-eggs-and-corpses/). [A player couldn’t reconcile stocked stalls, the coverage map and homes waiting for goods](https://www.reddit.com/r/ManorLords/comments/1rujr3r/does_anyone_know_how_market_supply_actually_works/).

Keep the middle open for foot traffic. Put awnings and goods around the edges. Show familiar traders arriving and neighbours visiting. If trade stalls, identify the first actionable cause on selection, such as a vacant job. Only show coverage or supply numbers when they correspond to a simulated effect.

### Make changing a plan cheap and predictable

[Cities: Skylines II provides automatic junctions, snapping, in-place replacement and right-click undo for each drawing step](https://www.paradoxinteractive.com/games/cities-skylines-ii/features/road-tools). [Anno 1800 separates planning from spending and supports batch construction](https://www.anno-union.com/x-marks-the-spot/). [One Anno player credited multi-copy with bringing them back to the late game](https://www.reddit.com/r/anno/comments/e93ndh/multicopy_is_literally_a_game_changer/). [A Manor Lords player questioned a bill that seemed to re-charge the existing castle](https://www.reddit.com/r/ManorLords/comments/1s57yrl/manor_construction_cost/).

Use the same undo gesture for streets and walls. Let two sides share one preview, one cost for added work and one confirmation. Show the old line staying in use. For masonry, highlight eligible stretches and show their total price before ordering. Keep removal separate, with an explicit preview of the gate and fallback position being lost.

### Let the map answer the question

[Anno’s interface team prioritises the task and keeps persistent chrome quiet](https://www.anno-union.com/devblog-user-interface-2/). [Against the Storm added overlays and alerts that lead to a workplace](https://eremitegames.com/ats-quality-of-life-update-2/). [Players praised direct actions in overlays but needed help discovering them](https://www.reddit.com/r/Against_the_Storm/comments/116a9q2/advice_on_how_to_navigate_the_ui/). [Gamereactor found similar-looking buildings hard to distinguish](https://www.gamereactor.eu/against-the-storm-1568843/).

Show a tool’s handles and a short hint when the player selects it. Leave everyday views quiet. Use the gatehouse roof, market canopy and chapel bell as landmarks. A breach alert should focus the exact opening and offer its repair.

## Applied in Phase 7.3

The [paired scout rehearsals](../README.md#scout-rehearsals) put these ideas into one playable sequence. The next experiments are on the [castle town roadmap](manor-roadmap.md#phase-7--castle-towns).

| Idea | What you can do now | What to watch for |
| --- | --- | --- |
| Against the Storm · changing pressures and useful alerts | Open a returning rider's report on the threatened ground. Defend an exposed field in one run and inspect the likely gate in the next. | Does the player spend the same stone twice? |
| Foundation and Cities: Skylines II · worn paths and editable streets | Snap a bend to a building's actual approach, including a rotated door. Hold Shift to draw freely. | Does the route look intentional when a farmer joins it? |
| Banished and Manor Lords · people at work | Choose a named farmer or trader at work, follow them when the bell rings and return to their workplace panel. | Can the player see who is still trying to reach shelter? |
| Frostpunk · personal consequences | Compare threatened homes with the places struck. Open a home from the report and inspect the people who live there. | Does the next stretch of wall protect a particular household? |
| Anno · preview costs and order work together | Inspect the damage and full price before approving civilian repairs. Keep the decision to rebuild a gate or tower separate. | Can the player predict which building will reopen first? |

## Test next

[Against the Storm’s reviewer praised adapting to changing opportunities under pressure](https://www.pcgamer.com/against-the-storm-review/). Try two seeded dilemmas while keeping the town persistent. A bridge makes an exposed market profitable. A narrow hill gate makes an inner market safer but delays deliveries. Watch whether the player chooses different streets, guard posts and expansion priorities.

For a blind playtest, ask someone to join the market to the gate, extend south and west, undo just the west side, then upgrade the outer timber. Before they confirm, ask which gate survives, which homes gain protection and what the job costs. Follow one resident through the first alarm and back to work. Any answer requiring a separate explanation points to a missing cue.

## What keeps a mature castle town interesting?

The earlier scripted [Phase 7.1 town rehearsal](manor-roadmap.md#phase-7--castle-towns) grew from 34 to 83 people in half an hour with resources to spare. Run these tests in order before adding more goods or raising costs.

1. **Give the player a reason to revise a successful plan.** [Eremite’s designers](https://www.pcgamesinsider.biz/interviews-and-opinion/72578/the-big-indie-interviews-eremite-games-discuss-successfully-blending-the-city-builder-and-roguelite-genres-into-one-award-winning-game/) found planning a foothold more interesting than repeating expansion. Replay one mature town with equal preparation time. Scouts report farm raiders in one run and a gate assault in the other. Allow enough stone for one major project. Do players change where they build, whom they post and what they leave exposed?

2. **Teach wages through the first shortfall.** [Against the Storm gives trading a replayable lesson](https://eremitegames.com/tutorials-and-tips-update/). Offer a short drill where hiring a guard leaves the treasury losing two gold per minute. Let players sell timber at a staffed market or move a woodcutter into trade. Ask which action buys time, which sustains the watch and how each affects the next palisade.

3. **Make the aftermath personal.** [Frostpunk designer Marta Fijak](https://www.pcgamesinsider.biz/news/67933/11bits-marta-fijak-empathising-with-500-people-is-hard-in-frostpunk/) described how delayed consequences sparked discussion among testers. Link one displaced trader’s name in the raid report to their damaged home. Follow them back to work after repairs. Before the next raid, can players recall whose home they saved and explain their next wall placement?

4. **Protect the repair decision as the town grows.** [Anno’s team flagged the workload of maintaining hundreds of buildings](https://www.anno-union.com/union-update-happiness-and-community-qna/). At 35 and 80 residents, compare individual repairs with choosing the first urgent repair and approving the rest by ward. Count clicks and check whether players still know which gate will reopen first.
