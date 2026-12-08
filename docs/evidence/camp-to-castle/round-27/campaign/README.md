# The paid route to a castle

Two fresh Chrome games opened with four gold. Both bought a work yard and rough hall before night one, upgraded to a timber hall after the first dawn and staffed its second yard job. The four-gold payment at dawn two funded the wide meadow fence, a two-gold Guard tent and the first one-gold guard when added to the gold already on hand. The second guard filled the tent at dawn three. The seven-gold palisade took the entire balance at dawn four. The four-gold timber gate followed at dawn six. [Two occupied tent berths](castle/tent-full.jpg)

## Two guards against eight attackers

Each game entered day seven with a timber gate, three sacks and four gold. Both spent one gold repairing the meadow span. The forecast named the Track span. Posting both guards there held the siege and paid nine gold. Posting them on Back instead cost two sacks and reduced payment to six gold. The next morning the breached camp paid one gold to repair its timber gate. The same two guards moved to Track and held against eight. [Held](castle/day-7-result.jpg) · [Breached](recovery/day-7-result.jpg) · [Repair quote](recovery/repair-quote.jpg) · [Recovery](recovery/day-8-result.jpg) · [Recovery ledger](recovery/trajectory.json)

## Castle treasury

On day eight the victorious camp bought Stores for five gold and the Guardroom for four. Two more one-gold hires filled the four shared berths. The defenders survived that day’s fourteen attackers with a single gold left before payment. [Full Guardroom](castle/guardroom-full.jpg)

| Day | Defenders / attackers | Purchases that day | Gold at first contact | Outcome | Gold after payment |
| ---: | ---: | --- | ---: | --- | ---: |
| 7 | 2 / 8 | Meadow repair | 3 | Held | 12 |
| 8 | 4 / 14 | Stores, Guardroom, two guards | 1 | Held | 12 |
| 9 | 12 / 24 | Barracks, eight infantry | 0 | Held | 13 |
| 10 | 22 / 40 | Archery range, six archers and four infantry | 0 | Held | 16 |
| 11 | 32 / 64 | Stable, six knights and four infantry | 1 | Held | 21 |
| 12 | 50 / 100 | Twelve archers, six knights and mason’s yard | 5 | Held | 31 |
| 13 | 50 / 100 | Stone gatehouse and Track curtain span | 5 | Breached | 11 |
| 14 | 50 / 100 | Meadow repair | 10 | Held | 34 |
| 15 | 50 / 100 | Three remaining curtain spans | 1 | Held | 27 |
| 16 | 50 / 100 | Timber strongpoint, Shell keep and inner refuge fit-out | 5 | Held | 31 |

The gatehouse cost 15 gold and the four curtain spans cost 44 in total. After the day-thirteen breach, the day-fourteen repair left the treasury one gold short of the next span. The developed castle held all three fronts on day sixteen against 100 attackers and three engines, with 50 defenders surviving. The account reconciles to 31 gold from four starting gold, 200 earned and 173 spent. [Castle before battle](castle/developed-castle.jpg) · [Battle result](castle/day-16-result.jpg) · [Complete ledger](castle/trajectory.json)

## Replay

The replay uses the ordinary game URL, physical HUD controls, map keyboard controls and a stepped simulation clock. It compares each purchase quote to the visible balance change and checks each settlement against its receipt. On days seven and eight it also waits 40 simulated seconds at first light and checks that the treasury stays level. Both runs used entry bundle `index-DXHESbdO.js` on revision `c9acd8ef26b9826848e71fc7a8673e28092cc820`. [Castle browser record](castle/browser.json) · [Recovery browser record](recovery/browser.json)

From the round-27 directory, supply a local production build URL and two new output directories.

```sh
python3 campaign.py "$GAME_URL" /tmp/alder-castle castle
python3 campaign.py "$GAME_URL" /tmp/alder-recovery recovery
```
