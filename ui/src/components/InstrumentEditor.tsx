import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FretboardAppearance, InstrumentConfiguration } from "../domain/models";
import { createCustomInstrument, instrumentKinds, standardPitches, validateInstrumentInput } from "../domain/instruments";
import type { Messages } from "../i18n";
import { desktopStorage } from "../state/desktopStorage";

interface InstrumentEditorProps {
  t: Messages;
  initialInstrument: InstrumentConfiguration;
  onClose: () => void;
  onSave: (instrument: InstrumentConfiguration) => void;
}

export function InstrumentEditor({ t, initialInstrument, onClose, onSave }: InstrumentEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editedName, setEditedName] = useState<string>();
  const name = editedName ?? t.defaultName;
  const [kind, setKind] = useState(initialInstrument.kind);
  const [stringCount, setStringCount] = useState(initialInstrument.strings.length);
  const [fretCount, setFretCount] = useState(24);
  const [appearance, setAppearance] = useState<FretboardAppearance>("natural");
  const [openPitches, setOpenPitches] = useState(() =>
    standardPitches(kind, stringCount) ?? initialInstrument.strings.map(string => string.openPitchName));
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (dialogRef.current && !dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  function configureStrings(nextKind: InstrumentConfiguration["kind"], count: number) {
    setKind(nextKind);
    setStringCount(count);
    setErrors([]);
    if (!Number.isInteger(count) || count < 4 || count > 8) return;
    const standard = standardPitches(nextKind, count);
    setOpenPitches(current => standard ?? Array.from({ length: count }, (_, index) =>
      nextKind === kind ? current[index] ?? "" : ""));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const pitches = stringCount === openPitches.length ? openPitches : [];
    const validation = validateInstrumentInput(name, pitches, fretCount, t.validation);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    const instrument = createCustomInstrument(name, pitches, fretCount, appearance, kind);
    setSaving(true);
    try {
      onSave(instrument);
      await desktopStorage?.flush();
    } catch (error) {
      console.error(t.saveError, error);
      setSaving(false);
      setErrors([t.saveError]);
      return;
    }
    dialogRef.current?.close();
  }

  return (
    <dialog
      ref={dialogRef}
      className="instrument-dialog"
      aria-labelledby="instrument-editor-title"
      onCancel={event => { if (saving) event.preventDefault(); }}
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} inert={saving}>
        <div className="dialog-header">
          <div>
            <p className="eyebrow">{t.setup}</p>
            <h2 id="instrument-editor-title">{t.create}</h2>
          </div>
          <button type="button" className="icon-button" onClick={() => dialogRef.current?.close()} aria-label={t.close}>×</button>
        </div>

        {errors.length > 0 && (
          <div className="error-panel" role="alert">
            {errors.map((error) => <p key={error}>{error}</p>)}
          </div>
        )}

        <div className="form-grid">
          <label className="instrument-name">
            <span>{t.name}</span>
            <input value={name} onChange={(event) => setEditedName(event.target.value)} />
          </label>
          <label htmlFor="instrument-type">
            <span>{t.instrumentType}</span>
            <select
              id="instrument-type"
              value={kind}
              onChange={event => configureStrings(instrumentKinds[event.currentTarget.selectedIndex], stringCount)}
            >
              {instrumentKinds.map(type => <option key={type} value={type}>{t.instrumentTypes[type]}</option>)}
            </select>
          </label>
          <label>
            <span>{t.strings}</span>
            <input type="number" min="4" max="8" value={stringCount || ""} onChange={event => configureStrings(kind, Number(event.currentTarget.value))} />
          </label>
          <label>
            <span>{t.frets}</span>
            <input type="number" min="12" max="36" value={fretCount} onChange={(event) => setFretCount(Number(event.target.value))} />
          </label>
          <label>
            <span>{t.appearance}</span>
            <select value={appearance} onChange={(event) => setAppearance(event.target.value as FretboardAppearance)}>
              {Object.entries(t.finishes).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>

        <fieldset className="string-grid" aria-describedby="tuning-hint">
          <legend>{t.openPitches}</legend>
          <p id="tuning-hint">{t.tuningHint}</p>
          {openPitches.map((openPitch, index) => (
            <label key={index}>
              <span>{t.string} {index + 1}</span>
              <input
                value={openPitch}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setOpenPitches(current => current.map((pitch, i) => i === index ? value : pitch));
                }}
              />
            </label>
          ))}
        </fieldset>

        <div className="dialog-actions">
          <button type="button" className="button secondary" onClick={() => dialogRef.current?.close()}>{t.cancel}</button>
          <button type="submit" className="button primary">{t.save}</button>
        </div>
      </form>
    </dialog>
  );
}
