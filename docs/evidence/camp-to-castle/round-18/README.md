# Round eighteen · Alder Bend settlement art

The comparison follows one ordinary Alder Bend campaign from the two tents to Developed Castle. The [frozen control](http://127.0.0.1:17573/) is `86bbc5c69cc6277c2a1c8bec8a662c4efaddf2a9`. The [frozen candidate](http://127.0.0.1:17583/) is `417abb813e7a0e16b6513e1343d6271882bb0e52`. The comparison frames came from the candidate's local preview at port 5198. All three [model requests](ordinary/model-responses.json) returned HTTP 200, and both browser runs completed without script errors or model fallbacks.

## Matched views

Each side uses a fresh Chrome context at 1280 × 720. Both runs follow the fixed Alder Bend opening and buy the same work yard, halls, cottages and Wide Meadow enclosure. They repair and convert the Track gate, replace all four spans with stone, then fit the Shell keep on the raised shelf. The terrain uses the fixed seed `0x43cb17d9`. All benchmark views use the ordinary game camera and visible HUD.

[Labeled before-and-after views](before-after.jpg) · [Matched HUD and economy record](matched-state.json) · [Castle portrait](castle-hero.jpg)

The [resident lineup](checks/resident-lineup.webp) is a separate render from the Blender master. The seven comparison views show the figures in the running game.

| View | Replay moment |
| --- | --- |
| Opening camp | Four gold, three occupied beds, two tents and the first watch ready |
| First night watch | The work yard is paid for and Maud is guarding the grain at the Track approach |
| Rough hall | Two gold has been paid to replace the main tent on its original footprint |
| Timber yard | Dawn six, with one cottage and a damaged Track gate |
| Mixed masonry | The completed stone gatehouse at first light before watch eight |
| First-light threat | The same site as Back warns of the incoming group |
| Developed Castle | Dawn fourteen, with a stone circuit, paid Stores, a fitted refuge and five occupied beds |

The [campaign replay](../round-17/campaign.py) uses the ordinary game entry and drives keyboard and visible HUD controls. The browser clock controls the capture timing. The replay continues through the open-gate breach and evacuation on watch eighteen.

```sh
python3 docs/evidence/camp-to-castle/round-17/campaign.py CONTROL_URL NEW_CONTROL_DIRECTORY --art-views
python3 docs/evidence/camp-to-castle/round-17/campaign.py CANDIDATE_URL NEW_CANDIDATE_DIRECTORY --art-views
python3 docs/evidence/camp-to-castle/round-18/compare.py CONTROL_DIRECTORY CANDIDATE_DIRECTORY NEW_OUTPUT_DIRECTORY CONTROL_REVISION CANDIDATE_REVISION
```

The packager checks the visible stage, phase, gold, grain and beds at each capture point. It also compares the recorded actions and gold through watch eighteen. Only the unaltered gameplay stills enter the anonymous comparison.

The presentation portrait comes from a separate ordinary replay through dawn fourteen. It clears selection, zooms out twice using the game controls and crops the screenshot to pixels `(1, 1, 1279, 634)`. To repeat that capture, run the campaign replay with `--castle-portrait`.

## Ordinary campaign and pointer checks

Both runs matched all 89 action names and gold values. The candidate reached [Developed Castle at dawn fourteen](ordinary/developed-castle.jpg), then sent the civilians to the refuge after the open-gate breach on watch eighteen. The final account carries five residents, 21 gold, two grain and one protected reserve. [Candidate actions](ordinary/actions.json) · [Control actions](ordinary/control-actions.json) · [Evacuation](ordinary/evacuation.jpg) · [Dawn eighteen account](ordinary/income-18.jpg)

The [pointer check](interaction.py) ran at normal browser speed. Cancelling the rough hall quote left four gold. Clicking the same spot bought the rough hall, then the timber hall, for two gold apiece. The Begin watch button started a night before the timber hall finished assembling. [Check results](checks/interaction.json) · [Rough hall assembling](checks/rough-hall-raising.jpg) · [Completed rough hall](checks/rough-hall-raised.jpg) · [Timber hall during watch one](checks/timber-hall-on-watch.jpg)

## Independent review

The [independent art critic](critic.md) chose the candidate with high confidence. They found the work yard easier to recognize, the successive materials and towers easier to read, and the night camp legible around the fire. The attackers' route from the treeline to Back remained hard to read in the first-light comparison.

The [fresh player](player/critique.md) grew the camp from the tents through dawn nine and kept all five residents. They used Treasury to understand earnings and pre-posted Maud to hold Meadow. Both refuge previews used the same wording, and the player learned the Stores requirement after buying the Shell keep. The reserve-fill timing remained unclear. Both reviews went to the Round 19 builder. [Dawn nine](player/dawn-nine.jpg) · [Full played session](player/session.mp4)

The art review tests whether the settlement reads as a coherent handcrafted miniature across all four stages. Judge which landmarks survive the upgrades, whether the builds and people remain legible, and whether the actual night and threat cues stand out. Judge the mature silhouette against the pre-round mockup. Choose A or B and name the largest remaining gap with a numbered frame. [Crestfall brief](../../../references/crestfall-game-design-brief.md) · [Pre-round castle mockup](../../../references/crestfall-castle-concept.png)
