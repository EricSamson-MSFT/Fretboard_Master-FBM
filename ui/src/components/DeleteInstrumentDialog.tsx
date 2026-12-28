import { useEffect, useRef, useState } from "react";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";
import { desktopStorage } from "../state/desktopStorage";

interface DeleteInstrumentDialogProps {
  t: Messages;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteInstrumentDialog({ t, onClose, onDeleted }: DeleteInstrumentDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [{ selectedInstrument, diagrams, deleteCustomInstrument }] = useState(useAppStore.getState);
  const affected = diagrams.filter(item => item.instrumentId === selectedInstrument.id);
  const text = t.deleteInstrument;

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  async function confirm() {
    setDeleting(true);
    try {
      deleteCustomInstrument(selectedInstrument.id);
      await desktopStorage?.flush();
    } catch (error) {
      console.error(text.failed, error);
      setDeleting(false);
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
      onCancel={event => { if (deleting) event.preventDefault(); }}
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
        <button type="button" autoFocus className="button secondary" disabled={deleting} onClick={() => dialog.current?.close()}>
          {t.cancel}
        </button>
        <button type="button" className="button danger" disabled={deleting} onClick={confirm}>
          {affected.length ? text.confirmAll : text.label}
        </button>
      </div>
    </dialog>
  );
}
