# web-ts (archived)

**Abandoned.** This was a from-scratch TypeScript + WebGL2 engine rewrite, and it in turn
replaced an earlier abandoned attempt (`browser/`, a TeaVM Java-to-browser port). Once the
engine layer was working, porting the rest of `core` (~166k lines of Java) by hand at this
level turned out to be too large - the project moved to `web-mwg/` instead, which builds
the game on top of the existing `mwg` framework rather than reimplementing the engine from
scratch. `web-mwg/` is the actively maintained port; nothing here should be built on
further. Moved into `archive/` so it stops looking like current work.

A TypeScript + WebGL2 rewrite of Shattered Pixel Dungeon, replacing the `browser/` TeaVM
module.

The output is a small folder you open from disk: no server, no install, no runtime.
Double-click `dist/shattered-pixel-dungeon.html`.

```
dist/
  shattered-pixel-dungeon.html   1 KB   the page
  game.js                       33 KB   the engine and the game
  assets/sprites.js            134 KB
  assets/interfaces.js          77 KB
  assets/environment.js        201 KB
  assets/splashes.js          1290 KB
  assets/fonts.js             4139 KB
  assets/sounds.js             567 KB
  assets/messages.js          1290 KB
```

## Building

Node is a developer tool here, the same way `gradlew` is. Nothing from it ships.

```
npm install
npm run build      # writes dist/shattered-pixel-dungeon.html
npm run check      # typecheck only
npm run dev        # vite dev server, for iterating without rebuilding assets
```

## Why the assets are .js files

Opening a page from `file://` takes three capabilities away:

- **ES modules are blocked** by CORS, so the bundle is emitted as a classic IIFE and the
  page loads it with a plain `<script src>`. Vite always writes `type="module" crossorigin`
  on its entry tag, so `tools/emit.mjs` rewrites that tag.
- **`fetch()` is blocked**, so nothing can be loaded on demand and no directory can be
  listed. The page names every asset script statically.
- **An `<img>` loaded from a sibling file is cross-origin.** Chrome gives each `file://`
  document an opaque origin, so uploading such an image into a WebGL texture throws a
  `SecurityError`. Loose `.png` files next to the page would work in Firefox and fail in
  Chrome.

That last point is why assets are `data:` URIs carried inside `.js` files rather than
plain image files: a `<script src>` is not subject to those rules. They are split by
category so nothing is one huge blob and a rebuild only rewrites what changed. Edit
`tools/manifest.mjs` to change the grouping or to add music.

Assets are read straight out of the Java modules (`core/src/main/assets` and the desktop
module's fallback font), so the repo keeps one copy of every sprite. Music is left out by
default: it is 8 MB of the 21 MB total and the game runs without it.

## Layout

```
src/watabou/          the engine, mirroring the Java package layout
  utils/              geometry, RNG, signals
  glwrap/             thin WebGL wrappers: matrices, quads, buffers, textures, programs
  glscripts/          shader programs kept as one instance per subclass
  gltextures/         the texture cache
  noosa/              the scene graph: Gizmo, Group, Visual, Image, MovieClip, Camera, Scene, Game
  assets/             asset lookup, over data: URIs or the dev server
src/demo/             a scene that exercises the engine against the real game assets
```

## What is faithful, and what had to change

The port follows the Java source closely, including its odd corners (null holes in
`Group.members`, the hand-built camera projection, the cached-last-value check in
`Visual.draw`). Four things could not carry over as-is:

- **Loading is asynchronous.** `TextureCache.get()` in Java reads off disk on the spot. A
  browser cannot decode an image synchronously, so scenes declare a static `preload` list
  and the engine loads it before `create()` runs. A `get()` for something unloaded throws
  rather than silently drawing nothing.
- **No client-side vertex arrays.** WebGL requires a GPU buffer for every draw, so
  `NoosaScript` always goes through a `Vertexbuffer`; the desktop build can point straight
  at a Java array.
- **No `GL_ALPHA` textures and no swizzling in WebGL2.** Single-channel masks are expanded
  to white-with-alpha RGBA on upload instead.
- **`Gizmo.remove()` is `Gizmo.removeSelf()`.** Java overloads it against
  `Group.remove(Gizmo)`; TypeScript cannot. This is the one rename to watch for when
  porting `core`.

`JavaRandom` is a bit-exact reimplementation of `java.util.Random`, verified against a
JDK 17 run across five seeds (`nextInt(n)` on both the general and power-of-two paths,
`nextFloat`, and `nextLong` including negatives). Dungeon generation is seeded, so
anything less would make seeds diverge from the other platforms.

## State

The engine layer is ported and rendering the game's real assets. None of `core` (the game
itself: ~166k lines of rules, items, levels, UI) is ported yet.
