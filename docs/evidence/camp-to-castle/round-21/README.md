# The first-light armies of Alder Bend

Build `950a437439fe93ecfe9b0eab396d2347359ab75b` adds paid recruitment and escalating daylight battles to the ordinary campaign. Maud and the two tent residents still start with four gold. [Play](http://127.0.0.1:17613/) · [Full-speed 50-versus-100 battle](battle/first-light.mp4) · [Field at contact](replay/full/watch-33-field-16.jpg)

A fresh player earned Developed Castle on dawn thirteen. On watch sixteen they posted six archers and two guards to Track and sent Maud with two guards to River. They stopped all fourteen attackers and would keep playing to try another composition. They wanted the quieter watches to move faster and the path to Stores to be visible sooner. The independent critic preferred this build for reading an army threat against both the preceding campaign and a Nordfels clip. Owner review and the human pilot remain open. [Player's split defense](player/two-fronts.mp4) · [First impressions](player/critique.md) · [Blind comparisons](critic.md)

## What the castle earned

The browser replay used the default entry, the wide meadow enclosure, a Track gate, the raised Shell keep and two cottages. Five residents earned the castle at dawn fourteen with four gold left. That paid for the Guardroom. Four guards cost another four gold across subsequent dawns. Barracks and range followed the first successful army defense. After erecting the stable, the settlement could field four guards, sixteen infantry, eighteen archers and twelve knights. The new buildings can also be earned before completing the stone castle. [Journey from the tents](replay/full/campaign-actions.json) · [Military purchases and results](replay/full/actions.json)

| Watch in this run | Attacking soldiers | Siege engines | Result |
| --- | ---: | ---: | --- |
| 18 | 8 | 0 | Four posted guards held Meadow. The settlement earned five gold from work and three from the defense. |
| 21 | 14 | 0 | The player ordered one guard and Maud together during the attack. |
| 24 | 24 | 0 | The castle held. By this dawn, the treasury had funded every company. |
| 27 | 40 | 1 | All 50 garrison troops survived the first attack with an engine. |
| 30 | 64 | 2 | The castle held and earned 19 gold including wages. |
| 33 | 100 | 3 | Track drew 48 attackers and two engines, Back drew 26 and one engine, Meadow drew 26. All 50 troops and five residents survived. The treasury went from 69 to 94 gold. |

The siege sequence starts at the next ordinary first light after the Guardroom is built. Before armies arrive, first-light watches fall on 8, 13 and 18. A gate and Stores draw an army by watch 20 even if the player skips recruitment. A separate run left the original tents untouched and faced eight attackers at watch 23. It reached dawn with three residents and no grain. After the first army, another comes every third watch. Wave six repeats at the current maximum. [Castle that declined the Guardroom](no-recruits/actions.json) · [Original tents at watch 23](tents/actions.json) · [Scheduler and roster](../../../../src/camp-army.ts)

## What posting changes

Both Watch 18 replays entered first light with the same repaired, barred Track gate, four guards, five residents, ten gold, three grain and three reserve. The forecast was eight attackers at Meadow. Posting the four guards there stopped all eight. Posting them on River let the attackers breach Meadow. The living settlement continued at dawn with one grain, two reserve and fifteen gold. [Meadow defense](replay/full/watch-18-battle.mp4) · [Misposted defense](replay/misposted/watch-18-battle.mp4) · [Misposted orders and accounts](replay/misposted/actions.json)

At watch 33 the final orders reassigned 44 soldiers to three fronts. Existing orders and limited space affected where the rest stood. A company whose members occupied different positions could read “In the yard” in the roster. [Deployment](replay/full/watch-33-posted-roster.jpg) · [Wall and engines](replay/full/watch-33-field-26.jpg) · [Survivors](replay/full/watch-33-survivors.jpg)

## Rendering and verification

All 79 tests passed. The normal production build and the frozen web directory matched byte for byte. All four model files returned HTTP 200. The automated controls cover the wrong span, a late order, a paid repair, two gate locations, the no-recruitment fallback, and the six army sizes. [Rules checks](../../../../src/camp-army.test.ts) · [Model responses](replay/full/model-responses.json)

On this Mac, the Chrome capture of the last wave delivered 1,953 compositor frames in 32.68 seconds at 1280 × 720, approximately 59.7 captured frames per second. A separate single-frame WebGL sample during that battle counted 338 draws and 1.43 million submitted triangles including shadows. The video preserves the compositor timestamps and is encoded at 30 fps. The two comparison films sample the simulation every half second. [Capture timing](battle/capture.json) · [WebGL counts](replay/full/large-battle-draws.json)

## Reproduction

Serve the production builds of `950a437` and `91b487b` on separate loopback ports. From the repository root, use Python Playwright with local Google Chrome, Pillow and FFmpeg. Give each command a fresh output directory. The receipt, placement, recruitment and order inputs all go through the visible game. The final battle recording returns to ordinary browser speed after setup.

```sh
cd docs/evidence/camp-to-castle/round-21
python3 replay.py "$NEW" "$RUN/full" full --ffmpeg "$FFMPEG"
python3 replay.py "$NEW" "$RUN/misposted" misposted --ffmpeg "$FFMPEG"
python3 no-recruits.py "$NEW" "$RUN/no-recruits"
python3 no-recruits.py "$NEW" "$RUN/tents" --camp
python3 battle-film.py "$NEW" "$RUN/battle" "$FFMPEG"
python3 battle-film.py "$NEW" "$RUN/response" "$FFMPEG" --response
python3 compare.py "$PREVIOUS" "$RUN/previous" --ffmpeg "$FFMPEG"
python3 package.py "$RUN/previous" "$RUN/full/matched" 91b487b 950a437 "$RUN/blind"
python3 package.py response "$RUN/response/first-light.mp4" ../reference/threat.mp4 "$RUN/feedback" "$FFMPEG"
python3 ../record-newcomer.py "$NEW" 950a437 "$RUN/player" --agent-port 17614
```
