# Hammer controls

The two builds were replayed from fresh Chrome sessions with ordinary mouse, keyboard and touch input. Each run began with 4 gold. The [full-camera blind comparison](blind/README.md) covers desktop at 1280 × 720 and touch at 390 × 844 and 844 × 390. The [replay driver](hammer.py) supports a separate output directory and a selection of frame names.

## Project catalogue and artwork

Camp, Timber, and Military each had five projects. Stone had six. At all three sizes the 21 tiles fit inside the viewport without clipping, and every tile used a distinct position within the same successfully loaded portrait atlas. All 21 candidate tooltips were readable and stayed within the viewport when inspected. Each gave the project name, price, effect, and current status. Inspection left the treasury at 4 gold. [All tooltip readings](catalogue-tooltips.json) · [Desktop](A-desktop.json) · [Portrait](A-portrait.json) · [Landscape](A-landscape.json)

## Inspection and purchases

Mouse hover, keyboard Tab focus, and touch tap showed Cottage’s name, effect, and 4-gold price. A locked Timber hall kept its effect and price visible alongside the Rough hall prerequisite. Touch opened an inspection with a separate **Upgrade hall** action that led to the normal Rough hall quote. Canceling the quote left 4 gold. Confirming it deducted 2 gold, marked Rough hall built, and enabled Timber hall. Cottage then showed **Short 2 gold · Have 2 gold**. Attempts to activate locked, unaffordable, and built tiles produced no quote and left the treasury unchanged. [Mouse and keyboard](A-desktop.json) · [Touch](A-portrait.json)

## Watch and siege availability

With the candidate catalogue and tooltip open, starting the first night watch hid Build, the catalogue, and the tooltip. Pressing B during the watch left all three hidden. Build returned at dawn and reopened the catalogue. The same control hid on starting the ordinary Day 7 siege, after being available in first-light preparation. The baseline briefly closed the catalogue on both transitions but left Build visible and allowed B to reopen the catalogue throughout the active watch or siege. [Candidate night](A-desktop.json) · [Candidate touch night](A-portrait.json) · [Candidate siege](A-first-light/phases.json) · [Baseline night](B-desktop.json) · [Baseline siege](B-first-light/phases.json)

## Build identity

Candidate A loaded `index-D6JR-xfO.js` and `build-projects-D594cvBn.webp`. Baseline B loaded `index-D33__wgU.js`. Both local HTTP servers returned 404 for the browser’s optional `favicon.ico` request. The candidate portrait atlas returned HTTP 200.
