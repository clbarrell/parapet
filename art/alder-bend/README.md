# Bramblewick miniatures

Open [settlement.blend](settlement.blend) for the 24 settlement and landscape models, [figures.blend](figures.blend) for the five named residents, or [riverbank.blend](riverbank.blend) for the limestone bluff, leaning alder, scree and carved waystone. The [rough hall](../rough-hall/rough-hall.blend) has its own master.

The settlement file opens as a lineup. Each collection contains one asset. Its meshes separate the footings, frame, upper work and finishing details so the game can assemble purchases on their original site. The `Pigment` corner colors drive a shared matte material. The doors face Blender −Y, which becomes +Z in the game.

To export mesh edits from the settlement lineup, save it and run this from the repository root. The exporter subtracts the display offsets while writing the GLB and restores the lineup afterwards.

```sh
blender --background art/alder-bend/settlement.blend \
  --python art/alder-bend/sculpt_settlement.py -- --export-edits
```

The bluff is straight in the riverbank master. Edit its bedding, fault blocks and turf there in metres. The game bends those meshes to the shoreline as it loads them. Save the master and export with this command.

```sh
blender --background art/alder-bend/riverbank.blend \
  --python art/alder-bend/sculpt_riverbank.py -- --export-edits
```

The default entry in `npm run dev` loads the game models. The [matched campaign captures](../../docs/evidence/camp-to-castle/round-18/README.md) show how the same models look under daylight and watch lighting.
