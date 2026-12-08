# Sending the hired guard to the first warning

The wooden-fort player hired a soldier, selected the company and pressed F when the first prowler approached. Maud left her post and the company stayed in the yard. The blind construction reviewer also found it easier to discover open-ground placement in the earlier game. [Player session](../round-27/player/critique.md) · [Construction comparison](../round-27/critic.md)

Gameplay revision `ae18a990f277ffb1979d4f04c187da922b5337a6` served entry `index-CArnZdGW.js`. All 87 tests and the production build passed. [Play the reviewed build](http://127.0.0.1:17643/)

The fresh player found the named villagers easy to identify, posted Nell beside the cart and kept the grain. They identified the hired soldier too late to send him to the live warning. The separate blind critic preferred B for the guard's visible march and the receipt crediting him at dawn. Both accounts went to the builder. Human review remains open on whether it feels clear to raise and direct this first company. [Played account](player/critique.md) · [Blind verdict](critic.md)

| Situation | What the player can see |
| --- | --- |
| First watch with one paid guard selected | F gives a soldier receipt. The company marches to the grain, Maud stays behind, and the dawn report credits the guard with driving off the prowler. [March](controls/blind/B/movement.webp) · [Matched readings](controls/results.md) |
| Explicit order for Maud | Clicking the named warning sends Maud. [Command and result](controls/maud.json) |
| First light with one guard selected | F orders the company to the threatened Meadow span. The guard reaches it before eight attackers arrive. [Posted company](controls/daylight.jpg) |
| Choosing a footprint | The siting prompt says “Choose marked or open ground.” The bracket and Enter hint is visible while picking a location. |
| Preparing a castle on the revised prices | The two-berth tent fills on dawn three. The Guardroom expands the same roster to four. The player raises the stone gatehouse and first curtain span on day thirteen. A breach and repair leave ten gold on day fourteen, one short of another span. The castle holds with 50 defenders against 100 attackers on day sixteen. [Purchases](campaign/castle/trajectory.json) · [Castle dawn](campaign/castle/day-16-result.jpg) |
| Recovering from a bad order | Two guards on Back miss the day-seven attack on Track. Two sacks are lost. A one-gold repair and an order to Track hold day eight with the same two guards. [Ledger](campaign/recovery/trajectory.json) · [Day-eight result](campaign/recovery/day-8-result.jpg) |

## Reproduce the runs

Build the pinned revision with `npm run build`. Serve `dist` over loopback and supply its ordinary entry URL as `GAME_URL`. From this directory, use fresh output folders and a local Chrome installation with Python Playwright.

```sh
python3 controls.py capture "$GAME_URL" "$OUT/night" keyboard --revised
python3 controls.py capture "$GAME_URL" "$OUT/daylight" daylight --revised
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/castle" castle
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/recovery" recovery
```

For the independent watch, launch the [newcomer recorder](../record-newcomer.py) with `--agent-port`, then use [handoff.py](handoff.py) to buy the Track fence, Guard tent and first guard with four gold, post Maud at the rear and select the company. The participant starts before watch one at normal game speed.
