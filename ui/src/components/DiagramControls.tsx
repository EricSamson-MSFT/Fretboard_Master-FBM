import { useRef, type ReactNode } from "react";
import { musicalViews } from "../domain/playerLevels";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";

interface DiagramControlsProps {
  t: Messages;
  hasFingering: boolean;
  children: ReactNode;
}

export function DiagramControls({ t, hasFingering, children }: DiagramControlsProps) {
  const { view, setView, scale, setScale, showNotes, setShowNotes } = useAppStore();
  const tabs = useRef<HTMLDivElement>(null);
  const labels = { scales: t.chords.scales, arpeggios: t.path.title, chords: t.chords.title };
  const showScale = view === "scales";

  return (
    <div className="diagram-controls">
      <div className="view-row">
        <div role="tablist" aria-label={t.chords.view} ref={tabs}>
          {musicalViews.map((item, index) => (
            <button key={item} type="button" role="tab" id={`view-${item}`}
              aria-selected={view === item} tabIndex={view === item ? 0 : -1}
              onClick={() => { if (view !== item) setView(item); }}
              onKeyDown={event => {
                const last = musicalViews.length - 1;
                const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1,
                  Home: 0, End: last }[event.key];
                if (next === undefined) return;
                event.preventDefault();
                tabs.current?.querySelectorAll("button")[next].focus();
              }}
            >
              {labels[item]}
            </button>
          ))}
        </div>
        <div className="display-row">
          {showScale && (
            <label className="toggle">
              <input type="checkbox" checked={scale.enabled} onChange={e => setScale({ enabled: e.currentTarget.checked })} />
              {t.theory.show}
            </label>
          )}
          {showScale && !scale.enabled ? (
            <label className="toggle">
              <input type="checkbox" checked={showNotes} onChange={e => setShowNotes(e.currentTarget.checked)} />
              {t.showNotes}
            </label>
          ) : <DisplayControls t={t} hasFingering={hasFingering} />}
        </div>
      </div>
      <div role="tabpanel" aria-labelledby={`view-${view}`} tabIndex={showScale && !scale.enabled ? 0 : undefined}>
        {children}
      </div>
    </div>
  );
}

function DisplayControls({ t, hasFingering }: Pick<DiagramControlsProps, "t" | "hasFingering">) {
  const { view, scale, arpeggio, chord, degreeDisplay, playerLevel, setDisplay } = useAppStore();
  const active = { scales: scale, chords: chord, arpeggios: arpeggio }[view];
  const fingers = view === "scales" ? scale.fingering?.showFingers :
    view === "chords" ? chord.shape?.showFingers : arpeggio.showFingers;
  const display = active.markersOnly ? "markers" : hasFingering && fingers ? "fingers" : degreeDisplay;
  const labels = { intervals: t.theory.intervals, notes: t.theory.notes, fingers: t.ui.fingers, markers: t.ui.markers };
  return (
    <fieldset className="display-options">
      <legend>{t.ui.display}</legend>
      {(["intervals", "notes", "fingers", "markers"] as const).map(mode => {
        if (mode === "fingers" && !hasFingering) return null;
        if (mode === "markers" && playerLevel === "beginner") return null;
        return (
          <label key={mode}>
            <input type="radio" name="display" value={mode} checked={display === mode} onChange={() => setDisplay(mode)} />
            <span>{labels[mode]}</span>
          </label>
        );
      })}
    </fieldset>
  );
}
