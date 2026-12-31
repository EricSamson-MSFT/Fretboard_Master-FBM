import { useEffect, useRef, useState } from "react";
import { INSTRUMENT_PRESETS, matchingTuning, presetTunings } from "../domain/instruments";
import { playerLevels } from "../domain/playerLevels";
import { instrumentName, languageNames, resolveLanguage, tuningName, type Messages } from "../i18n";
import { useAppStore } from "../state/appStore";
import { AudioSettingsGroup } from "./AudioControls";
import { TempoControl } from "./RhythmControls";
import { DeleteInstrumentDialog } from "./DeleteInstrumentDialog";
import { InstrumentEditor } from "./InstrumentEditor";

interface SettingsProps {
  t: Messages;
  focusInstrument: boolean;
  onClose: () => void;
}

export function SettingsDialog({ t, focusInstrument, onClose }: SettingsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLSelectElement>(null);
  const background = useRef<HTMLInputElement>(null);
  const [action, setAction] = useState<"editor" | "delete" | null>(null);
  const {
    language, theme, playerLevel, leftHanded, selectedInstrument: instrument, customInstruments, appearance,
    backgroundColor, setBackgroundColor,
    practice, setPractice,
    setLanguage, setTheme, setPlayerLevel, setLeftHanded, selectInstrument, selectTuning, setAppearance, saveCustomInstrument,
  } = useAppStore();
  const saved = customInstruments.find(item => item.id === instrument.id);
  const tunings = presetTunings(instrument.kind, instrument.strings.length);
  if (saved && !matchingTuning(saved)) tunings.unshift(saved);
  const tuning = matchingTuning(instrument) ?? instrument;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
      if (focusInstrument) picker.current?.focus();
    }
  }, [focusInstrument]);

  useEffect(() => {
    const input = background.current;
    if (!input) return;
    input.value = backgroundColor ?? getComputedStyle(document.documentElement).getPropertyValue("--page").trim();
    // Native change commits the pick once, rather than writing SQLite on every drag.
    const commit = () => setBackgroundColor(input.value);
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [theme, backgroundColor, setBackgroundColor]);

  return (
    <>
      <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title" onClose={onClose}>
        <div className="dialog-header">
          <h1 id="settings-title">{t.settings}</h1>
          <button type="button" className="icon-button" aria-label={t.about.close} onClick={() => dialog.current?.close()}>×</button>
        </div>
        <div className="settings-groups">
          <fieldset className="form-grid">
            <legend>{t.ui.general}</legend>
            <label htmlFor="language">
              {t.language}
              <select id="language" value={language} onChange={event => setLanguage(resolveLanguage(event.currentTarget.value))}>
                {Object.entries(languageNames).map(([code, name]) => (
                  <option key={code} value={code} lang={code}>{name}</option>
                ))}
              </select>
            </label>
            <label htmlFor="theme">
              {t.theme}
              <select id="theme" value={theme} onChange={event => setTheme(event.currentTarget.value as typeof theme)}>
                {Object.entries(t.themes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div className="background-setting">
              <label htmlFor="app-background">{t.ui.background}</label>
              <input ref={background} id="app-background" type="color" />
              <span>{backgroundColor ?? t.themes[theme]}</span>
              <button type="button" className="button" disabled={!backgroundColor}
                onClick={() => setBackgroundColor(null)}>{t.ui.resetBackground}</button>
            </div>
          </fieldset>
          <fieldset className="form-grid">
            <legend>{t.ui.player}</legend>
            <label htmlFor="player-level">
              {t.player.label}
              <select id="player-level" value={playerLevel} onChange={event => setPlayerLevel(playerLevels[event.currentTarget.selectedIndex])}>
                {playerLevels.map(level => <option key={level} value={level}>{t.player[level]}</option>)}
              </select>
            </label>
            <label htmlFor="handedness">
              {t.handedness}
              <select id="handedness" value={leftHanded ? "left" : "right"} onChange={event => setLeftHanded(event.currentTarget.value === "left")}>
                <option value="right">{t.rightHanded}</option>
                <option value="left">{t.leftHanded}</option>
              </select>
            </label>
            <TempoControl t={t} field="defaultBpm" />
            <TempoControl t={t} field="clickVolume" />
            <label className="toggle">
              <input type="checkbox" checked={practice.accent}
                onChange={event => setPractice({ accent: event.currentTarget.checked })} />
              {t.rhythm.accent}
            </label>
          </fieldset>
          <AudioSettingsGroup t={t} />
        </div>
        <fieldset className="instrument-settings form-grid">
          <legend>{t.controls}</legend>
          <label className="instrument-name" htmlFor="instrument-picker">
            {t.instrument}
            <select id="instrument-picker" ref={picker} value={instrument.id} onChange={event => {
              const next = [...INSTRUMENT_PRESETS, ...customInstruments].find(item => item.id === event.currentTarget.value);
              if (next) selectInstrument(next);
            }}>
              {(["guitar", "bass"] as const).map(kind => (
                <optgroup key={kind} label={kind === "guitar" ? t.guitars : t.basses}>
                  {INSTRUMENT_PRESETS.filter(item => item.kind === kind).map(item => (
                    <option key={item.id} value={item.id}>{instrumentName(item, t)}</option>
                  ))}
                </optgroup>
              ))}
              {customInstruments.length > 0 && (
                <optgroup label={t.custom}>
                  {customInstruments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          {tunings.length > 1 ? (
            <label htmlFor="tuning">
              {t.tuning}
              <select id="tuning" value={tuning.id} onChange={event => selectTuning(tunings[event.currentTarget.selectedIndex])}>
                {tunings.map(item => <option key={item.id} value={item.id}>{tuningName(item, instrument.kind, t)}</option>)}
              </select>
            </label>
          ) : (
            <div className="fixed-tuning">{t.tuning}<strong>{tuningName(tuning, instrument.kind, t)}</strong></div>
          )}
          <label htmlFor="neck-finish">
            {t.fretboard}
            <select id="neck-finish" value={appearance} onChange={event => setAppearance(event.currentTarget.value as typeof appearance)}>
              {Object.entries(t.finishes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="instrument-info">
            <span>{t.strings}: <strong>{instrument.strings.length}</strong></span>
            <span>{t.frets}: <strong>{instrument.fretCount}</strong></span>
            <div className="tuning-summary" role="group" aria-label={t.openPitches}>
              {instrument.strings.map(string => <span key={string.id}>{string.openPitchName}</span>)}
            </div>
          </div>
          <div className="instrument-actions">
            <button type="button" className="button" aria-haspopup="dialog" onClick={() => setAction("editor")}>
              <span aria-hidden="true">+</span> {t.customInstrument}
            </button>
            {saved && !instrument.isPreset && (
              <button type="button" className="button delete-instrument" aria-haspopup="dialog" onClick={() => setAction("delete")}>
                {t.deleteInstrument.label}
              </button>
            )}
          </div>
        </fieldset>
        <div className="dialog-actions">
          <span>{t.ui.automatic}</span>
          <button type="button" className="button primary" onClick={() => dialog.current?.close()}>{t.ui.done}</button>
        </div>
      </dialog>
      {action === "editor" && (
        <InstrumentEditor t={t} initialInstrument={instrument} onSave={saveCustomInstrument} onClose={() => setAction(null)} />
      )}
      {action === "delete" && (
        <DeleteInstrumentDialog t={t} onClose={() => setAction(null)} onDeleted={() => {
          setAction(null);
          picker.current?.focus();
        }} />
      )}
    </>
  );
}
