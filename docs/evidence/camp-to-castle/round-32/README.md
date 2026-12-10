# A lantern at the grain cart

The first watch runs on gameplay revision `3fcad3aacf04161fb862206ee3831fe99b782b19`, served as `index-BRoYv4VO.js`. The paid sentry faces the prowler and raises a lantern. The prowler recoils, turns and runs down the approach. The lantern follows the credited guard's line of sight. A guard posted at the rear can still miss the theft. [Watch the grain post](controls/blind/B/grain-post.mp4) · [Watch the rear post](controls/blind/B/rear-post.mp4)

Both captures use the same site, the same four gold of recruitment and fence purchases, Maud at the rear, the same camera and the same thirteen seconds before sunrise. The posted guard saved all three sacks. Sending him to the rear left two. Reduced motion preserved the successful defense. [Payment, clock and outcome records](controls/results.md)

The ordinary campaign reached a Developed Castle and held Day 16 with fifty defenders against a hundred attackers. The separate recovery run lost two sacks, repaired its gate and held the following day. Chrome loaded the four art assets on each route. All 90 tests and the production build passed. [Castle trajectory](campaign/castle/trajectory.json) · [Recovery trajectory](campaign/recovery/trajectory.json)

## Reproduce the player observation

Serve the pinned production build locally. Start the recorder from an empty participant directory. The night clock stops the game at 82 percent. The player gives their account there, while the scene still says **On watch 1**. Once the account is recorded, create an empty file named `release` in the output directory and let the participant finish.

```sh
python3 ../record-newcomer.py "$GAME_URL" 3fcad3aacf04161fb862206ee3831fe99b782b19 "$OUT" --agent-port 17680 --hold-night-at 82
```

The [matched capture driver](controls/watch.py) uses stepped time. The fresh player uses ordinary real-time controls and can inspect successive full-camera frames from their own watch. The recorder writes the hold's wall time, clock reading and displayed phase.
