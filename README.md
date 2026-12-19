# Bell & Bailey · The Manor

Run `npm ci` and `npm run dev` with Node.js 22.18 or newer. The root URL and `?manor` open The Manor. Take possession of the offered estate, roll another inheritance or resume a manual save on this device. The original camp remains at `?camp` and the villager game at `?village`.

## Working neighbourhoods

Try [the winding market street](?manor&drill=market) and [the gate shortcut](?manor&drill=shortcut) on the development server. Both open paused with Agnes carrying her second load from the stores to the market square. Her first walk went around the green in both towns. The rehearsals leave your saves untouched.

1. Press **P** and watch the gold dots. Agnes reaches the stalls in about 13 seconds around the green or 8 by the gate. **Last delivery** measures the whole walk, including the part before you took over. The change in time compares Agnes with her own previous walk.
2. Click the delivery to see her tracks in blue. Click **in traffic** to locate the busiest spot. Choose **Shape streets**, move a bend and **Apply**. Choose **Back to Agnes** or press **Esc** to watch her next trip.
3. Choose **If called** to check her likely refuge. **Call everyone in** rings the bell for the whole village. Watch her reach safety, then send everyone back to work. You can also plan a street using her last run to shelter.

## Scout rehearsals

Try [a raid on the fields](?manor&drill=fields) and [an assault on the stores](?manor&drill=stores) on the development server. Both open paused in the same market town. Each gives you seven guards, enough stone for one major upgrade and a scout riding home. The rehearsals leave your saves untouched.

1. Press **P**. After about five seconds, click **Scout** in the warning or press **I**. Pick a target to see the approach. You have just over two minutes before the raid.
2. Try **Post 2 guards** with nobody selected, or select your own guards first. Inspect the likely entry to strengthen it. Decide how long to keep the market and fields working before you **Call everyone in**.
3. Open **After the raid**. Which places did the raiders actually reach? If several buildings need work, try **Build → Repairs → Repair village**.

For a regular game, build a stable, select a guard and choose **Scout** between raids. A watchtower alone reports numbers and a broad aim.

## Castle town rehearsal

Open [the castle town](?manor&drill=town) on the development server and press **P**. The rehearsal gives you extra building materials and 30 minutes before a raid warning. Saving is disabled in the rehearsal. These tools also work in regular saved games.

1. In **Build → Village**, place a **Market square** on the crossroads next to the well. The wagon can still pass between the stalls.
2. Choose **Draw street** and leave **Auto** selected. Start on the high street and add a branch to a new cottage. Drag the dots to shape it. Right-click to undo a bend and press **Enter** to lay the route. The town extends its cobbles along inhabited streets for free. **Pave now** lets you spend stone on another route.
3. Select the south wall and choose **Extend here**, then click the west arrow. The gold line stays as an inner wall. Use **Build → Defence → Walls & towers** to inspect it or choose **All to stone** on the outer perimeter.

To watch paving begin, start [a timber fort](?manor&seed=229&stage=fort&estate=woodland&landscape=crossroads&water=dry&threat=quiet&start=play) and build the square at the well. Follow the high street through the gate and watch the branches fill in every 20 seconds of peace.

See [castle town playtests](docs/manor-roadmap.md#phase-7--castle-towns) and [city-builder research](docs/city-builder-research.md).

## Manor workshop

In the development server, open [Training yard](?manor&workshop=yard), [Archery range](?manor&workshop=range), [Stable](?manor&workshop=stable&camera=action) or [Scout patrol](?manor&workshop=scout). Pick a building or activity, then compare its isolated, village and castle surroundings. **Game** shows ordinary playing distance. **Action** frames the trainee. Drag to orbit and scroll to zoom. The riding clips keep following the rider when you adjust the Action camera. Select Free orbit to hold the camera in place.

Inspect the [market square](?manor&workshop=square), [townhouse](?manor&workshop=townhouse) and [chapel](?manor&workshop=chapel) in the same village.

Watch [three guards meet three raiders](?manor&workshop=melee&camera=action) or [five raiders assault a gate](?manor&workshop=assault&camera=action). Jump to Strike or Exchange to compare the guard’s sword with the raider’s answering blow. These scenes replay real combat orders.

Press **Space** to pause, **←** or **→** to step one frame at 30 fps, and **H** to hide or restore controls. Pause on a pose and copy the URL to share the view or reload after editing. Try [sword contact](?manor&workshop=yard&action=strike&camera=action) and [arrow release](?manor&workshop=range&action=release&camera=action).

Jump to [Dismount](?manor&workshop=scout&action=dismount) and press **L** or click **2s** to repeat the two seconds around the playhead. The timeline zooms in. Select another pose to move the loop, or press **L** again to restore the full timeline.

Press **T** to open **Tools**. **Tune** adjusts model proportions, elevation and colour. The yard and range expose stance, pose and timing controls. At the [stable](?manor&workshop=stable&camera=action&action=mount&tools=inspect&inspect=Joints), adjust the seat, lean, leg angle and trot, or trace the riding line. In **Inspect**, enable overlays, then switch back to **Tune** to watch them move as you edit. Try [sword reach](?manor&workshop=yard&camera=action&action=strike&tools=inspect&inspect=Contact&inspect=Weapon+path) or [bow alignment](?manor&workshop=range&camera=action&action=draw&tools=inspect&inspect=Joints&inspect=Weapon+path). **Esc** closes the panel. **H** also hides the diagnostic lines.

The link includes the edited values, visible overlays and paused pose. **Export** downloads a model-specific JSON preset that **Import** can restore. **Reset all** restores the default values. Edits are previews only. They leave the game's balance, navigation footprints and saved games unchanged.

The workshop records a short simulation from seed 16 in memory. Scout patrol records a complete trip, so its length varies with the route. The stable follows a novice through mounting and riding for ten seconds. The range and yard start with a partly trained guard so you can see entry, practice and departure in six seconds. Other buildings have a four-second ambient preview. The workshop never loads or writes the player's save. Production builds omit the workshop.

For automated stills, videos, the full catalogue and before/after sheets, see [Workshop captures](docs/workshop-capture.md).

## Play as a villager

Choose **Play as a villager** under the camp name or open [Bramblewick](?village). Press **J** or tap **Jobs** to choose work. Follow the marker, face the person or object and press **E** or tap the action button.

| Job | Work | Gold |
| --- | --- | --- |
| Village post | Deliver letters to Wren, Alys and Maud. | 3 |
| Gardener | Pick up the bucket, fill it at the barrel and water the flowers. | 3 |
| Farmhand | Collect three bundles of wheat and take them to Bram. | 4 |
| Woodcutter | Split and bundle logs at the timber yard, then bring firewood to Maud. | 5 |

Move with **WASD**, hold **Shift** to run and drag to look around. The arrow keys also let you walk and turn. On touchscreens, use the left stick and drag elsewhere to look. You can chat with neighbours, switch jobs mid-task and replay finished jobs. Gold tracks your earnings for this visit. Reloading resets your progress and the camp treasury stays separate.

## Play from camp

The camp game opens on Bramblewick with two tents, the grain cart, Maud, Nell and Bram. Start with four gold. A paid cottage opens a bed for a named worker. A work yard and a low fence give the camp income and protection. The top HUD shows gold, expected earnings, grain and occupied beds. Click gold for the daily income total and the work that earns it. After raising the main tent to a timber hall, select the work yard to fill its second job. Click an affordable construction stake to fix a footprint. Move the pointer to turn the translucent building’s entrance, then click the map again to pay and build. Change site lets you choose another footprint. On touch, tap in the direction the entrance should face. With the map focused, the bracket keys turn the preview and Enter builds it. Inspect the main tent to upgrade it in place. While an upgrade is open, click another object to inspect it or click clear ground to close the offer. Choose **Begin night watch** at the bottom center or click the hearth to start. The watch marker moves from Night to Dawn. Nightfall, Midwatch and Near dawn show how much of the night has passed.

Select a resident to see their current range. Right-click a walkable spot or wall post to send them there. The range follows them as they move. A primary click on clear ground deselects. On touch, tap a resident and then a destination. With the map focused, the bracket keys cycle through structures and available sites. Enter inspects or chooses one. Q/E cycle through residents, WASD adjust the destination and H sends the selected person home.

The same settlement carries through dawn. Housing makes room for Rowan, working villagers bring in gold and damaged spans can be repaired for a price. Lone prowlers test the camp after dark. On the first watch, select the warning to send Maud to guard the grain. The threatened span offers an order and a countdown while Maud can still intercept. The prompt clears once she covers the approach. She can spot a prowler while still crossing the yard.

### Raise a garrison

At a wooden fence, a two-gold Guard tent gives you room for two one-gold hires. Select a hire and choose **Guard grain** to watch the cart. On the first watch, a guard who catches the prowler raises his lantern as the figure turns and runs for the opening.

Fit a timber gate in the palisade and build Stores after the timber hall. In **Build → Military**, place a Guardroom for four gold to expand the roster to four guards. Open **Garrison** in the top HUD to hire. Recruits appear at their building and stay with the settlement between watches.

| Building | Opens after | Building cost | Recruitment |
| --- | --- | --- | --- |
| Guardroom | Timber gate and Stores | 4 gold | 1 guard for 1 gold, up to 4 |
| Barracks | Guardroom | 6 gold | 4 infantry for 3 gold, up to 16 |
| Archery range | Guardroom | 6 gold | 6 archers for 4 gold, up to 18 |
| Stable | Barracks and archery range | 7 gold | 6 knights for 5 gold, up to 12 |

Select a soldier on the map or a company in the roster. Right-click a wall to send them up, or click a threatened span's warning to post them there. Shift-click to add another company or a resident. **Muster all** gathers the selection, and **Add Maud** lets her take the same order. Different companies can hold different spans.

Once the timber hall stands behind a gated palisade, the next army arrives at first light. A Guardroom or stone gatehouse also qualifies, and Day 7 is the latest the first army can arrive. From then on, attacks take place on successive days. **Prepare Day** shows the threatened spans. Click a warning to post Maud or the garrison. Take as much time as you like to build, repair and recruit before choosing **Begin siege**.

The treasury settles once after each siege. Daytime supply work earns two gold alongside the usual work and any victory reward. The first army has eight attackers. As the settlement wins, the army grows to 14, 24, 40, 64 and eventually 100. After a breach, the same size army returns the next day. Recruits, grain losses and damaged walls carry over. Later armies press several spans and bring siege engines. Wall damage and masonry can change where they attack.

When the first-light army approaches your gate, choose **Form battle line** to march companies outside. To bring all your infantry and mounted knights into the field, open **Garrison** and choose **Field infantry and knights**. Archers can support them from the wall. Watch the other threatened spans when committing troops to the gate.

The optional `?camp=study` compares a cottage and a watch post in a separate session.

## Play First defence

Open the separate `?defence` trial to play three nights at its prepared fort. Begin at the open fence post, add a corner if you want a bend, and click the other end to finish. A straight closure costs 8 of your 10 gold.

Twelve unnamed defenders start beside the camp tent. Click a soldier or drag a box around several, then right-click to send them to the courtyard, the keep, or a wall. On a wall, the group spreads out near where you click. On touch, tap soldiers to select them, then tap **Move selected** and choose a destination. With a keyboard, Tab to a defender and activate it to open the post picker. Hold ⌘ and drag or use the middle mouse button to orbit; use WASD or the arrows to pan.

Ring the bell to start the night; anyone still at camp can take an order from there. Defenders attack nearby targets on their own. Anyone down when the keep holds recovers at camp by dawn.

When a span runs out of integrity, a gap opens where it was hit. Raiders can enter and fight defenders or attack the keep. Select a group and right-click the keep to fall back. Losing the keep ends the night, but you can retry from that evening's preparation rather than start over. Stop the Raiders to earn 4 gold. At dawn, repair damage directly on the wall: each repair costs 1 gold and restores one integrity. The first repair closes a gap. From Day II, select the fully repaired closing span to reveal **Redraw wall**. Build the Gate Market at its marked plot for 2 gold; it earns another 3 gold on a win if the Gatehouse starts closed and takes no hits.

### Unaided playtest

Show participants the trial, not the instructions above. Read only this prompt: “Keep the villagers safe for three nights. Talk through what you’re trying to do and what you expect will happen.” Don’t explain the controls or point out the best posts.

Afterward, note their device, whether they noticed a breach and tried falling back, whether they connected the damage to dawn spending, and whether they chose to retry after losing. Mark anything they didn't encounter as untested.

## Play locally

Requires Node.js 22.18 or newer and a browser with WebGL 2. Run `npm ci`, then `npm run dev` and open the URL Vite prints. Use `npm test` for the layout and placement rules and `npm run build` for the type-check and production build.

For the opt-in **Life in the fort** motion study, add `?fort-life` to that URL. **Call to shelter** and **All clear** replay the villagers' departure and return without starting a night. Select a defender in the scene to give orders in either state. The study doesn't add resources, assignments, or saved progress.

## Architectural sandbox

Choose **Fort sandbox** or open `?sandbox` to resume your saved fort. The camp and First defence never overwrite this layout.

- **Perimeter · 1:** Start drawing, click dry ground to extend the open end, then click the first gold marker to close it. Select a span to fit a gate or split it; select a gold corner to move it or add a watchtower.
- **Buildings · 2:** Once enclosed, select a marked plot and choose what to put there. Select any built timber piece to upgrade it individually to sandstone.
- **Residents · 3:** Select a person or their name in the scene, then click open courtyard ground or a marked post. A wall span has three posts, a watchtower has four, and a gatehouse has five. Residents stay where you put them.
- Drag to orbit, scroll or pinch to zoom, or use the camera toolbar. Press Escape to cancel the current tool. Undo the latest edit with the toolbar or ⌘/Ctrl+Z.

The layout is saved in this browser. The initial site and edits are plain, reproducible data in `src/model.ts`; the landscape and architecture are generated meshes, drawn separately by the orthographic Three.js view.

## Historical reference

Bramblewick is a composite inspired by medieval English castles, not a reconstruction. The river scarp and landward bank and ditch reflect the use of terrain and earthworks described in [Historic England’s overview of earthwork and timber castles](https://historicengland.org.uk/images-books/publications/iha-earthwork-castles/heag202-earthwork-and-timber-castles) and at [Launceston Castle](https://historicengland.org.uk/listing/the-list/list-entry/1017575). Projecting lookout towers and a gatehouse with space above the passage draw on [English Heritage’s castle chronology](https://www.english-heritage.org.uk/castles/castles-through-time) and [Carlisle Castle](https://historicengland.org.uk/listing/the-list/list-entry/1014579). The dimensions, mixed upgrade stages and fixed placement counts are compressed for play; there is no sight-line, access or combat simulation.
