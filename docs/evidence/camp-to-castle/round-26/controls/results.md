# Cottage rotation controls

Chrome opened the ordinary game at 1280 × 720 with reduced motion. Both desktop runs selected the same cottage stake, moved the pointer to five identical canvas positions, pressed `[` once and confirmed with Enter. The last frame shows the finished cottage after its receipt cleared. The blind contact sheets and full frames are in `blind/A` and `blind/B`. The identities are in `key.json`.

| Pointer or key input | Prior build | Candidate |
| --- | ---: | ---: |
| First move within a sector | 3.36 | 0.00 |
| Cross into next sector | 3.95 | 4.29 |
| Second move within a sector | 2.89 | 0.00 |
| Cross into next sector | 3.81 | 4.86 |
| Press `[` | 3.13 | 4.86 |

The figures are mean absolute RGB differences on a 0–255 scale over the 228 × 183 pixel crop containing the ghost. On the candidate, the keyboard turn returned the crop to the exact appearance of the preceding sector. After confirmation, the upper edge of the finished roof matched the preview within two pixels in all 104 compared columns. Both builds charged four gold and increased bed capacity to four.

With a coarse pointer, eight taps on **Turn 45°** produced eight distinct ghost facings and returned the cottage to its starting image. Each of the first eight poses differed from every other by at least 4.00 in the saved crop. The eighth tap differed from the original by 0.00 in the uncompressed capture. Tapping **Build** produced the same four-gold receipt. All 126 compared upper roof edge columns matched within two pixels. No run reported a page error.

The driver is in `../controls.py`. Its `capture` command accepts an ordinary game URL and an output directory, with `--touch` for the eight-turn cycle. Its `pair` command accepts the prior, candidate and touch capture directories followed by a fresh output directory.
