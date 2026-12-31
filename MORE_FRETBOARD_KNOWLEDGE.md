---
"mig-auto-number-headings": true
"Date": "2026-12-29"
---

# Additional fretboard knowledge

This document records the musical reasoning behind Fretboard Master (FBM) and the design decisions made before Milestone 6 in [DESIGN.md](./DESIGN.md).

**Design review, 30 December 2026.** Sections 1–6 describe the current implementation, including the extended chord work (E1–E3). Section 7 separates the current practice exercises from future progression work. Section 8 records the interface decisions that apply across views.

Unless stated otherwise, the examples use a standard four-string bass tuned **E1, A1, D2, G2**, from low to high. String 1 is the low E, drawn at the bottom. In the tables, **E:8** means *E string, fret 8*, not a pitch in octave 8. Fingers **1–4** are index, middle, ring and little finger; **0** means an open string.

## 1\.<!-- MIG:HEADING-NUMBER --> Scales vs. Chords vs. Arpeggios

**A chord and its arpeggio share notes, but not necessarily a fingering.** A guitarist can hold a chord across several strings, skipping one in the middle. A bassist playing the same notes in succession can reuse a string. Treating a chord grip as a list of arpeggio steps produced the open-string problem in §5.

| View | Musical question | Physical decision |
| --- | --- | --- |
| Scales | Which notes belong to this mode? | Find a route through the degrees, or show the entire neck. |
| Arpeggios | Which chord tones do I play, and in what order? | Find a continuous route starting from the chosen inversion. |
| Chords | Which notes sound together, and which is lowest? | Find a grip with a separate string for every sounding note. |

FBM therefore has three independent tabs. **Chords and Arpeggios share harmony rules; Scales and Arpeggios share hand movement rules.** A drop voicing or octave adjustment in Chords does not rearrange the arpeggio. Both harmony views can use the current scale, but hiding scale degrees does not change the underlying harmony.

It helps to separate three decisions:

1. **Music:** determine the spelled notes, intervals and sounding pitches. The same F# can occur at several places on the neck.
2. **Fingering:** choose a string, fret and finger for each pitch using the actual tuning. Moving a note to another string must preserve its octave, not merely its name.
3. **Phrasing:** decide how to connect or repeat those fingerings over time. Finding a good route for one arpeggio does not solve the transition to the next chord (§7.1).

## 2\.<!-- MIG:HEADING-NUMBER --> Directions

**Horizontal direction** describes how the hand is placed around the low starting note. It does not require every successive fret number to increase or decrease. Changing strings can raise the pitch while moving the hand toward the head.

| Form | Starting finger | Where the hand has room to move |
| --- | --- | --- |
| To head | 4 | Toward lower fret numbers |
| Mediant | 2 or 3 | On either side of the starting note, favoring the same region |
| To bridge | 1 | Toward higher fret numbers |

Here *Mediant* names a hand position, not the third degree of the scale. An open starting string is a special case of Mediant in first position. Left-handed display mirrors the picture, never the meaning of head and bridge.

**Vertical direction** describes pitch order. For arpeggios, FBM first constructs the ascending route from the selected inversion. Descending reverses that exact route, so the same pitches, strings and fingers are practiced in reverse. **Closing octave** is off by default: C major ends on G, not on the next C. With it enabled, the line returns to its starting tone one octave higher; first inversion gives E–G–C–E.

**Six reference fingerings.** All six ascend from the same C at E:8. Major uses C–E–G; minor uses C–Eb–G. Compare how changing just the third changes the work of the hand.

| Chord | Form | String:fret sequence | Fingers | What to notice |
| --- | --- | --- | --- | --- |
| C | To head | E:8 → A:7 → D:5 | 4–3–1 | One note per string |
| C | Mediant | E:8 → A:7 → A:10 | 2–1–4 | Two notes on A, no reach |
| C | To bridge | E:8 → E:12 → A:10 | 1–4–2 | Two notes on E; extend to fret 12 |
| Cm | To head | E:8 → A:6 → D:5 | 4–3–1 | Compress on Eb to free the index for G |
| Cm | Mediant | E:8 → A:6 → A:10 | 2–1–4 | Extend the index toward the head for Eb |
| Cm | To bridge | E:8 → E:11 → A:10 | 1–4–3 | Two notes on E, no reach |

These examples explain the **Beginner** arpeggio defaults: Mediant for major and To bridge for minor both avoid a stretch. Beginner scales retain Guided position. From **Intermediate**, players choose the horizontal form for directional scales and arpeggios. Arpeggios include all four triads, eight seventh qualities and their inversions. A form is an intention, not a guarantee that it fits every tuning or start.

## 3\.<!-- MIG:HEADING-NUMBER --> Chords

### 3.1\.<!-- MIG:HEADING-NUMBER --> Chord vocabulary and spelling

From Intermediate, **Chords → Root and quality** adds the following choices to the triads and sevenths. These are direct chord choices only. **Current scale** still stacks thirds to form triads or sevenths, and the Arpeggios catalog is unchanged.

| Family | Examples with C as root |
| --- | --- |
| Sixths | C6, Cm6 |
| Suspended | Csus2, Csus4 |
| Ninths | C9, Cmaj9, Cm9, Cadd9 |
| Elevenths | C11, Cm11, Cmaj7#11 |
| Thirteenths | C13, Cm13, Cmaj13 |
| Altered dominants | C7b5, C7#5, C7b9, C7#9, C7#11, C7b13, C7alt |

**Spell a tone by its role, not just its fret.** Csus2 replaces E with D; Cadd9 keeps E and adds D without a seventh; C9 also includes Bb. The same fret can represent G# in C7#5 or Ab in C7b13. FBM preserves compound interval labels even if the grip moves a tone down an octave. `7alt` is one specific example using #5 and #9, not a claim that all altered dominants have that formula.

### 3.2\.<!-- MIG:HEADING-NUMBER --> From a formula to a playable voicing

The **formula** describes the harmony. The **voicing** chooses which notes sound and in which register. The **grip** assigns those pitches to strings and frets. A correct formula may have no playable grip.

For formulas with more than four tones, FBM shows the complete formula and crosses out omitted notes. **Drop the fifth first** in the default rooted reduction: the third and seventh define much of the chord's character, and the highest extension is the color the player asked for. This is different from *Drop 2*, which lowers a voice by an octave without removing it.

| C13 choice | Tones retained | Reason |
| --- | --- | --- |
| Rooted (default) | C E Bb A | Keep the root, third, seventh and thirteenth. Omit G, then D and F to fit four voices. |
| Rootless | E Bb D A | Leave C to another player and use the space for the ninth. E is the default bass. |
| Full formula | C E G Bb D F A | Study all seven tones or choose omissions manually with Filters. |

**String count alone is not enough.** On standard four-string bass, rooted C9 works at `8 7 8 7` (C E Bb D). Rooted C13 already omits G, yet `8 12 8 9` spans five frets. FBM marks this as a stretch and offers **Try rootless**: `0 1 0 2` and `12 13 12 14` both give E Bb D A, an octave apart. It never silently substitutes a different bass.

**Inversion means the final sounding bass.** Only retained tones can be selected. Practical grips may move upper notes by octaves to fit the tuning. Fixed voicings, including drops and manual octave shifts, retain their spacing.

### 3.3\.<!-- MIG:HEADING-NUMBER --> Fingers, barrés and movable grips

Count **fingers**, not fretted strings. A barré holds several strings at the same fret with one finger. It can pass under a higher stop, but FBM splits it at an open string, a muted string or a lower fret. On standard guitar, F major `1 3 3 2 1 1` uses fingers `1 3 4 2 1 1`. The index spans the neck while three other fingers sound the higher stops. Repeating F and C is intentional in this ordinary triad. FBM does not add doublings to drops, extended chords, filtered chords or manual octave shifts.

Partial barrés are useful on bass too. In Cmaj7 Drop 2 `8 10 9 9`, one finger can hold the two ninth-fret notes. Grips must fit four fingers. Open strings do not count toward reach. Ranking considers the number of fingers, skipped strings, barré width, span and fret position. Five consecutive frets are the limit, and these stretches come after the smaller grips.

Moving a chord region means finding another **whole grip**, not shifting every note the same distance, which would transpose the chord. At Intermediate and Advanced, a new bass can change the inversion while preserving the harmony and voicing type. A manual octave adjustment locks the inversion. The preview shows the resulting chord symbol before the player commits.

## 4\.<!-- MIG:HEADING-NUMBER --> Compression / Extension

### 4.1\.<!-- MIG:HEADING-NUMBER --> One-finger-per-fret (1FF)

A **neck region** is the four consecutive frets covered by a resting hand. In frets 2–5, the index covers fret 2, the middle finger fret 3, the ring finger fret 4 and the little finger fret 5. This is a reference position, not a box that every note must stay inside.

The **anchor** records the starting string, starting fret and index-finger fret. All three matter: playing G at E:3 with finger 2 gives frets 2–5, while finger 3 gives frets 1–4. Both are Mediant. The shaded region shows the original hand placement even if the hand later moves.

For **To bridge** and **To head** scales, the starting fingers in §2 guide the search. If the resulting fretted octave fits one four-fret position, strict 1FF takes priority. For example, G Ionian from E:3 toward the bridge with a headward reach allowed uses only frets 2–5. Start with finger 2 on G: B at A:2 is then under the index, not an extension. Use this same region for Complete scale and playback. Mediant still lets the player choose between two hand placements.

When the octave does not fit one position, distinguish three actions:

- **Compression:** change the finger assigned to a fret to prepare the next move. The pitch and fret stay the same.
- **Extension:** reach one fret outside the current hand position. The hand can return immediately.
- **Shift:** relocate the hand. The new index-finger fret changes the fingering of subsequent notes. Across a wide tuning gap, such as the low D to A in Drop D, a scale can use a two-fret shift rather than a two-fret stretch.

### 4.2\.<!-- MIG:HEADING-NUMBER --> Not all scales fit the 1FF system

**A Dorian is the second relative mode of G major.** The notes are unchanged, but A is now the tonic. Start at E:5 with the index finger, in frets 5–8. This is a **To bridge** form in both examples below. The **Extension** control answers a separate question: which way should the player reach for F#?

The first four notes are identical: A at E:5 (1), B at E:7 (3), C at E:8 (4) and D at A:5 (1). The numbers in parentheses are fingers.

| Note | Extension toward the head | Extension toward the bridge |
| --- | --- | --- |
| E | A:7 (4) — compress in preparation | A:7 (3) — normal 1FF |
| F# | D:4 (1) — reach and shift to frets 4–7 | A:9 (4) — temporary reach |
| G | D:5 (2) | D:5 (1) |
| A | D:7 (4) | D:7 (3) |

Both routes sound identical. The decision about F# changes the finger on the **preceding E** and on the following G and A. Choosing the easiest finger for each note in isolation misses this. So does moving the starting hand to a different region just to avoid the reach: that changes the exercise.

## 5\.<!-- MIG:HEADING-NUMBER --> When an open string helps and when it gets in the way

Consider **Cmaj7** in root position starting at E:8. The grip `8 7 9 0` sounds C, E, G and B together. Read in string order, however, the notes are C, E, **B**, **G**. To play them in ascending pitch order using that grip, the player must skip from A to the open G string and then go back to D for B.

| Ascending arpeggio | C | E | G | B |
| --- | --- | --- | --- | --- |
| Reusing the chord grip | E:8 | A:7 | G:0 | D:9 |
| To head, automatic extension | E:8 | A:7 | D:5 | D:9 |
| To head, headward extension only | E:8 | A:7 | D:5 | G:4 |

The last two routes preserve pitch order without reversing string direction. D:5 and G:0 sound the same G, but only D:5 lets the player continue on D or move to the next string. **The open string was not a wrong note; it was the wrong choice for this particular line.**

For an ordinary ascending run, FBM stays on the same string or moves to the next higher string. Automatic selection prefers a fully fretted route. Open strings remain available near the nut. An explicit start, reach direction or excluded arpeggio string is a constraint: if no route fits, FBM explains the conflict instead of quietly moving the start or showing an unrelated fingering.

**When the nut replaces the index finger:** for the G major triad in **To head** form, E:3 → A:2 → D:0 gives G–B–D with fingers 4–3–0. The region is **0–3**, not 1–4. The nut sounds the open D without a fretting finger. This keeps the same hand shape as E:15 → A:14 → D:12, one octave higher.

## 6\.<!-- MIG:HEADING-NUMBER --> Complete scale

**Full neck** shows every occurrence of the selected scale. **One octave** answers “How do I get from this tonic to the next one?” **Complete scale** answers “How much of the scale can I play around this hand position?”

### 6.1\.<!-- MIG:HEADING-NUMBER --> G major in frets 2–5

Choose **G Ionian → Mediant**, starting at E:3 with finger 2. Read the table from the low E string to the high G string. The bold notes are added by **Complete scale**.

| String | Fret 2 · index | Fret 3 · middle | Fret 4 · ring | Fret 5 · little |
| --- | --- | --- | --- | --- |
| E | **F#** | G | | A |
| A | B | C | | D |
| D | E | | F# | G |
| G | **A** | | **B** | **C** |

The eight-note octave becomes **F#** – G – A – B – C – D – E – F# – G – **A – B – C**. The first step is now F#, but G is still the tonic and E:3 still determines the hand placement.

FBM keeps the original octave's strings, frets and fingers intact. It continues in scale order from both ends until no further in-region note can be connected. A reach may bridge a gap, but FBM does not add a final out-of-region note simply because it is reachable. This is why a strict four-fret crop and an unrestricted run up the neck are both unsuitable. Hiding a scale degree skips it during practice without recalculating the hand position.

### 6.2\.<!-- MIG:HEADING-NUMBER --> Choosing and moving a region

Selecting a horizontal direction switches Scales to **One octave** and makes **Complete scale** available. It does not change CAGED, three notes per string or Bass 1-2-4. Those systems have their own geometry; in particular, Bass 1-2-4 covers three frets, not four. With direction set to **Automatic**, the original numbered patterns remain available.

For directional scales and arpeggios, the player can choose a position in three ways:

- **Start & region** identifies the string, fret and four-fret span precisely.
- **Select a dashed ring** to start from another playable occurrence of the modal tonic or the arpeggio's lowest inversion tone. For a descending arpeggio this is the low end of the route, not the first note heard. A ring preserves the starting finger when possible: moving G from E:3 to A:10 with finger 2 moves the region from frets 2–5 to 9–12. Frets 8–11 would put finger 3 on G instead.
- **Drag the shaded region** or focus it and use Left/Right. FBM snaps to the nearest playable region for the current direction, tuning and constraints. Dragging previews the fingering; releasing saves the choice. Escape cancels. The arrow keys follow the screen even on a left-handed neck.

Not every fret can serve as a new index-finger position. Snapping preserves the exercise instead of changing the key, inversion or direction to follow the pointer.

## 7\.<!-- MIG:HEADING-NUMBER --> Phrasing

There are two different goals here. **Practicing a pattern** means following an exercise the player chose. **Connecting chords** means choosing a musical path through changing harmony. The former is available now; the latter belongs to M6.

### 7.1\.<!-- MIG:HEADING-NUMBER --> Optimizing finger moves and creating smooth movement in melodies and bass lines

**Reserved for M6.** Consider **Em → Am → D7 → G** (vi–ii–V–I in G major). A walking bass line need not start every chord on its root or use the same region throughout. A useful transition balances the sound of the line with the distance the hand must travel.

Em (E G B) and Am (A C E) share E. A player could hold that common tone, use another note from the key, or approach A chromatically. For example:

| Harmony | Notes | String:fret sequence |
| --- | --- | --- |
| Em | E – G – B – Bb | E:0 → E:3 → A:2 → A:1 |
| Am | A – C – F# – E | A:0 → A:3 → E:2 → E:0 |

Bb leads down a semitone to A. F# belongs to G major but not to the Am triad. The line uses only two strings, open notes and frets 1–3. A future progression tool should compare such choices across chord boundaries, including inversions and changes of direction. For simultaneous chords it must also respect the grip constraints in §3.

### 7.2\.<!-- MIG:HEADING-NUMBER --> Animated phrasing

**Available now (F and M8-A):** playback follows one selected scale fingering or arpeggio, one note per beat by default. Full neck does not specify a route, so it requires a fingering for playback but not for the standalone metronome. The current note is outlined while the pattern, tonic, reference region and finger instructions remain visible. Previous and Next allow manual practice. Pause silences the note but holds the cursor, Restart plays from the beginning, and Stop restores the original selection. Mute retains visual practice.

**Rhythm:** in 4/4, eighth notes divide a quarter-note beat in two. In 6/8, they divide a dotted-quarter beat in three. Both meters can use the same BPM while producing different note rates. Count-in bars follow the selected meter. A phrase crossing a bar line does not move the first-beat accent.

**Chord auditions:** play the selected voicing together or strum it. Raise the entire chord two octaves by default so low voices remain distinct. This is an audio preference, not a voicing change. Individual frets, scales and arpeggios always use the actual register.

**Loop** is the default. **Once** holds the last note; **Back and forth** reverses the sequence without doubling the endpoints. For C major with a closing octave this gives C–E–G–C–G–E–C. This turnaround is within one exercise, not a change of mode. FBM saves practice preferences, not each passing note.

**Available now (G):** Intermediate and Advanced add the exercises below. The player chooses the starting configuration; the moving region, degree labels and inspector follow the current phrase without overwriting that choice.

**Relative mode cycles.** In G major, practice G Ionian → A Dorian → B Phrygian → C Lydian → D Mixolydian → E Aeolian → F# Locrian → G Ionian an octave higher. Each step represents an entire mode, not one note. Keep the parent scale's notes and spelling.

| Scale | Outward and return sequence | Turning point |
| --- | --- | --- |
| Seven notes | 1–2–3–4–5–6–7–8–7–6–5–4–3–2–1 | 8 is the octave tonic, not an eighth mode |
| Pentatonic | 1–2–3–4–5–6–5–4–3–2–1 | 6 is the octave tonic, not a sixth mode |

The table shows a one-octave example. Continue past the octave when the next degree is playable. **To head** moves down through the relative degrees (G → F# → E …). **To bridge** moves up (G → A → B …). **Mediant** moves up while favoring the starting hand region. Crossing strings can change the direction of the fret numbers without changing the order of the pitches.

When the next starting pitch cannot be played with the selected strings, form and reach, **turn back at the last playable degree**. Do not jump an octave, skip the missing degree or change the starting finger to force a fit. The return retraces the outward positions. **Vertical direction** applies within each phrase: Alternating means one whole mode up, the next whole mode down. Back and forth reverses the notes within each phrase as well.

**Two arpeggio exercises were selected.** They train different skills:

| Exercise | Example | What changes? |
| --- | --- | --- |
| Diatonic arpeggios | Gmaj7 → Am7 → Bm7 → Cmaj7 → D7 → Em7 → F#m7b5 → Gmaj7 | The chord changes on each scale degree. Practice triads or sevenths with a chosen inversion. |
| Rotations of one arpeggio | C E G B → E G B C → G B C E → B C E G → C E G B an octave higher | The harmony stays Cmaj7. The starting tone and fingering change. |

Both exercises use the same return journey and respect string selection. Rotations use the visible tones of one arpeggio; a closing octave does not count as another tone to rotate. Pentatonic mode cycles do not imply that seven-note harmonization applies to five-note scales.

**Playing in one position (G2).** Locking a diatonic or modal cycle changes the priority: keep the hand in place and let the starting finger vary. The degrees advance from the selected starting degree, regardless of the previous horizontal form. A temporary one-fret reach is allowed on the chosen side. String exclusions remain binding.

In G Ionian, locking frets 2–5 on the four-string bass gives the following root-position triads. Each fret keeps its own finger.

| Triad | String:fret | Fingers |
| --- | --- | --- |
| G | E:3 → A:2 → A:5 | 2–1–4 |
| Am | E:5 → A:3 → D:2 | 4–2–1 |
| Bm | A:2 → A:5 → D:4 | 1–4–3 |
| C | A:3 → D:2 → D:5 | 2–1–4 |
| D | A:5 → D:4 → G:2 | 4–3–1 |
| Em | D:2 → D:5 → G:4 | 1–4–3 |
| F#dim | D:4 → G:2 → G:5 | 3–1–4 |

**The resolution is the exception.** To finish on G an octave higher, the last D is at G:7. A short shift to frets 4–7 allows D:5 → G:4 → G:7. The hand returns to frets 2–5 for F#dim. This exception applies only to the closing triad, not to intermediate chords or every optional closing note.

For sevenths, Em7 in root position would need the same high D in the middle of the exercise. **Strict** turns back after D7. **Adaptive** uses Em7/D (D–E–G–B) in position and tries the requested inversion again for the next chord. The substitution is local to the phrase.

For a mode without a continuous octave, keep the degree order and wrap the pitch instead of shifting. D Mixolydian, for example, can ascend from D2 through C3 and resolve back to D2. The return leg reuses the same fingerings.

**Playing along the strings (G3).** Leave one string or two adjacent strings checked in a directional scale. The four-fret hand travels with the music. Keep one finger per fret within each position and prefer comfortable shifts to a prescribed starting finger. The horizontal direction still determines the order of modes. The fixed-region lock waits until at least three strings are selected again.

On a standard bass, play G Ionian along E at frets **3, 5 | 7, 8, 10 | 12, 14, 15**. The bars mark changes of hand position. With E and A selected, play G A B C on E:3, 5, 7, 8 and D E F# G on A:5, 7, 9, 10. The crossing is part of one continuous octave.

For **Complete scale**, play the entire available range of each string in succession. A pitch available on both strings belongs to both passes. Restart groups and intervals at the string boundary. **Alternating** goes up the first string and down the second, then down the first and up the second in the next mode.

In a one-octave mode cycle, use a lower tonic before breaking the octave. On a 21-fret E string, E Aeolian fits from open E to fret 12. D Mixolydian from fret 10 would need fret 22, so play **10, 12, 14, 15, 17, 19, 20, 10**. Mark this mode with **Octave wrap** rather than skipping it. Once wrapped, stay in the lower register for the rest of that run.

**Groupings and intervals.** Choose groups of 2–6 visible notes on one fingering or within every mode of a cycle. Groups of three overlap: G A B | A B C | B C D | C D E. The A in the first group and the A in the second can be the very same fret. Playback therefore remembers **which occurrence** is active, not just which fret was selected.

Count intervals in scale degrees, not a fixed number of semitones. In G major, G–B is a major third and A–C is a minor third. Both belong in the same exercise.

| Exercise | First pairs in G major |
| --- | --- |
| Thirds | G–B, A–C, B–D, C–E, D–F#, E–G |
| Fourths | G–C, A–D, B–E, C–F#, D–G |
| Fifths | G–D, A–E, B–F#, C–G |
| Sixths | G–E, A–F#, B–G |

These patterns deliberately backtrack or skip strings. Apply the ordinary run rules from §5 when finding the underlying fingering, not when deciding whether a practice sequence is musically valid.

## 8\.<!-- MIG:HEADING-NUMBER --> Interface and saved choices

The guiding decision from [UI_IMPROVEMENTS.md](./UI_IMPROVEMENTS.md) was to **keep the neck visible and put the choices that change the diagram next to it**.

- **Above the neck:** Scales and Arpeggios share the direction and string controls. Horizontal direction concerns the starting hand and order of modes; vertical direction concerns the order of notes in the phrase. Choose the exercise below the neck. Filters, string restrictions and chord octave shifts expand without losing their settings.
- **Movement cues:** two notes on the same string can require moving the same finger to a new fret. Keep that fingering and show **Move finger**. A whole-hand shift is a separate instruction, based on the change in index-finger position since the previous note actually played. For example, a complete scale can shift out on the low Drop D string and back again at the tonic.
- **Keyboard:** Tab reaches the neck once. Arrows move focus and can preview a note without selecting it. Enter or Space selects. The two sound preferences are independent. Up from the top string reaches a movable region; Down returns to the notes.
- **Display:** Intervals and Notes set the notation for markers and degree labels. Fingers and Markers change the neck overlay without discarding that notation. A finger number is meaningful only when a physical fingering exists.
- **Settings:** the title bar shows the current instrument and provides a shortcut to its settings. Language, theme, background, player level, handedness and instrument management belong here. The native background picker applies across the interface with contrasting text and icons. Reset restores the theme colors without changing the fretboard finish.
- **What is remembered:** each level keeps its own musical choices. A diagram saves the actual start and region when applicable. A short-neck octave that requires wrapping restores Mode cycle on load; other diagrams leave that choice alone. Global display preferences are preserved. A diagram requiring a higher level remains listed with an explanation.
- **Compatibility:** older combined chord/arpeggio diagrams reopen as chords, preserving their grips. Their harmony and direction initialize a separate arpeggio without importing chord-only drops or octave shifts.
