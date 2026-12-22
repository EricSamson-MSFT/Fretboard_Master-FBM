# Fretboard Master

An offline Windows desktop app for exploring guitar and bass fretboards.

## Install on Windows x64

Download the **setup.exe** or **.msi** installer from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest). You only need one. The development tools below are not required to run the app.

## Using Fretboard Master

Choose a guitar or bass preset, or save a custom instrument with your own tuning. Select a position on the fretboard to see its pitch, string, fret, and MIDI number.

The neck is narrower at the nut and widens toward the higher frets. Its height follows the string count, with slightly wider spacing on bass presets. Single inlays at frets 3, 5, 7, and 9 and a double inlay at fret 12 remain visible when note names are hidden.

Choose **Settings → Language** in the header to switch between English (default), Français, Español, Deutsch, and Italiano. The change takes effect immediately and is saved locally. All translations work offline. Custom instrument names and note spelling stay unchanged.

**Settings → Handedness** defaults to **Right-handed**. Choose **Left-handed** to put the nut and open strings on the right, with fret numbers increasing to the left. The high string stays on top. This preference is saved locally for all instruments and does not change their tunings.

## App updates

The packaged desktop app checks GitHub for a newer stable version once at startup. The fretboard works offline and does not wait for the check. **Later** or Escape skips the update until next launch. **Install update** downloads the matching installer, verifies its signature and version, and restarts the app. No GitHub account is needed.

The original v0.1.0 installers predate the updater. Install v0.1.1 or later manually once, using the same installer type as before.

## Developing in VS Code

The app uses Rust, [Tauri 2](https://tauri.app), React, TypeScript, Vite, Zustand, and Tonal.js. See [Architecture](ARCHITECTURE.md) for the project structure.

### Prerequisites

1. Rust stable with the MSVC toolchain and Visual Studio Build Tools with the **Desktop development with C++** workload
2. Node.js 22.22.2+, 24.15.0+, or 26+ with npm
3. WebView2 (included with current Windows 10/11)

### Getting started

```powershell
npm ci
npm run dev
```

| Task | Command |
| --- | --- |
| Run the app | `npm run dev` |
| Build the frontend | `npm run build` |
| Build Windows installers | `npm run tauri build` (outputs to `target/release/bundle/`) |
| Run frontend tests | `npm test` |
| Run all tests | `cargo test --workspace` and `npm test` |
| Format and lint | `cargo fmt --all -- --check` and `cargo clippy --workspace --all-targets -- -D warnings` |
| Regenerate icons | `npm run icons` |

### Publishing an update (Windows x64 maintainers)

1. Set the same new stable `X.Y.Z` version in `package.json` and its lockfile, the Cargo workspace and its lockfile, and `src-tauri/tauri.conf.json`.
2. Run `npm run release:windows` on the signing machine. It uses the Tauri key pair `%USERPROFILE%\.tauri\fbm-updater.key` and `fbm-updater.key.pub`. Keep a secure backup outside the checkout. Never publish the private key or replace it for an ordinary release.
3. Attach **both installers and `latest.json`** from `target/release/fbm-vX.Y.Z/` to a draft GitHub release tagged `vX.Y.Z`. Keep the filenames unchanged and publish it as the latest stable release after all three uploads finish. The manifest embeds both installer signatures.

`npm run tauri build` alone is for local installer builds, not publishing updates. Tauri updater signatures do not replace Windows Authenticode signing.

## Project layout

```text
crates/fbm-core/     Pure Rust workspace crate
src-tauri/           Tauri application commands and window configuration
ui/
  src/
    components/      SVG and configuration UI components
    domain/          Pitch, instrument, and persistence modules
    state/           Zustand application store
    test/            Vitest and React Testing Library setup
```
