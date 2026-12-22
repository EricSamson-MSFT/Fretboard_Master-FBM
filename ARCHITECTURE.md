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
- **Instrument geometry**: Tunings are stored low to high. The diagram renders the player's view (highest string at the top) without changing string indices or sorting custom tunings by pitch.
- **Persistence**: Custom instruments are stored as validated JSON in browser local storage. The Zustand store persists active preferences and custom instruments.
- **Future theory**: Scale, mode, interval, voicing, progression, and coaching modules can extend `domain` without depending on React or Tauri.

## Native layer

`src-tauri` remains the small Tauri application shell. Rust native commands can be added for future file import/export or OS integration, while Milestone 1 uses no native commands beyond reading the app version.
