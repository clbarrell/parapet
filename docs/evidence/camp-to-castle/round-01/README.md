# First home on Alder Bend

Candidate `e2d5581755e0817c9ddca95357223422512e262e` was served from its production bundle in a clean Git archive. The archive passed `npm ci`, all 37 tests and `npm run build`. The bundler reports its existing size warning for the shared 3D scene. All game inputs below used the default campaign on fixed Alder Bend, in a clean browser with no save or state injection. The housing and grain balance live in this page session.

## Coordinator replay

[Watch the three watches](run/three-watches.webm) or inspect the [timestamped actions and UI](run/session.json). Observation times below are relative to navigation. Use the linked frames for exact states.

| Moment | Account and visible change |
| --- | --- |
| [0:03 · camp](run/01-camp.jpg) | Three people, three occupied beds, three sacks and two gold. Waiting in preparation leaves those totals unchanged. |
| [0:34 · missed watch](run/02-missed-watch.jpg) | Send Maud west before dusk. One sack is stolen. All three people survive and camp work earns two gold, enough for the four-gold cottage. |
| [0:35 · rejection](run/03-invalid.jpg) | Try the occupied hearth. The preview and reason identify the conflict. [Cancel](run/04-canceled.jpg) leaves four gold and three beds. |
| [0:36 · preview](run/05-preview.jpg) | Choose a clear site to the right of the common tent. Its footprint and confirmation price are visible. |
| [0:38 · home built](run/06-committed.jpg) | Confirm. The cottage stands on the chosen plot. The account reads zero gold and three of four beds occupied. Both tents remain. |
| [0:40 · order during watch two](run/07-live-order.jpg) | Send Maud to the cart after starting the watch. The order is acknowledged as she walks. |
| [1:00 · Rowan arrives](run/08-arrival.jpg) | Maud keeps the two remaining sacks. Two gold earned. Rowan moves into the cottage and all four beds are occupied. |
| [1:00 · watch three preparations](run/09-continuity.jpg) | The site, cottage, grain, treasury, four residents and Maud's cart post carry over through the former handoff. |
| [1:22 · third dawn](run/10-third-dawn.jpg) | Play a third watch. The occupied cottage, two sacks and four residents remain. Two more earned gold bring the treasury to four. |

## Reproduce

Extract this candidate's game files, install and build. The example serves only the static distribution on loopback, with no development reloads.

```sh
review_dir=$(mktemp -d)
git archive e2d5581755e0817c9ddca95357223422512e262e -- src index.html package.json package-lock.json tsconfig.json docs/parapet-tech-tree.json | tar -x -C "$review_dir"
cd "$review_dir"
npm ci
npm test
npm run build
python -m http.server 14782 --bind 127.0.0.1 --directory dist
```

From the campaign checkout, run the [replay](replay.py) with Python, Playwright and Chrome. Use the [placement capture](placement.py) to record the same transaction at the wider ordinary camera framing. The uncut original is [preserved here](placement-capture/placement.webm).

```sh
out=$(mktemp -d)
python docs/evidence/camp-to-castle/round-01/replay.py http://127.0.0.1:14782/ "$out/run"
python docs/evidence/camp-to-castle/round-01/placement.py http://127.0.0.1:14782/ "$out/placement"
```

## Blind placement comparison

Both excerpts run for four seconds at recorded speed. The candidate uses a wider in-game camera position to put the building at a comparable screen size. The clips preserve gameplay framing and contain no audio. The source's game-name line was obscured where practical. Variations in art, camera and controls remain recognizable. The critic sees [A](placement-review/blind/A.mp4) and [B](placement-review/blind/B.mp4) without source labels. The coordinator keeps the [source intervals and clip hashes](placement-review/key.json) separately. Judge site, cost and commitment in these excerpts. Input feel comes from the independent play session.

**Verdict · A (candidate).** At 0:01–0:03 the critic could match the translucent cottage to a site, read “Build here · 4 gold,” see the cottage turn solid and reconcile the four-to-zero account. In B the foundation, rising structure and construction puff were legible, but the three-coin cost took more work to infer. The critic's biggest gap was discovering another valid plot without searching by trial and error. The critic recognized Thronefall and saw a Parapet title in another browser tab. The clips were randomized and unlabeled, so this was a masked comparison with recognizable games. [Original critic report](placement-review/critic.md)

To reproduce the comparison, use the retained recordings and the [packaging script](../package-comparison.py). Each invocation randomizes the A/B assignment and writes the key outside the directory served to the critic.

```sh
evidence=docs/evidence/camp-to-castle
capture="$evidence/round-01/placement-capture/placement.webm"
python "$evidence/package-comparison.py" "$out/blind-review" ffmpeg --clip "$capture" 24.72 28.72 --clip "$evidence/reference/placement.mp4" 0 4 --hide-heading "$capture"
```

## Played review and decision

The fresh player kept all three sacks and ordered Nell beside the meadow tracks for watch two. Nell raised the alarm, Rowan arrived, and the player wanted to try a timber hall. They could choose Nell’s destination but had to guess which part of the trail she could see. The player’s own image shows Nell selected, the cottage they placed behind the two tents, the grain cart and all four beds occupied. [Played report](player/critique.md) · [Action log](player/actions.txt) · [Player’s second dawn](player/dawn.jpg)

Round 1 closed with the opening playable and the timber fort outstanding. Both critiques inform the next timber-yard round. Preserve the named callout and paid site choice. Preview legal ground before a purchase and show what the chosen lookout can see. The newcomer gate falls at the first complete timber fort.
