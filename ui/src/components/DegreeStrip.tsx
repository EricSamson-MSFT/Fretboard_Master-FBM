import { useState } from "react";
import { degreeLabel, type DegreeDisplay, type ScaleDegree } from "../domain/scales";
import type { Messages } from "../i18n";

interface DegreeStripProps {
  t: Messages;
  kind: "scale" | "chord" | "arpeggio";
  degrees: ScaleDegree[];
  display: DegreeDisplay;
  hidden: number[];
  readOnly: boolean;
  onToggle: (number: number) => void;
  onShowAll: () => void;
  onClear?: () => void;
}

export function DegreeStrip({
  t, kind, degrees, display, hidden, readOnly, onToggle, onShowAll, onClear,
}: DegreeStripProps) {
  const group = kind === "scale" ? t.theory.degrees : kind === "arpeggio" ? t.path.tones : t.chords.tones;
  const item = kind === "scale" ? t.theory.degree : kind === "arpeggio" ? t.path.tone : t.chords.tone;
  const [editing, setEditing] = useState(false);
  const expanded = !readOnly && editing;
  return (
    <>
      {!readOnly && (
        <button className="filter-button" type="button" aria-expanded={expanded} onClick={() => setEditing(!editing)}>
          {t.ui.filter}{hidden.length > 0 && ` · ${degrees.length - hidden.length}/${degrees.length}`}
        </button>
      )}
      {!expanded ? (
        <ol className="starter-notes" aria-label={group}>
          {degrees.map(degree => (
            <li key={degree.number}>
              {hidden.includes(degree.number) ? <s>{degreeLabel(degree, display)}</s> : degreeLabel(degree, display)}
            </li>
          ))}
        </ol>
      ) : (
        <fieldset className="degrees">
          <legend className="sr-only">{group}</legend>
          {degrees.map(degree => {
            const label = degreeLabel(degree, display);
            const checked = !hidden.includes(degree.number);
            return (
              <label key={degree.number} className={degree.number === 1 ? "degree root" : "degree"}>
                <input
                  type="checkbox"
                  aria-label={`${item} ${degree.number}: ${label}`}
                  checked={checked}
                  disabled={kind !== "scale" && checked && hidden.length === degrees.length - 1}
                  onChange={() => onToggle(degree.number)}
                />
                <strong>{label}</strong>
              </label>
            );
          })}
        </fieldset>
      )}
      {expanded && (
        <div className="degree-actions">
          <button type="button" disabled={!hidden.length} onClick={onShowAll}>{t.theory.all}</button>
          {onClear && (
            <button type="button" disabled={hidden.length === degrees.length} onClick={onClear}>
              {t.theory.none}
            </button>
          )}
        </div>
      )}
    </>
  );
}
