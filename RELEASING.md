# Releasing

Every release target this project can build, and how to cut one. The workflow is
`.github/workflows/release.yml`; the packaging scripts are `tools/pack-web.mjs` and
`tools/pack-desktop.mjs`; the artifact smoke tests that gate every upload are
`tools/smokeWeb.mjs`, `tools/smokeAndroid.mjs` and `tools/smokeDesktop.mjs`.

## Cutting a release

```sh
git tag v0.1.0
git push origin v0.1.0
```

That is the whole trigger: the `Release` workflow runs on any `v*` tag and nothing else. An
ordinary push to `main` still only deploys the web build to GitHub Pages (`deploy.yml`), because
the Android and desktop jobs are minutes long and produce hundreds of megabytes.

The tag first has to pass **verify** - `npm run verify`, i.e. the MWL compile, `tsc --noEmit`, the
i18n check, the simulation/item/Lua/mwg suites and the build, the same bar `CLAUDE.md` sets. A tag
that fails it produces no artifacts at all; the three packaging jobs `needs:` it. Re-running the
workflow for an existing tag replaces that release's assets rather than failing.

## What a release contains

| Asset | What it is |
| --- | --- |
| `spd-on-mwg-<tag>-standalone.html` | The whole game in one file: every script inlined and gzipped, unpacked in the browser at load. The artifact to hand someone, and the only one that works from an email attachment or a USB stick. |
| `spd-on-mwg-<tag>-standalone-brotli.html` | The same with brotli - smaller, narrower reach (see the note below). |
| `spd-on-mwg-<tag>-web-selfhost.zip` | The ordinary multi-file build (`index.html` + `game.js`) plus `.gz`/`.br` siblings of both, for a host that can negotiate `Content-Encoding`. GitHub Pages already compresses its own responses, so this is for self-hosting. |
| `spd-on-mwg-<tag>-debug.apk` | Android, debug-signed - sideloadable on a device or emulator. |
| `spd-on-mwg-<tag>-desktop.zip` | The Windows application: a self-contained .NET WebView2 host with the game in a `web` folder beside its executable. Unzip and run `MwgDesktopHost.exe`. |

All compression in the web artifacts is `mwg`'s own tooling (`single-file`, `compress-dist`); the
archives for self-hosting and desktop are made by the runner's native archiver. This repository
implements no archive format.

## Building each target locally

```sh
npm run build && npm run release:web        # web artifacts into release/
npm run build && npm run release:desktop    # desktop build into release/desktop/ (Windows, .NET 8 SDK)

npm run build                               # Android, in order:
npm run android:add                         # once - generates android/ (gitignored, see below)
npm run android:version -- --version v0.1.0 # stamps the tag into the APK's version
npm run android:sync                        # copies dist/ into the Android project
npm run android:apk                         # gradle assembleDebug
```

On Windows the last one is `cd android; .\gradlew.bat assembleDebug`. A local Android build needs
a JDK (21+, Capacitor 8) and an Android SDK with platform 36 (`ANDROID_HOME`/`ANDROID_SDK_ROOT` set); the
workflow's `android` job installs both. The desktop build needs the .NET 8 SDK and Windows.

The version step is not optional for a release: `cap add android` writes `versionCode 1` /
`versionName "1.0"` into the generated `app/build.gradle` and never revises them, so without it
every APK this project publishes claims to be 1.0 - and Android refuses to update an installed app
whose `versionCode` has not increased. `tools/stamp-android-version.mjs` derives both from the tag.

## Smoke-testing the artifacts

Every packaging job smoke-tests the artifact it is about to upload, and the gate is**mandatory**: each smoke runs *before* `actions/upload-artifact`, the release job `needs:` all
three packaging jobs, and a failing smoke fails its job - so a broken artifact never reaches the
release, not even as an asset on a partial one. `deploy.yml` gates the Pages upload the same way.

| Gate (where) | Command | What it proves |
| --- | --- | --- |
| web (release job) | `node tools/smokeWeb.mjs --release release --zip <selfhost zip> --version <tag>` | Both standalone pages' embedded payloads unpack with Node's zlib to **byte-identical copies of the self-host tree's files**, with the bootstrap `FORMAT` matching the artifact (`gzip`/`br`). The brotli page gets this browser-free proof instead of a boot: no engine accepts the `DecompressionStream('br')` string it passes (probed 2026-10-08: Chrome 155 rejects both `br` and `brotli`; Firefox 157 accepts only the non-standard `brotli`, which the page does not send - mwg's own note in `tools/single-file.mjs` agrees). The gzip standalone additionally **boots from `file://` in Chrome and plays** - the emailed-attachment case. The self-host tree **extracted from the very zip the release attaches** boots over HTTP, with `.gz`/`.br` sidecars verified byte-identical. |
| android (release job) | `node tools/smokeAndroid.mjs --apk <apk> --version <tag>`, then the same with `--boot` | Static: `aapt dump badging` (appId from `capacitor.config.json`, launcher activity, and `versionCode`/`versionName` checked against the tag through `deriveVersion` - the same derivation that stamped them), the embedded `assets/public/` web build, `apksigner verify`. Boot, on an emulator (`reactivecircus/android-emulator-runner`, KVM-enabled): install, launch, **play through the WebView's own DevTools socket** (a debug APK gets one because Capacitor defaults WebView debugging to `isDebug`), no crash in the launch log window, non-blank framebuffer, process still alive. |
| desktop (release job) | `node tools/smokeDesktop.mjs --zip <desktop zip>` | Structure (exe, self-contained .NET runtime, WebView2 assemblies, `web/`), then a **real boot of the exe** with the game probed over the WebView2 DevTools port (`WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port`, a documented WebView2 flag) and the host tree-killed afterwards. Windows-only by nature - the artifact is win-x64 and the job pins `windows-latest`. The host honours `MWG_DESKTOP_USER_DATA` for the smoke's throwaway WebView2 profile. |
| deploy (Pages) | `npm run browser:test` | The very page Pages will serve (`dist/index.html`, the standalone page) **boots over HTTP and plays** before the artifact is uploaded. |

All of them reuse the `openGame` + `smoke` choreography from `tools/browserTest.mjs` - title
screen to level 1, no console errors, non-blank pixels - so "the packaged artifact plays" means
the same thing everywhere, and every tool exits non-zero on any failed check. Locally:

```sh
npm run build && npm run release:web && npm run smoke:web -- --version v0.2.4   # no --zip: boots release/selfhost directly
npm run build && npm run release:desktop && npm run smoke:desktop              # Windows
npm run build && npm run android:apk && npm run smoke:android -- --boot        # needs a connected device/emulator
```

The Android boot checks need an SDK (`ANDROID_SDK_ROOT`/`ANDROID_HOME` or `--sdk`) for
`aapt`/`apksigner`, and a running device or emulator for `--boot`; the desktop boot needs Windows
and the WebView2 Evergreen Runtime. Missing prerequisites fail the affected checks loudly rather
than being skipped - a release gate that could not check must not report success.

## Notes and limits

- **Android is debug-signed.** `app-debug.apk` installs by sideloading, which is as far as a build
  without a keystore goes. Publishing to Play needs a keystore and a `signingConfigs` block in the
  generated project - since `android/` is regenerated (below), that means a patch step in the
  workflow applied after `cap add android`, with the keystore from repository secrets. Not
  implemented: there is no keystore in this project to verify it against.
- **`android/` is regenerated, not committed** (`.gitignore`). This project does not customise the
  Capacitor scaffold, so regenerating keeps ~50 generated files out of the repository. If the
  platform itself ever needs changing, that change becomes a tracked patch applied after
  `cap add android` - the same reasoning `mwg` itself used when it started tracking its own
  `android/`.
- **The desktop host is this repository's own** (`desktop/MwgDesktopHost`). `mwg` documents desktop
  and mobile packaging, but its published package ships none of that scaffolding, so a host had to
  be written here; the framework-side gap is recorded as P18 in `4MWG/IMPROVEMENT_PROPOSALS.md`
  (local notes, not committed). If a future `mwg` release ships a host or a template, this
  directory is what it replaces.
- **The desktop app needs the WebView2 Evergreen Runtime**, which ships with Windows 11 and current
  Windows 10; the .NET runtime itself is bundled, so nothing else has to be installed.
- **`standalone-brotli.html` has narrower reach**: `mwg` 0.11.0 records a real Chrome throwing for
  `DecompressionStream('br')`, which is why gzip is the default artifact and this one is extra.
- **iOS is not built.** Capacitor can generate the project (`npx cap add ios`), but building an
  installable IPA needs a macOS runner with Xcode and signing certificates/provisioning profiles -
  none of which exist here. The `android` job is the template if that changes.
- **`capacitor.config.json` carries an app ID** (`io.github.datamoc.mwgpixeldungeon`) and the app
  name. Both are identity, not build settings: they should be reviewed before anything is published
  to a store, and changing the app ID after a release makes it a different app to Android.
