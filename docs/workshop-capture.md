# Workshop captures

After `npm ci`, run `npx playwright install chromium` once. Playwright installs both Chromium and its video encoder. Each capture starts a temporary local Vite server and a fresh browser, then closes them automatically.

```sh
npm run preview -- training-yard
npm run preview -- archery-range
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
