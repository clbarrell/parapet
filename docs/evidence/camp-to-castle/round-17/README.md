# Watching the settlement go up

The owner asked to see structures being built on placement and upgrade. The [candidate](http://127.0.0.1:17573/) is `86bbc5c69cc6277c2a1c8bec8a662c4efaddf2a9`. The control is `4cf3321`, with the solid rough-hall front. The game takes payment and updates the settlement on confirmation, then assembles the model on the chosen footprint. The player can keep issuing orders and start a watch while it goes up. With reduced motion, the finished structure appears immediately.

## Matched capture

From three copies of the ordinary four-gold camp, buy and rotate a work yard, turn the main tent into a rough hall on its original footprint, and put up the Track rails. Both versions use 1280 × 720 Chrome, the same camera and the same pointer inputs. Each 4.5-second film includes the preview, payment at 1.25 seconds and the finished geometry. The control shows the finished project at payment. The candidate shows the yard floor, uprights and roof appear in order, the rough hall close over its log frame and the fence rails follow the posts around the perimeter.

| Capture | Candidate | Control |
| --- | --- | --- |
| Work yard | [Clip](review/settlement/A/yard.mp4) | [Clip](review/settlement/B/yard.mp4) |
| Rough hall | [Clip](review/settlement/A/hall.mp4) | [Clip](review/settlement/B/hall.mp4) |
| Track rails | [Clip](review/settlement/A/fence.mp4) | [Clip](review/settlement/B/fence.mp4) |

The [capture script](raising.py) samples the running game every 50 milliseconds through the [capture clock](capture_clock.py). Run `python3 raising.py BUILD_URL NEW_DIRECTORY /path/to/ffmpeg`. The [control account](before-actions.json) and [candidate account](after-actions.json) agree on the price and ending gold for each project. The control HUD was read back in a separate run of the same inputs after the films had exported. The [placement pair](review/placement) uses the first four seconds of the Alder Bend yard capture and the [four-second Nordfels excerpt](../reference/placement.mp4), normalized to 1280 × 720 at 20 fps. Nordfels follows a moving character, and Alder Bend shows a fixed overhead camera. The two pairs were randomized independently. The [key](review/key.json) records the source and digest for each anonymous clip.

## Independent play

The [fresh player](player/critique.md) bought the shelf cottage and the rough hall at the first dawn, welcomed Rowan at the second, and left the camp at dawn three with four residents, two sacks and five gold. They liked knowing the hall upgrade preserved the doorway and beds. The second-watch order arrived too late to save a sack. Sending Maud as soon as the third-watch warning appeared worked, and the player would take another watch.

The [blind critic](critic.md) chose the candidate in both pairs. They preferred seeing the parts assemble and could identify the site, direction and price before buying. They found the Nordfels payment pips more tactile and noted that Alder Bend’s “built” receipt appeared about half a second before the yard roof settled.

## Regression checks

The [clean production build](build.txt) and [74 tests](unit.txt) passed. The builder checked cancellation and reload, both hall upgrades with and without reduced motion, touch placement of a cottage, the work yard, low fence, palisade, timber gate, mason’s yard, stone curtain and gatehouse. The [browser replay log](checks/replay.log), [rough and timber hall recording](checks/hall-watch-builds.webm) and [rapid re-pick and watch check](checks/rapid.log) preserve those results. A [separate simulation](checks/late.log) checked assembly parts and cleanup for the timber strongpoint, both refuge branches, Stores, fitted refuges and the lookout.

The [ordinary replay](campaign.py) used one session from the tents through watch eighteen in the frozen candidate. It reached [Developed Castle at dawn fourteen](ordinary/developed-castle.jpg), gave the [evacuation order](ordinary/evacuation.jpg) when the gate was open on watch eighteen, and kept all five residents. The [last dawn](ordinary/income-18.jpg) had 21 gold, two grain and one in reserve. The [action history](ordinary/actions.json) records the full run. Reproduce with `python3 campaign.py BUILD_URL NEW_DIRECTORY`.

Both independent critiques went to the persistent builder with the candidate held. The wider art review, first-time human sessions and owner sign-off remain open.
