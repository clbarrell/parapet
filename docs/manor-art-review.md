# The Manor • Art and motion review

The first test is a paused game at the usual camera distance. Can you find the castle entrance, recognise each workplace, pick a guard out of the crowd and see where the road leads? The close camera then tests how things are made and where people, tools and buildings touch.

## Buildings and props

The workshop exposes 22 studies. The table covers 18 buildings and the townhouse variant. The other three studies follow a scout patrol, a gate assault and a guard skirmish.

| Study | What was hard to read | Changes to inspect |
| --- | --- | --- |
| Great hall | The roof and lookout merged | Tiered roof, framed upper storey, braced timber and a moving standard |
| Storehouse | The shelter looked empty from above | Overhanging roof, posts on footings, raised storage and bound sacks |
| Chapel | Little separation between the tower and nave | Layered blue roofs, carved openings, bell, cross and coloured window |
| Timber yard | Hard to distinguish from housing | Working gable, sawn ends, stacked logs and tools |
| Cottage | Similar rooflines across a street | Seeded gables, chimneys, shutters, garden edges and occupant details. The placement ghost uses the next cottage's orientation |
| Townhouse | The upper storey was easy to miss | Projecting timber frame, upper windows and deeper eave shadows |
| Farm | Geometric yellow lumps concealed workers | Folded leaves, ears of grain, lower cutting lanes, tied sheaves, poppies and crops that part around farmers |
| Fishing dock | Inverted roof and little activity on the water | Overlapping teal roof tiles, drying net, silver catch, lashed pilings and rocking skiff |
| Archery range | Plain backstop and striping on the ground | Bound straw, impact marks, moving standards, worn lane and one unobstructed target |
| Training yard | Two identical rigid targets | Loose straw, riveted helmets, coloured tabards and separate pivots over scuffed earth |
| Stable | Low roof hid the purpose of the building | Open loft, horseshoe sign, mangers, tack and water pails outside the mounting lanes |
| Market square | Stalls and passing wagon blended together | Distinct awnings and goods, paving, well and a plum travelling canopy |
| Market hall | Looked like another house | Strong eave line, striped shopfront and hanging sign |
| Watchtower | Hard to see how the platform worked | Braced deck, ladder, canopy and pennant |
| Palisade | Repeated stakes and uniform damage | Varied posts, wall walks, gates, stairs, corners, stone courses, parapets, towers and broken ends at the actual opening |
| Windmill | Flat drum and low sails across the doorway | Stone footing, shutters, gallery, stepped red cap and raised rigged sails |
| Quarry | A canopy in a pile of rocks | Mason's tools, timber lifting frame, stock and exposed stone |
| Stone keep | Large plain faces and a soft silhouette | Recessed entrance, layered masonry, corner details, blue roof courses and heraldry |
| Stone gatehouse | The grille appeared instantly | Flanking towers, a falling portcullis, slower winch, damaged runners and debris |

Other checks covered the raiders' pitched tents, supply piles, fire, standard and arms rack, merchant's hitched wagon, scaffolds, survey stakes and partially built lots. Damage darkens patches of material, suppresses smoke and flattens crops. Repair restores the original colours. Choosing a section of a wall still depends on the individual section's pick data.

## People and motion

| Cast | What to watch |
| --- | --- |
| Villagers | Clothes and tools identify farmers, woodcutters, quarriers, builders, traders and fishers. Idle glances, resting posture and lookout scans have separate timing. Occupation changes preserve the person's features. |
| Workers | Inspect sickle, pick, hatchet, hammer and rod contact. Hands move from collection to carrying food, fish, wood, stone or trade goods and then to setting them down. |
| Foot guards, men-at-arms and raiders | Check planted boots, knee bend, staggered preparation, shield movement, strike, impact, recoil and recovery. Officers and knights have distinct crests. |
| Archers | Inspect the bow arm, draw and release, shaft and fletching, arc, impact and settling tail. The crowd renderer copies only the active pieces when archers are in different phases. |
| Riders, scouts and horses | Follow the walk to the stable, mounting, diagonal trot, turns, return and dismount. Reins track the hands. In mounted combat the rider braces and cuts down on the weapon side. |

The six timed studies are Archery range, Training yard, Stable, Scout patrol, Gate assault and Guard skirmish. Checks sampled the full simulated sequences at 30 Hz and compared key poses, including entry and exit. Additional staged views separated workers and mounted opponents for contact checks. The gallery excerpts run at 15 sampled frames per second. The live game runs independently of that rate.

## Landscape and light

Inspect the spring river bend, summer hilltop, forest clearing, autumn valley and crossroads, plus a heath palette and the original valley. Check both riverbanks and dry estates. The pass covers directional current and shallows, reeds, bridge joinery, road edges, wheel marks, rock layers, moss, seasonal crowns, horizon firs, shrubs, meadow flowers, the well and wayfinding posts. The tree cutaway must clear undergrowth along with its parent.

A warm key light and cool sky separate roof planes. Stationary components share a baked mesh per lot with local shade under eaves and sills. Grain follows the long axis of the timber. The ground and render shadows use a separate treatment. The simulation clock drives sails, boats, rippling standards, smoke, leaves, grain and water. Reduced motion holds ambient wind and water still.

## Recheck after an art change

- Use [the workshop guide](workshop-capture.md) to capture a catalogue before editing. Check both close views and the Game camera. Inspect contact frames and rewind them.
- In `?manor&drill=fields`, compare the paused spring town, the moving scout and the first raid. Check that the merchant stays visible against the stalls. Test placement, construction, injury, breach and repairs in `?manor&drill=town` or a normal game.
- Rotate around the keep and check that doorways, tower platforms and nearby workers stay readable. At the mill, inspect the lowest sail through a complete turn. At the dock, inspect the pitch of the roof from across the river.
- Run `npm test` and `npm run build`. For performance, use the same browser, viewport, seed and camera for each comparison.

In a 1440 × 900 Chromium run on an Apple M2, the moving fields rehearsal at seed 229 held 60 FPS both times. The sampled frame went from 485 draws and 1,173,303 triangles to 181 draws and 1,025,639 triangles. Both runs used the same warm-up and a 139-frame measurement window. This is one scene. Dense forests can cost more on frames that redraw tree shadows.

An additional live raid check staged 12 archers and 24 raiders. It progressed from warning to peace with nine simultaneous draws and up to six arrows in flight. The 441 rendered frames produced no page, shader or WebGL errors.

## Limits

The review covers the playable Manor catalogue, shared art, representative seeded combinations and the seven first-person village neighbours. Other prototype entry points received compatibility checks. The separate Alder Bend assets, rough hall and prototype siege equipment retain their own art. Foot and hoof corrections are bounded at abrupt terrain changes. Inspect steep terrace edges manually. No balance or map-generation rules changed in The Manor.
