# Fretboard Master

An offline Windows and macOS desktop app for exploring guitar and bass fretboards.

## Install on Windows x64

Download the **setup.exe** or **.msi** installer from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest). You only need one. The development tools below are not required to run the app.

To uninstall, open **Windows Settings → Apps → Installed apps**, find **Fretboard Master** and choose **Uninstall**.

## Install on macOS (Apple Silicon and Intel)

Download the universal **.dmg** from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest) on macOS 13.3 or newer. Open the disk image and drag **Fretboard Master** into Applications. The `.app.tar.gz` archive is for automatic updates, not manual installation.

**This Mac build is ad-hoc signed, not Developer ID signed or notarized by Apple.** macOS may block first launch. To uninstall, quit FBM and move the app from Applications to the Trash.

## Code signing policy

FBM is open source under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The v0.5.8 Windows installers and macOS update archive have Tauri updater signatures. These do not replace Windows Authenticode or Apple Developer ID signing. **FBM has not yet applied to SignPath Foundation.** The following policy is proposed for future Authenticode-signed releases:

- Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).
- Author, reviewer of external contributions, and signing approver: [Erix (repository owner)](https://github.com/EricSamson-MSFT). Signing requires manual approval of the reviewed source and GitHub-hosted build. The certificate identifies SignPath Foundation, not the app author.
- **Privacy:** Instruments, diagrams and settings stay on this device. The packaged app automatically checks GitHub for updates at startup. Only after consent does it download an installer. These requests expose normal connection information such as IP address and user agent to GitHub and its download infrastructure; see [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). FBM does not send practice data to SignPath.

## Using Fretboard Master

Use the **Scales**, **Arpeggios** and **Chords** tabs above the neck. With a tab focused, use Left/Right or Home/End to move between tabs and Enter or Space to activate one. The musical and fingering controls for each view are together above the fretboard. **Filters** opens the individual degree or tone controls; hidden tones stay crossed out when the filters are closed.

**Keyboard on the neck:** Tab enters the fretboard once. Use the arrows to move visually between positions, Home/End for the left/right ends of a string, and Enter or Space to select. Moving focus alone does not change the selected note. From the top string, press Up to reach a movable region, Left/Right to reposition it and Down to return to the notes. Tab leaves the neck; Shift+Tab returns to the last focused position. These directions follow the display, including left-handed mode.

**Display** switches the neck between **Intervals** and **Notes**. **Fingers** is available for playable patterns, arpeggios and grips. **Markers** hides the labels at Intermediate and Advanced. Fingers and Markers preserve the preferred notation used for the degree strip.

Open **Settings** in the title bar for language, theme, player level, handedness and instruments. Click the instrument summary next to the app name to jump straight to the instrument selector. Changes are saved automatically; choose **Done** to return to the neck.

In **Settings → General**, click the **App background** swatch to choose a color. FBM adjusts text and icons for contrast and saves the color across restarts. The fretboard finish stays independent. Choose **Reset** to return to the current theme, or switch themes to clear the custom color.

### Instruments

In **Settings**, choose a guitar or bass preset, or open **Custom instrument**. Choose **Instrument type** and **Strings** before editing pitches. Standard pitches are filled in from low to high, including octaves:

| Instrument | Open strings |
| --- | --- |
| 4-string bass | E1 A1 D2 G2 |
| 5-string bass | B0 E1 A1 D2 G2 |
| 6-string bass | B0 E1 A1 D2 G2 C3 |
| 6-string guitar | E2 A2 D3 G3 B3 E4 |

Seven- and eight-string guitars add a low B1 or F#1 and B1. Edit any pitch before saving, or choose **Other** for manual tuning. Select a fretboard position to inspect its pitch, string, fret, and MIDI number.

**Tuning** switches between compatible presets, including Standard and Drop D for four-string bass and six-string guitar. On a custom instrument this keeps the name, fret count and finish. **Saved tuning** restores manually entered pitches when they differ from the presets. Older custom instruments keep their original pitches and offer presets by string count, labeled with the instrument name. When no alternative is available, the toolbar displays the open pitches instead of a disabled menu.

To delete a custom instrument, select it in **Settings** and click **Delete instrument**. Review the list of saved diagrams that use it. Confirming permanently deletes the instrument and those diagrams together, then selects a built-in preset. **Cancel** keeps everything. Built-in presets cannot be deleted.

The neck is narrower at the nut and widens toward the higher frets. Its height follows the string count, with slightly wider spacing on bass presets. Inlays repeat every 12 frets: single dots at 3, 5, 7, 9, then 15, 17, 19, 21, and so on, with double dots at 12, 24, and 36. They remain visible when note names are hidden.

Choose **Settings → Language** in the header to switch between English (default), Français, Español, Deutsch, and Italiano. The change takes effect immediately and is saved locally. All translations work offline. Custom instrument names and note spelling stay unchanged.

**Settings → Handedness** defaults to **Right-handed**. Choose **Left-handed** to put the nut and open strings on the right, with fret numbers increasing to the left. The high string stays on top. This preference is saved locally for all instruments and does not change their tunings.

Select **About** on the title bar to see the version, author (Erix), [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) information, and disclaimer.

### Player level

Choose **Settings → Player level** at any time. New players start in **Beginner**. If you already have saved FBM settings from before this feature, you start in **Advanced** so you keep the full workspace.

| Level | Scales | Chords and practice |
| --- | --- | --- |
| Beginner | Major, its relative natural minor, and major and minor pentatonic | Major and minor triad shapes and arpeggios in root position, guided fingering and a **Try this** prompt |
| Intermediate | All major modes and pentatonic rotations, plus major and minor blues | All four triads and eight sevenths in Arpeggios, manual directions and extensions. Chords adds sixths, suspended and extended chords, altered dominants, practical voicings, inversions, Drop 2 and filters. |
| Advanced | All 11 families, including harmonic minor, jazz melodic minor, whole tone, diminished and chromatic | All direct chord qualities, Drop 3, Drop 2 & 4 and individual octave shifts |

Start in Beginner by selecting a gold root on the neck. The prompt suggests the next note of the active scale or chord. To try A natural minor, select C as the parent tonality, Major as the family, and A Natural minor as the mode.

Each level remembers its own scale, arpeggio and chord choices. Instruments, tunings, notation, handedness, languages and themes remain available at every level. Saved diagrams are never rewritten when you change levels. If a diagram needs additional controls, the library shows the minimum level required to load it.

### Scales and relative modes

**Show scale** starts with C major. Turn it off to return to the full fretboard with optional note names. The following example uses Intermediate or Advanced.

1. Choose **Tonality** and **Scale family** to set the parent scale. For example, select G and Major.
2. Choose **Mode → A Dorian**. The parent notes stay the same, but the gold root moves to A. The notes are now A B C D E F# G, with intervals 1 2 b3 4 5 6 b7. To play D Dorian, choose C major as the parent.
3. Use **Display** to switch both the degree labels and fretboard between **Intervals** (default) and **Notes**. This choice applies across instruments and scales.
4. Open **Filters** and uncheck a degree to hide it across all strings and octaves, or use **Clear** and select just the degrees you want. **Show all** restores the whole scale.
5. Select an open string (fret 0) or any fret to inspect the sounding pitch, MIDI number, and scale membership. The tuning labels show the physical open strings; the markers use the scale's spelling.

The catalog includes all seven modes of major, harmonic minor and ascending jazz melodic minor; all five rotations of major and minor pentatonic; major and minor blues; whole tone; both diminished patterns; and chromatic. Scales without additional modes have a fixed mode selector. The key signature belongs to the parent key, so raised minor degrees are not added to the signature. Symmetric and chromatic scales have no assigned key signature.

Scale settings are saved locally. Changing the tonality or scale family starts on the first mode (Ionian for major). All degrees are restored when the mode or family changes. Switching instruments keeps your mode and degree filter.

### Scale fingerings

In **Scales**, enable **Show scale** and choose **Fingering** above the fretboard. **Full neck** is the default. A pattern highlights only its exact string and fret positions. Select a marked note or use **Next note** and the previous-note arrow to move through the sequence in either direction. The sequence wraps at each end.

- **Beginner → Guided position**: play one octave from the modal root to the next root. **Try this** suggests the next string, fret and finger. For example, on standard guitar the first C major pattern starts on the A string at fret 3 with finger 2. FBM numbers strings from the lowest string (1).
- **Intermediate and Advanced → One octave**: with **Horizontal direction** set to **Automatic**, choose a pattern that minimizes hand movement. Choosing **To head**, **Mediant** or **To bridge** from any fingering, including Full neck, switches to a directional octave. **Start & region** selects the modal tonic's string and fret. Left-handed display mirrors the neck, not the directions.
- **CAGED**: on six-string guitars with standard string intervals, explore the five overlapping C, A, G, E and D shapes. Shape names refer to the parent major chord, not a new tonality. Major modes and pentatonic rotations keep the parent shapes, with the selected tonic in gold. Minor pentatonic uses its relative major shapes. Drop D changes the geometry, so CAGED is not offered there.
- **3 notes per string**: play three consecutive scale notes on every string of a seven-note scale pattern. A root start is offered first when it fits. The index-finger position shows when to shift instead of stretching.
- **Bass · 1-2-4**: on bass, cover three consecutive frets with index, middle and little fingers. Small shifts connect the notes of the octave.

Intermediate and Advanced have the same systems for compatible tunings and scales. Advanced also has the full scale catalog. Some unusual tunings or short necks may not fit a complete pattern.

**Extension** permits a reach; it does not require one. For **To bridge** and **To head**, if the fretted octave fits in one four-fret position, FBM uses one finger per fret before expanding the scale. On standard four-string bass, G Ionian **To bridge** with a **To head** reach starts with finger 2 on the E string at fret 3 and stays in frets 2–5. Mediant retains its separate starting-finger choices.

Try **G major → A Dorian → To bridge** on a standard four-string bass. Choose string 1 (E1), fret 5, frets 5–8. Set **Extension** to **To head** to play F# on the D string at fret 4 after compressing the fingering on E, or **To bridge** to reach F# on the A string at fret 9. The starting region stays shaded, even during a shift.

Check **Complete scale** to keep that octave and add consecutive notes below and above it. FBM uses the selected extension to connect notes across strings, stopping at the last reachable note in the region. On standard four-string bass, **G major → Mediant**, string 1, fret 3, frets 2–5 gives **F# G A B C D E F# G A B C**. The starting G still determines the fingering; **Next note** begins at the low F#.

In **Scales** with a direction selected, or in **Arpeggios**, drag the shaded region horizontally. The neck previews the nearest playable position for your current direction and constraints. Release to keep it or press **Escape** to cancel. You can also focus the region and use **Left/Right** (mirrored for left-handed players), choose **Start & region**, or select a dashed ring on the neck. Rings mark playable starts: the modal tonic for scales and the lowest inversion tone for arpeggios, even when descending. Selecting a ring keeps the same starting finger whenever possible.

**Display → Fingers** replaces the marker labels for this pattern only: 0 is an open string, 1 index, 2 middle, 3 ring and 4 little finger. Filtering degrees skips the hidden steps without changing the underlying fingering. Changing keys, modes or instruments resets the start. If a directional octave cannot be played, FBM keeps the requested direction and suggests changing the constraints. Selecting Full neck or a specialized system clears the direction.

### Arpeggios

Choose the **Arpeggios** tab for notes played one at a time. The line is independent of your chord grip, drops and octave shifts. Choose a note or use **Previous note** and **Next note** to inspect its exact string, fret and finger. **Display → Fingers** replaces note or interval labels on the neck. The line ends on the last chord tone by default. **Closing octave** adds the starting tone one octave higher; **Descending** reverses the entire line.

On a standard four-string bass, try **C → Major seventh → To head** at Intermediate or Advanced. In **Start & region**, choose string 1 (E1), fret 8, frets 5–8. You should see C on E8, E on A7, G on D5 and B on D9. The last note reaches beyond the shaded four-fret region. Unlike a chord, this line can use the D string twice.

- **Horizontal direction** sets the form at the low end of the line: **To head** starts with finger 4, **Mediant** with 2 or 3, **To bridge** with 1. Beginner uses Mediant for major and To bridge for minor. Left-handed display mirrors the neck, not the meaning of the directions.
- **Start & region** fixes the starting pitch of the ascending form, even when stepping down. Automatic prefers fretted routes. For **To head** at fret 3, the region includes the open strings and frets 1–3. Try G major on standard bass: E string fret 3, A string fret 2, open D (fingers 4–3–0).
- Use **Extension** for a one-fret reach toward the head or bridge. Automatic considers both. Open **Strings** to restrict the route. The step details distinguish a temporary reach, a compressed finger assignment and a shift to the next region. **Move finger** means the same finger must move to another fret on the same string, not necessarily that the whole hand shifts.
- At Intermediate and Advanced, choose a direct quality or derive a triad or seventh from the current seven-note scale. **Inversion** selects the low starting tone. Use the string checkboxes and tone filters to constrain the line. FBM uses the same or adjacent strings in order. When no path fits, change the selection instead of playing an unrelated substitute.

### Visual practice

Use the practice bar below the neck in **Scales** or **Arpeggios**. In Scales, choose a fingering first: **Full neck** shows alternatives, not a single ordered route. Playback sounds and highlights each occurrence in the displayed pattern, skips hidden degrees and respects arpeggio direction and closing octave. Mute the speaker for silent visual practice.

- **Play** starts a simple run at the selected step or the first note. Cycles, groups and interval exercises start at the beginning. **Pause** holds the current note. **Resume** continues from there. **Restart** immediately plays from the first note, and **Stop** restores the position you selected before playback.
- **Previous note** and **Next note** wrap at the ends and pause a running sequence for inspection. During a cycle, group or interval exercise, selecting a note in the current phrase pauses on that occurrence. Stop the exercise to move the starting region.
- **Tempo** sets the beat from 30 to 240 BPM (initially 60). **Loop** repeats the current pattern by default. **Once** holds the final note. **Back and forth** reverses at each end without repeating the turning note, for example C–E–G–E–C.

FBM remembers the exercise options, tempo and playback mode, not the running timer or highlighted beat. Opening Settings or About, or hiding the app page, pauses playback. Changing the exercise stops it. Chords have separate audition controls.

### Tempo, metronome and count-in

FBM reopens at the last tempo you used. Set **Settings → Player → Default tempo** to your preferred reset value. This does not change the current tempo. Press **↺** beside the practice tempo to apply it.

- Check **Metronome** to hear clicks alongside an exercise. Select **Metronome only** to practice without a fingering or to keep time while auditioning notes and chords. **Stop metronome** ends the standalone click. The first beat is accented by default. Adjust **Metronome volume** and **Accent first beat** in **Settings → Player**. The click and count-in are independent of **Instrument volume**, even at 0%. The speaker button mutes both, leaving the beat indicator active.
- **Count-in** gives you one or two bars before Play or Restart, even with the ongoing metronome off. Resume and loop turns do not repeat it. The countdown shows beats remaining.
- In **2/4, 3/4, 4/4, 5/4 and 7/4**, BPM counts quarter notes. In **6/8, 9/8 and 12/8**, it counts dotted quarters (2, 3 and 4 clicks per bar respectively).
- **Note value** defaults to one note per click. Half notes, quarters, eighths, eighth-note triplets and sixteenths keep their musical durations. Try **6/8 → Eighth notes → 1 bar** at 80 BPM: two clicks lead in, then three notes fit each click. Looping a phrase does not restart the bar.

### Audio and note previews

Audio works offline. Start with the speaker and volume controls below the neck (default 35%). In **Settings → Audio**:

- **Instrument sound** defaults to fingerstyle bass for bass, clean electric guitar for guitar, and upright piano for Other. Choose any of those or picked bass independently of the physical instrument. Outside the sampled range, FBM transposes the nearest edge recording; extreme pitches can sound less natural.
- **Play selected notes** sounds a clicked fret, open string, starting ring, Enter/Space selection or manual note step. **Play notes on arrow navigation** previews the focused fret without selecting it. Both options start enabled and can be turned off independently. Auditioning a note pauses a running exercise.
- **Highlight timing** adjusts the visual cues during audible practice. Start at **0 ms**. If you hear the note first, move toward **Earlier** (negative); if you see it first, move toward **Later** (positive). Adjust in 10 ms steps up to 300 ms either way. The reset button restores zero. The setting is saved across sessions, not per audio device. It does not change tempo, silent practice or individual previews.
- **Chord register** defaults to **+2 octaves** for clarity. Choose Original or +1 octave to lower it. In Chords, **Play chord** sounds the displayed voicing together; **Strum** rolls through the selected grip from low string to high, or through the pitches of a full-neck voicing. The offset never changes the diagram, individual fret previews, scales or arpeggios.

The [FreePats recordings](./ui/public/audio/SOURCES.txt) are bundled under [CC0](./ui/public/audio/CC0.txt). No external synthesizer, MIDI device or sample download is required. If audio cannot start, FBM reports the problem and keeps visual practice available.

### Practice exercises

At **Intermediate** and **Advanced**, use **Exercise** in the practice bar. Beginner retains single-pattern playback.

Choose **Vertical direction** above the neck, next to **Horizontal direction**. For **Alternating**, first enable **Mode cycle** in Scales or choose **Diatonic cycle** or **Rotations** in Arpeggios. The first phrase goes up and the second goes down. Horizontal practice on one or two strings also offers Alternating without a cycle.

- **Scales → Groups**: choose 2–6 consecutive visible notes. In G major, groups of three play G A B | A B C | B C D … Each group starts one step later.
- **Scales → Thirds, Fourths, Fifths or Sixths**: practice pairs in a seven-note scale. G major thirds start G–B, A–C, B–D. Hiding A removes the A–C pair without changing the other intervals.
- **Scales → Mode cycle**: choose a family with relative modes and a horizontal direction. Try **G Ionian → Mediant → Thirds → Mode cycle → Alternating**. FBM plays G Ionian up, A Dorian down, B Phrygian up and so on. Groups and intervals work with or without the cycle. **Complete scale** extends each fingering, and **Strings** limits which strings may participate.
- **Arpeggios → Diatonic cycle**: choose **Build from → Current scale** with a seven-note scale. Select a degree, triad or seventh, and inversion. The chord changes on each degree while the inversion stays fixed.
- **Arpeggios → Rotations**: keep one chord and rotate its visible tones, starting on the chosen inversion. Cmaj7 becomes C E G B | E G B C | G B C E | B C E G. Use **Strings** above the neck to restrict the route.

**To head** steps down through relative degrees; **To bridge** steps up. **Mediant** steps up while favoring positions near the original hand. These choices are independent of the order of notes *within* a phrase. The cycle continues through playable octaves, then retraces the same positions. Expand **Turn at** to see why the next start is unavailable. FBM never skips a missing degree or silently relaxes your constraints.

**Once** plays the outward and return journey. **Loop** repeats it without playing the starting phrase twice at the join. In cycles, **Back and forth** also reverses the notes inside each phrase. The selectors above the neck retain the starting configuration; the summary, highlighted notes, inspector and practice counter follow the current phrase.

### One or two strings

In **Scales**, choose a horizontal direction such as **Mediant**, then open **Strings** above the neck. Leave one string or two adjacent strings checked. **Moving hand** replaces Extension, and the shaded four frets follow your fingers. Selecting three or more strings restores regional playing and any saved region lock.

- **One octave:** try G Ionian on the E string of a standard bass: frets **3, 5, 7, 8, 10, 12, 14, 15**. Add A to play **3, 5, 7, 8** on E and **5, 7, 9, 10** on A. Descending reverses the route. Alternating plays both directions, or switches direction on each mode in a cycle.
- **Complete scale · full strings:** play every matching fret on each string in turn, keeping overlapping pitches. Groups and interval pairs restart on each string. With two strings, **Alternating** goes up the first and down the second, then reverses both directions in the next mode.
- **Mode cycle:** play through the relative modes back to the tonic, then retrace the same fingerings. If the next tonic runs out of room, FBM tries another playable occurrence first. **Octave wrap** marks a mode that needs to drop individual pitches an octave to fit. Outside a cycle, a single octave must fit without wrapping.

### Lock neck region

At Intermediate or Advanced, enable **Lock neck region** in the practice bar during a **Diatonic cycle** or **Mode cycle**. The current region becomes home. Change it with the **Locked region** selector, drag the shading, or use the arrow keys. Moving the lock stops playback and plans a new exercise. Unlocking restores your directional setup.

In Scales the checkbox stays visible when unavailable. The hint explains which steps are missing: choose a scale with modes and a horizontal direction, select at least three strings, and turn on **Mode cycle**. Returning to these settings restores a previously locked position.

Try **G Ionian → Arpeggios → Current scale → Triad → Diatonic cycle**, then lock **frets 2–5** on a standard four-string bass. G, Am, Bm, C, D, Em and F#dim all fit without moving the hand. Only the resolving G triad may temporarily move out of position to reach the octave. The return starts back in frets 2–5.

- **Adaptive** tries the selected inversion first. When it cannot fit, the player shows the substitute inversion and bass, such as **Em7/D**.
- **Strict** never substitutes another inversion. Expand **Turn at** to see the first unavailable chord. If the next phrase cannot be reached at all, choose a different region or string selection.
- **Mode cycle** keeps the same hand position. When a continuous octave cannot fit, the notes wrap into a playable register in modal order. The lock permits a one-fret reach in the selected extension direction, not a hand shift. The selected strings, filters, groups and intervals still apply.

### Chords

Choose the **Chords** tab for notes held simultaneously. Beginner offers direct chord selection. Intermediate and Advanced offer two ways to build a chord:

- **Root and quality**: choose the root and a quality. From Intermediate, the direct chord menu includes sixths (6, m6), suspended chords (sus2, sus4), ninths (9, maj9, m9, add9), elevenths (11, m11, maj7#11), thirteenths (13, m13, maj13) and altered dominants (7b5, 7#5, 7b9, 7#9, 7#11, 7b13 and a #5/#9 example of 7alt).
- **Current scale**: choose a seven-note family and mode in **Scales** first. Then choose a scale degree and either a triad or a seventh chord. FBM stacks thirds using the full mode, even if you hid some notes in the scale view. For example, degree II of C Ionian gives Dm or Dm7.

**Inversion** changes the bass without changing the root. For example, Cmaj7/E has E in the bass. Gold marks the root, and teal marks the inversion's bass pitch class. Uncheck chord tones to study a subset. If you hide the bass, the first remaining tone becomes the bass. At least one tone must remain.

### Voicings and chord shapes

In **Chords**, look above the neck for **Chord shape**. Choose a numbered grip instead of **Full neck** to see exactly which strings to play. The numbers in the menu are frets in string order, lowest string first: **×** means mute and **0** means open. **Display → Fingers** switches the fretboard labels to suggested fingers. Select a position on the neck to inspect its pitch.

For direct chords with more than four tones, **Voicing** offers three choices. The degree strip always shows the formula, with omitted tones crossed out:

- **Rooted** (default) omits the fifth first and keeps the root, third, seventh and highest extension. For C9 this gives C E B♭ D, playable at **8 7 8 7** on standard four-string bass.
- **Rootless** leaves the root to a bass player and starts on the third. For C13, even after omitting G, D and F, the rooted C E B♭ A needs more than four consecutive frets on standard four-string bass. **Try rootless** selects a verified grip for E B♭ D A, such as **0 1 0 2**. Practical grips may move upper notes by octaves but retain the selected sounding bass.
- **Full formula** restores every tone (C E G B♭ D F A for C13). Use **Filters** for your own omissions, or **Octave shifts** at Advanced. If there are more notes than strings, FBM still shows the formula and the full neck.

At **Intermediate** or **Advanced**, choose **Voicing**. The **Inversion** selector always chooses the final sounding bass, not the starting close chord. For example, select Standard Guitar, C, Major seventh and Root position:

| Voicing | Low to high | Available from |
| --- | --- | --- |
| Close | C E G B | Intermediate |
| Drop 2 | C G B E | Intermediate |
| Drop 3 | C B E G | Advanced |
| Drop 2 & 4 | C G E B | Advanced |

Try **Drop 2** and choose **× 3 5 4 5 ×**. On a standard four-string bass try **8 10 9 9**. Drop 2 also works with triads. Drop 3 and Drop 2 & 4 require four-note chords. Filtering removes tones from the chosen arrangement without closing the gaps.

At **Advanced**, expand **Octave shifts** to move individual tones down or up one octave. Choices that would change the selected bass are disabled. **Reset shifts** restores the preset spacing. Changing inversion, voicing, chord structure or tone filters clears manual shifts.

### Choosing and moving a grip

**Chord shape** ranks suggested grips from Easy to Demanding, then lists **Five-fret stretch** shapes last. The shaded region covers the fretting hand, not open strings. A dashed outline marks a five-fret stretch. For example, rooted C13 on a four-string bass can use **8 12 8 9**; **Try rootless** offers a more compact alternative. The ratings are estimates, not a guarantee of comfort.

A cyan line marks a **barré**. The description names the finger, fret and strings it covers. On standard guitar try **F major → Close → 1 3 3 2 1 1**. The index finger covers all six strings at fret 1, while the other fingers stop three strings higher up. On bass try **Cmaj7 → Drop 2 → 8 10 9 9** for a partial barré on strings 3–4. Ordinary close triads can include repeated chord tones; drops, filtered or octave-shifted voicings and extensions do not add doublings.

Drag a selected grip or use **Left/Right** on its region. Preview the chord symbol, fret range and difficulty before releasing; **Escape** cancels. Dashed rings select alternative bass positions. At Intermediate and Advanced, movement can change the inversion while keeping the chord, voicing type and tone selection. Beginner stays in root position, and manual octave shifts lock the inversion. Use **Chord shape** to choose among several grips in the same region.

### Saved diagrams

Enter a unique **Diagram name** and select **Save diagram**. Choose a saved diagram and **Load** to restore the instrument, neck finish, view, filters, fingering system, pattern, finger labels, inversion, voicing, octave shifts, chord shape, arpeggio direction and selected position. Language, theme, handedness and degree notation remain your current settings. Diagrams stay on this device. **Delete** requires confirmation.

Loading a horizontal scale that requires **Octave wrap** turns **Mode cycle** back on so the saved fingering is playable. Other diagrams leave that setting alone. Tempo and playback mode are not changed.

Chord diagrams remember the grip by its frets, independent of the comfort ranking. Arpeggio diagrams remember the actual starting string, fret and hand region, even if you chose Automatic. Older **Chords & arpeggios** diagrams open in **Chords** and retain their grips. Their musical settings and direction also initialize **Arpeggios** without importing chord-only voicing settings.

## Local data and backups

The desktop app stores your profile in **SQLite**, bundled with FBM. No database server, Office installation or account is needed. Find `FBM.db` in:

- Windows: `%LOCALAPPDATA%\com.ericsamson.fretboardmaster`
- macOS: `~/Library/Application Support/com.ericsamson.fretboardmaster`

**Upgrading from v0.5.0 or earlier:** Start the updated app under the same Windows account, without clearing WebView2 data. On first launch FBM copies your existing preferences, instruments, tunings, diagrams and workspace into SQLite. It verifies the import before committing. The original WebView profile stays untouched as a recovery copy; it is not kept in sync. Subsequent launches use the database, so a deleted instrument or diagram will not reappear on restart.

**Back up or move a profile:** Close all FBM windows before copying `FBM.db`. To restore it, close FBM on the destination, back up any existing database, and place the copy in the destination user's FBM app data folder. Use a compatible app version. Restoring replaces the destination profile; it does not merge libraries. Do not edit or delete individual WebView2 or SQLite journal files.

If opening or importing a profile fails, FBM stops instead of saving a blank profile. Check free space and file permissions, close other copies of FBM, then choose **Reload saved profile**. After a save error, reloading returns to the last committed state; unsaved changes may be lost.

Browser previews still use their own origin's `localStorage`. Desktop development builds use `FBM.dev.db` so testing does not replace an installed profile.

## App updates

The packaged desktop app checks GitHub for a newer stable version once at startup. The fretboard works offline and does not wait for the check. **Later** or Escape skips the update until next launch. **Install update** downloads the matching installer, verifies its signature and version, and restarts the app. No GitHub account is needed.

The original v0.1.0 installers predate the updater. Install v0.1.1 or later manually once, using the same installer type as before.

## Developing in VS Code

The app uses Rust, [Tauri 2](https://tauri.app), React, TypeScript, Vite, Zustand, and Tonal.js. See [Architecture](ARCHITECTURE.md) for the project structure.

### Prerequisites

1. Rust stable. On Windows use MSVC and Visual Studio Build Tools with the **Desktop development with C++** workload. On macOS install Xcode Command Line Tools.
2. Node.js 22.22.2+, 24.15.0+, or 26+ with npm
3. WebView2 on Windows (included with current Windows 10/11)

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

### Publishing a Windows and macOS update

For SignPath enrollment, unsigned rehearsals and Authenticode releases, follow the [SignPath instructions](.github/signpath/README.md). **Do not rebuild signed installers locally.** The procedure below produces updater signatures only.

1. Set the same new stable `X.Y.Z` version in `package.json` and its lockfile, the Cargo workspace and its lockfile, and `src-tauri/tauri.conf.json`.
2. Push the reviewed release commit to `main`. Start [Desktop release builds](.github/workflows/release.yml) **once**, before building anything locally:

   ```powershell
   gh workflow run release.yml --ref main -f runner=macos-26-intel
   ```

   GitHub queues Windows x64 and universal macOS independently. Choose `macos-latest` instead if Intel capacity is limited. Either Mac runner builds both architectures. Each job restores its own Rust dependency cache, runs tests and verifies its packages. The first run populates the caches. If a job fails, rerun the failed job in the same workflow run.

3. Once both jobs succeed, use a clean checkout of the same commit on the Windows signing machine with `npm ci`, GitHub CLI and Windows `tar.exe` available. Supply the numeric GitHub Actions run ID within seven days:

   ```powershell
   $run = Read-Host 'Desktop release builds run ID'
   npm run release:desktop -- $run
   ```

   This checks the workflow, branch, commit, completion and both artifact SHA-256 digests before signing the EXE, MSI and Mac update archive **without rebuilding**. Use a fresh `target/release/fbm-vX.Y.Z` output directory. Keep the Tauri key pair `%USERPROFILE%\.tauri\fbm-updater.key` and `fbm-updater.key.pub` on the signing machine and back it up securely outside the checkout. Neither runner needs the key or release write access.
4. Attach **the EXE, MSI, DMG, `.app.tar.gz` and `latest.json`** from `target/release/fbm-vX.Y.Z/` to a draft GitHub release tagged `vX.Y.Z`. Verify all five uploads and the version-bound updater signatures before publishing as latest stable. Both Darwin architectures use the same archive.

For a Windows-only local build, `npm run release:windows` still compiles and signs the installers. Do not publish its Windows-only feed for a desktop release. `npm run tauri build` alone does not produce updater signatures. Tauri updater signatures do not replace Windows Authenticode signing.

## Project layout

```text
crates/fbm-core/     Pure Rust workspace crate
src-tauri/           Tauri application commands and window configuration
ui/
  src/
    components/      SVG and configuration UI components
    domain/          Pitch, instrument, and legacy data validation modules
    state/           Zustand application store
    test/            Vitest and React Testing Library setup
```
