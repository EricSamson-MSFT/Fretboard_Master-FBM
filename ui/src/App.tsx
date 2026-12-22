import { useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Fretboard } from "./components/Fretboard";
import { InstrumentEditor } from "./components/InstrumentEditor";
import { UpdatePrompt } from "./components/UpdatePrompt";
import { INSTRUMENT_PRESETS } from "./domain/instruments";
import { formatPitch } from "./domain/pitch";
import { instrumentName, languageNames, messages, resolveLanguage } from "./i18n";
import { useAppStore } from "./state/appStore";

export default function App() {
  const [editorOpen, setEditorOpen] = useState(false);
  const {
    selectedInstrument,
    customInstruments,
    appearance,
    showNotes,
    theme,
    language: savedLanguage,
    leftHanded,
    selectedPosition,
    selectInstrument,
    saveCustomInstrument,
    setAppearance,
    setShowNotes,
    setTheme,
    setLanguage,
    setLeftHanded,
    setSelectedPosition,
  } = useAppStore();

  const language = resolveLanguage(savedLanguage);
  const t = messages[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
  }, [language, theme]);

  const allInstruments = [...INSTRUMENT_PRESETS, ...customInstruments];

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
            <span>{t.fretboard}</span>
            <select value={appearance} onChange={(event) => setAppearance(event.target.value as typeof appearance)}>
              {Object.entries(t.finishes).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="toggle">
            <input type="checkbox" checked={showNotes} onChange={(event) => setShowNotes(event.target.checked)} />
            <span>{t.showNotes}</span>
          </label>

          <button type="button" className="button primary create-button" onClick={() => setEditorOpen(true)}>
            <span aria-hidden="true">+</span> {t.customInstrument}
          </button>
        </section>

        <section className="workspace">
          <Fretboard
            t={t}
            leftHanded={leftHanded}
            instrument={selectedInstrument}
            appearance={appearance}
            showNotes={showNotes}
            selectedPosition={selectedPosition}
            onPositionSelect={setSelectedPosition}
          />

          <aside className="theory-panel" aria-labelledby="selected-position">
            <p id="selected-position" className="eyebrow">{t.selectedPosition}</p>
            {selectedPosition ? (
              <>
                <div className="pitch-orb">{formatPitch(selectedPosition.pitch).replace(/\d+$/, "")}</div>
                <dl>
                  <div><dt>{t.pitch}</dt><dd>{formatPitch(selectedPosition.pitch)}</dd></div>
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

      {import.meta.env.PROD && isTauri() && <UpdatePrompt t={t} defer={editorOpen} />}
      <InstrumentEditor
        t={t}
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSave={(instrument) => {
          saveCustomInstrument(instrument);
          selectInstrument(instrument);
        }}
      />
    </div>
  );
}
