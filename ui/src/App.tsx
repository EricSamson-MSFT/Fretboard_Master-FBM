import { useEffect, useMemo, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { AboutDialog } from "./components/AboutDialog";
import { ChordPanel } from "./components/ChordPanel";
import { DiagramPanel } from "./components/DiagramPanel";
import { Fretboard } from "./components/Fretboard";
import { InstrumentEditor } from "./components/InstrumentEditor";
import { ScalePanel } from "./components/ScalePanel";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { buildChord, chordFromScale, voiceChord } from "./domain/chords";
import { INSTRUMENT_PRESETS } from "./domain/instruments";
import { formatPitch } from "./domain/pitch";
import { buildScale, describePitch } from "./domain/scales";
import { instrumentName, languageNames, messages, resolveLanguage } from "./i18n";
import { useAppStore } from "./state/appStore";

export default function App() {
  const [activeDialog, setActiveDialog] = useState<"editor" | "about" | null>(null);
  const {
    selectedInstrument,
    customInstruments,
    appearance,
    showNotes,
    theme,
    language: savedLanguage,
    leftHanded,
    degreeDisplay,
    scale: preferences,
    setScale,
    chord: chordSettings,
    setChord,
    selectedPosition,
    selectInstrument,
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
  const tunings = selectedInstrument.isPreset
    ? INSTRUMENT_PRESETS.filter((item) =>
        item.kind === selectedInstrument.kind && item.strings.length === selectedInstrument.strings.length)
    : [selectedInstrument];
  const { enabled, parent, familyId, modeIndex } = preferences;
  const scale = useMemo(() => buildScale(parent, familyId, modeIndex), [parent, familyId, modeIndex]);
  const chord = !chordSettings.enabled ? null : chordSettings.source === "scale"
    ? chordFromScale(scale, chordSettings.scaleDegree, chordSettings.size)
    : buildChord(chordSettings.root, chordSettings.quality);
  const voicing = chord && voiceChord(
    chord, chordSettings.inversion, chordSettings.hiddenDegrees,
    Math.min(...selectedInstrument.strings.map(string => string.openMidi)),
  );
  const degrees = chord ? chord.degrees : enabled ? scale.degrees : undefined;
  const overlay = chord ? chordSettings : preferences;
  const selected = selectedPosition && describePitch(selectedPosition.pitch, degrees);
  const degreeName = chord ? t.chords.tone : t.theory.degree;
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

          <label>
            <span>{t.tuning}</span>
            <select
              value={selectedInstrument.id}
              disabled={tunings.length === 1}
              onChange={(event) => selectInstrument(tunings[event.currentTarget.selectedIndex])}
            >
              {tunings.map((item) => (
                <option key={item.id} value={item.id}>
                  {!item.isPreset ? t.custom : item.id.endsWith("-drop-d") ? "Drop D" : t.theory.standard}
                </option>
              ))}
            </select>
          </label>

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

        {chord && voicing ? (
          <ChordPanel
            t={t}
            scale={scale}
            chord={chord}
            voicing={voicing}
            instrument={selectedInstrument}
            preferences={chordSettings}
            degreeDisplay={degreeDisplay}
            selectedMidi={selectedPosition?.pitch.midi}
            onChange={setChord}
            onSelect={setSelectedPosition}
          />
        ) : enabled && (
          <ScalePanel t={t} scale={scale} preferences={preferences} degreeDisplay={degreeDisplay} onChange={setScale} />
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
                  <div><dt>MIDI</dt><dd>{selectedPosition.pitch.midi}</dd></div>
                </dl>
              </>
            ) : (
              <p className="panel-empty">{t.selectPosition}</p>
            )}
          </aside>
        </section>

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
      <InstrumentEditor
        t={t}
        open={activeDialog === "editor"}
        onClose={() => setActiveDialog(null)}
        onSave={(instrument) => {
          saveCustomInstrument(instrument);
          selectInstrument(instrument);
        }}
      />
    </div>
  );
}
