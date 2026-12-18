# Workshop captures

After `npm ci`, run `npx playwright install chromium` once. Playwright installs both Chromium and its video encoder. Each capture starts a temporary local Vite server and a fresh browser, then closes them automatically.

```sh
npm run preview -- training-yard
npm run preview -- archery-range
npm run preview -- stable
npm run preview -- scout
npm run preview -- cottage --no-video
npm run preview -- --all
```

Open `workshop-output/training-yard/sheet.png` for the review sheet. Its first six panels show the model in isolation. The next three show the activity in the village. The final row compares village, clearing and castle at matching zoom. The school clips use the same strike or release throughout the camera comparisons.

Individual PNGs and a 30 fps `activity.webm` sit beside the sheet. The encoder samples the simulation timeline one frame at a time, so a slow browser does not skip poses. Use `--no-video` for quick stills. The catalogue command writes one close view per building and a combined `workshop-output/catalogue/sheet.png`.

## Compare a change

Save the first capture in a separate directory before editing. Reusing an output directory overwrites matching filenames.

```sh
npm run preview -- training-yard --out workshop-output/before --no-video
# Edit the model, then capture again.
npm run preview -- training-yard --baseline workshop-output/before --no-video
```

Open `workshop-output/training-yard/comparison.png`. Each row pairs a baseline PNG on the left with the corresponding new image on the right. Use the same building and pose names in both captures. Run both on the same computer for comparable lighting and antialiasing.

## Compare a tuning preset

Pause on a named pose, open Tools with **T**, then switch between **Inspect** and **Tune**. The joint markers follow the posed meshes. The dotted line shows the sampled blade sweep or the arrow's predicted arc. On the yard, the contact rings approximate the dummy's padded torso. A negative tip reading means the point has entered that volume. The range reports distance to the bullseye at the target plane. Foot gaps are measured from the boot to the practice surface. Distances use world units. Model bounds follow the visible model while the plot boundary stays fixed.

Choose **Export** to save the settings. To compare the same motion with and without a preset, run the following commands with the path to your downloaded JSON file.

```sh
npm run preview -- training-yard --no-video --out workshop-output/original
npm run preview -- training-yard --preset ~/Downloads/manor-yard.json --no-video --baseline workshop-output/original --out workshop-output/tuned
```

The result is in `workshop-output/tuned/comparison.png`. Both sides use matching named poses, including when the preset changes strike timing. The capture command omits diagnostic overlays. A preset belongs to one model, so it cannot be combined with `--all`.

## Scout patrol review

The recorded simulation made the approach, horse reservation and handover reproducible. In the first full replay the scout rode through the campfire. The new observation stop keeps the scout four units from the camp centre. The Camp bookmark checks the exact reveal frame. Step back once to verify that the camp is hidden.

The fixed building views help check stall clearance. For a patrol, use Action and drag to orbit while following the horse. The riding line follows terrain height. Use the two-second loop around Dismount to inspect the leg swing and landing without waiting for the entire return journey.

The default sheet samples three activity poses, so it misses most of the trip. For animated studies, open the companion `poses.png` to see every named pose with a timestamp. The next useful checks would be short video exports around a chosen pose and a toggle for a busy four-horse stable to catch clipping between adjacent stalls.
