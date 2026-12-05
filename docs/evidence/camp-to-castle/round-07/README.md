# A refuge inside Alder Bend

The timber and masonry rounds have been reviewed. The next round asks whether the same people can use an inner refuge when their yard opens, whether both compatible refuge conversions lead to a working castle and whether the settlement earns that milestone through the committed architecture tree. The optional Guardroom and outer works have their own later playable slice. The comparison baseline is `42f4658`. [Prior player](../round-06/player/critique.md) · [Prior blind verdict](../round-06/critic.md)

The [fixed-seed eighth-watch layout comparison](layout-controls.json) also passed again on this revision. With four named residents, seven gold and three first-light raiders, converting Track drew the cue and damage to Track. Converting Back drew both to Back. Repeating Track or repainting the hall produced the Track result again. Reproduce with the [same replay](../round-05/layout-controls.mjs) and the pinned castle checkout.

## Earned branches and failure control

The frozen [castle candidate](http://127.0.0.1:14833/) is `7823b0f290e9c8354d75e4a9751c433d40993b37`. All [56 tests](test-results.txt) and the [production build](build-results.txt) passed from a clean archive.

The [branch replay](refuge-branches.mjs) uses the normal game model, earns every purchase by completing watches and records [each decision and account](branch-results.json). Each settlement starts with the work yard and original tents. Housing admits Rowan. The lower plot rejects a shell conversion without taking gold and accepts the Great tower. The rocky shelf is present at the opening and supports the Shell keep on the wide site. Converting either strongpoint keeps its coordinates and excludes the other form. Stores and one conversion qualify the three-gold fit-out. The milestone waits for the stone gatehouse and all four funded curtain runs. Neither route recruits a defender.

At the same first-light Track gate on watch eighteen, three villagers receive a live fallback order after the yard is exposed. They make it indoors and the protected reserve puts one stolen sack back on the cart. In the matched Shell keep control, the same villagers keep their original shelter and the protected reserve stays unused. Both treasuries have 18 gold after that watch. On watch nineteen the sheltered camp reaches 22, and the shaken workers’ camp reaches 20. Both earn four again on watch twenty. Run `node docs/evidence/camp-to-castle/round-07/refuge-branches.mjs /path/to/pinned-checkout`.

The builder also played [both branches through the game controls](builder-controls/verify.py) with a stepped browser clock and reduced motion. The [lower route](builder-controls/tower.log) closed its circuit by dawn fourteen; the [upper route](builder-controls/shell.log) followed by dawn fifteen. These checks measure rule behavior and placement, with the ordinary real-time recording and the independent player's decisions assessed separately. [Low-site rejection](builder-controls/tower/lower-site-control.jpg) · [Great tower](builder-controls/tower/developed-castle.jpg) · [Great tower in use](builder-controls/tower/shelter-in-use.jpg) · [Upper site](builder-controls/shell/raised-choice.jpg) · [Shell keep](builder-controls/shell/developed-castle.jpg)

In a second Shell keep control, leaving the barred Track gate chipped after watch eighteen lets the prowler force it on watch twenty-two. The villagers move on the live evacuation order. Nell spots the prowler, the grain survives and the gate remains forced at dawn. Repair costs one gold, taking the treasury from 34 to 33. The leaves bar again and the other three damaged spans persist. A timber-only control also sends Bram into the strongpoint before any conversion. [Rule replay and receipts](branch-results.json)

## One uninterrupted campaign from tents to castle

The [full 1280 × 720 recording](ordinary/campaign.webm) starts on the ordinary game URL with the fixed Alder Bend opening. Both replay helpers use the same page and browser clock at normal speed. No save load or fixture intervenes. In the recording, the strongpoint preview appears at **5:48**, the shell preview at **6:18**, Developed Castle at **7:17**, the villagers’ order at **8:15**, the exposed yard at **8:33** and the dawn receipt at **9:07**. The [opening orders](ordinary/start.json), [masonry decisions](ordinary/masonry.json) and [castle receipts](ordinary/choices.json) preserve the visible balance, watch and result.

| When | What happened on the bend | Treasury and people |
| --- | --- | --- |
| Opening through watch two | Paid for the work yard out of the starting two gold, then raised the original main tent to a rough hall and a timber hall. | Three earned each dawn. Two gold after building the hall. Maud, Nell and Bram remained. |
| Watches three to six | Chose the larger low fence, raised the same line and bought a cottage. Rowan took the fourth bed the following dawn. One gold converted the Track span to the gate. | Six gold after watch six, three sacks and four residents. Both the Track and Meadow spans needed repair. |
| Watches seven to eleven | Rejected and cancelled a mason’s plot, paid three gold on the chosen site, repaired the gate span, converted the occupied gatehouse for four, then paid three for each of four curtain runs. | Three gold after closing the circuit. One-gold repairs on the River, Track and Meadow spans affected purchase timing. |
| Watches twelve to fifteen | Paid four for a strongpoint on the original raised shelf, five to convert it to a Shell keep, five for Stores and three for the fit-out. | Two gold, four people and three sacks at the Developed Castle milestone. The gate, shelter, homes and work yard kept their sites. |
| Watches sixteen to eighteen | Kept the Track gate open for the first-light arrival. Maud sheltered inside. Ordered the villagers to the refuge as the countdown began, then saw the open yard exposed. | Ten gold before the watch, fourteen afterward. Four safe, two sacks on the cart, one sack left in yard Stores and the protected reserve spent. |

[Watch the final breach from the first-light cue to the dawn receipt](ordinary/track-gate-breach.mp4) · [Original gate and first light](ordinary/first-light-preview.jpg) · [Fit-out price](ordinary/ready-preview.jpg) · [Daylight castle](art/developed-daylight.jpg) · [Named evacuation](ordinary/residents-moving.jpg) · [Dawn receipt](ordinary/refuge-result.jpg)

To reproduce, serve the production build of `7823b0f` on a loopback URL. With local Chrome and Python Playwright, run the commands below from the repository. Use fresh output directories. Run the second command once the first reports that the stone settlement is ready. It continues the same tab and closes it after watch eighteen, finalizing the first command’s uncut recording.

```sh
python3 docs/evidence/camp-to-castle/round-06/masonry-run.py http://127.0.0.1:14833/ /private/tmp/alder-masonry-replay --review-port 14834
python3 docs/evidence/camp-to-castle/round-07/refuge-run.py http://127.0.0.1:14834/ /private/tmp/alder-refuge-replay --branch shell
```

The builder’s stepped-clock checks expect the same production build on loopback port 4357. The independent player instead received a separate live browser at the end of the [normally earned stone circuit](player-start/masonry.json).


## Independent play and art

The fresh player received the normally earned stone settlement at preparations for watch twelve. Their [full-speed game recording](player/watch-twelve-to-eighteen.mp4) begins shortly before their first input and runs through the morning they barred the gate again. Their [own notes and screenshots](player/playtest-notes.md) record the actions and expectations. Maud’s late river order on watch thirteen left the stone wall chipped. An earlier order on watch fourteen intercepted the prowler while Maud was moving. The player chose the raised site, bought and fitted the Shell keep, sheltered everyone and deliberately opened the gate. They kept four residents through the eighteenth watch. They wanted an evacuation command with a count and names of those still outside. The existing villagers’ emergency button only appears in certain live danger states. In preparation, the player issued four individual orders. [Played critique](player/critique.md) · [Inside the exposed yard](player/18-yard-exposed.png) · [What survived](player/19-watch-18-result.png)

The [independent art review](art/review.md) passed material continuity, landmarks, and the legibility of occupants and buildings in the supplied views. The night capture shows Maud alone. It failed two criteria. The dawn panel covers the gate and refuge, and the mature castle reads as a low rectangle without the strong silhouette or prominent entrance in the original. These failures remain open.


### Gate visibility in the ordinary view

The fifth-round critic found the gate partly covered when the purchase camera pulled back. The sixth round held the camera on the completed gate longer, but the gate disappeared behind the panel again at watch start. The seventh round improved how the panel tracks a selected person during a watch. The fresh player still could not locate the Track gate at the start of preparations. The art reviewer independently identified the same obstruction at the castle dawn. This affects the decision of where to post Maud before the next warning.

The [four screenshots side by side](art/gate-at-preparation.jpg) compare the fifth-round ninth dawn, the sixth-round watch-twelve preparations, the seventh-round player’s untouched start at the same preparations and the seventh-round developed dawn. The full-size originals show the [timber yard](../round-05/day-nine/settled-9.jpg), [previous stone curtain](../round-06/ordinary/completed-circuit.jpg), [player’s first view](player/01-arrival.png) and [developed dawn](art/developed.jpg). The purchase close-up and live countdown are separate comparisons.


## Blind interaction verdict and owner review boundary

The fresh [benchmark critic](critic.md) chose **B for siting** and **A for the live order**, both the castle candidate. For the exact same four-gold gate conversion, the critic chose **B, the previous masonry build**, with low confidence. The old opening was hidden in the ordinary preparation view in both. The previous excerpt held the completed arch, receipt and barred state together a fraction longer. The unpaired comparison of different conversions was **not judged**. The critic received the separately randomized exact-gate pair before any keys were disclosed.

| Job | What the critic observed | Reproduce from the ordinary recording |
| --- | --- | --- |
| Choose and pay for a viable site | Around 0:01 the candidate made the commit step and price explicit. At 0:02.5, six gold became three. Both footprints were faint. | [Site clips](site-review/blind/index.html) · [Source windows and hashes](site-review/key.json) · [Actual rejected site](ordinary/invalid-mason.jpg) |
| Read a live cue and move Maud | At 0:01.1 the candidate put “In time” on the Back span order and moved the panel off Maud. At 0:17.4 she spotted the group on the way. Three simultaneous timers still take effort to reconcile. | [Watch clips](watch-review/blind/index.html) · [Source windows and hashes](watch-review/key.json) |
| Convert the same occupied gate in place | Both previews retained the opening and showed the four-gold price. At 0:03.6 the previous build’s paid result was slightly easier to see. | [Matched gate](matched-gate-review/blind/index.html) · [Source windows and hashes](matched-gate-review/key.json) |
| Compare different conversions | The five-gold shell and the four-gold gate change different buildings. This pair cannot establish a preference. | [Original clips](conversion-review/blind/index.html) · [Source windows and hashes](conversion-review/key.json) |

**Round closed. Further building is paused for the owner.** The gauntlet requires a review after two rounds without meaningful improvement on the same gap. Rounds six and seven improved the purchase close-up and the live order, respectively. Neither fixed seeing the original gate from ordinary preparation or dawn while its panel is open. The fresh player, matched-gate critic and art reviewer all encountered the obstruction. The next proposed playtest is locating the gate and posting Maud while reading the report. Use the same wide Track layout, record the before view, and keep the new live “In time” cue.

The player’s requested all-residents command and headcount, clear gold-shortfall wording, and the mature silhouette remain in the next builder handoff. The Guardroom, recruit, outer works, perimeter expansion, coordinated groups and population defeat remain open. The final interaction reviews, art pass, four unaided humans and owner sign-off also remain outstanding.
