# Crestfall · Architectural sandbox

Crestfall starts as a half-built timber fort on the river bluff at Alder Bend. Finish or reshape the perimeter, build up the settlement, and give its three residents places of their own. This is Milestone A: no rounds, enemies, economy, or autonomous assignments.

## Play locally

Requires Node.js 22.18 or newer and a browser with WebGL 2. Run `npm ci`, then `npm run dev` and open the URL Vite prints. Use `npm test` for the layout and placement rules and `npm run build` for the type-check and production build.

- **Perimeter · 1:** Start drawing, click dry ground to extend the open end, then click the first gold marker to close it. Select a span to fit a gate or split it; select a gold corner to move it or add a watchtower.
- **Buildings · 2:** Once enclosed, select a marked plot and choose what to put there. Select any built timber piece to upgrade it individually to sandstone.
- **Residents · 3:** Select a person in the scene or roster, then click open courtyard ground or a marked wall or tower post. Residents stay where you put them.
- Drag to orbit, scroll or pinch to zoom, or use the camera toolbar. Press Escape to cancel the current tool. Undo the latest edit with the toolbar or ⌘/Ctrl+Z.

The layout is saved in this browser. The initial site and edits are plain, reproducible data in `src/model.ts`; the landscape and architecture are generated meshes, drawn separately by the orthographic Three.js view.
