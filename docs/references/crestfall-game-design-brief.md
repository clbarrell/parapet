# Crestfall — Game design brief

**Version 0.6 · Working title · 30 November 2026**

## 1. Vision

A historical-medieval, real-time survival roguelite in which the player builds a small wooden fort into a beautiful stone castle, manages its inhabitants and attempts to survive increasingly challenging rounds.

The player begins with a partially developed settlement on a distinctive landscape. Between rounds they invest in buildings, economic growth, architecture and recruits. During rounds they use what they have built, commanding characters in real time while those characters perform their roles autonomously.

The goal is to survive as long as possible and protect the civilian population. A typical run should take approximately 20–30 minutes, with more time spent in active gameplay than in preparation.

**Core fantasy:** This is my little fort. I built it into a remarkable castle, and now I get to use it.

### Conceptual influences (Bell & Bailey note)

- **Thronefall:** Make the choice between investing in the settlement and preparing for the next attack matter each round.
- **Bad North:** Let the shape of the ground change the player's decisions, and keep small-group orders legible under pressure.
- **Stronghold:** Make the castle feel inhabited and useful, with economic activity, a civilian population and architecture that matters when danger arrives.

These are gameplay influences, not visual references. Bell & Bailey's visual direction is the handcrafted medieval miniature described in section 8.

### Design pillars

- **Build something you're proud of:** tangible architectural growth, individual ownership and beautiful results.
- **Command, don't just watch:** responsive, continuous real-time interaction during rounds.
- **Adapt to the landscape:** organically integrated architecture and different territories that encourage different building decisions.
- **Care about the inhabitants:** named characters, experience, an evolving community and persistent consequences.
- **One more round:** escalating challenges, affordable new possibilities and the desire to surpass previous runs.

## 2. Run structure

1. Generate a territory and a partially established settlement.
2. Give the player an initial budget, several characters and a meaningful choice over the settlement's first perimeter.
3. Enter preparation: construct, expand, upgrade, recruit, organise characters and repair buildings.
4. Player manually starts the next round; there is no advance disclosure of the encounter.
5. Enter real-time action: the player issues movement and group orders; characters perform their roles automatically. Normal construction and repair are unavailable.
6. If the community survives, resolve rewards, income, recovery, experience and population growth. Persistent building damage and character injuries carry forward.
7. Repeat with increasingly varied challenges.
8. The run ends when the population is gone and the settlement has been overrun. Show the player's castle, achievement and survival record. Future runs can benefit from unlocked content, not necessarily permanent numerical bonuses.

Preparation time is deliberately flexible, with gold awarded at round boundaries rather than for idling. Active rounds are uninterrupted and unpausable in the initial design.

## 3. Construction and architecture

### Starting experience

Start with a half-complete settlement, not an empty sandbox requiring substantial setup. The player draws an initial enclosed perimeter around the existing settlement, deciding its shape and how much space to reserve. Initial construction should be quick and forgiving.

### Construction model

- Draw the perimeter by clicking connected points; automatically connect the elements, validate the footprint and generate a coherent visual boundary.
- Gates, towers and other architectural features use modular insertion or attachment points.
- Once the enclosure is defined, generate or suggest appropriate building plots inside it. Geography constrains valid land and available space.
- Permit perimeter expansion between rounds; preserve compatible structures and the player's existing settlement.
- Construction and upgrades complete immediately from a gameplay perspective, with optional brief satisfying animation.
- Repairs cost gold and occur between rounds. A future special consumable or effect could be an exception; none is required now.
- Upgrade components individually: wooden palisades to stone walls, wooden structures to more substantial buildings. Do not require formal technology ages initially.
- Make walls and towers have intelligible upper architectural surfaces and virtual character placement markers; characters are living game entities rather than fixed decorative pieces.

### Candidate buildings

The following are examples, not a fixed content list.

| Building | Game function |
|---|---|
| Central hall / keep | Settlement identity and shelter |
| Housing | Supports population growth |
| Market | Additional round-based gold revenue |
| Barracks | Recruitment options |
| Infirmary / medical tent | Accelerates recovery |
| Workshop | Unlocks or supports construction improvements |

Building additions should create meaningful decisions rather than simulate every aspect of medieval production.

## 4. Economy and community

Gold is the initial primary resource. Income is paid at round boundaries, including a base survival reward and building-derived revenue. The player chooses whether to invest in economic capacity now for greater returns later, or spend on immediate settlement needs.

Civilians autonomously fill available jobs based on constructed buildings. Housing capacity, available jobs and settlement stability contribute to attracting newcomers. The player does not assign individual workers.

Civilian recruitment and military recruitment are separate initially. Recruiting from the population is a possible later experiment.

Civilians are distinct from structures and soldiers. During active rounds they autonomously shelter in appropriate available buildings. Civilian health is persistent and does not automatically recover without medical infrastructure. Soldiers recover slowly naturally; medical facilities improve their recovery. Injuries, building damage and survival consequences should be clearly communicated without detailed simulation.

## 5. Character control and progression

- Begin with individual named characters; support single and multiple selection, movement commands and eventually named control groups.
- Characters autonomously perform class roles. The player is an invisible overseer, not a physical commander.
- Initial unit roster includes familiar historical-medieval archetypes such as archers, swordsmen and pikemen, expressed as distinct readable game units.
- Characters gain experience for participation and survival, progressing automatically rather than prompting frequent upgrade choices.
- Distinct names, appearance and a history of rounds survived help the player develop attachment. Automatic abilities can be explored later.
- Provisional scale: 3–5 controllable characters early, 10–20 mid-run and up to 30–50 later. Test whether this feels lively yet manageable. Group-level control may eventually become preferable at larger scales.

## 6. Encounter experience

The active phase should feel intense and continuous, but the player should be able to read what is happening and issue intuitive commands without excessive clicks. Encounters become more varied and demanding as a run progresses.

Use an abstract game encounter director that controls pace, duration, frequency, fictional unit archetypes, visual variety and difficulty budgets. Encounters should feel purposeful rather than like arbitrary randomness. The exact rules, balancing and feedback should be tested in the game, not assumed to follow real-world tactical doctrine.

The setting is historically inspired medieval Europe: no magic or monsters. Existing shark and magical battle explorations are not part of the current art or gameplay brief.

## 7. Procedural world

Terrain generation precedes castle generation. Aim for appealing landscapes that feel natural rather than a castle arbitrarily dropped onto a flat plane. Candidates include river valleys, gentle hills, terraces, forests, coastal areas and open meadows.

For the initial implementation, create a single attractive terrain and then introduce seeded variation. The perimeter must respect buildable regions; ensure generated layouts are coherent and the controls remain easy to use.

Outside the fort, geography and atmosphere are central to the game's sense of place and to varied game encounters. Developing settlements outside the walls is not a priority for the first version.

## 8. Art direction

**Handcrafted medieval miniature**, drawing from the crafted-wood concept but using living animated characters, not peg figures.

- Stylistically simplified 3D geometry, broad bevels and matte materials.
- Warm sandstone, varied wood, muted terracotta, dusty blues, olive greens and earthy pastel accents.
- Stylised terrain, rock forms and vegetation integrated into the settlement.
- High orthographic three-quarter camera, with smooth orbit and zoom.
- Intentional shadows and lighting; minimal visual clutter, subtle material variation.
- Characters small relative to architecture, but recognisable at the normal gameplay zoom.
- Early forts should be visually appealing too, not merely an inferior version of the final castle.
- Settlements should feel populated and functional rather than like toy playsets.

### Visual references

The strongest references from the concept exploration are the painted-wood architecture in the top-left panel of the material sheet and the higher, more playable perspective of the last historical-medieval game screenshot.

- [Crafted-wood style comparison](generated_images/exec-c16cd85d-0a1a-498b-8694-d6839c69736e.png)
- [Living miniature game concept](generated_images/exec-cd97721b-266f-4bdd-909e-52d42257ad77.png)
- [Higher-camera game mockup](generated_images/exec-05ec8c32-71f8-4834-aa36-0bac1f29fd2c.png)

The references are concept art, not actual rendered game screenshots.

## 9. Technical direction

Separate the simulation and data model from rendering. A castle is a collection of connected, uniquely keyed objects rather than a monolithic hand-built scene.

The prior [Castle Lab](https://crestfall-castle-lab.clbarrell.chatgpt.site) experiment demonstrates seeded geometry, tower nodes, wall edges and building plots with editable type and level. It uses a simple isometric SVG renderer; it is a successful data-model experiment, not the intended rendering technology.

For the next experiment:

- TypeScript domain model: terrain identity, perimeter, structure IDs, connections, plots, upgrades, virtual placement points and inhabitants.
- Deterministic seeded generation; derive visual geometry from canonical model data.
- Modular parametric architecture; use authored meshes for decorative elements, vegetation and animated characters when appropriate.
- Actual 3D world with orthographic camera, selection and orbit/zoom. Three.js and Vite are candidate technologies; React Three Fiber is optional rather than mandatory.
- Keep future expansion possible without committing to complicated engines, multiplayer architecture or intricate simulations early.
- Preserve reproducibility and validation of edited layouts; keep game state separate from visual assets.

## 10. First playable vertical slice

**Goal:** establish whether building a little settlement and interacting with it is fun and visually compelling.

### Milestone A — Architectural sandbox

- One attractive historical-medieval landscape.
- Editable perimeter built from connected points; initial wooden fort.
- Procedural and modular geometry, including gates and towers.
- Building plots, building placement and visible material upgrades.
- Interactive selection, zoom and rotation.
- Small living characters and selectable virtual positions on the architecture.
- Render quality close enough to the concepts to validate the aesthetic direction.

### Milestone B — Minimal game loop

- A partially established starting settlement and limited gold.
- Preparation, manual start, real-time active phase, round resolution and return to preparation.
- Control a small number of characters via click and multi-selection.
- Population count, autonomous settlement behaviour and basic persistent object state.
- Basic abstract arcade-style encounter system, escalating challenge and a clear end-of-run state.
- Round-based economy and simple building-derived income.
- Paid repairs, simple recovery and automatic character experience.

Milestones are proposed sequencing, not a commitment to particular durations or balancing values.

### Playtest questions

- Can a player establish a distinctive initial fort within a minute without excessive placement friction?
- Does the 3D castle feel like a beautiful living miniature at gameplay zoom?
- Do players enjoy interacting with the settlement they constructed?
- Do repeated rounds feel varied and understandable?
- Do economic investments create interesting trade-offs?
- Does persistent damage and character experience encourage attachment and another run?

## 11. Deliberately deferred

- First-person mode or a commander avatar.
- Detailed production chains, multiple resources and manual job assignment.
- Population-to-military recruitment.
- Complex technology trees, individual inventories and selectable character perks.
- Random reward-card choices between rounds.
- Multiplayer, diplomacy, competing kingdoms and external settlement development.
- Fully procedural castles with many regions and sophisticated terrain.
- Large squad-level simulation until the individual control model has been tested.

## 12. Open design and balancing questions

These need prototypes and playtests, not firm answers before coding:

1. What initial budget, building costs and round rewards create meaningful decisions immediately?
2. What ratio of preparation time to active time supports a 20–30 minute run?
3. How fast should population grow and how should overcrowding, staffing and civilian recovery work?
4. How does experience progression affect attachment without creating tedious management?
5. How quickly should the fort evolve from wood to stone so that a typical run reaches the rewarding architectural transformation?
6. What exactly constitutes an overrun settlement for the purposes of game state, especially if no civilians remain but the round has not concluded?
7. How much layout variation can we offer while preserving valid plots, accessible characters and a beautiful silhouette?

## 13. Decision log

Key settled decisions: fort-to-castle progression; 20–30 minute survival runs; more active gameplay than construction time; manual round starts; no advance encounter preview; no pause during active rounds; rapid immediate construction; drawn and expandable perimeter; modular architectural insertions; one gold economy with round-based building revenue; autonomous civilians and military characters; separate recruitment; named characters and automatic experience; paid repairs; medical recovery; population-centred game-over; unlock new game content between runs; historical medieval setting without fantasy.

All other specific numbers, building lists and implementation details in this brief are provisional.
