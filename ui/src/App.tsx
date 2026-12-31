import { useLayoutEffect, useMemo, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AboutDialog } from "./components/AboutDialog";
import { AppTitleBar } from "./components/AppTitleBar";
import { VolumeControl } from "./components/AudioControls";
import { ArpeggioPanel } from "./components/ArpeggioPanel";
import { ChordPanel } from "./components/ChordPanel";
import { DiagramControls } from "./components/DiagramControls";
import { DiagramPanel } from "./components/DiagramPanel";
import { FingeringPanel } from "./components/FingeringPanel";
import { Fretboard } from "./components/Fretboard";
import { PracticeBar } from "./components/PracticeBar";
import { RhythmControls } from "./components/RhythmControls";
import { arpeggioExercise, exerciseOptions, scaleExercise } from "./domain/exercises";
import { ScalePanel } from "./components/ScalePanel";
import { SettingsDialog } from "./components/SettingsDialog";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { resolveHarmony, voiceChord } from "./domain/chords";
import { arpeggioPaths } from "./domain/arpeggios";
import { chordRegions, chordShapes, selectedShape } from "./domain/chordShapes";
import { buildFingerings, fingeringSystems, scalePaths } from "./domain/fingerings";
import { formatPitch } from "./domain/pitch";
import { buildScale, describePitch } from "./domain/scales";
import { messages, resolveLanguage } from "./i18n";
import { useAppStore } from "./state/appStore";
import { usePractice } from "./state/usePractice";

function backgroundStyle(color: string) {
  const [r, g, b] = [1, 3, 5].map(offset => {
    const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const light = luminance >= 0.18;
  // Keep secondary labels and links at 4.5:1 even on mid-tone backgrounds.
  const ink = light ? "#000" : "#fff";
  return {
    backgroundColor: color,
    color: ink,
    colorScheme: light ? "light" : "dark",
    "--page": color,
    "--text": ink,
    "--muted": luminance >= 0.5 ? "#374151" : luminance <= 0.06 ? "#cbd5e1" : ink,
    "--accent": luminance >= 0.5 ? "#3730a3" : luminance <= 0.06 ? "#c7d2fe" : ink,
    "--shade": light ? "white" : "black",
  };
}

export default function App() {
  const [activeDialog, setActiveDialog] = useState<"settings" | "about" | "instrument" | null>(null);
  const {
    selectedInstrument,
    appearance,
    showNotes,
    theme,
    backgroundColor,
    language: savedLanguage,
    leftHanded,
    degreeDisplay,
    playerLevel,
    practice, audio,
    setPractice,
    view,
    arpeggio, setArpeggio,
    scale: preferences,
    setScale,
    chord: chordSettings,
    setChord,
    setChordGrip,
    setPathAnchor,
  } = useAppStore();

  const language = resolveLanguage(savedLanguage);
  const t = messages[language];

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  const { enabled, parent, familyId, modeIndex } = preferences;
  const scale = useMemo(() => buildScale(parent, familyId, modeIndex), [parent, familyId, modeIndex]);
  const tones = view === "arpeggios" ? arpeggio : chordSettings;
  const chord = useMemo(() => {
    if (view === "scales") return null;
    return resolveHarmony(scale, tones);
  }, [view, tones, scale]);
  const harmony = useMemo(() => {
    if (view !== "chords" || !chord) return null;
    const lowest = Math.min(...selectedInstrument.strings.map(string => string.openMidi));
    const voicing = voiceChord(
      chord, chordSettings.inversion, chordSettings.hiddenDegrees, lowest,
      chordSettings.voicing, chordSettings.octaves,
    );
    const shapes = chordShapes(selectedInstrument, voicing);
    const shape = selectedShape(shapes, chordSettings.shape);
    const grips = shape && {
      current: shape,
      choices: chordRegions(selectedInstrument, chord, chordSettings, shapes, playerLevel !== "beginner"),
      onChange: setChordGrip,
    };
    const canPlayRootless = (!shapes.length || shapes[0].difficulty === "stretch") && chordSettings.voicing === "rooted" &&
      chordShapes(selectedInstrument, voiceChord(chord, 1, [], lowest, "rootless")).length > 0;
    const hiddenDegrees = [...chordSettings.hiddenDegrees, ...voicing.omitted.map(tone => tone.number)];
    return { chord, shapes, shape, grips, voicing, canPlayRootless, hiddenDegrees };
  }, [view, chordSettings, chord, selectedInstrument, playerLevel, setChordGrip]);
  const voicing = harmony?.shape?.voicing ?? harmony?.voicing;
  const overlay = chord ? tones : preferences;
  const degreeName = view === "arpeggios" ? t.path.tone : chord ? t.chords.tone : t.theory.degree;
  const beginner = playerLevel === "beginner";
  const fingering = !chord && enabled ? preferences.fingering : undefined;
  const path = fingering?.path;
  const options = useMemo(() => exerciseOptions(practice, scale, view === "arpeggios" ? arpeggio : undefined, path, beginner, selectedInstrument),
    [practice, scale, view, arpeggio, path, beginner, selectedInstrument]);
  const routes = useMemo(() => view === "arpeggios" && chord
    ? arpeggioPaths(selectedInstrument, chord, { ...arpeggio, descending: options.order === "down" })
    : null, [view, chord, selectedInstrument, arpeggio, options.order]);
  const scaleRoutes = useMemo(() => path ? scalePaths(selectedInstrument, scale, path, options.cycle) : undefined,
    [selectedInstrument, scale, path, options.cycle]);
  const system = path ? undefined : fingering?.system;
  const patterns = useMemo(() => system ? buildFingerings(selectedInstrument, scale, system) : [],
    [selectedInstrument, scale, system]);
  const pattern = scaleRoutes ?? (fingering && patterns[fingering.index]);
  const activeRoute = routes ?? scaleRoutes;
  const exercise = useMemo(() => routes && chord
    ? arpeggioExercise(selectedInstrument, scale, chord, arpeggio, routes, options)
    : scaleExercise(selectedInstrument, scale, pattern?.steps ?? [], preferences.hiddenDegrees, options, path, scaleRoutes),
    [selectedInstrument, scale, chord, arpeggio, routes, options, pattern, preferences.hiddenDegrees, path, scaleRoutes]);
  const { steps } = exercise;
  const scripted = options.cycle || options.pattern !== "run" || options.order === "alternate";
  const transport = usePractice(exercise, activeDialog !== null, scripted, !!options.strings);
  const { index: stepIndex, position: selectedPosition } = transport;
  const locked = options.hand !== undefined;
  const phrase = transport.phrase ?? (locked ? exercise.phrases[0] : undefined);
  function changeRegion(hand: number | undefined) {
    transport.stop();
    setPractice(routes ? { arpeggioHand: hand } : { scaleHand: hand });
  }
  const lock = options.hand === undefined ? undefined : { hand: options.hand, min: routes ? 0 : 1, onChange: changeRegion };
  const currentScale = phrase?.scale ?? scale;
  const degrees = phrase?.chord?.degrees ?? chord?.degrees ?? (enabled ? currentScale.degrees : undefined);
  const shownSteps = phrase?.steps ?? (transport.status || locked || (options.strings && !options.cycle) ? steps :
    routes?.steps ?? pattern?.steps.filter(s => !preferences.hiddenDegrees.includes(s.degree)) ?? []);
  const shownIndex = transport.loading ? -1 : transport.status ? stepIndex - (phrase?.offset ?? 0) : shownSteps.findIndex(step =>
    step.stringIndex === selectedPosition?.stringIndex && step.fret === selectedPosition.fret);
  const movingStep = options.strings && shownSteps[shownIndex];
  const startAnchor = activeRoute?.anchors[activeRoute.index];
  const following = options.strings && (transport.status || path?.complete ||
    (movingStep && movingStep.hand !== startAnchor?.hand));
  const practiceAnchor = following ? movingStep ?? startAnchor : phrase?.anchor;
  const selected = selectedPosition && describePitch(selectedPosition.pitch, degrees);
  const selectedFinger = harmony?.shape?.positions.find(p =>
    p.stringIndex === selectedPosition?.stringIndex && p.fret === selectedPosition.fret)?.finger ?? shownSteps[shownIndex]?.finger;
  const practiceNotes = beginner && !fingering && !routes ? degrees : undefined;
  const selectedIndex = practiceNotes && selected?.degree ? practiceNotes.indexOf(selected.degree) : -1;
  const nextTone = practiceNotes?.[(selectedIndex + 1) % practiceNotes.length];
  const target = nextTone && (degreeDisplay === "notes"
    ? nextTone.note.name : `${nextTone.note.name} (${nextTone.interval.displayLabel})`);
  const selectedRole = selected?.degree && (selected.degree.number === 1
    ? (chord ? t.chords.root : t.theory.root)
    : selected.degree.number === voicing?.bass.number ? t.chords.bass : `${degreeName} ${selected.degree.number}`);

  return (
    <div className="app-shell" data-custom-background={backgroundColor ? "" : undefined}
      style={backgroundColor ? backgroundStyle(backgroundColor) : undefined}>
      <AppTitleBar t={t} instrument={selectedInstrument} onOpen={setActiveDialog} />
      <main>
        <DiagramControls t={t} hasFingering={locked ? !!steps.length : !!(routes?.steps.length || harmony?.shape || pattern?.steps.length)}>
          {routes && chord ? (
            <ArpeggioPanel
              t={t} level={playerLevel} scale={scale} chord={chord} instrument={selectedInstrument}
              phrase={phrase} cycle={options.cycle} order={options.order} lock={lock} previous={transport.previous}
              preferences={arpeggio} routes={routes} degreeDisplay={degreeDisplay} selectedIndex={shownIndex}
              onChange={setArpeggio} onSelect={transport.select} playing={transport.playing}
            />
          ) : harmony ? (
            <ChordPanel
              t={t} level={playerLevel} scale={scale} chord={harmony.chord}
              voicing={harmony.voicing} shapes={harmony.shapes} shape={harmony.shape}
              canPlayRootless={harmony.canPlayRootless} stringCount={selectedInstrument.strings.length}
              preferences={{ ...chordSettings, hiddenDegrees: harmony.hiddenDegrees }}
              degreeDisplay={degreeDisplay} onChange={change => { transport.stop(); setChord(change); }}
            />
          ) : enabled && (
            <ScalePanel t={t} level={playerLevel} scale={currentScale} preferences={preferences}
              degreeDisplay={degreeDisplay} onChange={setScale}>
              <FingeringPanel
                t={t} beginner={beginner} preferences={preferences} scale={currentScale}
                practiceRegion={practiceAnchor?.hand} startNote={scale.mode.tonic.name}
                options={options} onOrder={scaleOrder => setPractice({ scaleOrder })} previous={transport.previous}
                lock={lock}
                instrument={selectedInstrument} routes={scaleRoutes}
                systems={fingeringSystems(selectedInstrument, scale, playerLevel)}
                patterns={patterns} steps={shownSteps} selectedIndex={shownIndex}
                onChange={setScale} playing={transport.playing}
              />
            </ScalePanel>
          )}
        </DiagramControls>
        <section className={steps.length ? "workspace with-practice" : "workspace"}>
          <Fretboard
            t={t}
            leftHanded={leftHanded}
            instrument={selectedInstrument}
            appearance={appearance}
            degrees={degrees}
            bassDegree={voicing?.bass.number}
            hiddenDegrees={harmony?.hiddenDegrees ?? overlay.hiddenDegrees}
            degreeDisplay={degreeDisplay}
            showNotes={degrees ? !overlay.markersOnly : showNotes}
            patternSteps={phrase?.positions ?? (locked ? [] : routes?.steps ?? harmony?.shape?.positions ?? pattern?.steps)}
            showFingers={routes ? arpeggio.showFingers : chord ? chordSettings.shape?.showFingers : fingering?.showFingers}
            arpeggio={!!routes}
            routes={phrase || locked || following ? undefined : activeRoute}
            practiceAnchor={practiceAnchor}
            practiceStep={phrase?.wrapped ? movingStep : undefined}
            lock={lock}
            grips={harmony?.grips}
            onAnchorChange={setPathAnchor}
            onPreview={transport.preview}
            selectedPosition={selectedPosition}
            practicing={!!transport.status}
            onPositionSelect={transport.select}
          />

          <aside className="theory-panel" aria-labelledby="selected-position">
            <p id="selected-position" className="eyebrow">{t.selectedPosition}</p>
            {selectedPosition && selected ? (
              <>
                <div className="pitch-orb">{selected.pitch.pitchClass.name}</div>
                {degrees && (
                  <p className="selected-degree">
                    {selected.degree
                      ? `${selectedRole} · ${t.theory.interval} ${selected.degree.interval.displayLabel}`
                      : routes ? t.path.outside : chord ? t.chords.outside : t.theory.outside}
                  </p>
                )}
                <dl>
                  <div><dt>{t.pitch}</dt><dd>{formatPitch(selected.pitch)}</dd></div>
                  <div><dt>{t.string}</dt><dd>{selectedPosition.stringIndex + 1}</dd></div>
                  <div><dt>{t.fret}</dt><dd>{selectedPosition.fret}</dd></div>
                  {selectedFinger !== undefined && <div><dt>{t.fingering.finger}</dt><dd>{selectedFinger}</dd></div>}
                  {!beginner && <div><dt>MIDI</dt><dd>{selectedPosition.pitch.midi}</dd></div>}
                </dl>
              </>
            ) : !target && !(beginner && steps.length) && (
              <p className="panel-empty">{t.selectPosition}</p>
            )}
            {target && (
              <p className="practice-tip" aria-live="polite">
                <strong>{t.player.practice}</strong>
                {selected?.degree
                  ? t.player.next(selected.degree.note.name, target)
                  : t.player.find(target)}
              </p>
            )}
            {beginner && steps.length > 0 && !transport.status && (
              <p className="practice-tip" aria-live="polite">
                <strong>{t.player.practice}</strong>
                {stepIndex === steps.length - 1 ? (routes ? t.path.complete : t.fingering.complete) : t.fingering.tryStep(
                  steps[stepIndex + 1].stringIndex + 1, steps[stepIndex + 1].fret, steps[stepIndex + 1].finger,
                )}
              </p>
            )}
          </aside>
        </section>

        {transport.audioError && <p className="audio-message" aria-live="polite">{t.audio.failed}</p>}
        {(routes || (view === "scales" && enabled)) ? (
          <PracticeBar t={t} transport={transport} exercise={exercise} options={options} currentScale={currentScale}
            initialHand={startAnchor?.hand ?? path?.anchor?.hand ?? (routes && arpeggio.anchor?.hand) ?? 1}
            onRegionChange={changeRegion}
            needsPattern={!routes && !fingering} arpeggio={!!routes} />
        ) : (
          <section className="practice-bar audition" aria-label={t.audio.title}>
            <RhythmControls t={t} transport={transport} standaloneOnly />
            {voicing && (
              <>
                <button type="button" className="button primary" disabled={audio.muted}
                  onClick={() => transport.auditionChord(voicing.pitches, false)}>{t.audio.chord}</button>
                <button type="button" className="button" disabled={audio.muted}
                  onClick={() => {
                    const strings = harmony?.shape?.positions;
                    const pitches = strings ? [...strings].sort((a, b) => a.stringIndex - b.stringIndex).map(p => p.pitch)
                      : voicing.pitches;
                    transport.auditionChord(pitches, true);
                  }}>{t.audio.strum}</button>
                <button type="button" className="button" onClick={transport.stop}>{t.practice.stop}</button>
                <span>{t.audio.register}: {[t.audio.original, t.audio.octave, t.audio.twoOctaves][audio.register]}</span>
              </>
            )}
            <VolumeControl t={t} onPreview={transport.previewVolume} />
          </section>
        )}
        <DiagramPanel t={t} canSave={!activeRoute || activeRoute.steps.length > 0} chordFrets={harmony?.shape?.frets} />
      </main>

      {import.meta.env.PROD && isTauri() && <UpdatePrompt t={t} defer={activeDialog !== null || transport.playing || transport.solo} />}
      {activeDialog === "about" && <AboutDialog t={t} onClose={() => setActiveDialog(null)} />}
      {(activeDialog === "settings" || activeDialog === "instrument") && (
        <SettingsDialog t={t} focusInstrument={activeDialog === "instrument"} onClose={() => setActiveDialog(null)} />
      )}
    </div>
  );
}
