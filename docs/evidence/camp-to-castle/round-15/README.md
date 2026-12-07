# Reading the night

The preceding [player](../round-14/player/critique.md) distinguished Maud’s order deadline but could not tell how close dawn was. The [blind critic](../round-14/critic.md) saw the hand move and wanted a dawn endpoint. The control revision is `8010ea4`. The [playable revision](http://127.0.0.1:17553/) is `67e709f6027baaeb13b0804b9fa6d1a373687a82`. The [frozen build manifest](candidate.json) matches all 30 source files to that commit. The [72 tests](unit.txt) and [production build](build.txt) passed. Only the watch HUD changed.

## Matched first watch

Start from the ordinary tents, begin the first night, give the grain order at three game seconds, and run through dawn. Capture every tenth of a game second without cuts or retiming. Save full-size views at 14%, 54% and 85% of that watch and the same late view on a 390 × 844 touch screen. The comparison folders contain the film and four numbered images. The source key stays outside the folders given to the critic. Reproduce with `python3 night.py BUILD_URL NEW_DIRECTORY /path/to/ffmpeg`.

The [blind critic](critic.md) picked B, the new HUD, with high confidence. The [complete first watch](review/blind/B/night.mp4) keeps showing progress toward Dawn after Maud has finished her order. The [phone view](review/blind/B/4.jpg) shows the same late stage. The critic wanted a clearer expectation of when Maud might see the approaching character once she reached her post.

## Independent ninth dawn

A fresh player gets the ordinary build and “Grow Alder Bend and keep its people safe.” Ask about the watch only after the complete unaided session and preserve what they noticed spontaneously. Keep the player and blind critic independent.

The [player](player/critique.md) used the guard action on watch two, noticed Maud held the next watch without another order, and judged the distance to dawn after she turned the prowler back. They described “Midwatch” followed by “Near dawn” and distinguished it from the time left to send an order. They deliberately bought a second home and could identify Rowan’s one-gold cottage job. Watch three felt like waiting for its four-gold payout.

At first light they intercepted the group at Track. On watch nine they first saw the Back warning when it was already too late to intercept. They [spent one gold to mend it](player/end.jpg), leaving six gold, five occupied beds and all three grain. They wanted another watch to try a different post. Both reviews went back to the builder. The owner’s castle art review and the final human sessions remain open.

## Campaign controls

The [two openings](entrances.json), [gate and repaint comparison](layout.json) and [refuge branches](refuge.json) reproduced the preceding candidate’s game results exactly. The refuge replay includes guards at the paid gate, a missed evacuation and a forced gate that can be repaired. The [preceding round](../round-14/README.md) provides the reproduction commands.

For this HUD, apply the [watch check changes](watch-check.patch) to the preceding round’s `watch-check.py`. At dawn the meter reaches its endpoint and reads “Dawn reached.” The next night still starts with one click. For the narrow viewport, apply the [mobile input check changes](input-check.patch) to `input-check.py` in that same directory. The treasury must open beneath the full top HUD, fit on screen and dismiss on a second tap.

The 390 × 844 [treasury](checks/phone-treasury.jpg) opened six pixels under the 99-pixel HUD and fit the viewport. The [watch log](checks/states.json) shows the passage to dawn, hiring Bram, paying both wages, starting the intervening nights directly and [staging the daylight encounter](checks/first-light.jpg). The [next night](checks/night-follows-first-light.jpg) uses the single-start control again.

The [uncut campaign film](ordinary/ordinary.mp4) and its [recorded purchases and orders](ordinary/actions.json) show how the settlement reached [Developed Castle](ordinary/developed-castle.jpg) at dawn fourteen and continued through the eighteenth watch. After the breach, five residents remained in the same settlement with 21 gold, two grain and one reserve sack. The [dawn receipt](ordinary/income-18.jpg) shows two gold earned and one protected sack recovered. Replay with the campaign driver and night-start patch in the [preceding round](../round-14/README.md).

Both uncut exports retain every recorded frame. The [independent player video](player/playtest.mp4) contains 41,680 frames and the ordinary castle replay contains 28,269. These agent sessions recorded the screen and game inputs without microphone audio.
