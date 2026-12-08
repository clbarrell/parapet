# The first hire tap and a named grain assignment

Round 29 made recruitment stationary on desktop. Its fresh player still had to infer the grain assignment from a generic ground post. Its phone comparison revealed that Chrome counted the tap on **Hire** after **Pitch** as the second activation at that screen position. The first hire was discarded. [Player's experience](../round-29/player/critique.md) · [Phone evidence](../round-29/controls/results.md)

Revision `33760ff49fbb8a1554c63178eb2be95a82ed42af` served `index-CkafEllo.js`. The production build and all 90 tests passed. [Play](http://127.0.0.1:17643/)

| Question | Evidence |
| --- | --- |
| Can I tap Hire at the same spot as Pitch? | The first tap recruits one guard in the 844 × 390 and 390 × 844 games. A financed mouse double-click or held Enter buys one guard. A separate input can buy the second. [Input logs, frames and instructions](controls/results.md) |
| Can the guard cover the cart before I start a watch? | The selected soldier receives **Guard grain** and reports marching and posted at the grain cart. Maud stays at the rear. The same camp keeps all three sacks and credits the guard at dawn. [Daytime order](controls/blind/B/grain/03-daytime-order.jpg) · [Dawn](controls/blind/B/grain/05-daytime-order-dawn.jpg) |
| What if I wait for the warning? | Clicking with less than one second showing still saves the grain. Leaving the soldier at the rear costs one sack. [Send](deadline/send/run.json) · [Wait](deadline/hold/run.json) |
| Does the rest of the settlement still work? | The regular campaign and missed-defense branch rerun from the ordinary tents, tracking payments and people throughout. [Castle ledger](campaign/castle/trajectory.json) · [Recovery ledger](campaign/recovery/trajectory.json) |

The separate blind critic chose B for the first tap and the clearer cart assignment. They also identified competing portrait labels during the purchase feedback. [Blind review](critic.md)

The fresh landscape touch player paid for a fence, tent and guard, used **Guard grain** in daylight and posted Maud just inside the rear fence. The guard drove off the prowler with all three sacks intact. The player wanted a second watch. [Player's report and recording](player/critique.md)

The [matched input driver](controls.py) runs both phone orientations, a mouse, a keyboard and two pre-watch grain orders. The [last-second and campaign instructions](../round-29/README.md) apply to this build. The fresh landscape phone game uses the [session recorder](../record-newcomer.py) with `--touch --agent-port`; the game starts with four gold and the ordinary tents.
