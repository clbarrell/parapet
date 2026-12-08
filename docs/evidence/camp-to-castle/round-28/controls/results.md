# Who answers the Track warning?

Both games started with four gold. The Track fence cost one, the Guard tent cost two, and the first guard cost one. Maud was sent to the rear of the camp. The player selected the one-person guard company, posted it inside the enclosure and pressed F on the first Track warning. They pressed F again after the warning ring dimmed.

| Observed result | Previous build | Revised build |
| --- | --- | --- |
| Order receipt | Maud ordered to guard the grain | 1 soldier ordered to guard the grain |
| Immediately after the second F | Maud was moving. The selected guard company reported “In the yard.” | The selected guard company reported “Marching.” Maud stayed at her rear post. |
| Dawn receipt | Grain safe | Guard drove off the prowler |
| Balance and grain | 2 gold, 3 sacks | 2 gold, 3 sacks |

The orange world ring dimmed and the warning card closed after the first order in both builds. Repeating F kept the same receipt and company count. The matched keyboard runs use normal animation. Their clips show eight seconds of in-game movement at twice normal speed. [Previous run](prior.json) · [Revised run](revised.json)

Three additional checks used fresh ordinary entries on both builds. The reduced-motion setting was enabled for these control checks.

| Input | Result in both builds |
| --- | --- |
| Click the named warning with the company deselected | Maud went to the grain. The guard stayed unselected. [Named command](maud.json) |
| Click the orange world ring with the company selected, then click the dimmed location again | The first click ordered Maud to the grain. The repeated click kept the original receipt and all three sacks survived. [World ring](ring.json) |
| Press F at first light on day seven | The forecast showed eight attackers at Meadow span. The selected guard reached that span and stayed posted when the battle began. [Daylight command](daylight.json) |
