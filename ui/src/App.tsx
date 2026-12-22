import { useEffect, useMemo, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AboutDialog } from "./components/AboutDialog";
import { ChordPanel } from "./components/ChordPanel";
import { DeleteInstrumentDialog } from "./components/DeleteInstrumentDialog";
import { DiagramPanel } from "./components/DiagramPanel";
import { FingeringPanel } from "./components/FingeringPanel";
import { Fretboard } from "./components/Fretboard";
import { InstrumentEditor } from "./components/InstrumentEditor";
import { ScalePanel } from "./components/ScalePanel";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { buildChord, chordFromScale, voiceChord } from "./domain/chords";
import { chordShapes } from "./domain/chordShapes";
import { buildFingerings, fingeringSystems } from "./domain/fingerings";
import { INSTRUMENT_PRESETS, matchingTuning, presetTunings } from "./domain/instruments";
import { playerLevels } from "./domain/playerLevels";
import { formatPitch } from "./domain/pitch";
import { buildScale, describePitch } from "./domain/scales";
import { instrumentName, languageNames, messages, resolveLanguage, tuningName } from "./i18n";
import { useAppStore } from "./state/appStore";

export default function App() {
  const [activeDialog, setActiveDialog] = useState<"editor" | "about" | "delete" | null>(null);
  const instrumentSelect = useRef<HTMLSelectElement>(null);
  const {
    selectedInstrument,
    customInstruments,
    appearance,
    showNotes,
    theme,
    language: savedLanguage,
    leftHanded,
    degreeDisplay,
    playerLevel,
    setPlayerLevel,
    scale: preferences,
    setScale,
    chord: chordSettings,
    setChord,
    selectedPosition,
    selectInstrument,
    selectTuning,
    saveCustomInstrument,
    setAppearance,
    setShowNotes,
    setTheme,
    setLanguage,
    setLeftHanded,
    setDegreeDisplay,
    setSelectedPosition,
  } = useAppStore();

  const language = resolveLanguage(savedLanguage);
  const t = messages[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  const allInstruments = [...INSTRUMENT_PRESETS, ...customInstruments];
  const savedInstrument = customInstruments.find(item => item.id === selectedInstrument.id);
  const tunings = presetTunings(selectedInstrument.kind, selectedInstrument.strings.length);
  if (savedInstrument && !matchingTuning(savedInstrument)) tunings.unshift(savedInstrument);
  const tuningId = matchingTuning(selectedInstrument)?.id ?? selectedInstrument.id;
  const { enabled, parent, familyId, modeIndex } = preferences;
  const scale = useMemo(() => buildScale(parent, familyId, modeIndex), [parent, familyId, modeIndex]);
  const harmony = useMemo(() => {
    if (!chordSettings.enabled) return null;
    const chord = chordSettings.source === "scale"
      ? chordFromScale(scale, chordSettings.scaleDegree, chordSettings.size)
      : buildChord(chordSettings.root, chordSettings.quality);
    const voicing = voiceChord(
      chord, chordSettings.inversion, chordSettings.hiddenDegrees,
      Math.min(...selectedInstrument.strings.map(string => string.openMidi)),
      chordSettings.voicing, chordSettings.octaves,
    );
    const shapes = chordShapes(selectedInstrument, voicing);
    const shape = chordSettings.shape && (shapes[chordSettings.shape.index] ?? shapes[0]);
    return { chord, shapes, shape, voicing: shape?.voicing ?? voicing };
  }, [chordSettings, scale, selectedInstrument]);
  const chord = harmony?.chord;
  const voicing = harmony?.voicing;
  const degrees = chord ? chord.degrees : enabled ? scale.degrees : undefined;
  const overlay = chord ? chordSettings : preferences;
  const selected = selectedPosition && describePitch(selectedPosition.pitch, degrees);
  const degreeName = chord ? t.chords.tone : t.theory.degree;
  const beginner = playerLevel === "beginner";
  const fingering = !chord && enabled ? preferences.fingering : undefined;
  const system = fingering?.system;
  const patterns = useMemo(() => system ? buildFingerings(selectedInstrument, scale, system) : [],
    [selectedInstrument, scale, system]);
  const pattern = fingering && patterns[fingering.index];
  const steps = pattern?.steps.filter(step => !preferences.hiddenDegrees.includes(step.degree)) ?? [];
  const stepIndex = steps.findIndex(step =>
    step.stringIndex === selectedPosition?.stringIndex && step.fret === selectedPosition.fret);
  const selectedFinger = harmony?.shape?.positions.find(p =>
    p.stringIndex === selectedPosition?.stringIndex && p.fret === selectedPosition.fret)?.finger ?? steps[stepIndex]?.finger;
  const practiceNotes = beginner && !fingering ? degrees : undefined;
  const selectedIndex = practiceNotes && selected?.degree ? practiceNotes.indexOf(selected.degree) : -1;
  const nextTone = practiceNotes?.[(selectedIndex + 1) % practiceNotes.length];
  const target = nextTone && (degreeDisplay === "notes"
    ? nextTone.note.name : `${nextTone.note.name} (${nextTone.interval.displayLabel})`);
  const selectedRole = selected?.degree && (selected.degree.number === 1
    ? (chord ? t.chords.root : t.theory.root)
    : selected.degree.number === voicing?.bass.number ? t.chords.bass : `${degreeName} ${selected.degree.number}`);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <span /><span /><span />
          </div>
          <div>
            <strong>Fretboard Master</strong>
            <span className="brand-subtitle">{t.workspace}</span>
          </div>
          <button
            type="button"
            className="button secondary about-button"
            aria-haspopup="dialog"
            onClick={() => setActiveDialog("about")}
          >
            {t.about.label}
          </button>
        </div>
        <fieldset className="settings">
          <legend className="eyebrow">{t.settings}</legend>
          <label htmlFor="player-level">
            {t.player.label}
            <select
              id="player-level"
              value={playerLevel}
              onChange={event => setPlayerLevel(playerLevels[event.currentTarget.selectedIndex])}
            >
              {playerLevels.map(level => <option key={level} value={level}>{t.player[level]}</option>)}
            </select>
          </label>
          <label htmlFor="language">
            {t.language}
            <select id="language" value={language} onChange={(event) => setLanguage(resolveLanguage(event.target.value))}>
              {Object.entries(languageNames).map(([code, name]) => (
                <option key={code} value={code} lang={code}>{name}</option>
              ))}
            </select>
          </label>
          <label htmlFor="theme">
            {t.theme}
            <select id="theme" value={theme} onChange={(event) => setTheme(event.target.value as typeof theme)}>
              {Object.entries(t.themes).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label htmlFor="handedness">
            {t.handedness}
            <select
              id="handedness"
              value={leftHanded ? "left" : "right"}
              onChange={(event) => setLeftHanded(event.target.value === "left")}
            >
              <option value="right">{t.rightHanded}</option>
              <option value="left">{t.leftHanded}</option>
            </select>
          </label>
          <label htmlFor="degree-display">
            {t.theory.degrees}
            <select
              id="degree-display"
              value={degreeDisplay}
              onChange={(event) => setDegreeDisplay(event.currentTarget.value === "notes" ? "notes" : "intervals")}
            >
              <option value="intervals">{t.theory.intervals}</option>
              <option value="notes">{t.theory.notes}</option>
            </select>
          </label>
        </fieldset>
      </header>

      <main>
        <section className="toolbar" aria-label={t.controls}>
          <label>
            <span>{t.instrument}</span>
            <select
              ref={instrumentSelect}
              value={selectedInstrument.id}
              onChange={(event) => {
                const instrument = allInstruments.find((item) => item.id === event.target.value);
                if (instrument) selectInstrument(instrument);
              }}
            >
              {(["guitar", "bass"] as const).map((kind) => (
                <optgroup key={kind} label={kind === "guitar" ? t.guitars : t.basses}>
                  {INSTRUMENT_PRESETS.filter((item) => item.kind === kind).map((item) => (
                    <option key={item.id} value={item.id}>{instrumentName(item, t)}</option>
                  ))}
                </optgroup>
              ))}
              {customInstruments.length > 0 && (
                <optgroup label={t.custom}>
                  {customInstruments.map((item) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {savedInstrument && !selectedInstrument.isPreset && (
            <button
              type="button"
              className="button delete-instrument"
              aria-label={t.deleteInstrument.label}
              title={t.deleteInstrument.label}
              aria-haspopup="dialog"
              onClick={() => setActiveDialog("delete")}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
              </svg>
            </button>
          )}

          {tunings.length > 1 ? (
            <label htmlFor="tuning">
              <span>{t.tuning}</span>
              <select
                id="tuning"
                value={tuningId}
                onChange={event => selectTuning(tunings[event.currentTarget.selectedIndex])}
              >
                {tunings.map(item => (
                  <option key={item.id} value={item.id}>{tuningName(item, selectedInstrument.kind, t)}</option>
                ))}
              </select>
            </label>
          ) : (
            <div className="fixed-tuning">
              <span>{t.tuning}</span>
              <strong>{selectedInstrument.strings.map(string => string.openPitchName).join(" ")}</strong>
            </div>
          )}

          <label>
            <span>{t.fretboard}</span>
            <select value={appearance} onChange={(event) => setAppearance(event.target.value as typeof appearance)}>
              {Object.entries(t.finishes).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label>
            <span>{t.chords.view}</span>
            <select value={chord ? "chords" : "scales"} onChange={e => setChord({ enabled: e.currentTarget.value === "chords" })}>
              <option value="scales">{t.chords.scales}</option>
              <option value="chords">{t.chords.title}</option>
            </select>
          </label>
          {!chord && (
            <label className="toggle">
              <input type="checkbox" checked={enabled} onChange={(event) => setScale({ enabled: event.target.checked })} />
              <span>{t.theory.show}</span>
            </label>
          )}
          {!degrees && (
            <label className="toggle">
              <input type="checkbox" checked={showNotes} onChange={(event) => setShowNotes(event.target.checked)} />
              <span>{t.showNotes}</span>
            </label>
          )}

          <button type="button" className="button primary create-button" onClick={() => setActiveDialog("editor")}>
            <span aria-hidden="true">+</span> {t.customInstrument}
          </button>
        </section>

        {harmony ? (
          <ChordPanel
            t={t}
            level={playerLevel}
            scale={scale}
            chord={harmony.chord}
            voicing={harmony.voicing}
            shapes={harmony.shapes}
            shape={harmony.shape}
            instrument={selectedInstrument}
            preferences={chordSettings}
            degreeDisplay={degreeDisplay}
            selectedPosition={selectedPosition}
            onChange={setChord}
            onSelect={setSelectedPosition}
          />
        ) : enabled && (
          <ScalePanel
            t={t} level={playerLevel} scale={scale} preferences={preferences}
            degreeDisplay={degreeDisplay} onChange={setScale}
          />
        )}
        <section className="workspace">
          <Fretboard
            t={t}
            leftHanded={leftHanded}
            instrument={selectedInstrument}
            appearance={appearance}
            degrees={degrees}
            bassDegree={voicing?.bass.number}
            hiddenDegrees={overlay.hiddenDegrees}
            degreeDisplay={degreeDisplay}
            showNotes={degrees ? !overlay.markersOnly : showNotes}
            patternSteps={harmony?.shape?.positions ?? pattern?.steps}
            showFingers={chord ? chordSettings.shape?.showFingers : fingering?.showFingers}
            selectedPosition={selectedPosition}
            onPositionSelect={setSelectedPosition}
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
                      : chord ? t.chords.outside : t.theory.outside}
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
            ) : !target && !(beginner && pattern) && (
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
            {beginner && pattern && (
              <p className="practice-tip" aria-live="polite">
                <strong>{t.player.practice}</strong>
                {stepIndex === steps.length - 1 ? t.fingering.complete : t.fingering.tryStep(
                  steps[stepIndex + 1].stringIndex + 1, steps[stepIndex + 1].fret, steps[stepIndex + 1].finger,
                )}
              </p>
            )}
          </aside>
        </section>

        {!chord && enabled && (
          <FingeringPanel
            t={t} beginner={beginner} preferences={preferences} scale={scale}
            systems={fingeringSystems(selectedInstrument, scale, playerLevel)}
            patterns={patterns} steps={steps} selectedIndex={stepIndex}
            onChange={setScale} onSelect={setSelectedPosition}
          />
        )}
        <DiagramPanel t={t} />
        <section className="bottom-panel" aria-label={t.details}>
          <div>
            <p className="eyebrow">{t.instrument}</p>
            <h2>{instrumentName(selectedInstrument, t)}</h2>
          </div>
          <div className="detail-stat">
            <span>{t.strings}</span>
            <strong>{selectedInstrument.strings.length}</strong>
          </div>
          <div className="detail-stat">
            <span>{t.frets}</span>
            <strong>{selectedInstrument.fretCount}</strong>
          </div>
          <div className="tuning-summary" aria-label={t.tuning}>
            {selectedInstrument.strings.map((string) => (
              <span key={string.id}>{string.openPitchName}</span>
            ))}
          </div>
        </section>
      </main>

      {import.meta.env.PROD && isTauri() && <UpdatePrompt t={t} defer={activeDialog !== null} />}
      {activeDialog === "about" && <AboutDialog t={t} onClose={() => setActiveDialog(null)} />}
      {activeDialog === "delete" && (
        <DeleteInstrumentDialog
          t={t}
          onClose={() => setActiveDialog(null)}
          onDeleted={() => {
            setActiveDialog(null);
            instrumentSelect.current?.focus();
          }}
        />
      )}
      {activeDialog === "editor" && (
        <InstrumentEditor
          t={t}
          initialInstrument={selectedInstrument}
          onClose={() => setActiveDialog(null)}
          onSave={(instrument) => {
            saveCustomInstrument(instrument);
            selectInstrument(instrument);
          }}
        />
      )}
    </div>
  );
}
