---
"mig-auto-number-headings": true
"Date": "2026-12-31"
---

# Fretboard Master: Audio engine and musical playback

**M8-A status, 31 December 2026.** FBM v0.5.8 adds offline sound and rhythm tools (A1–A5) to the visual player introduced in v0.5.5. This specification complements [DESIGN.md](./DESIGN.md), the [milestone roadmap](./MILESTONE-ROADMAP.md) and the [musical examples](./MORE_FRETBOARD_KNOWLEDGE.md).

## 1\.<!-- MIG:HEADING-NUMBER --> Why bring audio forward?

Early users in the bass community like the player and expect to hear the notes when they press **Play**. The transport, tempo, loops and animated fretboard already suggest an audible exercise.

**Target experience:** install FBM, select a bass, choose G Ionian and a fingering, and press **Play**. Hear a convincing bass in time with the highlighted notes. No internet, downloads, account, MIDI device, external synthesizer, DAW or additional software should be required. Silent visual practice must remain available.

Bring the **audio portion of M8** forward while the musical requirements for M6 are refined. This is not a proposal to implement all of M8 before M6.

| Order | Scope |
| --- | --- |
| M8-A, brought forward | Audible practice, synchronization, interactive auditions, metronome and rhythm tools. |
| M6 | Progressions and voice leading. Reuse playback to compare voicings and transitions. Section 7.1 of the musical knowledge document remains here. |
| M7 | Intelligent coaching, walking bass and adaptive practice. |
| M8-B, later | Musical expression (M8-B1), optional MIDI integration (M8-B2), diagram import/export, practice tracking and usability work. |

## 2\.<!-- MIG:HEADING-NUMBER --> Rendering decision

**Use a MIDI-compatible musical event model internally and Web Audio with bundled, freely redistributable samples for the first sound engine.** MIDI describes what to play; it does not contain the sound. The [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) supplies sound generation, recorded-sample playback, scheduling, mixing and effects, but no standard bank of recorded bass, guitar or piano sounds.

| Approach | Advantages | Limitations and decision |
| --- | --- | --- |
| Web Audio synthesis | Offline, small, precise timing, no recordings required. | Basic oscillators sound artificial. Plucked-string models such as Karplus–Strong need further work for realism and articulation. Use synthesis for the metronome and reference tones. |
| Web Audio with samples | Real recordings, consistent source material on both platforms, no user setup, potential for string-specific timbre. | Adds download size, decoding, memory use and sample mapping. **Preferred first instrument renderer.** |
| Embedded SoundFont synthesizer | Offline with a bundled bank, polyphony, many instruments and potential accompaniment. | Extra integration, variable bank quality and size, separate engine and bank licensing. General MIDI patches seldom distinguish physical strings. Revisit if broader instrument coverage warrants it. |
| External MIDI output | Integrates with DAWs, hardware and virtual instruments; little bundled sound data. | Requires a configured sound source. Latency and quality depend on that setup. Optional later output, never required for normal playback. |

FluidSynth, RustySynth, OxiSynth and TinySoundFont are candidates for a future comparison, not selected dependencies. Do not rely on [Web MIDI](https://developer.mozilla.org/en-US/docs/Web/API/Web_MIDI_API) alone for cross-platform output: Safari lacks support. Evaluate a native Rust MIDI backend if this feature is pursued.

## 3\.<!-- MIG:HEADING-NUMBER --> Zero-cost licensing and sound sources

**No paid licences, subscriptions or royalties.** FBM is free. A recording that is free to download or use in a song is not necessarily free to redistribute as a sample inside an application. Check redistribution and modification rights for the exact assets, including the public repository, installers and update archives.

- Prefer **CC0 or public-domain** recordings. Record the source, author, version, applicable terms and modifications. Credit contributors in About or third-party notices even when optional.
- Consider CC BY or other permissive terms only after checking and meeting the specific attribution and notice requirements. Keep asset terms distinct from FBM's Apache 2.0 code licence.
- Avoid non-commercial restrictions, unclear terms and sample packs that prohibit redistribution. A “royalty-free” label alone is not enough. Check libraries, sound banks and recordings separately.

### 3.1\.<!-- MIG:HEADING-NUMBER --> Verified bass candidates

[FreePats Clean Electric Bass — Bass Guitar YR](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-bass.html), version 2019-09-30, contains recordings of a Yamaha RBX by Andrea Biasior. FreePats identifies this set as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which permits copying, modification and redistribution without fees. This does not establish the licence of every FreePats instrument.

| Variation | SFZ + WAV | SFZ + FLAC | SF2 SoundFont |
| --- | ---: | ---: | ---: |
| [Fingerstyle](https://github.com/freepats/electric-bass-YR/releases/download/2019-09-30/FingerBassYR-SFZ+WAV-20190930.7z) | 5.1 MiB | 3.1 MiB | 2.5 MiB |
| [Picked](https://github.com/freepats/electric-bass-YR/releases/download/2019-09-30/PickedBassYR-SFZ+WAV-20190930.7z) | 4.5 MiB | 2.7 MiB | 2.2 MiB |

These are published archive sizes, not installed sizes or decoded memory usage. The prototype uses WAV recordings and the SFZ mapping to identify sample pitches and ranges. Web Audio does not automatically interpret SFZ or SF2.

### 3.2\.<!-- MIG:HEADING-NUMBER --> Sound selection

Proposed defaults are fingerstyle electric bass for bass and clean electric guitar for guitar. Offer picked bass and acoustic piano as a neutral reference. Acoustic guitar still needs a suitable source and licence verification.

Keep the sound independent of the physical instrument. A bassist may want to hear a piano while studying harmony on a bass neck. Changing sound must not change tuning, pitches, fingering, notation, handedness or the selected diagram.

### 3.3\.<!-- MIG:HEADING-NUMBER --> Standalone listening test

Open `target\FBM-Audition.html` directly in a browser. This generated file contains the recordings and works offline without installing FBM or running a server. Share just the HTML file. The prototype is separate from the application, has English and French labels and does not read or change a profile.

Select two sounds and play the same phrase on A, B or both in succession. Click a note to compare longer attacks and decays. Try the **Shared range** chromatic run in the original register for an in-range comparison of all four instruments. Then try low B, Drop D and the higher octaves. Listen for tuning, artificial transposition, uneven levels or abrupt changes between recordings. Stop with **Escape**. Volume changes live; changing tempo or the material stops playback.

The source archives' readmes and CC0 notices were checked for all four banks. In addition to the two YR basses, the prototype uses [FreePats FSBS Clean #1, bridge small](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html) (Fender, 2026-08-07) and [FreePats Upright Piano KW, small](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html) (Kawai, Gonzalo and Roberto, 2019-07-03). The audition embeds 49 original WAVs covering the test notes. It uses the SFZ key ranges and root pitches, fixed gain trims and short fades, not full SFZ envelopes, sustain loops or tuning correction. Fingerstyle maps D1–A2 and picked bass D1–A#2; low B0 is a stress test using a transposed E1, not a recorded five-string bass. The prototype flags out-of-range notes before playback.

The application includes all 64 recordings from the [four verified banks](./ui/public/audio/SOURCES.txt), including higher guitar and piano notes. Outside the map, transpose the edge recording without substituting another instrument. Start at 35% volume with selection and arrow-key previews enabled independently. Tab alone never sounds a note.

To rebuild on Windows x64 with Node.js, `curl.exe` and 7-Zip (`7z` on PATH), run `node .\prototypes\audio\build.mjs` from the repository root. If 7-Zip is missing, first run `npm install --prefix .\target\audio-audition --no-save --package-lock=false --ignore-scripts 7zip-bin@5.2.0`. The [builder](./prototypes/audio/build.mjs) downloads missing archives, checks SHA-256 digests and embeds the samples into the [template](./prototypes/audio/audition.html). Keep the generated file outside `target` if you want to retain a copy through `cargo clean`.

### 3.4\.<!-- MIG:HEADING-NUMBER --> Listening decision: chord register

**31 December 2026:** The prototype sounds good enough to proceed with M8-A. Chords sounded muddy in the low register. In FBM, default **Chord register** to **+2 octaves** for every instrument sound. Let the musician override it with **Original** or **+1 octave**. The standalone listening test keeps its existing register controls for comparison.

Apply the selected playback offset once to every voice of the finished chord, whether played together or strummed. Preserve the inversion, spacing, individual voicing adjustments and physical fretboard positions. Do not apply the chord offset to scales, arpeggios or individual fret previews.

For example, the prototype's Gmaj7 voicing **G1 – D2 – F#2 – B2** sounds as **G3 – D4 – F#4 – B4** by default (+24 semitones). Choosing **Original** plays the unshifted voicing.

## 4\.<!-- MIG:HEADING-NUMBER --> Shared musical events

Use the existing musical and [exercise engines](./ui/src/domain/exercises.ts) as the source of notes. Do not calculate a second fingering for audio or infer pitch from marker text. Convert each occurrence into a timed event. A common scheduler drives the audio renderer and visual cursor; a future MIDI output can consume the same events.

Example event for G on the low E string of a standard bass:

| Field | Example |
| --- | --- |
| Sounding pitch | G1, MIDI 31, approximately 49 Hz |
| Start and duration | Beat 1, one beat |
| Velocity and articulation | 90, normal (illustrative) |
| Sound | Fingerstyle electric bass |
| Physical position | String 1 (E1), fret 3, finger 2 for the Mediant example |

Keep beat positions independent of tempo. Preserve string, fret, finger and occurrence identity alongside MIDI pitch. Simultaneous notes share a start time; arpeggios have successive starts. Repeated notes, overlapping groups and pitches duplicated on different strings are separate events, not duplicates to remove.

**Same pitch, different sound:** E:5 and open A both sound A1 (MIDI 33). E:10, A:5 and open D all sound D2 (MIDI 38). Preserve the positions even if the first bank uses the same recording. Later banks could distinguish strings, open and fretted notes, and playing techniques.

## 5\.<!-- MIG:HEADING-NUMBER --> Timing and transport

The [player](./ui/src/state/usePractice.ts) follows the same rhythm timeline with a monotonic timer for silent practice and audio failures. During audible playback, use the **audio clock** as the timing reference. Schedule notes and clicks ahead against that clock and display the occurrence currently sounding, not the next note already queued. Do not trigger each sound from a React render or a timer tick.

- During practice, change highlights immediately without animating the marker size or fill. Align the visual cursor to display frames, not the audio scheduling timer. **Settings → Audio → Highlight timing** applies a saved visual offset from −300 to +300 ms in 10 ms steps (default 0 ms). Negative means earlier when the player hears the note first. Positive means later when the player sees it first. This is manual calibration, not a measurement of Bluetooth latency.
- Retain the [existing transport rules](./ui/src/domain/practice.ts): 30–240 BPM, one note per beat initially, Play, Pause, Resume, Restart, Previous, Next, Stop, Once, Loop and Back and forth. Preserve cycle turnarounds and avoid unintended repeated endpoints.
- On pause, stop, seek, restart or exercise change, silence or cancel obsolete notes. Tempo changes must not leave old events sounding. Preserve the current pause behavior for dialogs and hidden windows. Stop restores the manual selection.
- Keep silent practice usable if audio is muted or unavailable. Report loading or output errors clearly. Muting should not reset the exercise.
- Cover scales, modes, complete scales, one- and two-string runs, arpeggios, modal and diatonic cycles, rotations, groups, intervals and locked regions. Respect filters, inversions, closing octaves, direction, register wraps and the actual order of occurrences.

## 6\.<!-- MIG:HEADING-NUMBER --> Proposed implementation stages

**M8-A ends with rhythm (A5).** Musical expression and external MIDI integration are deferred to M8-B. Neither is a prerequisite for M6.

1. **Audition prototype.** Compare candidate sounds with the same musical phrases before choosing the banks. Invite feedback from Erix and the French bass community.
2. **M8-A1 — Foundation.** Musical events, renderer interface, audio-clock scheduling, synchronized highlighting, instrument volume and global mute on Windows and macOS.
3. **M8-A2 — Instruments.** Bundle approved samples, map pitches and ranges, control loading and memory, and let the musician choose the sound independently of the fretboard.
4. **M8-A3 — Interactive neck.** Optional click-to-hear for fretted notes, open strings and starting rings. Audition a chord together or as a strum. Make keyboard audition optional and distinguish moving focus from selecting a note.
5. **M8-A4 — Practice player.** Connect all current exercises and transport controls. Keep visual-only practice available.
6. **M8-A5 — Rhythm.** Optional synthesized metronome, independent click volume, count-in, accented first beat, time signatures and rhythmic subdivisions. Separate tempo from note value.

With a quarter-note beat at 100 BPM, half notes give 50 notes/minute, quarters 100, eighths 200, eighth-note triplets 300 and sixteenths 400. At 120 BPM, quarters, eighths and sixteenths last 500, 250 and 125 ms respectively. These are useful scheduler test cases.

**A5 decisions.** Keep the current BPM across launches. Default tempo only supplies the reset button. A metronome can accompany playback or run alone. Count in zero, one or two bars before Play and Restart, even with the ongoing click off. Never count in again on Resume or a loop turn. Use quarter-note beats for 2/4, 3/4, 4/4, 5/4 and 7/4, and dotted-quarter beats for 6/8, 9/8 and 12/8. Keep note values literal: in compound meters three eighths or six sixteenths fit each click. Offer one note per click independently of meter.

**Deferred to M8-B**

- **M8-B1 — Musical expression.** Explore note length, legato, staccato, note accents, dynamics, ghost notes and slides. Keep practice timing precise by default; humanization is optional. The metronome's first-beat accent remains part of M8-A5.
- **M8-B2 — Optional MIDI integration.** Consider device, channel and program selection, MIDI file export and DAW synchronization. The internal MIDI pitch model and offline audio playback remain part of M8-A.

## 7\.<!-- MIG:HEADING-NUMBER --> Interface and persistence

The practice bar contains speaker/mute, instrument volume, tempo and reset, meter, note value, metronome and count-in. **Settings → Player** contains default tempo, metronome volume and first-beat accent. **Settings → Audio** contains sound selection, chord register (§3.4), instrument volume, click-to-hear, arrow previews and visual calibration. Lowering instrument volume must not attenuate the metronome or count-in. Mute silences both channels.

Persist preferences in the existing desktop SQLite profile, not the live audio context, decoded buffers, scheduled notes or individual beats. Preserve existing profiles and diagrams. Provide keyboard access and labels in English, French, Spanish, German and Italian.

## 8\.<!-- MIG:HEADING-NUMBER --> Validation and open decisions

Before selecting a sound bank or shipping playback:

- Audition low B on five- and six-string basses, Drop D, open strings, high frets, alternate tunings and custom instruments. Check attacks, sustain, releases, pitch-shifting artifacts and transitions between sample ranges.
- Compare a G Ionian run, repeated grouped notes, an alternating cycle and a simultaneous chord. Verify the audible pitch against each highlighted position plus any applicable chord offset, including left-handed display. Check all three chord registers, especially where +2 octaves exceeds the bass sample map, and confirm that switching back to arpeggios restores the actual fret pitches.
- Test slow and fast tempos, long loops, tempo changes, pause/resume, seeking, mute, stop and changing exercises. Check for drift, audible clicks, stuck notes and mismatches between sound and display.
- Test a fresh offline installation on Windows and macOS without MIDI software. Measure startup time, memory, package size and perceived latency. Verify every redistributed asset's provenance and terms.

**Still to decide:** timing tolerances, further instrument coverage, and which rhythm and expression controls to add.

**Future opportunity:** allow local user samples or a community-recorded FBM library. A four-string, 21-fret bass such as Erix JB has 88 positions including open strings, or 264 recordings at three dynamic levels. A smaller first set could cover selected frets with pitch shifting between them. Define recording standards and obtain explicit redistribution permission for contributions before bundling them. This is not a prerequisite for M8-A.
