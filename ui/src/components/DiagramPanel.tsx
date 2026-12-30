import { useState, type FormEvent } from "react";
import { requiredUpgrade } from "../domain/playerLevels";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";
import { desktopStorage } from "../state/desktopStorage";

interface DiagramPanelProps {
  t: Messages;
  canSave: boolean;
  chordFrets?: (number | null)[];
}

export function DiagramPanel({ t, canSave, chordFrets }: DiagramPanelProps) {
  const { diagrams, playerLevel, saveDiagram, loadDiagram, deleteDiagram } = useAppStore();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"saved" | "loaded" | "removed" | "duplicate" | "required" | "failed" | null>(null);
  const text = t.diagrams;
  const diagram = diagrams.find(item => item.name === selected);
  const needsLevel = diagram && requiredUpgrade(playerLevel, diagram);
  const saveError = status === "duplicate" || status === "required" || status === "failed";

  if (selected && !diagram) {
    setSelected("");
    setConfirmDelete(false);
    setStatus(null);
  }

  async function perform(action: "saved" | "loaded" | "removed") {
    setConfirmDelete(false);
    setBusy(true);
    try {
      if (action === "saved") {
        const title = name.trim();
        if (!title) return setStatus("required");
        if (diagrams.some(item => item.name === title)) return setStatus("duplicate");
        saveDiagram(title, chordFrets);
        await desktopStorage?.flush();
        setSelected(title);
        setName("");
      } else if (action === "loaded") {
        loadDiagram(selected);
        await desktopStorage?.flush();
      } else {
        deleteDiagram(selected);
        await desktopStorage?.flush();
        setSelected("");
      }
      setStatus(action);
    } catch (error) {
      console.error(text.failed, error);
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    perform("saved");
  }

  return (
    <section className="diagram-panel" aria-label={text.title} inert={busy}>
      <form onSubmit={save}>
        <label>
          {text.name}
          <input value={name} maxLength={80} onChange={e => { setName(e.currentTarget.value); setStatus(null); }} />
        </label>
        <button className="button primary" type="submit" disabled={!canSave}>{text.save}</button>
      </form>
      <div className="diagram-library">
        <label>
          {text.title}
          <select
            value={selected}
            disabled={!diagrams.length}
            onChange={e => {
              setSelected(e.currentTarget.value);
              setConfirmDelete(false);
              setStatus(null);
            }}
          >
            <option value="">{diagrams.length ? text.choose : text.empty}</option>
            {diagrams.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}
          </select>
        </label>
        {confirmDelete ? (
          <>
            <button type="button" className="button" onClick={() => setConfirmDelete(false)}>{t.cancel}</button>
            <button type="button" className="button" onClick={() => perform("removed")}>{text.confirm}</button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="button"
              disabled={!diagram || !!needsLevel}
              onClick={() => perform("loaded")}
            >
              {text.load}
            </button>
            <button type="button" className="button" disabled={!selected} onClick={() => setConfirmDelete(true)}>{text.remove}</button>
          </>
        )}
      </div>
      <p role="status">
        {needsLevel && !saveError ? t.player.requires(t.player[needsLevel]) : status && text[status]}
      </p>
    </section>
  );
}
