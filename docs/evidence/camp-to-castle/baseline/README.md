# PR #13 playbacks

Recorded on the local Mac with desktop Chrome, a new browser context per run, a 1280 × 720 viewport and the default camera. These are coordinator regression captures. Independent player impressions are recorded separately on the [progress page](../../../Alder-Bend-progress.md).

| Replay | Actions | Evidence |
| --- | --- | --- |
| Default hold | Begin with everyone in their starting positions. At the first dawn choose night two, select Maud and post her by the cart. Begin the second watch, then follow the chapter button. | [Full recording](run/two-watches.webm) · [timed observations](run/session.json) · [second dawn](run/06-second-dawn.jpg) · [new fort and budget](run/07-first-defence.jpg) |
| Missed watch | Select Maud and move her four steps west before dusk. Leave the villagers to shelter. After the loss, post Maud by the cart for the second watch and follow the same chapter button. | [Full recording](miss/two-watches.webm) · [timed observations](miss/session.json) · [first loss](miss/03-first-dawn.jpg) |
| Study cottage | Enter the separate building study, hover over Cottage and choose it. Watch the tent change and Rowan join. | [Placement recording](study/study-placement.webm) · [timed observations](study/session.json) |

## Reproduce

Export the merged PR revision into a clean directory and serve it in a terminal. The default entry is `/`. No save or seed override is needed.

```sh
baseline_dir=$(mktemp -d)
git archive f0f0c42dc8d9eae7a69f0831ba5e6aafd64548d2 | tar -x -C "$baseline_dir"
cd "$baseline_dir"
npm ci
npm test
npm run build
npm run dev -- --host 127.0.0.1 --port 4313 --strictPort
```

In the campaign checkout, use Python with Playwright, its bundled video encoder and installed Google Chrome. Each invocation expects a fresh output directory and creates a WebM, full-size stills and timed UI observations.

```sh
out=$(mktemp -d)
python docs/evidence/camp-to-castle/baseline/record.py "$out/hold"
python docs/evidence/camp-to-castle/baseline/record.py "$out/miss" miss
python docs/evidence/camp-to-castle/baseline/record.py "$out/study" placement
```
