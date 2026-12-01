# Parapet · Architectural sandbox

Parapet's sandbox starts with a half-built timber fort on the river bluff at Alder Bend. Finish or reshape the perimeter, build up the settlement, and give its three residents places of their own. The sandbox has no rounds, enemies, economy, or autonomous assignments.

## Play First defence

Choose **Play trial** to start a separate two-round trial that never overwrites the sandbox save. Begin at the open fence post, add a corner if you want a bend, and click the other end to finish. A straight closure costs 8 of your 10 gold.

Put defenders on wall or tower posts and start the round. Two Raiders come one at a time. Each starts at least 35 map units from the nearest wall, then marches in from the Far meadow or the outer Gate road. Raiders choose their approach based on travel time and where defenders are posted. The road is faster than grass. Raiders walk in, wind up, and strike until driven off, defeated, or through the wall.

Defenders attack Raiders in reach without an order. When a Raider gets close but is out of reach, defenders can move to a free post on the same wall or tower. They don't chase retreating Raiders. Archers fire across the approach; swordsmen and pikemen engage closer in. Use the roster to move a defender to another wall or out of the courtyard. Stop both Raiders to win and earn gold for the next round. Three hits on a single span end the round in a breach.

## Play locally

Requires Node.js 22.18 or newer and a browser with WebGL 2. Run `npm ci`, then `npm run dev` and open the URL Vite prints. Use `npm test` for the layout and placement rules and `npm run build` for the type-check and production build.

- **Perimeter · 1:** Start drawing, click dry ground to extend the open end, then click the first gold marker to close it. Select a span to fit a gate or split it; select a gold corner to move it or add a watchtower.
- **Buildings · 2:** Once enclosed, select a marked plot and choose what to put there. Select any built timber piece to upgrade it individually to sandstone.
- **Residents · 3:** Select a person in the scene or roster, then click open courtyard ground or a marked post. A wall span has three posts, a watchtower has four, and a gatehouse has five. Residents stay where you put them.
- Drag to orbit, scroll or pinch to zoom, or use the camera toolbar. Press Escape to cancel the current tool. Undo the latest edit with the toolbar or ⌘/Ctrl+Z.

The layout is saved in this browser. The initial site and edits are plain, reproducible data in `src/model.ts`; the landscape and architecture are generated meshes, drawn separately by the orthographic Three.js view.

## Historical reference

Alder Bend is a composite inspired by medieval English castles, not a reconstruction. The river scarp and landward bank and ditch reflect the use of terrain and earthworks described in [Historic England’s overview of earthwork and timber castles](https://historicengland.org.uk/images-books/publications/iha-earthwork-castles/heag202-earthwork-and-timber-castles) and at [Launceston Castle](https://historicengland.org.uk/listing/the-list/list-entry/1017575). Projecting lookout towers and a gatehouse with space above the passage draw on [English Heritage’s castle chronology](https://www.english-heritage.org.uk/castles/castles-through-time) and [Carlisle Castle](https://historicengland.org.uk/listing/the-list/list-entry/1014579). The dimensions, mixed upgrade stages and fixed placement counts are compressed for play; there is no sight-line, access or combat simulation.
