# Build tools

These run on the developer's machine only. Nothing here ships: the game is static files
that need no server, no runtime and no install.

- `manifest.mjs` — which assets are packaged, and how they are grouped into files.
- `collect-assets.mjs` — reads the assets from the Java modules and writes one
  `dist/assets/<group>.js` per group. Each is a plain script that merges its entries into
  `window.__SPD_ASSETS__`, a map of asset path to `data:` URI. It exports the group names
  so the page can list them.
- `emit.mjs` — runs the collection, then turns vite's `index.html` into
  `dist/shattered-pixel-dungeon.html`: it inserts the asset script tags and rewrites the
  entry tag from a module to a classic script.

The reasoning behind `data:` URIs in scripts rather than plain asset files is in the main
README, under "Why the assets are .js files".
