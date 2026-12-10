# Forming the battle line at first light

Both recordings earn the same Day 12 matchup from the ordinary four-gold camp. The player posts the 50 paid soldiers across three walls and then selects all 16 infantry and 12 knights. A single click on **Form battle line** sends them outside Track. Four guards and 18 archers stay on their wall assignments. The order is given before the siege starts and the camera stays under normal game control afterward.

## Baseline

The previous production build acknowledges the first click with the march status and a bottom notice. Its automatic camera places the field contact along the bottom edge. All 28 troops take their field positions, then the visible fighting concentrates on the road. The uncovered Back span breaches, two grain sacks are lost, and all 50 defenders survive. [First click](baseline/click-first-response.jpg) · [20-second battle](baseline/siege-04s-to-24s.mp4) · [Battle settlement](baseline/04-result.jpg)

## Candidate

The first click still updates the march status and notice. By 100 ms the ordered squads also show a brighter pulse underfoot. The camera brings the Track clash above the bottom controls and crops part of the far wall. The attackers spread across a wider front. Infantry and mounted knights fight on that front while archers shoot from the walls. Some companies remain in formation uphill during contact. All 28 soldiers reach the initial line. Track stays at full strength. Back breaches again, two grain sacks are lost, and six defenders fall. [100 ms response](candidate/click-0100ms.jpg) · [20-second battle](candidate/siege-04s-to-24s.mp4) · [Contact close-up](candidate/track-06s-to-14s.webp) · [Battle settlement](candidate/04-result.jpg)

## Smaller field order

Sending only Track’s four infantry and six knights outside leaves the other fronts staffed. The candidate holds all 100 attackers, keeps three grain sacks, and pays 26 gold. Four defenders are lost. Round 33 held with two defenders lost under the same order. [Candidate settlement](track-company/04-result.jpg) · [Previous settlement](../round-33/candidate/04-result.jpg)

## Reproduce the comparison

Serve the two production builds on loopback. Use Python Playwright, Chrome, Pillow, FFmpeg, and fresh output directories.

```sh
python3 battle.py capture "$BASELINE_URL" "$OUT/baseline"
python3 battle.py capture "$CANDIDATE_URL" "$OUT/candidate"
python3 battle.py blind "$OUT/baseline" "$OUT/candidate" "$OUT/blind"
python3 battle.py capture "$CANDIDATE_URL" "$OUT/track-company" --track-company
```

The click sequence shows the order before and immediately after activation, then at 100 ms and 600 ms. The 1280 × 720 MP4 covers 20 seconds of game time, beginning four seconds after **Begin siege**. The native-pixel excerpt crops the same portion of both viewports without resizing. Reviewers receive the `blind` directory. The identifying key sits alongside it.

## Independent player

The fresh player fielded six knights and twelve archers, then committed another 32 soldiers to Track. They recognized the field order immediately. Track held, but the flanks breached and the camp finished with one sack and 47 soldiers. The blind critic preferred the final field camera for the visible clash and retreat and found the rear breach harder to see. [Played account](player/critique.md) · [Blind verdict](critic.md)

Gameplay revision `99c7024519528cad02712a8f2cbc9f4f5c6ec554` builds as `index-D33__wgU.js`. All 92 tests passed. The ordinary castle held Day 16 with fifty defenders against a hundred attackers. A separate campaign lost two sacks on Day 7, paid for repairs and held Day 8. The paid guard also held the opening with three sacks and two gold on this same revision. The 306-frame final watch capture had a full-frame SSIM of 0.9974 against the version used by the player whose observation was held before sunrise. [Castle](campaign/castle/trajectory.json) · [Recovery](campaign/recovery/trajectory.json) · [Final first watch](first-watch/watch.mp4) · [Pre-sunrise account](../round-32b/player/critique.md)

```sh
python3 battle.py capture "$CANDIDATE_URL" "$OUT/player" --handoff-port 17735
```

After `ready.json` appears, attach to the existing tab over CDP. Play starts at first light with 50 soldiers and 100 attackers forecast. The replay has issued no orders for the coming siege. Reloading would begin a new campaign. The recorder captures ordinary inputs, visible game text, and full-speed video from the live tab.

Give the player this prompt. “Defend Alder Bend against the army at first light. Talk through what you’re trying and what you expect to happen.”
