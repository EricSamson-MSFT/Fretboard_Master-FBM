# Fretboard Master

An offline Windows and macOS desktop app for exploring guitar and bass fretboards.

## Install on Windows x64

Download the **setup.exe** or **.msi** installer from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest). You only need one. The development tools below are not required to run the app.

To uninstall, open **Windows Settings → Apps → Installed apps**, find **Fretboard Master** and choose **Uninstall**.

## Install on macOS (Apple Silicon and Intel)

Download the universal **.dmg** from [GitHub Releases](https://github.com/EricSamson-MSFT/Fretboard_Master-FBM/releases/latest) on macOS 13.3 or newer. Open the disk image and drag **Fretboard Master** into Applications. The `.app.tar.gz` archive is for automatic updates, not manual installation.

**This Mac build is ad-hoc signed, not Developer ID signed or notarized by Apple.** macOS may block first launch. To uninstall, quit FBM and move the app from Applications to the Trash.

## Code signing policy

FBM is open source under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). The v0.5.1 Windows installers and macOS update archive have Tauri updater signatures. These do not replace Windows Authenticode or Apple Developer ID signing. **FBM has not yet applied to SignPath Foundation.** The following policy is proposed for future Authenticode-signed releases:

- Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).
- Author, reviewer of external contributions, and signing approver: [Erix (repository owner)](https://github.com/EricSamson-MSFT). Signing requires manual approval of the reviewed source and GitHub-hosted build. The certificate identifies SignPath Foundation, not the app author.
- **Privacy:** Instruments, diagrams and settings stay on this device. The packaged app automatically checks GitHub for updates at startup. Only after consent does it download an installer. These requests expose normal connection information such as IP address and user agent to GitHub and its download infrastructure; see [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). FBM does not send practice data to SignPath.

## Using Fretboard Master

Choose a guitar or bass preset, or open **Custom instrument**. Choose **Instrument type** and **Strings** before editing pitches. Standard pitches are filled in from low to high, including octaves:

| Instrument | Open strings |
| --- | --- |
| 4-string bass | E1 A1 D2 G2 |
| 5-string bass | B0 E1 A1 D2 G2 |
| 6-string bass | B0 E1 A1 D2 G2 C3 |
| 6-string guitar | E2 A2 D3 G3 B3 E4 |

Seven- and eight-string guitars add a low B1 or F#1 and B1. Edit any pitch before saving, or choose **Other** for manual tuning. Select a fretboard position to inspect its pitch, string, fret, and MIDI number.

**Tuning** switches between compatible presets, including Standard and Drop D for four-string bass and six-string guitar. On a custom instrument this keeps the name, fret count and finish. **Saved tuning** restores manually entered pitches when they differ from the presets. Older custom instruments keep their original pitches and offer presets by string count, labeled with the instrument name. When no alternative is available, the toolbar displays the open pitches instead of a disabled menu.

To delete a custom instrument, select it and click the **Delete instrument** trash icon beside **Instrument**. Review the list of saved diagrams that use it. Confirming permanently deletes the instrument and those diagrams together, then selects a built-in preset. **Cancel** keeps everything. Built-in presets cannot be deleted.

The neck is narrower at the nut and widens toward the higher frets. Its height follows the string count, with slightly wider spacing on bass presets. Inlays repeat every 12 frets: single dots at 3, 5, 7, 9, then 15, 17, 19, 21, and so on, with double dots at 12, 24, and 36. They remain visible when note names are hidden.

Choose **Settings → Language** in the header to switch between English (default), Français, Español, Deutsch, and Italiano. The change takes effect immediately and is saved locally. All translations work offline. Custom instrument names and note spelling stay unchanged.

**Settings → Handedness** defaults to **Right-handed**. Choose **Left-handed** to put the nut and open strings on the right, with fret numbers increasing to the left. The high string stays on top. This preference is saved locally for all instruments and does not change their tunings.

Select **About** next to the app name to see the version, author (Erix), [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0) information, and disclaimer.

### Player level

Choose **Settings → Player level** at any time. New players start in **Beginner**. If you already have saved FBM settings from before this feature, you start in **Advanced** so you keep the full workspace.

| Level | Scales | Chords and practice |
| --- | --- | --- |
| Beginner | Major, its relative natural minor, and major and minor pentatonic | Major and minor triad shapes in root position, ascending arpeggios and a **Try this** prompt |
| Intermediate | All major modes and pentatonic rotations, plus major and minor blues | All four triads, major, dominant, minor and half-diminished sevenths, scale-derived chords, inversions, Drop 2, filters and both arpeggio directions |
| Advanced | All 11 families, including harmonic minor, jazz melodic minor, whole tone, diminished and chromatic | All 12 chord types, Drop 3, Drop 2 & 4 and individual octave shifts |

Start in Beginner by selecting a gold root on the neck. The prompt suggests the next note of the active scale or chord. To try A natural minor, select C as the parent tonality, Major as the family, and A Natural minor as the mode.

Each level remembers its own scale and chord choices. Instruments, tunings, notation, handedness, languages and themes remain available at every level. Saved diagrams are never rewritten when you change levels. If a diagram needs additional controls, the library shows the minimum level required to load it.

### Scales and relative modes

**Show scale** starts with C major. Turn it off to return to the full fretboard with optional note names. The following example uses Intermediate or Advanced.

1. Choose **Tonality** and **Scale family** to set the parent scale. For example, select G and Major.
2. Choose **Mode → A Dorian**. The parent notes stay the same, but the gold root moves to A. The notes are now A B C D E F# G, with intervals 1 2 b3 4 5 6 b7. To play D Dorian, choose C major as the parent.
3. **Settings → Scale degrees** switches both the degree checkboxes and fretboard between **Intervals** (default) and **Notes**. This choice applies across instruments and scales. **Markers only** hides the fretboard labels without changing the checkboxes or your preferred notation.
4. Uncheck a degree to hide it across all strings and octaves, or use **Clear** and select just the degrees you want. **Show all** restores the whole scale.
5. Select an open string (fret 0) or any fret to inspect the sounding pitch, MIDI number, and scale membership. The tuning labels show the physical open strings; the markers use the scale's spelling.

The catalog includes all seven modes of major, harmonic minor and ascending jazz melodic minor; all five rotations of major and minor pentatonic; major and minor blues; whole tone; both diminished patterns; and chromatic. Scales without additional modes have a fixed mode selector. The key signature belongs to the parent key, so raised minor degrees are not added to the signature. Symmetric and chromatic scales have no assigned key signature.

Scale settings are saved locally. Changing the tonality or scale family starts on the first mode (Ionian for major). All degrees are restored when the mode or family changes. Switching instruments keeps your mode and degree filter.

### Scale fingerings

In **Scales**, enable **Show scale** and choose **Fingering** below the fretboard. **Full neck** is the default. A pattern highlights only its exact string and fret positions. Select a marked note or use **Next note** and the previous-note arrow to move through the sequence in either direction. The sequence wraps at each end.

- **Beginner → Guided position**: play one octave from the modal root to the next root. **Try this** suggests the next string, fret and finger. For example, on standard guitar the first C major pattern starts on the A string at fret 3 with finger 2. FBM numbers strings from the lowest string (1).
- **Intermediate and Advanced → One octave**: choose another starting string and fret range. Positions use one finger per fret, preferring minimal movement.
- **CAGED**: on six-string guitars with standard string intervals, explore the five overlapping C, A, G, E and D shapes. Shape names refer to the parent major chord, not a new tonality. Major modes and pentatonic rotations keep the parent shapes, with the selected tonic in gold. Minor pentatonic uses its relative major shapes. Drop D changes the geometry, so CAGED is not offered there.
- **3 notes per string**: play three consecutive scale notes on every string of a seven-note scale pattern. A root start is offered first when it fits. The index-finger position shows when to shift instead of stretching.
- **Bass · 1-2-4**: on bass, cover three consecutive frets with index, middle and little fingers. Small shifts connect the notes of the octave.

Intermediate and Advanced have the same systems for compatible tunings and scales. Advanced also has the full scale catalog. Some unusual tunings or short necks may not fit a complete pattern.

**Finger numbers** replaces the marker labels for this pattern only: 0 is an open string, 1 index, 2 middle, 3 ring and 4 little finger. Turn it off to return to notes or intervals. **Markers only** takes precedence. Filtering degrees skips the hidden steps without changing the underlying fingering. Changing keys, modes or instruments starts the first compatible pattern or returns to Full neck.

### Chords and arpeggios

Choose **View → Chords & arpeggios**. Beginner offers direct chord selection. Intermediate and Advanced offer two ways to build a chord:

- **Root and quality**: choose the root and one of the triads or seventh chords available at your level.
- **Current scale**: choose a seven-note family and mode in **Scales** first. Then choose a scale degree and either a triad or a seventh chord. FBM stacks thirds using the full mode, even if you hid some notes in the scale view. For example, degree II of C Ionian gives Dm or Dm7.

**Inversion** changes the bass without changing the root. For example, Cmaj7/E has E in the bass. Gold marks the root, and teal marks the inversion's bass pitch class. Uncheck chord tones to study a subset. If you hide the bass, the first remaining tone becomes the bass. At least one tone must remain.

On **Full neck**, the **Arpeggio** runs through the voices and closes on the next bass octave above the highest voice. Select a pitch to locate all occurrences of that exact pitch on the neck. The inspector selects a lowest-fret match. Unavailable pitches are disabled. This is a visual exercise, not audio playback.

### Voicings and chord shapes

In **Chords & arpeggios**, look above the neck for **Chord shape**. Choose a numbered grip instead of **Full neck** to see exactly which strings to play. The numbers in the menu are frets in string order, lowest string first: **×** means mute and **0** means open. **Finger numbers** switches the fretboard labels to suggested fingers. Select an arpeggio note to inspect the exact string used in the grip. In shape view the sequence plays just the held notes, without an extra closing note.

At **Intermediate** or **Advanced**, choose **Voicing**. The **Inversion** selector always chooses the final sounding bass, not the starting close chord. For example, select Standard Guitar, C, Major seventh and Root position:

| Voicing | Low to high | Available from |
| --- | --- | --- |
| Close | C E G B | Intermediate |
| Drop 2 | C G B E | Intermediate |
| Drop 3 | C B E G | Advanced |
| Drop 2 & 4 | C G E B | Advanced |

Try **Drop 2** and choose **× 3 5 4 5 ×**. On a standard four-string bass try **8 10 9 9**. Drop 2 also works with triads. Drop 3 and Drop 2 & 4 require seventh chords. Filtering removes tones from the chosen arrangement without closing the gaps.

At **Advanced**, expand **Octave shifts** to move individual tones down or up one octave. Choices that would change the selected bass are disabled. **Reset shifts** restores the preset spacing. Changing inversion, voicing, chord structure or tone filters clears manual shifts.

FBM looks for the same spacing in playable registers, using one string per tone and up to four consecutive frets for the fretted notes. Open strings do not count toward the stretch. Grips are suggestions; check that they feel comfortable. If no grip fits, the full-neck view remains available. Try another inversion, voicing or tuning.

### Saved diagrams

Enter a unique **Diagram name** and select **Save diagram**. Choose a saved diagram and **Load** to restore the instrument, neck finish, view, filters, fingering system, pattern, finger labels, inversion, voicing, octave shifts, chord shape, arpeggio direction and selected position. Language, theme, handedness and degree notation remain your current settings. Diagrams stay on this device. **Delete** requires confirmation.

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
2. Push the reviewed release commit. Run the [macOS universal workflow](.github/workflows/macos.yml) on that commit. The hosted Mac checks both architectures and the ad-hoc signatures in the app, DMG and updater archive. It never receives FBM's updater private key.
3. On the Windows signing machine, check out the same clean commit. Verify the successful workflow run's `headSha` matches `git rev-parse HEAD`, then download and check its files against the hashes printed in the run log:

   ```powershell
   $sha = git rev-parse HEAD
   gh run download <RUN_ID> -n "fbm-macos-$sha" -D ".\target\macos\$sha"
   Get-FileHash ".\target\macos\$sha\*"
   npm run release:windows -- --include-macos
   ```

4. The release script uses the Tauri key pair `%USERPROFILE%\.tauri\fbm-updater.key` and `fbm-updater.key.pub`. Keep a secure backup outside the checkout. Never publish the private key or replace it for an ordinary release.
5. Attach **the EXE, MSI, DMG, `.app.tar.gz` and `latest.json`** from `target/release/fbm-vX.Y.Z/` to a draft GitHub release tagged `vX.Y.Z`. Verify all five uploads and the version-bound updater signatures before publishing as latest stable. Both Darwin architectures use the same archive. Omitting `--include-macos` produces a Windows-only feed.

`npm run tauri build` alone is for local installer builds, not publishing updates. Tauri updater signatures do not replace Windows Authenticode signing.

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
