# Begin watch from the HUD

The owner asked for a bottom-center Begin watch action alongside the existing hearth. The reference is game revision `85f454e`, where the opening showed the instruction to use the hearth. The checks start at the tents with the ordinary roster and two gold. Compare the opening and transition on desktop, inspect the touch target, verify dawn preparation, and keep the action out of construction and live watches.

## Frozen candidate

[Play the watch-button build](http://127.0.0.1:17513/). Revision `6374c8358015aad6fbe185bc38d5e31b56e9faa2` passed its [production build](build.txt) and [62 tests](unit.txt). The [desktop](desktop/opening.jpg) and [phone](phone/opening.jpg) show the same bottom-center action. Each [desktop click](desktop/events.json) and [phone tap](phone/events.json) took the camp through a real watch. The button disappeared as the scene darkened, then returned at dawn as [Prepare watch 2](desktop/dawn.jpg). The next press opened preparation and restored Begin watch. The first-light variant reads [Begin at first light](first-light.png).

The existing [physical hearth](hearth-events.json) and [Space shortcut](space-events.json) each started the watch. During a roof upgrade or work-yard placement, the button yielded to the [construction controls](desktop/placing.jpg). Cancelling restored the button. The [phase check](phase-check.py) also covers keyboard focus and first light.

From the repository root, run the following checks with a new output directory each time.

```sh
python3 docs/evidence/camp-to-castle/round-11/watch.py http://127.0.0.1:17513/ /tmp/watch-desktop
python3 docs/evidence/camp-to-castle/round-11/watch.py http://127.0.0.1:17513/ /tmp/watch-phone --phone
python3 docs/evidence/camp-to-castle/round-11/watch.py http://127.0.0.1:17513/ /tmp/watch-hearth --method hearth
python3 docs/evidence/camp-to-castle/round-11/watch.py http://127.0.0.1:17513/ /tmp/watch-space --method space
python3 docs/evidence/camp-to-castle/round-11/phase-check.py http://127.0.0.1:17513/ /tmp/watch-phases
```

## Played and blind reviews

The [fresh player](player/critique.md) used the new button twice, kept all three grain and built a work yard from the dawn payout. During the prowler encounter they wanted clearer feedback about whether their click had issued an order. The [blind critic](critic.md) chose the new opening with 95% confidence. The unchanged Watch 1 wording left the moment of the transition less clear than the button itself. Both observations went back to the builder. The wider campaign remains at its gate and perimeter art review.
