# Earned 50-versus-100 siege

The ordinary campaign starts at four gold and earns the 50-person army through paid construction, recruitment, and defense. The replay stops its campaign setup at first light with 4 guards, 16 infantry, 18 archers, and 12 knights. The target forecast contains 100 attackers across three fronts and three siege engines.

## Baseline

The pinned round-31 production build earned the matchup on Day 12 at the Wide meadow yard. The Track front received 48 attackers and two engines. The replay sent the four selected infantry and six selected knights back to the Track wall. The defenders held without an exterior melee engagement, retained all 50 soldiers, and earned 26 gold. [Earned checkpoint](baseline/01-first-light.jpg) · [Order result](baseline/02-ordered.jpg) · [Whole battle](baseline/siege-04s-to-24s.mp4) · [Track detail](baseline/track-06s-to-14s.webp) · [Paid campaign ledger](baseline/trajectory.json)

## Matched field order

Production commit `64bf4d0772c5bd58ccedbc90ce3732711e7d0734` earned the same checkpoint and sent the same four infantry and six knights outside Track. Both companies reached the battle line before the siege began. Infantry and mounted knights met the approaching formation on the road while archers shot from the wall. The defense stopped the full army and earned 26 gold. Two soldiers fell and all three grain sacks remained. [Order result](candidate/02-ordered.jpg) · [Whole battle](candidate/siege-04s-to-24s.mp4) · [Track detail](candidate/track-06s-to-14s.webp) · [Settlement](candidate/04-result.jpg)

## Full formation and all-wall control

The full order formed 16 infantry and 12 knights outside Track and left 22 guards and archers on their existing walls. The fight stayed concentrated on the road. The field company drove off Track’s remaining attackers and the Track wall stayed at full strength. Moving the melee companies left Back without defenders. Back breached, one of three grain sacks remained, and the treasury paid 6 gold. All 50 defenders survived. [20-second field battle](formation/siege-04s-to-24s.mp4) · [Formed line](formation/02-ordered.jpg) · [Contact](formation/field-08s.jpg) · [Track detail](formation/track-06s-to-14s.webp) · [Back breached](formation/04-result.jpg)

The same build held all three fronts with the 50 soldiers on their initial wall assignments. It retained all three grain sacks and paid 26 gold. [All-wall settlement](walls/04-result.jpg) · [Control ledger](walls/trajectory.json)

## Reproduce the capture

Serve the relevant production builds on loopback. Use the ordinary game URL with a trailing slash, Python Playwright, Chrome, Pillow, and FFmpeg. Choose fresh output directories.

```sh
python3 battle.py capture "$BASELINE_URL" "$OUT/baseline"
python3 battle.py capture "$CANDIDATE_URL" "$OUT/candidate" --field-order '[data-pin="field-army"]'
python3 battle.py blind "$OUT/baseline" "$OUT/candidate" "$OUT/blind"
python3 battle.py capture "$CANDIDATE_URL" "$OUT/formation" --mode formation --field-order '[data-pin="field-army"]'
python3 battle.py capture "$CANDIDATE_URL" "$OUT/walls" --mode walls
python3 ../round-27/campaign.py "$CANDIDATE_URL" "$OUT/castle" castle
python3 ../round-27/campaign.py "$CANDIDATE_URL" "$OUT/recovery" recovery
```

After the same three-front wall deployment, the replay selects four infantry and six knights assigned to the primary Track front. In the baseline it orders them to the Track wall. In the candidate it uses the field deployment action for that front. The other companies retain their posts, including the archers who support Track.

The formation run gives the field order to all 16 infantry and 12 knights, leaving 4 guards and 18 archers at their wall posts. The walls run keeps the whole garrison in its existing wall assignments on the same build. The castle and recovery runs use the earlier campaign progression and repair checks.

`trajectory.json` records paid build and recruit actions, treasury settlements, the earned roster, and the first-light forecast. `battle.json` records the production bundle and the visible game state for each capture. The matches use the same 1280 × 720 viewport. The candidate zooms automatically during deployment. The comparison then uses ordinary camera controls to return to nearly the same view, with about ten pixels of vertical difference. The formation uses a closer view of the road. Each whole-battle clip covers 20 seconds of game time beginning four seconds after **Begin siege**. Its Track-front excerpt is sampled at 200 ms intervals and displayed at its captured pixel size. Give a reviewer the `blind` directory and keep `blind-key.json` outside the review.

## Independent player handoff

The fresh player held with all fifty defenders, three sacks and a 26-gold payout. The blind critic preferred the candidate and wanted more space around the melee. All 92 tests, the production build, the ordinary Day 16 castle and the separate paid recovery passed. The final build also retained the paid guard's visible escape through the opening before sunrise. [Player's account](player/critique.md) · [Blind verdict](critic.md) · [Castle replay](campaign/castle/trajectory.json) · [Recovery replay](campaign/recovery/trajectory.json) · [First watch on this build](first-watch/watch.mp4)

```sh
python3 battle.py capture "$CANDIDATE_URL" "$OUT/player" --handoff-port 17734
```

Wait for `ready.json`, then connect the player to its existing Chrome tab at the listed loopback endpoint. The settlement stays at first light until the player starts the siege. During play the tab runs at normal speed and records visible game text, ordinary inputs, and video. The player should close the tab when finished so the video can be written. Refreshing begins a new campaign.

Give the participant this prompt. “Defend Alder Bend against the army at first light. Talk through what you’re trying and what you expect to happen.”
