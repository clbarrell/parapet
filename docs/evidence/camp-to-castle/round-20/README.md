# The bend beneath Alder Bend

The local production build is `91b487b861d8bee9e080dafe6254a63543742239`. A forked alder and a connected limestone shelf share an editable Blender master. The river changes from gravel shallows to a deep channel and the wakes turn around exposed stone. On land, placing buildings and staffing the yard expose paths and work patches at the sites the player chooses. [Play](http://127.0.0.1:17603/) · [Actual Great Tower at dawn fourteen](tower/developed-castle-wide.jpg) · [Approved concept study](landscape-study.jpg) · [Blender master](../../../../art/alder-bend/riverbank.blend)

## Playable checks

The [castle screenshot](castle.jpg) uses the same Great Tower branch and two zoom-out inputs as the concept's source image, with selection cleared. The [daylight orbit](castle-orbit.mp4) is a separate pointer drag around the earned Shell keep, captured from the running game canvas. The exported clip decodes to 185 frames at 30 fps.

| Check | Recorded result |
| --- | --- |
| Ordinary campaign | The control and candidate matched gold, grain, beds, stage and phase across 92 recorded events from the tents through the watch-eighteen breach. Both earned Developed Castle at dawn fourteen. [Action trace](ordinary/actions.json) · [Matched counts](matched.json) |
| Alternate yard and gate | Plot 2 held the work yard. By dawn three Nell and Bram were earning one gold each, with bare earth at their work positions. A paid River gate redirected the road and the fifth watch showed the River warning. Both builds matched across 25 recorded events. [Before work](river/yard-plot-two.jpg) · [After staffing](river/worked-yard.jpg) · [Chosen gate](river/river-gate-settled.jpg) · [Night warning](river/river-watch.jpg) · [Actions](river/actions.json) |
| Both castle branches | Separate ordinary runs built the raised Shell keep and the low-site Great tower. Both reached dawn eighteen with the same five residents, 21 gold, two grain and one reserve. [Shell keep evacuation](ordinary/evacuation.jpg) · [Great tower actions](tower/actions.json) · [Great tower at dawn eighteen](tower/income-18.jpg) |
| Visual comparison | Nine paired frames cover the camp, ordinary and wider cameras, timber, the alternate River gate, mixed masonry, earned castle and two night watches. The fresh critic picked B, the candidate. [Verdict and remaining gap](critic.md) · [Matched camera replay](bend.py) |
| Production build | Type checking, the production build and all 76 tests passed. All four model requests returned HTTP 200. The frozen bundle matched the normal production output byte for byte. [Browser model responses](ordinary/model-responses.json) |

At 1280 × 720 on this Mac, the opening's median rendered-frame interval was 16.7 ms on each build. The median draw count went from 93 to 100 and the submitted triangle count from 413,393 to 575,686. This measurement covers stationary opening views on this machine. [Frame counts](frame-cost.json) · [Measurement script](frame-cost.py)

## Independent play

The fresh player completed the stone curtain through dawn nine. They found the hearth and gate track useful for orientation, kept all five residents and all three grain, and paid to repair a late Back intercept. The first order ring and illuminated gate line each looked clickable to them. Both reviews went to the builder. The candidate is held for the owner's landscape review. [Played critique](player/critique.md) · [Real-time session](player/session.mp4) · [Dawn nine](player/last-frame.jpg)

## Reproducing the comparisons

Serve the production builds of `11a7708` and `91b487b` on separate loopback ports. Use the current evidence scripts for both. Run from the repository root with Python Playwright, Pillow and local Google Chrome. The two campaign branches use ordinary game inputs with a controlled clock. The camera survey uses a real-time clock.

```sh
python3 docs/evidence/camp-to-castle/round-17/campaign.py "$URL" "$SIDE/ordinary" --approach-views
python3 docs/evidence/camp-to-castle/round-17/campaign.py "$URL" "$SIDE/river" --river-yard
python3 docs/evidence/camp-to-castle/round-20/bend.py "$URL" "$SIDE/bend"
python3 -B docs/evidence/camp-to-castle/round-20/compare.py "$BEFORE" "$AFTER" "$OUTPUT" 11a7708 91b487b
python3 docs/evidence/camp-to-castle/round-17/campaign.py "$URL" "$TOWER" --great-tower --approach-views
python3 docs/evidence/camp-to-castle/round-17/campaign.py "$URL" "$PORTRAIT" --great-tower --castle-portrait
python3 docs/evidence/camp-to-castle/round-19/orbit.py "$URL" "$ORBIT" "$FFMPEG"
python3 docs/evidence/camp-to-castle/record-newcomer.py "$URL" 91b487b "$PLAYER" --agent-port 17604
```
