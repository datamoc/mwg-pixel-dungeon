# Getting Started: Browser

The `browser` module compiles the game to JavaScript with
[gdx-teavm](https://github.com/xpenatan/gdx-teavm), so it runs in a WebGL canvas.

## Requirements

- JDK 17 (TeaVM's compiler needs it; the other modules still target Java 8)
- Roughly 6 GB of free RAM for the TeaVM compile, which runs in its own process

## Building and running

```
gradlew :browser:gdx_teavm_web_js_build   # writes browser/build/dist/js/webapp
gradlew :browser:gdx_teavm_web_js_run     # the same, then serves it over http
```

The output directory is a plain static site — any web server can host it. Opening
`index.html` from the filesystem does not work, the game fetches its assets over http.

First load pulls about 23 MB of assets plus a ~30 MB `app.js`, and takes a while;
afterwards the assets are cached in IndexedDB.

## How the module fits together

- `BrowserLauncher` is the entry point; it sets the version, points `FileUtils` at
  browser-local storage, and starts a `WebApplication`.
- `BrowserPlatformSupport` is the platform hook. It matches the desktop one except that
  character classification is done by codepoint, as TeaVM's regex engine has no unicode
  block classes.
- `src/main/webapp/index.html` replaces the page gdx-teavm generates. It is needed
  because freetype ships as an emscripten module that has to publish its `Module` global
  before the game starts, and because the backend only sizes the canvas on window resize
  events, so the starting size has to come from the page.
- Assets are staged into `browser/build/assets` by the `stageAssets` task: everything
  from `core`, plus `droid_sans.ttf` which lives with the desktop build.
- Saves and settings go to browser storage under the `shatteredpixeldungeon/` prefix.

## Differences from the other platforms

- Updates and news are stubbed out (the debug service implementations).
- `NoosaScript` stages vertex data through a VBO here, because WebGL has no
  client-side vertex arrays. The other platforms keep the direct path.

## Known gaps

- The hero splash art on the hero select screen draws as a flat grey block. Those five
  files are the game's only JPEGs and every PNG loads fine, so the likely cause is that
  gdx-teavm's gdx2d wasm build has no JPEG decoder. Not confirmed.
- Only the welcome and hero select screens have been exercised so far. Playing a run,
  saving, and reloading are untested.
