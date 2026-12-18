# The Manor

## Model and animation changes

Use the development workshop to inspect changes to buildings, characters and activities. See the [workshop controls](README.md#manor-workshop) and [capture and comparison guide](docs/workshop-capture.md).

- Start with the closest existing study. For example, run `npm run dev` and open `/?manor&workshop=scout&camera=action&action=dismount` on the local server. Press **L** to loop the moment and **T** to inspect joints or tune the pose.
- Check the result at **Game** distance in the village as well as up close. For animation, watch the full sequence, including entry and exit. Step through contact frames to check grips, planted feet and clipping.
- For a quick visual comparison, run `npm run preview -- scout --no-video` and inspect `sheet.png` and `poses.png` in `workshop-output/scout/`. Substitute the relevant study. Save baselines separately with `--out` before editing. Keep generated captures out of Git.
- Workshop tuning is temporary. Apply accepted values in the shared game code and verify with a fresh, untuned preview. If movement, placement or gameplay changed, also check a normal game. The workshop replays a fixed seed.
- For a new repeatable activity, extend `src/manor-workshop-clip.ts` with named poses from the actual simulation and test playback and rewind in `src/manor-workshop-clip.test.ts`. Keep the renderer shared with the game.
