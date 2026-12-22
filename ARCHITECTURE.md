# Fretboard Master Architecture

## Frontend

- `ui/src/domain` contains framework-independent models, pitch calculations, instrument presets, validation, and JSON persistence.
- `ui/src/components` contains React rendering components, including the SVG fretboard and instrument editor.
- `ui/src/state/appStore.ts` owns active UI state and persists it with Zustand.
- `ui/src/i18n.ts` defines the supported languages and bundled, typed translations. The store saves the language code, not translated labels. Preset names are looked up by ID at render time; user-entered names and pitch data are never translated.
- `ui/src/styles.css` contains the responsive desktop layout and theme system.

The frontend is built with Vite and React. Tauri serves the production build or the Vite development server.

## Core boundaries

- **Pitch**: Tonal.js provides note parsing and MIDI conversion. Application-specific pitch types preserve letter, accidental, octave, MIDI, and pitch class.
- **Scales**: `ui/src/domain/scales.ts` defines the catalog, parent keys and relative rotations. Tonal supplies scale formulas, transposition and diatonic interval identities. The whole-tone formula uses a dominant seventh, and the chromatic formula distinguishes sharp and flat contexts. Minor signatures use natural minor even when the sixth or seventh is raised.
- **Chords**: `ui/src/domain/chords.ts` builds `ChordDefinition` from a Tonal formula or by stacking thirds from the current seven-note mode. Chord degrees are numbered 1, 3, 5 and 7 relative to the harmonic root. `ChordVoicing` orders the visible tones above the chosen bass in close position, starting near the instrument's lowest pitch. The arpeggio closes at the octave. Exact-MIDI position lookup is separate from both voicing and future physical fingering.
- **Projection**: A position keeps its original sounding pitch. `describePitch` matches its chroma to a scale degree and `spellPitch` derives the written octave, including crossings such as B#3/C4. The SVG and position inspector share this mapping. Filters act on ordinal scale degrees, not interval numbers: a pentatonic fourth degree can be a perfect fifth.
- **Scale preferences**: The global `degreeDisplay` preference selects intervals (default) or notes for both degree filters and fretboard labels. `markersOnly` independently hides the fretboard labels. Zustand stores these choices alongside the parent, family, mode index, visibility and hidden degrees. `App` derives the scale without storing computed notes or translated names. Changing the parent or family resets the mode index to zero. A change of mode index or family resets filters.
- **Player level**: `ui/src/domain/playerLevels.ts` defines the available families, relative modes and chord qualities. The store keeps scale and chord preferences per level while the active instrument, tuning and view remain global. A fresh store starts in Beginner; persisted profiles without a level retain Advanced. The diagram library checks the active musical view against the same level rules before loading. Hidden background settings are adapted to the current level without mutating the saved diagram.
- **Instrument geometry**: Tunings are stored low to high. The diagram renders the player's view (highest string at the top) without changing string indices or sorting custom tunings by pitch. Handedness is a global view preference: it mirrors horizontal coordinates and keyboard traversal, never the instrument data or text glyphs.
- **Instrument type and tuning**: `isPreset` distinguishes built-in instruments from user instruments. `kind` identifies guitar, bass, or Other (`custom`, including older saves). Type and string count determine tuning defaults. Applying a preset to a user instrument replaces only the active strings, not the saved definition. Diagrams can store a `tuningPresetId` so the correct tuning is applied before reconstructing the selected pitch.
- **Persistence**: Zustand persists active preferences, custom instruments and named `FretboardDiagram` snapshots in local storage. Snapshots reference instruments by ID and store musical settings and string/fret coordinates, not screen coordinates or translated labels. Loading recomputes the selected pitch and preserves global user preferences. Confirmed custom instrument deletion removes its diagrams by instrument ID and selects a fallback preset in one store update, rolling back if persistence fails.
- **Scale fingerings**: `ui/src/domain/fingerings.ts` generates ordered physical positions with a degree, index-finger fret and fretting finger. One-octave paths minimize total hand movement, breaking ties by fewer same-finger slides. They cross adjacent strings with at most two frets of movement per step. Bass 1-2-4 uses a three-fret hand span. Three-notes-per-string paths require a complete run across every string. CAGED transposes five per-string windows around the parent major chord. All use the actual open MIDI pitches and neck limits.
- **Fingering preferences**: A level's scale preferences and diagrams store only the optional system, pattern index and finger-label toggle. Omission means full neck, including older diagrams. The store checks compatibility when the scale or instrument changes. The SVG and stepper filter the same positions by degree after generation. The stored selection remains a physical position, not a finger assignment.
- **Future theory**: Advanced voicings, progression optimization and coaching can extend `domain` without depending on React or Tauri.

## Native layer

`src-tauri` hosts the desktop app and Tauri's updater plugin. Production desktop builds check GitHub's `releases/latest/download/latest.json` on startup. Browser previews and development builds skip the check. The Rust comparator requires a newer stable version, ignoring build metadata. The main window can check for updates, close the update resource, and request a verified download and installation.

`UpdatePrompt` defers the prompt while the instrument editor or About dialog is open. Only explicit consent calls `downloadAndInstall` on the checked update. The native plugin uses the pinned public key and requires the signed version to match the manifest. `scripts/build-release.mjs` stages separate `windows-x86_64-nsis` and `windows-x86_64-msi` entries so the installer type is preserved.

## Windows signing

The optional [SignPath workflow](.github/workflows/signpath.yml) separates Windows publisher identity from Tauri update integrity. Tauri patches a different bundle-type marker into each app variant before its signing hook. The first pass collects those two executables and the NSIS uninstaller. The second pass embeds their verified, timestamped SignPath outputs before requesting signatures on the two installers. Third-party packaging tools and plugins are not submitted. Only the local maintainer signs the resulting installer bytes for the updater; neither the private updater key nor GitHub release write access is needed in CI.
