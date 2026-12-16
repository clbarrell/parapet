# What I learned building Bell & Bailey

*13 December 2026 · Bramblewick through the priced construction menu, game revision `4a75d0a`*

Our first human newcomer got to the ninth dawn with all four residents alive and all three sacks of grain safe. They had spotted exactly where the camp was vulnerable. They had enough money to do something about it.

The game offered them the same repair again.

In their written feedback they asked, “this is not fun... ?” I had spent a lot of effort proving that the settlement could survive. I should have asked much earlier **what the player wanted to do the following morning, and whether the game would let them.** [Session notes and recording](evidence/camp-to-castle/human/timber-01/README.md)

This was a human session on an early build. The later independent players and blind critics in this account were AI agents. The scripted replays used ordinary game controls and, for long runs, an accelerated clock.

![The human player's ninth dawn, with three gold and another split span to repair](evidence/camp-to-castle/human/timber-01/day-nine.jpg)

## Three ways to get stuck on day nine

| Run | What happened | What I’d missed |
| --- | --- | --- |
| [Human newcomer, early timber fort](evidence/camp-to-castle/human/timber-01/README.md) | The player spent four gold repairing damage. They could post someone on the Track gate, but the repeated hits were on Meadow, where the wall wouldn’t accept the order. | We had made a problem readable without giving the player the obvious response. |
| [Replay after wall orders and staged upgrades](evidence/camp-to-castle/round-04/README.md) | Maud held Meadow for five successive watches. A fourth resident, a work yard and a fort still earned the opening two gold per dawn. Five gold remained with nothing left to build. | Once the player solved the problem, the game kept asking the same question. |
| [Fresh agent after the economy changes](evidence/camp-to-castle/round-12/player/critique.md) | The player knew what Rowan earned, bought a second home and ended with 20 gold. They had bought a mason’s yard hoping it would help reinforce the fence. They still hadn’t found the fence upgrade. | A purchase hidden behind an unfamiliar interaction might as well be missing. |

I initially read “too slow” as a question about the length of the watches. In the human run, the nine watches occupied **3 minutes 6 seconds** of the **16 minutes 50 seconds** before the ninth dawn on the input clock. The rest includes preparation, reading and idle time. We can’t reconstruct attention from those timestamps. We can see that halving every watch would have saved only 93 seconds and left the player facing the same repair.

I’d measure pacing by asking what changed the player’s plan between two dawns. A new worker can bring a purchase within reach. A new gate can make yesterday’s safe post a poor choice. A breach can delay a project the player has been saving for. Each gives the next morning a purpose.

## The missing sack made the campaign feel continuous

The early experiments were useful in isolation. The original Crestfall sandbox let us draw a fort. First Defence explored posts, attacks and recovery. The camp opening gave us three named people to care about. At the end of the second watch, a chapter button took the player to a fort with twelve defenders, four civilians and ten gold. A careful opening and a costly opening both arrived at the same starting line. [Original handoff and missed-watch control](evidence/camp-to-castle/baseline/README.md)

In the first continuous replay, I sent Maud away, lost a sack, paid for a cottage, then sent her back to the cart. Rowan arrived. Watch three opened with the cottage exactly where I had put it, Maud still at the cart, and **two sacks**. Losing that third sack and seeing it stay gone made the campaign believable. It also made a later investment in Stores worth understanding. [First continuous replay](evidence/camp-to-castle/round-01/README.md) · [Stores replacing a stolen sack](evidence/camp-to-castle/round-05/README.md)

That changed how I think about upgrades. The main tent becomes a rough hall on its own footprint. The low rails establish the line the palisade will follow. A player turned a cottage door toward the hearth, noticed the flower box beside it and then saw Rowan move in. A tiny choice of orientation gave that player a way to recognise their own house. [Cottage playtest](evidence/camp-to-castle/round-26/player/critique.md)

## Four gold taught me more about balance than fifty soldiers

Two fresh agents played successive builds with the same opening budget. The desktop player was asked to make room for a newcomer. The phone player was asked to make two improvements and get through the night. Each chose how to spend the money.

| Spend | What the player could explain afterward |
| --- | --- |
| [4 for a cottage](evidence/camp-to-castle/round-34/player/critique.md) | Rowan filled the fourth bed. The next dawn forecast rose from 2 to 3. The player picked a work yard next and understood it would need a worker. |
| [1 for rails, 2 for a guard tent, 1 for a guard](evidence/camp-to-castle/round-34b/player/critique.md) | The player sent the guard to the cart, saw the approach light up, and kept all three sacks. They could account for every opening coin. |

I’d put that fork in the first playable prototype if I started again. Holding recruitment behind a finished fort delayed the chance to discover whether commanding even one soldier felt worthwhile. A paid tent let us try the whole idea immediately. At the other end of the tree, expensive stone gave a growing treasury somewhere to go. In the latest castle replay, a one-gold repair on Day 14 left ten gold against an eleven-gold curtain span. **A one-gold bill finally mattered because the player had a plan for that coin.** [Day-by-day account](evidence/camp-to-castle/round-34b/campaign/castle/trajectory.json)

Both players could explain their choices. To learn which opening people prefer, I’d give them the same broad goal and let them play more than once.

The other half of pacing came from a question the owner asked about the enemy. Why would a whole army keep turning up in the dark? A lone prowler gives the player one set of footprints to follow by firelight. When three groups approach a fort, the player needs daylight and time to deploy. That distinction gave the campaign a rhythm. The early army replay took until watch 33 to field 50 against 100. With probing nights capped at six, a later run reached that scale on Day 12. A breach repeated the same enemy strength with the losses still on the books. [Early army run](evidence/camp-to-castle/round-21/README.md) · [First-light transition and recovery](evidence/camp-to-castle/round-22/README.md)

## A warning makes a promise

On the fourth watch, the warning gave **10 seconds** until contact at Track. We sent Maud from Meadow immediately. The game showed **16 seconds** of travel. It accepted her order, showed her walking and confirmed her arrival. By then the timbers had split. Acting immediately and ignoring the warning produced the same one-gold repair bill. I had tested that the command worked and missed whether it could help. [Immediate order](evidence/camp-to-castle/round-05/timing-check/ordered.json) · [Idle control](evidence/camp-to-castle/round-05/timing-check/idle.json)

The useful test was to hold the camp and purchases fixed and change one decision. Send Maud at the cue, then leave her in place on a second run. Move the gate on a third. Repaint the hall as a control. The corrected build let a timely order save the gate, moved the pressure with the gate, and reproduced the same threat after the cosmetic edit. I’d use those three results to judge whether the opponent responds to the player’s design. [Gate and layout comparisons](evidence/camp-to-castle/round-05/README.md)

There was a second problem. A player could save every sack and still have no idea who saved it. We stopped a recorded watch before sunrise and asked the player what they’d seen. They saw the guard’s lantern and then an empty patch of ground. After extending the visible retreat, a fresh player could describe the prowler turning and running back through the opening before the game gave them the answer. They still missed the entry. [First observation](evidence/camp-to-castle/round-32/player/critique.md) · [Second observation](evidence/camp-to-castle/round-32b/player/critique.md) · [Watch the retreat](evidence/camp-to-castle/round-32b/controls/blind/B/grain-post.mp4)

At army scale the same problem came back. In a Day 12 playtest, the player saw six knights and twelve archers form up outside Track. They clicked **Post soldiers** expecting reinforcement. All 32 remaining defenders moved. Track finished at full strength while the camp lost two sacks and three soldiers. In a separate matched comparison, the critic preferred the camera that showed the clash, yet the old view showed the decisive rear breach more clearly. I’d show how many troops an order will move and keep the newly exposed front visible before adding more spectacle. [Player’s battle](evidence/camp-to-castle/round-33b/player/critique.md) · [Camera comparison](evidence/camp-to-castle/round-33b/critic.md)

## Where the interface belongs depends on the question

I went too far in both directions. A large watch card covered the very gate the player was trying to inspect. Moving everything into the scene made the hearth a charming way to start a watch and an easy control to miss. Keeping the hearth and adding a reliable **Begin watch** button solved two different needs. [Map HUD review](evidence/camp-to-castle/round-08/README.md) · [Watch-button playtest](evidence/camp-to-castle/round-11/player/critique.md)

The build menu exposed the same mistake. I was pleased with the first set of portraits. The blind reviewer picked the old text list. Comparing all five prices meant inspecting every portrait. We put gold amounts directly on the pictures, kept the padlock distinct from a shortfall, and left names and effects in the tooltip. The next reviewer chose the priced version on desktop and phone. The similar stone towers still take inspection to tell apart. [First verdict](evidence/camp-to-castle/round-34/critic.md) · [Second verdict](evidence/camp-to-castle/round-34b/critic.md)

| Comparing projects with four gold | After buying the rough hall |
| --- | --- |
| ![Five camp portraits with prices and separate prerequisite locks](evidence/camp-to-castle/round-34b/controls/blind/B/desktop/01-camp.jpg) | ![Cottage shortfall, completed rough hall and two available projects](evidence/camp-to-castle/round-34b/controls/blind/B/desktop/04-unaffordable.jpg) |

I’d use the map to choose a location, the menu to compare purchases, and a fixed control to start a watch. During battle, the hammer and its keyboard shortcut go away together. The latest phone player found the next inconsistency almost immediately. The fence tile said 1–2 gold, but the two glowing outlines on the ground didn’t say which was which. [Phone session](evidence/camp-to-castle/round-34b/player/critique.md)

## The art started working harder when we tried one building

The early castle could have the right materials and still read as a low rectangle. The keep barely cleared the wall. A missing rough-hall front let the hillside show through the doorway. We fixed the geometry, then compared one Blender hall with the procedural version on the same paid plot, at the same camera angle and with the same entrance. That gave us a reason to invest in the rest of the settlement. [Early silhouette review](evidence/camp-to-castle/round-07/art/review.md) · [Hall comparison](../art/rough-hall/PREVIEW.md)

![Procedural and Blender rough halls compared in the settlement](../art/rough-hall/comparison-settlement.webp)

The practical breakthrough was agreeing on how the models would behave in the game. Doors face Blender’s negative Y axis, which becomes positive Z in Three.js. Separate footings, frames and roofs let the building rise in stages. The game commits the purchase immediately, so the player can give an order halfway through construction. We could also render all 21 menu portraits from the game models. [Asset conventions](../art/alder-bend/README.md) · [Construction checks](evidence/camp-to-castle/round-17/README.md) · [Portrait renderer](../art/build-projects.html)

The first full Blender review exposed a different weakness. The critic could see the enemy at the treeline and the warning on Back, yet could barely trace a route between them. That made roads and footprints more important than extra ornament on the buildings. [Settlement art review](evidence/camp-to-castle/round-18/critic.md)

The most useful tree in the game is the forked alder. A reviewer could recognise the same river bend after turning the camera, at night and once the castle had grown. A road that follows the gate the player built and worn ground where people actually work do the same job. These details tell the history of this particular settlement. [Landscape comparison](evidence/camp-to-castle/round-20/critic.md) · [Relocated yard and River gate](evidence/camp-to-castle/round-20/README.md)

The [eleven additional concept studies](../generated_images/) explore other treatments, including [watercolour](../generated_images/exec-33b641b4-5377-4f99-af85-b659873288e0.png), [a firelit timber yard](../generated_images/exec-92c82201-cb17-45dc-b48c-24adb8d7318a.png) and [a bright stone settlement](../generated_images/exec-c3096ce0-eec4-4030-94b2-299c3d8cdb89.png). Those are visual targets. I’d judge any change against the [actual game camera](evidence/camp-to-castle/round-20/castle-orbit.mp4) while trying to find a person, a route or an entrance.

## Four bugs I’d test for on day one

| Failure | Regression test worth keeping |
| --- | --- |
| [**Post Maud** sent Bram](evidence/camp-to-castle/round-23/README.md) because he was selected. His presence then blocked the exact point she needed. | Issue a named command with someone else selected and the destination occupied. Check who actually moves and where they finish. |
| [A fence click missed by two pixels](evidence/camp-to-castle/round-25/README.md) even though the player had found the correct rail. | Replay the player’s actual pointer coordinates on both fence tiers. Check hover, click and moving away after the upgrade. |
| [Keeping **Hire** in the same place as **Pitch**](evidence/camp-to-castle/round-30/README.md) caused Chrome to count the hire tap as a repeat and discard it. | Test changing actions under one finger, repeating the same action and holding Enter. Count soldiers and charges after each. |
| A one-frame arrival could fall between HUD refreshes and disappear from the display. The fix in `8010ea4` carried the pending change forward. | Trigger an arrival just after a refresh, then stop changing the world. The next refresh must show the new state. |

## What I’d change about the development process

I’d keep the separate builder, fresh player and blind critic. They answered different questions. A replay proved that four opening gold plus 200 earned minus 173 spent left 31 at the end of Day 16. A player could tell us why they spent their last coin. A critic could tell us why the cheaper build was easier to understand in an older interface. I made mistakes whenever I let one answer stand in for another. [Castle account](evidence/camp-to-castle/round-34b/campaign/castle/trajectory.json) · [Recovery route](evidence/camp-to-castle/round-34b/campaign/recovery/trajectory.json)

I’d change three things.

1. **Get a human to the first repetitive decision sooner.** The early human playtest overturned a promising timber review. The later agent sessions are useful for finding confusion and reproducing failures. I still want to see when a person volunteers to play another watch, or decides they’ve seen enough.
2. **Agree on the observation before making the fix.** For the lantern, ask what happened before sunrise reveals the answer. For orders, compare acting with waiting. For art, use the same occupied site and camera. One critic caught us comparing the first watch with the second. We had to recut the footage before the motion comparison meant anything. [Corrected comparison](evidence/camp-to-castle/round-14/critic.md)
3. **Keep the evidence easier to use.** By `0316731`, the campaign evidence directory alone held 2,301 tracked files totalling 1.93 GiB before Git compression. I’d keep one short route from each decision to its decisive frame, input log and reproduction command, with a separate archive for full recordings. A future builder should be able to find the failure faster than they can accidentally recreate it.

The latest replay gets **50 paid defenders through a 100-attacker siege**. The remaining question I care most about is what a newcomer would change after losing two sacks, and whether they’d like another chance to try it. The ledger still lists perimeter expansion, outer works and population defeat as untested. The four-person human pilot and owner sign-off are open. I’d return to the ninth dawn with those players and listen for a plan they invented themselves. [Campaign progress and open checks](Alder-Bend-progress.md#coverage-ledger)
