# Fretboard Master

An offline Windows desktop app for exploring guitar and bass fretboards.

## Install on Windows x64

Download the **setup.exe** or **.msi** installer from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest). You only need one. The development tools below are not required to run the app.

## Using Fretboard Master

Choose a guitar or bass preset, or save a custom instrument with your own tuning. Select a position on the fretboard to see its pitch, string, fret, and MIDI number.

The neck is narrower at the nut and widens toward the higher frets. Its height follows the string count, with slightly wider spacing on bass presets. Single inlays at frets 3, 5, 7, and 9 and a double inlay at fret 12 remain visible when note names are hidden.

Choose **Settings → Language** in the header to switch between English (default), Français, Español, Deutsch, and Italiano. The change takes effect immediately and is saved locally. All translations work offline. Custom instrument names and note spelling stay unchanged.

**Settings → Handedness** defaults to **Right-handed**. Choose **Left-handed** to put the nut and open strings on the right, with fret numbers increasing to the left. The high string stays on top. This preference is saved locally for all instruments and does not change their tunings.

Select **About** next to the app name to see the version, author (Erix), [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) information, and disclaimer.

### Scales and relative modes

**Show scale** starts with C major. Turn it off to return to the full fretboard with optional note names. The **Tuning** control switches between Standard and Drop D for guitar and four-string bass. Other presets and custom instruments use their saved tuning.

1. Choose **Tonality** and **Scale family** to set the parent scale. For example, select G and Major.
2. Choose **Mode → A Dorian**. The parent notes stay the same, but the gold root moves to A. The notes are now A B C D E F# G, with intervals 1 2 b3 4 5 6 b7. To play D Dorian, choose C major as the parent.
3. **Settings → Scale degrees** switches both the degree checkboxes and fretboard between **Intervals** (default) and **Notes**. This choice applies across instruments and scales. **Markers only** hides the fretboard labels without changing the checkboxes or your preferred notation.
4. Uncheck a degree to hide it across all strings and octaves, or use **Clear** and select just the degrees you want. **Show all** restores the whole scale.
5. Select an open string (fret 0) or any fret to inspect the sounding pitch, MIDI number, and scale membership. The tuning labels show the physical open strings; the markers use the scale's spelling.

The catalog includes all seven modes of major, harmonic minor and ascending jazz melodic minor; all five rotations of major and minor pentatonic; major and minor blues; whole tone; both diminished patterns; and chromatic. Scales without additional modes have a fixed mode selector. The key signature belongs to the parent key, so raised minor degrees are not added to the signature. Symmetric and chromatic scales have no assigned key signature.

Scale settings are saved locally. Changing the tonality or scale family starts on the first mode (Ionian for major). All degrees are restored when the mode or family changes. Switching instruments keeps your mode and degree filter.

### Chords and arpeggios

Choose **View → Chords & arpeggios**. There are two ways to build a chord:

- **Root and quality**: choose the root and one of four triads or eight seventh chords.
- **Current scale**: choose a seven-note family and mode in **Scales** first. Then choose a scale degree and either a triad or a seventh chord. FBM stacks thirds using the full mode, even if you hid some notes in the scale view. For example, degree II of C Ionian gives Dm or Dm7.

**Inversion** changes the bass without changing the root. For example, Cmaj7/E has E in the bass. Gold marks the root, and teal marks the inversion's bass pitch class. Uncheck chord tones to study a subset. If you hide the bass, the first remaining tone becomes the bass. At least one tone must remain.

**Arpeggio** shows the voicing ascending or descending through one octave. Select a pitch to locate all occurrences of that exact pitch on the neck. The inspector selects a lowest-fret match. Unavailable pitches are disabled. This is a visual exercise, not audio playback or a suggested fingering.

### Saved diagrams

Enter a unique **Diagram name** and select **Save diagram**. Choose a saved diagram and **Load** to restore the instrument, neck finish, view, filters, inversion, arpeggio direction and selected position. Language, theme, handedness and degree notation remain your current settings. Diagrams stay on this device. **Delete** requires confirmation.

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
