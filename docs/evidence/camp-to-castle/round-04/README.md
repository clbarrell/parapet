# Improving the same camp

**Candidate `e3fff12ade15cb845d6a84cddddbdc2e8f0e2332`.** All 41 tests passed and the production build succeeded from a clean archive. The archive built the same assets as the running local candidate. [Play the timber camp](http://127.0.0.1:14815/)

## Ordinary construction and recovery

The [uninterrupted recording](run/upgrade-run.webm) and [timed screen text](run/session.json) follow one camp from its two tents through the fifth dawn. The original three residents, cart, campfire, chosen meadow line and grain account persist.

| Decision | Outcome |
| --- | --- |
| Click the main tent. Cancel the preview, then buy the rough hall for two starting gold. | Cancellation kept both gold and the tent. The purchase added log walls beneath the canvas roof at the original entrance. [Starting tent](run/original-tent.jpg) · [Target](run/tent-target.jpg) · [Rough hall](run/rough-hall.jpg) |
| Send Maud west for the first watch and use its earnings to raise the full timber hall. | A stolen sack left two. Two earned gold paid for the timber hall on the rough hall site. At the second dusk Nell and Bram used the hall. [First dawn](run/dawn-1.jpg) · [Hall preview](run/hall-target.jpg) · [Full hall](run/timber-hall.jpg) · [Shelter in use](run/hall-in-use.jpg) |
| Spend the second dawn's two gold on a wide meadow fence before building a work yard. | Low horizontal rails followed the chosen line. An unstaffed third watch let the prowler climb over and steal another sack. [Footprint](run/fence-target.jpg) · [Low fence](run/low-fence.jpg) · [Third dawn](run/dawn-3.jpg) |
| Spend the third dawn's two gold on the work yard. Post Maud at the cart. | The fourth dawn reported that the prowler crossed the fence but Maud saved the remaining sack. [Work yard](run/work-yard.jpg) · [Fourth dawn](run/dawn-4.jpg) |
| Spend the fourth dawn's two gold to raise the existing fence. Right-click the ordinary meadow wall. | The bank and walkable palisade replaced the rails on the same alignment. Maud took the chosen post and turned back the prowler. At the fifth dawn the one sack, three residents, two gold, work yard and full hall remained. [Upgrade preview](run/palisade-target.jpg) · [Palisade](run/raised-palisade.jpg) · [Wall order](run/raised-wall-order.jpg) · [Fifth dawn](run/dawn-5.jpg) |

The smaller track fence costs one gold. Raising either fence costs two gold and requires a work yard. The fence itself delays a visitor and leaves a track opening. The full palisade has an elevated walk and can take a gate conversion. The staged shelter retains its original door. The model-level checks exercise the same doorway for an original resident and rejection away from that site.

## Reproduce

Serve a production build from the revision above and the prior `60ddef4`. The local prior is on port 14810. The scripts use visible game controls in fresh Chrome sessions with a 1280 × 720 viewport. Earlier ledgers and matched clips are tied to their own pinned revisions.

```sh
out=$(mktemp -d)
r=docs/evidence/camp-to-castle/round-04
candidate=http://127.0.0.1:14815/
prior=http://127.0.0.1:14810/
python "$r/upgrade-run.py" "$candidate" "$out/ordinary"
python "$r/first-shelter.py" "$prior" "$out/prior-hall"
python "$r/first-shelter.py" "$candidate" "$out/candidate-hall"
python "$r/first-enclosure.py" "$prior" "$out/prior-fence"
python "$r/first-enclosure.py" "$candidate" "$out/candidate-fence"
```

## Independent reviews

The player received the ordinary build and “Give the people of Alder Bend a sturdier home and grow their camp into a fort.” The critic received two independently randomized pairs and the jobs of identifying the first shelter and enclosure purchase. Both purchases began on the same site at the same play zoom. The enclosure clips start after two manually started watches and the same work yard purchase. [Shelter A](shelter-review/blind/A.mp4) · [Shelter B](shelter-review/blind/B.mp4) · [Enclosure A](fence-review/blind/A.mp4) · [Enclosure B](fence-review/blind/B.mp4)

The critic picked B for both pairs at normal speed. **Shelter B was this candidate.** Log walls under the familiar canvas, the unchanged cart and the two-gold receipt made the in-place change readable. **Enclosure B was the previous revision.** Both plans showed the correct line and cost, but the tall palisade was easier to see at play zoom. The two-gold low rails and their track opening took a closer look. The low fence stays in scope; give its silhouette and opening clearer feedback, including in preview. The recordings above separately show what the fence and the hall actually do on watch. [Original verdict](critic.md) · [Shelter key](shelter-review/key.json) · [Yard key](fence-review/key.json)

The player saw Nell and Bram shelter through the original doorway on the first dusk and watched Maud drive the prowler away from the meadow wall on watch four. They reached the seventh dawn with four residents including Rowan and kept their three sacks. They would play on for a watch that tested their layout. They expected the track gate to line up with the road, and could only discover the gate deck's sightline after paying. They also found the later watches repetitive and said they were “mostly waiting for the next two gold.” [Played critique](player/critique.md) · [Actions](player/action-notes.txt) · [Gate preview](player/04-gate-span-preview.png) · [Watch four](player/06-maud-turns-back-prowler.png)

## Day-nine review boundary

The preceding [played critique](../round-03/player/critique.md) reported that one meadow post solved four successive watches. This fresh player independently reached the same conclusion on the staged-build candidate. Direct orders and site continuity improved across these rounds. The later choices and flat income stalled in both. Per the [gauntlet's two-round rule](../../../Parapet-Camp-to-Castle-Gauntlet.md), the next implementation round is paused for the owner.

An additional ordinary [day-nine replay](day-nine/session.json) bought the work yard, two shelter upgrades, low meadow fence, palisade, track gate and cottage, in that order. Maud held the meadow walk from watch five through watch nine. Rowan arrived at dawn eight. The ninth dawn reached four residents, three sacks and five gold. Camp work still paid two, the same as the opening. There was no further construction to buy. [Day-nine screen](day-nine/dawn-9.jpg)

To repeat the day-nine check, run `python docs/evidence/camp-to-castle/round-04/day-nine.py http://127.0.0.1:14815/ "$out/day-nine"` with a fresh output directory. The owner decision is whether to lead with productive income and working Stores, vary the later approach based on the settlement, or connect both in one playable round. Carry forward the player's request for an exact gate and sight preview and the critic's request for clearer low rails.
