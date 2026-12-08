# Hiring and posting the first guard

Two players found different problems with the wooden fort. One missed a click on **Hire guard** as the tent finished pitching. The other could identify Maud, Bram and Nell, but struggled to identify the selected soldier and issued the order after the warning had expired. The owner's next trial also asks the night clock to give way to a quiet daytime HUD. [Tent purchase](../round-27/player/critique.md) · [First-watch account](../round-28/player/critique.md)

Gameplay revision `6c4b2cdb8bd1227295d41bba14ba5f3ec35ab0c1` served `index-Cel2qrRk.js`. All 89 tests and the production build passed. The ordinary run held day sixteen with 50 defenders. The recovery run lost two sacks on day seven, repaired the damaged gate and held the next attack. [Castle account](campaign/castle/trajectory.json) · [Recovery account](campaign/recovery/trajectory.json)

The fresh player spent the four starting gold on a fence, tent and guard; they held three sacks with the guard beside the cart and Maud by the opening. The blind critic chose B for the desktop hire, warning command and time transitions. On both phone orientations the first immediate hire tap landed on the button and was ignored. The touch failure and the player's request for a named grain post during preparation went to the builder. [Played critique](player/critique.md) · [Blind verdict](critic.md) · [Matched controls](controls/results.md)

## What to check in play

| Player's question | Observable test |
| --- | --- |
| Can I hire from the tent as it goes up? | Keep the pointer on the hire action through construction and activate it there. A guard appears and one gold is spent. |
| Which person will move? | Select the hire with Maud at a different post. Identify the soldier, issue the order and follow him across the yard. |
| How late can I send him? | In two otherwise identical camps, click during the final displayed second or leave him at the rear. Read the grain and the credited defender at dawn. |
| Is the clock for the current encounter? | Compare an untimed building day, a live night, sunrise, settled daylight and a first-light army siege. |
| Can a newcomer do it from the tents? | Give a fresh player the ordinary game and the goal of hiring a guard to defend the grain while Maud holds a separate post. Record their choices and the outcome. |

## Reproduce the last-second decision

With the guard at the rear, the warning opened with 19 seconds available. At 20.1 seconds into the watch the prompt showed **<1s left**. Clicking it then sent the guard to the cart and earned **Guard drove off the prowler**, three sacks and two gold at dawn. Waiting in the other game changed the prompt to **Too late to post this guard** at 21.1 seconds and cost one sack. [Final second](deadline/send/last-second.jpg) · [Successful order](deadline/send/run.json) · [Missed window](deadline/hold/run.json)

With local Chrome and Python Playwright, serve the production build and point `GAME_URL` to its ordinary entry. Use new output directories. Both runs start with four gold. They pay for a Track fence, a guard tent and a guard, post Maud and the guard away from the grain, and use the same approach. The browser clock advances in 100 ms increments. Each command and result comes from the game controls and HUD.

```sh
python3 deadline.py "$GAME_URL" "$OUT/send" send
python3 deadline.py "$GAME_URL" "$OUT/hold" hold
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/castle" castle
python3 ../round-27/campaign.py "$GAME_URL" "$OUT/recovery" recovery
```
