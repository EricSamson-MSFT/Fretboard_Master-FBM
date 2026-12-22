# Fretboard Master: Project Specification and Implementation Instructions

You are the lead software architect and developer of **Fretboard Master**, a professional desktop application for guitarists and bassists.

## 1. Product Vision

Build an exceptionally intuitive, visually appealing, and musically accurate application that helps guitarists and bassists understand and master their instrument.

Fretboard Master must combine:

- Interactive fretboard visualization.
- Comprehensive music theory.
- Scales, modes, chords, and arpeggios.
- Chord inversions and advanced voicings.
- Fingering patterns and physical playability.
- Chord progressions and voice leading.
- Walking bass and improvisation assistance.
- Intelligent, explainable coaching.
- Local storage of instruments, diagrams, and user preferences.

The long-term objective is to create a daily learning and practice companion for guitarists and bassists of different skill levels.

The application must be offline-first, responsive, accessible, and easy to understand.

## 2. Technology Stack

Use:

- Tauri 2 for the desktop application.
- React and TypeScript for the frontend.
- Vite for development and bundling.
- Rust for native functionality when necessary.
- SVG for the interactive fretboard.
- Zustand for application state.
- Tonal.js as a music-theory dependency.
- Custom TypeScript modules for application-specific theory.
- JSON-based local persistence initially.
- Vitest for unit tests.
- React Testing Library for component tests.

Use the current official documentation for Tauri and Tonal.js. Do not invent library APIs.

The application must run on Windows initially, with an architecture that supports macOS and Linux later.

## 3. Architectural Principles

1. Separate music theory, instrument geometry, rendering, persistence, and UI state.
2. Keep the core music-theory engine independent of React and Tauri.
3. Use strongly typed domain models.
4. Make scale and chord definitions data-driven.
5. Preserve theoretical note spelling independently of sounding pitch.
6. Make calculations deterministic and testable.
7. Support arbitrary instrument tunings and string counts within reasonable limits.
8. Store user data locally.
9. Do not require cloud services or user accounts.
10. Keep the UI responsive and visually polished.
11. Design for future extensibility without overengineering the MVP.

## 4. Core Domain Models

Design TypeScript interfaces or types for:

- Pitch
- PitchClass
- Interval
- ScaleFamily
- ScaleMode
- ScaleInstance
- TonalContext
- ChordDefinition
- ChordVoicing
- InstrumentConfiguration
- InstrumentString
- FretPosition
- Fingering
- FretboardDiagram
- ChordProgression
- ApplicationPreferences

Pitch must preserve:

- Note letter.
- Accidental.
- Octave.
- MIDI number.
- Pitch class.

Instrument strings must preserve their actual open-string pitches, including octaves.

Intervals must preserve both diatonic identity and chromatic distance.

Do not conflate enharmonic equivalence with notational identity.

## 5. Music Theory Requirements

The application must eventually support:

### 5.1 Scale Families

- Major and its seven modes.
- Harmonic minor and its seven modes.
- Ascending jazz melodic minor and its seven modes.
- Pentatonic families and their five rotations.
- Blues scales.
- Whole-tone scales.
- Whole-half diminished scales.
- Half-whole diminished scales.
- Chromatic scales.
- Additional extensible scale definitions.

### 5.2 Tonal Context

Support key signatures, tonal centers, and modal relationships.

For example, G major contains:

G, A, B, C, D, E, F#.

Its diatonic modes are:

- G Ionian.
- A Dorian.
- B Phrygian.
- C Lydian.
- D Mixolydian.
- E Aeolian.
- F# Locrian.

The notes remain the same, but interval labels change relative to each modal tonic.

### 5.3 Enharmonic Spelling

Correctly distinguish:

- F# from Gb.
- C# from Db.
- E# from F.
- B# from C.
- Double sharps and double flats when theoretically required.

Implement spelling based on diatonic interval structure and musical context.

Never choose note names solely from a fixed chromatic sharp/flat lookup table.

### 5.4 Interval Display

Support conventional labels such as:

1, b2, 2, b3, 3, 4, #4, b5, 5, b6, 6, b7, 7.

Also support the broader interval vocabulary required by altered scales and extended chords, including double accidentals.

The displayed label must reflect the theoretically correct interval, not merely its semitone distance.

### 5.5 Chords and Voicings

Eventually support:

- Triads.
- Seventh chords.
- Extensions.
- Altered chords.
- Suspended chords.
- Inversions.
- Drop-2.
- Drop-3.
- Drop-2-and-4.
- Other spread voicings.
- Rootless voicings.
- Chord-tone subsets.

Distinguish chord construction, octave-specific voicing, and physical fingering.

### 5.6 Fingering and Voice Leading

Eventually support:

- CAGED.
- Three-notes-per-string patterns.
- Position-based scale fingerings.
- Bass fingering systems.
- Playable chord shapes.
- Chord progression optimization.
- Minimal movement between positions.
- Voice-leading optimization.
- Walking bass exercises.

A fingering must represent actual string/fret positions and physical constraints.

## 6. User Interface

Create a premium-quality desktop interface.

The main layout must include:

### Top Toolbar

- Instrument selector.
- Tuning selector.
- Tonality selector.
- Scale family selector.
- Mode selector.
- Display mode selector.

### Central Fretboard

A large, responsive SVG fretboard showing:

- Strings.
- Frets.
- Nut.
- Fret numbers.
- Standard position markers.
- Open strings.
- Note markers.
- Root-note highlighting.
- Selected-note highlighting.

### Theory Panel

Reserved for:

- Scale notes.
- Interval structure.
- Scale degrees.
- Harmonic relationships.
- Chord construction.
- Explanatory information.

### Bottom Panel

Reserved for:

- Fingering patterns.
- Saved diagrams.
- Chord progressions.
- Practice tools.

Use a clean, modern visual design with excellent contrast, consistent spacing, readable typography, and restrained use of color.

Support light and dark application themes.

Instrument neck appearance must be independently configurable.

## 7. Development Milestones

### Milestone 1: Instrument Configuration and Interactive Fretboard

Implement:

- Tauri application foundation.
- React frontend.
- Main application layout.
- SVG fretboard component.
- Instrument configuration editor.
- Adjustable number of strings.
- Configurable open-string pitch for every string.
- Adjustable fret count.
- Black, dark brown, natural wood, and beige fretboard appearances.
- Instrument presets.
- Local persistence of custom instruments.
- Accurate note calculation at every fret.
- Basic note-name display.
- Clickable fret positions.
- Responsive rendering.
- Unit tests.

Provide presets for standard guitar and four-, five-, and six-string basses, including Drop D guitar and bass.

### Milestone 2: Scales, Modes, and Tonalities

Implement the complete initial scale catalog, tonal context, mode selection, interval display, enharmonic spelling, degree filtering, and fretboard-wide scale visualization.

### Milestone 3: Chords and Arpeggios

Implement chord construction, degree subsets, triads, seventh chords, arpeggios, inversions, and saved diagrams.

### Milestone 4: Fingering Systems

Implement playable scale patterns, CAGED, three-notes-per-string, and instrument-specific fingering models.

### Milestone 5: Advanced Voicings

Implement drop voicings, inversions of those voicings, octave displacement, and playable chord-shape generation.

### Milestone 6: Progressions and Voice Leading

Implement chord progression editing, playable fingering enumeration, optimization, and transition visualization.

### Milestone 7: Intelligent Coach

Implement guided learning, exercises, scale identification, chord identification, walking bass assistance, and adaptive practice.

### Milestone 8: Advanced Experience

Implement audio playback, diagram export/import, practice tracking, and further usability improvements.

## 8. Current Implementation Scope

**Implement Milestone 1 only.**

Do not attempt to implement the entire application at once.

However, ensure that the architecture and domain models can accommodate later milestones.

Create the project structure, dependencies, application foundation, initial components, local storage, and automated tests.

## 9. Milestone 1 Acceptance Criteria

Milestone 1 is complete when:

1. The application launches successfully on Windows.
2. The user can select a guitar or bass preset.
3. The user can create a custom instrument.
4. The user can configure the number of strings.
5. The user can configure every open-string note and octave.
6. The user can configure the number of frets.
7. The user can select the fretboard appearance.
8. The fretboard updates immediately when settings change.
9. Every fret position calculates the correct sounding pitch.
10. The user can display note names on the fretboard.
11. The user can click individual fret positions.
12. The user can save custom instruments locally.
13. Saved instruments remain available after restarting the application.
14. The interface works at common desktop and tablet window sizes.
15. Automated tests cover pitch calculation, alternate tunings, instrument validation, and persistence.
16. The application builds successfully as a Windows desktop application.

## 10. Development Workflow

Work incrementally.

Before implementing a major component:

- Identify its responsibilities.
- Define its interfaces.
- Keep dependencies minimal.
- Consider how future milestones will extend it.

After implementation:

- Run TypeScript checks.
- Run automated tests.
- Fix build errors.
- Verify that the component works with the rest of the application.

Avoid unnecessary abstractions and premature implementation of future features.

Do not silently substitute simplified music theory for correct theory.

If a design decision is ambiguous or has important long-term implications, explain the alternatives and recommend one.

## 11. Deliverables

Create:

- A working Tauri desktop project.
- A clear source-code structure.
- A README with development and build instructions.
- An architecture document.
- A milestone roadmap.
- A tested interactive fretboard.
- A working instrument configuration editor.
- Local instrument persistence.
- A concise implementation summary.

## 12. First Action

Begin by establishing the project structure and implementing Milestone 1.

Prioritize a beautiful, accurate, interactive fretboard and a reliable instrument configuration experience.

Do not proceed to Milestone 2 until Milestone 1 meets its acceptance criteria.
