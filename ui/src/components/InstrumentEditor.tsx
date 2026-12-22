import { useEffect, useRef, useState, type FormEvent } from "react";
import type { FretboardAppearance, InstrumentConfiguration } from "../domain/models";
import { createCustomInstrument, validateInstrumentInput } from "../domain/instruments";
import type { Messages } from "../i18n";

interface InstrumentEditorProps {
  t: Messages;
  open: boolean;
  onClose: () => void;
  onSave: (instrument: InstrumentConfiguration) => void;
}

export function InstrumentEditor({ t, open, onClose, onSave }: InstrumentEditorProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [editedName, setEditedName] = useState<string>();
  const name = editedName ?? t.defaultName;
  const [stringCount, setStringCount] = useState(6);
  const [fretCount, setFretCount] = useState(24);
  const [appearance, setAppearance] = useState<FretboardAppearance>("natural");
  const [openPitches, setOpenPitches] = useState(["E2", "A2", "D3", "G3", "B3", "E4"]);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    if (open && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
    if (!open && dialogRef.current?.open) {
      dialogRef.current.close();
    }
  }, [open]);

  function resizeStrings(count: number) {
    setStringCount(count);
    if (!Number.isInteger(count) || count < 4 || count > 8) return;
    setOpenPitches((current) => {
      const defaults = ["E2", "A2", "D3", "G3", "B3", "E4", "C5", "G5"];
      return Array.from({ length: count }, (_, index) => current[index] ?? defaults[index]);
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const pitches = stringCount === openPitches.length ? openPitches : [];
    const validation = validateInstrumentInput(name, pitches, fretCount, t.validation);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }
    const instrument = createCustomInstrument(name, pitches, fretCount, appearance);
    try {
      onSave(instrument);
    } catch (error) {
      console.error(t.saveError, error);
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
      onCancel={onClose}
      onClose={() => {
        setErrors([]);
        onClose();
      }}
    >
      <form noValidate onSubmit={submit}>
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
          <label>
            <span>{t.name}</span>
            <input value={name} onChange={(event) => setEditedName(event.target.value)} />
          </label>
          <label>
            <span>{t.strings}</span>
            <input type="number" min="4" max="8" value={stringCount} onChange={(event) => resizeStrings(Number(event.target.value))} />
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

        <fieldset className="string-grid">
          <legend>{t.openPitches}</legend>
          {openPitches.map((openPitch, index) => (
            <label key={index}>
              <span>{t.string} {index + 1}</span>
              <input
                value={openPitch}
                placeholder="E2"
                onChange={(event) =>
                  setOpenPitches((current) =>
                    current.map((pitch, pitchIndex) => pitchIndex === index ? event.target.value : pitch),
                  )
                }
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
