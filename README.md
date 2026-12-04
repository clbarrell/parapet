# Parapet · Architectural sandbox

Parapet's sandbox starts with a half-built timber fort on the river bluff at Alder Bend. Finish or reshape the perimeter, build up the settlement, and give its three residents places of their own. The sandbox has no rounds, enemies, economy, or autonomous assignments.

## Play First defence

Choose **Play trial** to start a separate three-night game that never overwrites the sandbox save. Begin at the open fence post, add a corner if you want a bend, and click the other end to finish. A straight closure costs 8 of your 10 gold.

Maud, Rowan, and Edith start beside the camp tent. Click or tap a defender, then choose a marked post or, in daylight, a courtyard spot. With a keyboard, activate a defender’s name on the map to open the post picker. Ring the bell to start the night; anyone still at camp can take an order from there. Gold diamonds show posts that cover an incoming Raider or guard the keep during a breach. The destination label shows walk time. A second meadow Raider joins on night two. On the final night, two Raiders approach from each front in close succession. Defenders attack nearby targets on their own. Anyone down when the keep holds recovers at camp by dawn.

When a span runs out of integrity, a gap opens where it was hit. Raiders can enter and fight defenders or attack the keep. Select a defender and choose a keep post to fall back. Losing the keep ends the night, but you can retry from that evening's preparation rather than start over. Stop the Raiders to earn 4 gold. At dawn, repair damage directly on the wall: each repair costs 1 gold and restores one integrity. The first repair closes a gap, but the span must be fully repaired before you can redraw it. Build the Gate Market at its marked plot for 2 gold; it earns another 3 gold on a win if the Gatehouse starts closed and takes no hits.

### Unaided playtest

Show participants the trial, not the instructions above. Read only this prompt: “Keep the villagers safe for three nights. Talk through what you’re trying to do and what you expect will happen.” Don’t explain the controls or point out the best posts.

Afterward, note their device, whether they noticed a breach and tried falling back, whether they connected the damage to dawn spending, and whether they chose to retry after losing. Mark anything they didn't encounter as untested.

## Play locally

Requires Node.js 22.18 or newer and a browser with WebGL 2. Run `npm ci`, then `npm run dev` and open the URL Vite prints. Use `npm test` for the layout and placement rules and `npm run build` for the type-check and production build.

For the opt-in **Life in the fort** motion study, add `?fort-life` to that URL. **Call to shelter** and **All clear** replay the villagers' departure and return without starting a night. Select a defender in the scene to give orders in either state. The study doesn't add resources, assignments, or saved progress.

- **Perimeter · 1:** Start drawing, click dry ground to extend the open end, then click the first gold marker to close it. Select a span to fit a gate or split it; select a gold corner to move it or add a watchtower.
- **Buildings · 2:** Once enclosed, select a marked plot and choose what to put there. Select any built timber piece to upgrade it individually to sandstone.
- **Residents · 3:** Select a person in the scene or roster, then click open courtyard ground or a marked post. A wall span has three posts, a watchtower has four, and a gatehouse has five. Residents stay where you put them.
- Drag to orbit, scroll or pinch to zoom, or use the camera toolbar. Press Escape to cancel the current tool. Undo the latest edit with the toolbar or ⌘/Ctrl+Z.

The layout is saved in this browser. The initial site and edits are plain, reproducible data in `src/model.ts`; the landscape and architecture are generated meshes, drawn separately by the orthographic Three.js view.

## Historical reference

Alder Bend is a composite inspired by medieval English castles, not a reconstruction. The river scarp and landward bank and ditch reflect the use of terrain and earthworks described in [Historic England’s overview of earthwork and timber castles](https://historicengland.org.uk/images-books/publications/iha-earthwork-castles/heag202-earthwork-and-timber-castles) and at [Launceston Castle](https://historicengland.org.uk/listing/the-list/list-entry/1017575). Projecting lookout towers and a gatehouse with space above the passage draw on [English Heritage’s castle chronology](https://www.english-heritage.org.uk/castles/castles-through-time) and [Carlisle Castle](https://historicengland.org.uk/listing/the-list/list-entry/1014579). The dimensions, mixed upgrade stages and fixed placement counts are compressed for play; there is no sight-line, access or combat simulation.
