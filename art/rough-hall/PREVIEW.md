# Rough hall in Bramblewick

[Close comparison](comparison-close.webp) · [Settlement comparison](comparison-settlement.webp)

Buy the rough hall on the original tent plot in either preview. Click the large tan tent, then confirm the two-gold upgrade. The Blender hall uses that plot's existing doorway, footprint, and purchase rules. Use `=` to zoom and the arrow keys to orbit.

- [Procedural hall](http://127.0.0.1:5197/?rough-hall=baseline)
- [Blender hall](http://127.0.0.1:5197/?rough-hall=blender)

## Restart the preview

From the Bell & Bailey repository root, build the comparison in a temporary directory. The patch targets revision `86bbc5c`.

```sh
parapet_repo="$PWD"
comparison_root="$(mktemp -d)"
git archive 86bbc5c src docs/parapet-tech-tree.json index.html package.json package-lock.json tsconfig.json |
  tar -xf - -C "$comparison_root"
cd "$comparison_root"
git apply "$parapet_repo/art/rough-hall/preview.patch"
mkdir -p public
cp "$parapet_repo/art/rough-hall/rough-hall.glb" public/
npm ci
npm run build
npm exec vite -- preview --host 127.0.0.1 --port 5197 --strictPort
```

The captures use the same 1280 × 720 game viewport, daylight, and camera in both versions. The close comparison crops the game view after centering the camera on the hall.
