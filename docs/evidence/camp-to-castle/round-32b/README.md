# Following the prowler through the gate

In the [first trial](../round-32/player/critique.md), a new player saw the guard's lantern and the visitor appear by the cart. The visitor disappeared before the player could tell how it left. Gameplay revision `5fd0516d01115905875b8ea2e0ed8591c1a69549` keeps the guard's light on the running figure along the track through the opening. The camera remains under player control. [Watch the retreat](controls/blind/B/grain-post.mp4)

The paired replays use the same paid guard, Maud at the rear and the default desktop camera. Guarding the grain saved three sacks at 34.45 seconds. Posting the guard at the rear left two sacks at 36.65 seconds. Reduced motion kept the retreat and the three-sack result. The ordinary castle and recovery branches passed. [Matched evidence](controls/results.md) · [Castle](campaign/castle/trajectory.json) · [Recovery](campaign/recovery/trajectory.json)

The second player received a clean, ordinary campaign at dusk, after a fence, tent and guard were purchased using the starting four gold. Maud had a rear posting. The guard was awaiting the player's own order. The recorder paused at 90 percent of the watch for the player's account before the outcome appeared.

```sh
python3 ../record-newcomer.py "$GAME_URL" 5fd0516d01115905875b8ea2e0ed8591c1a69549 "$OUT" --agent-port 17684 --hold-night-at 90
# From another shell, prepare the paid dusk camp before handing over the tab.
python3 ../round-28/handoff.py http://127.0.0.1:17684 "$OUT"
```
