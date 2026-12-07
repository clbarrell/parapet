# A new post for Maud

On the first two-front daylight siege, strengthening River redirected the larger group to Back. In the previous game the player clicked **Post Maud** with Bram selected, saw Bram take Back's center post and could no longer send Maud to that point. She could still reach the grain cart or an adjacent point on the same wall. [Original player's account](../round-22/player/critique.md) · [Selected Maud at the occupied post](baseline/selected-maud-point.jpg)

In gameplay revision `5fb9e7a0d37bb57472e58919ccdae852c09f379d`, the warning sends Maud whenever it names her. If her destination is occupied or reserved by another resident, she takes a neighboring position on the same span. The warning reports when she is moving and when she has arrived. The countdown still measures time until the enemy reaches the wall. Maud can shoot from the wall before that contact. [Play the build](http://127.0.0.1:17633/)

The fresh player manually sent Maud to Back beside Bram, watched her climb and moved Bram to the smaller Track front. They lost two sacks, would play day eight and wanted clearer feedback about Bram's contribution and the impending breach. The blind critic chose B and could follow Maud from the named order to the confirmed post at 18 seconds. Both critiques went to the builder. The wider campaign's human pilot and owner review remain open. [Player's order](player/to-the-wall.mp4) · [Player's account](player/critique.md) · [Blind review](critic.md)

Under the current army rules, ordinary villagers can occupy a wall but do no combat damage. Maud shoots from her assigned wall. Paid soldiers can engage enemies in the yard. The current open-ground hint at a breach gives Maud somewhere to move without giving her an attack there. This and the visibility of wall damage are the outstanding combat-feedback issues from the session.

## Campaign checks on the corrected build

All 80 tests and the production build passed. The added test replays the first daylight hold, converts the occupied Track gate to stone, redirects the next army, reserves Back's center for Bram and sends Maud to the same span. She reaches a free post one unit away while Bram keeps his position.

| Route | Result on this revision |
| --- | --- |
| Tents left untouched | Six night encounters, then daytime armies on days seven, eight and nine. Each resolved attack paid once. [Calendar and receipts](checks/tents/encounters.json) |
| Misposted guards | Four guards at Back missed the Track assault. Two sacks were lost. The player repaired the gate and held the following day with the four guards at Track. [Breach](checks/breach/day-7-treasury.jpg) · [Repair](checks/breach/repair-day-8-timber-gate.jpg) · [Recovery](checks/breach/day-8-result.jpg) |
| Military and castle | The paid force grew to 50 soldiers against 100 attackers and three engines on day twelve. The player built the Developed Castle with the proceeds and held another 100 on day thirteen. [Day twelve](checks/castle/day-12-contact.jpg) · [Castle](checks/castle/developed-castle.jpg) · [Day thirteen](checks/castle/day-13-result.jpg) |

## Reproduce the player's position

The replay starts from the ordinary tents and follows the first player's recorded purchases. It builds the wide Meadow enclosure and work yard, repairs and strengthens Meadow, fits a Track gate, raises the hall and holds day six with Maud. It converts her occupied gate to a stone gatehouse, then strengthens River in day-seven preparation. Both builds reach the same forecast with two gold, three grain, three residents, zero recruited soldiers, Bram selected and Maud on Track. Back has nine attackers and Track five. The player handoff uses an independent browser context at this point. [Original inputs](../round-22/player/actions.jsonl) · [Reproduction script](route.py) · [Opening and failed order](baseline/actions.json)

Use local Google Chrome, Python Playwright and FFmpeg. Serve the production builds for `5910406` and `5fb9e7a` on separate loopback addresses. From this directory run `python3 route.py --help` for capture and handoff options. A handoff opens the earned scene at normal speed and records inputs until the game window closes.

The original recorder omitted bracket keypresses. The reproduction cycles the gate selector back to the recorded Track site before confirming. Map locations, purchase milestones, treasury and final state were checked against the original trace. [Earlier route](baseline/actions.json) · [Corrected route](candidate/actions.json)

To reproduce the campaign checks, use the [previous round's commands](../round-22/README.md#reproduce-the-checks) with `NEW` pointing to this revision. Run the untouched tents, away and castle branches.
