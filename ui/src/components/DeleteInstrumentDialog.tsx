import { useEffect, useRef, useState } from "react";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";

interface DeleteInstrumentDialogProps {
  t: Messages;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteInstrumentDialog({ t, onClose, onDeleted }: DeleteInstrumentDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const { selectedInstrument, diagrams, deleteCustomInstrument } = useAppStore();
  const affected = diagrams.filter(item => item.instrumentId === selectedInstrument.id);
  const text = t.deleteInstrument;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  function confirm() {
    try {
      deleteCustomInstrument(selectedInstrument.id);
    } catch (error) {
      console.error(text.failed, error);
      setFailed(true);
      return;
    }
    dialog.current?.close();
    onDeleted();
  }

  return (
    <dialog
      ref={dialog}
      className="instrument-dialog delete-dialog"
      aria-labelledby="delete-title"
      aria-describedby="delete-warning"
      onClose={onClose}
    >
      <h1 id="delete-title">{text.title(selectedInstrument.name)}</h1>
      <p id="delete-warning">
        {text.warning}
        {affected.length > 0 && ` ${text.diagrams} (${affected.length}):`}
      </p>
      {affected.length > 0 && (
        <ul aria-label={text.diagrams}>
          {affected.map(item => <li key={item.name}>{item.name}</li>)}
        </ul>
      )}
      {failed && <p className="error-panel" role="alert">{text.failed}</p>}
      <div className="dialog-actions">
        <button type="button" autoFocus className="button secondary" onClick={() => dialog.current?.close()}>
          {t.cancel}
        </button>
        <button type="button" className="button danger" onClick={confirm}>
          {affected.length ? text.confirmAll : text.label}
        </button>
      </div>
    </dialog>
  );
}
