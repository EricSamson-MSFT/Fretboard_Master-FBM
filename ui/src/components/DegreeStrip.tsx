import { degreeLabel, type DegreeDisplay, type ScaleDegree } from "../domain/scales";
import type { Messages } from "../i18n";

interface DegreeStripProps {
  t: Messages;
  kind: "scale" | "chord";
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
  const group = kind === "scale" ? t.theory.degrees : t.chords.tones;
  const item = kind === "scale" ? t.theory.degree : t.chords.tone;
  if (readOnly) {
    return (
      <ol className="starter-notes" aria-label={group}>
        {degrees.map(degree => <li key={degree.number}>{degreeLabel(degree, display)}</li>)}
      </ol>
    );
  }
  return (
    <>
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
                disabled={kind === "chord" && checked && hidden.length === degrees.length - 1}
                onChange={() => onToggle(degree.number)}
              />
              <strong>{label}</strong>
            </label>
          );
        })}
      </fieldset>
      <div className="degree-actions">
        <button type="button" disabled={!hidden.length} onClick={onShowAll}>{t.theory.all}</button>
        {onClear && (
          <button type="button" disabled={hidden.length === degrees.length} onClick={onClear}>
            {t.theory.none}
          </button>
        )}
      </div>
    </>
  );
}
