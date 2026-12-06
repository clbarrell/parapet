# Blind benchmark review

The critic received five independently shuffled pairs of muted, matched clips. They reviewed each clip end to end and checked full-size frames. The render styles can identify the games. The previous-build and Thronefall scores answer different questions.

| Task | A | B | Pick | Source and clip hashes |
| --- | --- | --- | --- | --- |
| Opening, tent purchase and camera turn | [This build](opening-review/blind/A.mp4) | [Previous build](opening-review/blind/B.mp4) | Previous, 85% | [Key](opening-review/key.json) |
| Affordable plot and paid construction | [Thronefall](plot-review/blind/A.mp4) | [This build](plot-review/blind/B.mp4) | Thronefall, 80% | [Key](plot-review/key.json) |
| Same first-light Back span through dawn | [This build](watch-review/blind/A.mp4) | [Previous build](watch-review/blind/B.mp4) | Previous, 85% | [Key](watch-review/key.json) |
| Approach warning and response | [This build](approach-review/blind/A.mp4) | [Thronefall](approach-review/blind/B.mp4) | This build, 90% | [Key](approach-review/key.json) |
| Five-gold Shell keep on the raised site | [Previous build](keep-review/blind/A.mp4) | [This build](keep-review/blind/B.mp4) | This build, 95% | [Key](keep-review/key.json) |

## Critic’s report before the keys were revealed

**Blind picks:** Opening **B** · Plot **A** · Watch **B** · Approach **A** · Keep **B**. Each pair was judged independently.

### Opening — B, 85% confidence

At **0:00**, B’s icons make the tent, hearth, timber stack, and nearby sites easier to spot. Both clips put **“Rough hall · 2 gold”** directly on the chosen building, at **1.04s in A** and **2.24s in B**. At **4.80s**, B still marks the hall and nearby targets after the turn. The biggest ambiguity is affordability. At zero gold, the dark icons show where to look, and the flame stands out, but I can’t tell which marked actions are still available.

### Plot — A, 80% confidence

At **0.88s**, three empty coin slots sit directly above the Castle Center plot at the end of the road. They fill by **1.75s**, and by **2.00s** the center stands on that spot with the balance down from **8 to 5**. The construction effect at **2.25s** makes the change hard to miss. B has the clearer written price at **1.00s** and a spend receipt at **2.76s**, but its new white-roofed yard is partly screened by the blue-roofed building. A’s ambiguity is the small **0** beside a coin in the info panel, which could compete with the three slots as a price cue.

### Watch — B, 85% confidence

At **3.40s**, B labels the threatened back span and says **“Post Maud · In time”** and **“Sight en route.”** At **19.00s**, the raider and post timers differ by three seconds. At **21.00s**, B explains why the order worked anyway: Maud turned them back after getting sight on the way to the post. Both clips show Maud holding the span at **29.00s**, with **“+4 gold · Grain safe”** at dawn. B’s remaining ambiguity is which timer governs the last safe moment to give the order.

### Approach — A, 90% confidence

At **0:00**, the red raiders are visible outside the wall and **“Back span · Send Maud · 4s left”** names where and when to act. At **1.00s**, Maud is moving and her destination is marked. B shows a red threat marker and a night countdown at **2.00s**, followed by visible contact around **4.00s**, but the countdown gives less guidance about what action to take. **Defensive endpoint unjudged for this pair.** A cuts at **13.48s** with Maud still en route, and B ends without a clear outcome.

### Keep — B, 95% confidence

At **1.80s**, B labels the timber strongpoint just inside the front-left wall. At **2.40s**, the **5-gold Shell keep** preview occupies the same footprint. By **3.84s**, the balance has fallen from **7 to 2** and the blue-roofed tower rises above the curtain wall. It remains distinct at **6.92s** as the scene darkens. A’s low shell is easier to lose against the foreground crenellations. B’s tall silhouette could suggest the nearby **Great tower** option on shape alone, so the purchase label matters.

I reviewed each clip from start to finish using FFmpeg’s 1× decode and checked the cited moments in full-size frames.

The shorter approach pair ends before either defensive outcome. Only the longer previous-build pair can support a judgment about the full order and its outcome. In that pair the previous version gave a better explanation of sight while moving even though its competing clocks made the last safe order time unclear.
