# stickman-shorts

3D stickman animated story shorts — flat 2D cartoon characters inside a
colourful 3D world, rendered with three.js inside Remotion. Videos render on
GitHub Actions (public repo = free unlimited minutes), not on a local machine.

## Videos

- **BridgeShort** — the proven template: "The Bridge That Fell for a Song"
  (1831 Broughton bridge, 67 s, 2025 frames). Kept as the look reference.
- **Khufu** — in progress: "The Pharaoh Who Built the Biggest Pyramid"
  (Great Pyramid of Giza, ~2560 BC). Script: `../khufu/SCRIPT.md`.

## Render on GitHub Actions

Actions tab → "Render video" → Run workflow → pick a composition
(`BridgeShort`, later `KhufuShort`), an output name and a scale
(`1.3333` = 1440x2560 final, `0.5` = 540x960 smoke test).
The finished MP4 is uploaded as an artifact (download it within 7 days;
artifact storage is 500 MB, so don't hoard finished videos there).

## Render locally

```sh
npm install
npx remotion browser install chrome
npx remotion render src/index.ts BridgeShort out/video.mp4 --codec h264 --crf 16 --scale 1.3333
```

## Quality bar (standing rule)

- Fully living worlds: dense assets, no missing walls, props or background life.
- Characters always grounded: feet on the ground, no floating, no clipping
  through chairs, beds, walls or other characters.
- Every still is look-checked (presence + absence) before a full render.

## Assets

- World/character code: MIT-licensed engine template (see `LICENSE` in the
  engine repo). Our stories, scripts and voices are our own.
- 3D props: Kenney CC0 kits (https://kenney.nl) — public domain, no
  attribution required. `public/bridge/kenney/*.glb` are Kenney Nature Kit
  models. If a prop file is missing, the loader skips it silently — do NOT
  ship a video with missing props; source the file first.
