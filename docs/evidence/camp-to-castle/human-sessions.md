# Recording the unaided sessions

The coordinator supplies the reviewed build URL and revision. Seat one newcomer at a clean game window. For the opening-to-timber review, give the goal “Grow this camp into a timber fort and keep its people safe. Think aloud.” For each of the four final sessions, use the castle goal from the [progress page](../../Alder-Bend-progress.md). Let each person choose when to stop.

On the local Mac, the [recorder](record-newcomer.py) opens Chrome with fresh storage, records the game window, and logs visible UI changes, game inputs, device and time to an empty output directory. It starts at the ordinary entry. Use a participant number for the directory. Close the game window when the person finishes. A coordinator smoke test exercised the recorder on `e2d5581` and verified that the video and action log were readable after the game window closed.

```sh
python docs/evidence/camp-to-castle/record-newcomer.py "$game_url" "$candidate_sha" "$participant_directory"
```

Keep contemporaneous observer notes alongside the recording. The observer can use this table while the player sees only the game.

| Observation | What to record |
| --- | --- |
| Attempt | Participant number, revision, input device, viewport, start and stop times, full ordinary run or designated follow-up probe. |
| Decisions | First build opportunity and first useful placement times, mistaken clicks and any hints. Record how the player describes housing and income at dawn. |
| Later play | Time and action for the next masonry project, the threat they recognized, the order they issued and its effect. In a breach, ask what remains at risk, what they would change, and how damage changes spending. |
| Experience | Actual words, quit or stall point, most wanted upgrade and why, what felt like theirs, and whether they choose another watch or retry. |
| Result | Last site state, people, treasury, damage, key dawns and milestone. Calculate preparation and action time separately from the observed phase changes. |

Record “unobserved” for tasks outside a participant's run. The owner reviews the actual evidence and pacing, with the early trial and final four-player pilot reported separately.
