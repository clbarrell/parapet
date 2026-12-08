# Building a wooden garrison

The previous campaign required both Stores and a timber gate before the first paid soldier. Its four stone spans and gatehouse together cost 16 gold. One successful day-twelve preparation bought all five and the Shell keep. [Previous campaign purchases](../round-26/campaign/castle/actions.json)

The owner proposed extra tents or drafting villagers and asked for a single construction command. The chosen opening uses military bunks. A two-bunk guard tent costs 2 gold inside a low enclosure. A guard costs 1 gold and uses a military berth. The original people keep their jobs and civilian beds. The later Guardroom expands the same guard roster to four. The ordinary opening still starts with four gold and three residents.

Gameplay revision `c9acd8ef26b9826848e71fc7a8673e28092cc820` served entry `index-DXHESbdO.js`. The prior gameplay was `5c77a087fd21f3a7b7138f6f85406cbd7644ed19`. [Play the game](http://127.0.0.1:17643/)

All 85 regression tests passed. The fresh player independently hired a guard before watch one and defended the opening with two by dawn four. They wanted to keep playing for the seven-gold palisade. The blind critic preferred A for discovery from the hammer, quoted costs and immediately understandable military berths. The player also found a command discrepancy: **F** dispatched Maud during the small watch while the garrison showed the hired guard selected. [Player account](player/critique.md) · [Blind verdict](critic.md)

## Checks for this round

| Player question | Check |
| --- | --- |
| Where do I go to build? | Open the hammer at the bottom, select a project, pick a site and confirm the purchase. Inspect a later project and read its price and prerequisite. |
| Can I spend the opening four gold on a defender? | Pay 1 for the Track fence, 2 for the tent and 1 for the guard. Gold reaches zero. The HUD still shows three residents in three civilian beds. |
| Does a guard's post matter before I have walls? | In identical fenced camps, post the paid guard on the approach or at the far end. Observe the first night and count the sacks at dawn. |
| What does upgrading buy me? | Fill both bunks, retain both guard identities through later work, expand to four and reach the larger army through paid recruitment. |
| Can the camp afford its castle? | Follow every debit, payout, failure and recovery through the ordinary campaign. Compare the cost of each timber and stone project with the day's income. |

## What happened in the game

The hammer opened the same four construction categories from the starting tents and from the fort. A complete cottage purchase worked with mouse, keyboard and touch. Blocked and cancelled purchases preserved the balance. During review, both the hammer and the purchase confirmation initially read **Build**. The final build names the purchase and preserves the current footprint while browsing. [Matched desktop and landscape touch controls](controls/results.md) · [Portrait military menu](phone/military.jpg) · [Portrait controls](phone/results.json)

The first-watch control spent the opening four gold on the Track fence, the tent and one guard. With Maud away, posting the guard at the opening drove off the prowler and kept three sacks. Posting that guard at the back of the same camp lost a sack. Each run ended with one soldier, three residents in three beds and a two-gold payout. [Opening defended](first-watch/opening/dawn.jpg) · [Other post](first-watch/away/dawn.jpg)

The independent campaign replay chose income first, filled the two tent bunks by the third dawn and paid seven gold for the palisade on the fourth. On day seven, posting the guards at the wrong span cost two sacks. A one-gold repair and a new order held the next day. The stone gatehouse and four spans now cost 59 gold. On day fourteen this camp had ten gold left after a repair, one short of a stone span. It finished the castle on day sixteen and held 100 attackers and three engines with 50 surviving defenders. [Purchases, results and replay instructions](campaign/README.md)

To rerun the isolated guard comparison and portrait control, use local Chrome and Python Playwright. Run these from the round directory against the ordinary game URL.

```sh
python3 first-watch.py "$NEW" "$OUT/first-watch" opening
python3 first-watch.py "$NEW" "$OUT/first-watch" away
python3 phone.py "$NEW" "$OUT/portrait"
```
