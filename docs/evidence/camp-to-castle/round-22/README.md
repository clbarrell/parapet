# The last probing watch

**Once Alder Bend has a gated palisade and a timber hall, the next enemy comes at first light.** A Guardroom or stone gatehouse also signals readiness. A slower camp sees at most six probing nights. From the first army onward, every attack takes place by daylight. The optional surprise night raid is deferred. [Play this build](http://127.0.0.1:17623/)

At dawn the bottom button forecasts the next army. **Prepare Day** opens an untimed daylight deployment. Players can spend their gold, repair a wall and post defenders before choosing **Begin siege**. A hold advances the enemy army through 8, 14, 24, 40, 64 and 100 attackers. A breach costs supplies and can damage the yard. The next day brings the same tier, with the surviving people, troops and treasury carried forward. The receipt now lists two gold for daytime supply work alongside settlement earnings and any defense reward.

## What happened in play

| Route | Observation | Evidence |
| --- | --- | --- |
| Timber hall and gate | The same 26 opening actions left four gold, four inhabitants and a damaged Meadow span on dawn five. The candidate forecast eight at Meadow on day six. Maud held the span and the next button prepared day seven. The previous campaign returned to a night watch. | [Daylight encounter](review/A.mp4) · [Previous encounter](review/B.mp4) · [Opening ledger](candidate/opening.json) |
| Original tents | Six probing nights gave way to eight attackers on day seven. Leaving the camp exposed led to breaches and eight attackers again on days eight and nine. Waiting in preparation preserved the treasury. | [Sixth night](tents/encounter-6.jpg) · [Seventh day](tents/encounter-7.jpg) · [Nine receipts](tents/encounters.json) |
| Paid garrison | Four guards held eight on day seven. With defensive earnings the player funded infantry, archers and knights. Fifty soldiers held against 100 attackers and three engines on day twelve. | [Six days of earnings and deployments](replay/README.md) · [Day twelve](replay/posted/day-12-contact.jpg) |
| Developed Castle | The player spent 32 of the 43 gold left on day twelve, completing the stone wall circuit and fitting the Shell keep. The same 50 troops held the developed castle against another 100 on day thirteen. The next button offered day fourteen. | [Earned castle](replay/castle/developed-castle.jpg) · [Day thirteen result](replay/castle/day-13-result.jpg) |
| Misposted garrison | The same four guards posted to Back instead of Track lost two sacks. The player paid a gold to repair the gate, repositioned the four and held the next day's attack. | [Breach](replay/away/day-7-treasury.jpg) · [Repair](replay/away/repair-day-8-timber-gate.jpg) · [Recovery](replay/away/day-8-result.jpg) |

The independent critic narrowly preferred first light for the timber fort. The earlier night encounter communicated Maud's intervention more clearly. During the daylight fight the span could still ask the player to post her after she had arrived. [Blind report](critic.md)

The fresh player took the masonry route. They held eight with Maud on day six, converted the Track gate to stone and lost the next three two-front defenses. They ended day nine with a stone circuit, a timber strongpoint and all three residents, but no grain or soldiers. On day seven the warning offered to send Maud, dispatched Bram instead, then rejected Maud at his occupied post. Both reviews went to the builder for a focused follow-up on the order. Human pilots and owner sign-off on the full campaign remain open. [Played account](player/critique.md) · [Full recording](player/session.mp4)

## Reproduce the checks

The frozen gameplay revision is `5910406d83b3a69ec5efa5b7a94276dc3eb0f07d`. All 79 tests passed, including the earned military and refuge routes. A fresh production build matched the frozen files byte for byte. The previous gameplay revision for the matched comparison is `950a437`. Both games opened at their default address in a clean browser context.

Run `npm test` and `npm run build` at the repository root. Serve the two production builds separately on loopback. Set `NEW` and `PREVIOUS` to those addresses, `OUT` to a fresh directory, and `FFMPEG` to the FFmpeg executable. From this round directory, with Python Playwright, Google Chrome and Pillow installed, run the commands below. The replay scripts advance the browser clock for setup. The two matched encounter recordings use ordinary browser speed.

```sh
python3 small-camp.py "$NEW" "$OUT/tents"
python3 replay.py "$NEW" "$OUT/posted" posted
python3 replay.py "$NEW" "$OUT/away" away
python3 replay.py "$NEW" "$OUT/castle" castle
python3 cadence.py "$PREVIOUS" "$OUT/prior" 17625 "$FFMPEG"
python3 cadence.py "$NEW" "$OUT/candidate" 17625 "$FFMPEG"
python3 compare.py "$OUT/prior" "$OUT/candidate" 950a437 5910406 "$OUT/comparison"
```
