# The rough hall front

The owner showed grass visible through the center of the first log hall. The control uses the preceding game revision, `67e709f`. From the ordinary four-gold opening, click the main tent and pay two gold for Rough hall. Photograph it at play zoom, close to the front, from the other front quarter and from behind. Inspect the same building and pay the remaining two gold to upgrade to Timber hall. The [capture script](hall.py) repeats those inputs with 1280 × 720 Chrome and a device pixel ratio of two.

Reproduce with `python3 hall.py BUILD_URL NEW_DIRECTORY`. The blind critic receives only the matched images. The separate player receives the build and an in-game goal.

The [playable fix](http://127.0.0.1:17563/) is `4cf3321db1e2f5be42883e2637bb3c6c37d6f9bb`. The old model had an open doorframe and empty gables. The revised model closes both ends with canvas and fits a recessed plank door inside the log frame. Compare the [previous front](review/B/front.jpg) with the [repaired front](review/A/front.jpg) and [reverse view](review/A/rear.jpg).

The clean production build matched all 30 source and configuration files to the commit. The [build](build.txt) and [72 tests](unit.txt) passed. The [paid upgrade replay](candidate-actions.json) took the original tent through Rough hall and Timber hall with the opening four gold. The builder also checked preview, cancellation, physical selection and the rear of the building in Chrome.

The [fresh player](player/critique.md) guarded the cart through the first watch and replaced the main tent with a hall at dawn. They liked seeing the timber building after nightfall, but had to discover that the tent itself offered the upgrade. The [blind critic](critic.md) preferred A at game zoom and up close. They could still see an abrupt end to the roof trim and flat gable panels at close zoom. Both reports went to the builder. The wider castle art review and human playtest gates remain open.
