# Parapet · Architectural sandbox

Parapet's sandbox starts with a half-built timber fort on the river bluff at Alder Bend. Finish or reshape the perimeter, build up the settlement, and give its three residents places of their own. The sandbox has no rounds, enemies, economy, or autonomous assignments.

## Play First defence

Choose **Play trial** to start a separate two-day game that never overwrites the sandbox save. Begin at the open fence post, add a corner if you want a bend, and click the other end to finish. A straight closure costs 8 of your 10 gold.

Put defenders on wall, tower, or courtyard posts and start the round. Raiders advance from the Gate road and Far meadow in staggered attacks. Click or tap a defender, then choose a marked post in the fort. Gold markers can cover an incoming Raider, and the destination label shows the ordered walk time. With a keyboard, activate a roster portrait to open the post picker. Defenders attack nearby targets on their own.

When a span runs out of integrity, a gap opens where it was hit. Raiders can enter and fight defenders or attack the keep. Select a defender and choose a keep post to fall back. Only losing the keep defeats you. Stop both Raiders to earn 4 gold. Surviving wall damage carries into the next day; each repair restores one integrity for 1 gold. The first repair closes a gap, but the span must be fully repaired before you can redraw it. The Gate Market costs 2 gold and earns another 3 gold on a win if the Gatehouse starts closed and takes no hits.

### Unaided playtest

Show participants the trial, not the instructions above. Read only this prompt: “Keep the villagers safe for two nights. Talk through what you’re trying to do and what you expect will happen.” Don’t explain the controls or point out the best posts. After their first attempt, invite them to retry with a different wall shape or spending plan. For a group, alternate which shape you ask them to try first: straight closure or one bend.

For each attempt, record wall shape, initial spend, first live order and its expected arrival, whether the player notices both fronts, any breach and their response, keep HP and villagers safe at the result, and dawn gold spent on repairs, redraw, or the market. Before the next night ask, “What is different now because of what you did last night?” If they lose, ask what actually ended the round. Note whether the player read the outcome correctly without coaching, not just whether they won.

## Play locally

Requires Node.js 22.18 or newer and a browser with WebGL 2. Run `npm ci`, then `npm run dev` and open the URL Vite prints. Use `npm test` for the layout and placement rules and `npm run build` for the type-check and production build.

- **Perimeter · 1:** Start drawing, click dry ground to extend the open end, then click the first gold marker to close it. Select a span to fit a gate or split it; select a gold corner to move it or add a watchtower.
- **Buildings · 2:** Once enclosed, select a marked plot and choose what to put there. Select any built timber piece to upgrade it individually to sandstone.
- **Residents · 3:** Select a person in the scene or roster, then click open courtyard ground or a marked post. A wall span has three posts, a watchtower has four, and a gatehouse has five. Residents stay where you put them.
- Drag to orbit, scroll or pinch to zoom, or use the camera toolbar. Press Escape to cancel the current tool. Undo the latest edit with the toolbar or ⌘/Ctrl+Z.

The layout is saved in this browser. The initial site and edits are plain, reproducible data in `src/model.ts`; the landscape and architecture are generated meshes, drawn separately by the orthographic Three.js view.

## Historical reference

Alder Bend is a composite inspired by medieval English castles, not a reconstruction. The river scarp and landward bank and ditch reflect the use of terrain and earthworks described in [Historic England’s overview of earthwork and timber castles](https://historicengland.org.uk/images-books/publications/iha-earthwork-castles/heag202-earthwork-and-timber-castles) and at [Launceston Castle](https://historicengland.org.uk/listing/the-list/list-entry/1017575). Projecting lookout towers and a gatehouse with space above the passage draw on [English Heritage’s castle chronology](https://www.english-heritage.org.uk/castles/castles-through-time) and [Carlisle Castle](https://historicengland.org.uk/listing/the-list/list-entry/1014579). The dimensions, mixed upgrade stages and fixed placement counts are compressed for play; there is no sight-line, access or combat simulation.
