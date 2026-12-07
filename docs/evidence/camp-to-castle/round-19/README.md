# Round nineteen · Cliffs and approaches

The [frozen Round 18 control](http://127.0.0.1:17583/) is `417abb813e7a0e16b6513e1343d6271882bb0e52`. The [frozen Round 19 candidate](http://127.0.0.1:17593/) is `11a7708739bbd1b95cca68070c3da1de0375b0a1`. The builds matched all 92 recorded actions and gold balances from the normal opening through watch eighteen. The candidate loaded all four [model files](ordinary/model-responses.json) and both openings were checked with the authored models in view. [Before and after](before-after.jpg) · [Matched states](matched-state.json)

| View | Replay moment |
| --- | --- |
| Opening camp | Two tents by the river bend, with four gold and watch one ready |
| Track placement | Timber gate confirmation at dawn five, with the one-gold quote visible |
| Track gate | The same gate assembled on the chosen span |
| Timber at night | The live Track cue on watch six, with ten seconds to meet the threat in the control |
| First light | Back's warning on watch eight, with the attackers entering from the treeline |
| Developed Castle | The dawn-fourteen castle framed with two normal zoom-out inputs |
| Castle at night | The live Track cue on watch fifteen, with Maud on Back |

The [campaign replay](../round-17/campaign.py) starts from the normal entry and uses the same paid actions and map targets in both builds. The [packager](../round-18/compare.py) checks that the visible phase, buildings, available gold, grain and beds match at each capture. All seven comparison pairs preserve the 1280 × 720 gameplay frame and HUD. The close-up of the night road and the castle orbit are separate presentation views.

```sh
python3 docs/evidence/camp-to-castle/round-17/campaign.py BUILD_URL NEW_DIRECTORY --approach-views
python3 docs/evidence/camp-to-castle/round-18/compare.py CONTROL_DIRECTORY CANDIDATE_DIRECTORY NEW_OUTPUT_DIRECTORY CONTROL_REVISION CANDIDATE_REVISION --approach
python3 docs/evidence/camp-to-castle/round-19/orbit.py BUILD_URL NEW_ORBIT_DIRECTORY /path/to/ffmpeg
```

The [daylight orbit](castle-orbit.mp4) records the game's WebGL canvas through a continuous pointer drag after earning the castle at dawn fourteen. The H.264 export decoded at 1280 × 720, 30 fps, with 226 frames across 7.53 seconds. The [night road detail](night-road.jpg) crops pixels `(135, 470, 522, 719)` from the watch-fifteen capture. [Original watch frame](review/B/07-castle-night.jpg)

## River gate control

A separate ordinary preview run paid for the Narrow Track enclosure and opened a gate in its River span. The road curved onto the terrace at the chosen gate. The following watch showed “River span · Send Maud · 13s left.” [Daylight approach](alternate-river/river-road-wide.jpg) · [Live River cue](alternate-river/river-watch-cue.jpg) · [Setup and actions](alternate-river/actions.json)

## Ordinary castle branches

The matched [Shell keep replay](ordinary/actions.json) earned Developed Castle at dawn fourteen. It evacuated through the open-gate breach and ended with all five residents, 21 gold, two grain and one protected reserve. The separately earned [Great Tower](alternate-tower/castle.jpg) reached the same account at dawn eighteen. [Shell keep wide view](ordinary/developed-castle-wide.jpg) · [Shell keep evacuation](ordinary/evacuation.jpg) · [Shell keep dawn eighteen](ordinary/income-18.jpg) · [Great Tower actions](alternate-tower/actions.json) · [Great Tower dawn eighteen](alternate-tower/eighteenth-dawn.jpg)

## Independent play

The recorded player session starts at dawn five in the same normal campaign. Automated inputs in a fresh browser earned the work yard, both hall upgrades, the Wide Meadow enclosure, palisade, cottage and one-gold Track gate. At handoff the gate was assembled and the day was ready for watch six, with four residents, four gold and three grain. The session switched back to a real-time browser clock and normal animation cadence before the player's first input. The event trace labels setup and player inputs separately. Reproduce with `campaign.py BUILD_URL NEW_DIRECTORY --player-port LOCAL_CDP_PORT`. [Setup actions](player/setup-actions.json) · [Actual handoff frame](player/start.png)

The [fresh player](player/critique.md) reached dawn nine with all four residents, all three grain and five gold. The trail and span alert helped them send Maud to Track. They missed Meadow's three-second warning on watch seven and later repaired and rebuilt that span. They found damaged spans hard to locate and wanted clearer masonry prerequisites and a hint during first-light preparation. The full session decoded across 8:07.92 with 5,857 frames. [Played session](player/session.mp4) · [Inputs](player/events.jsonl) · [Dawn nine](player/last-frame.jpg)

## Independent art review

The [blind critic](critic.md) chose the candidate. The road visibly reconnected through a paid Track gate, and the footprints gave the nighttime alert a direction. At first light, red attackers and their dark prints made the threatened Back span easier to locate. The remaining art gap is seeing the route's start under the normal nighttime framing. The gate preview also leaves the future road alignment unclear.

Both independent reviews were delivered to the builder. The build is held for the human art review.
