import {
  degreeLabel, scaleFamilies, tonalities, type DegreeDisplay, type ScaleInstance, type ScalePreferences,
} from "../domain/scales";
import type { Messages } from "../i18n";

interface ScalePanelProps {
  t: Messages;
  scale: ScaleInstance;
  preferences: ScalePreferences;
  degreeDisplay: DegreeDisplay;
  onChange: (change: Partial<ScalePreferences>) => void;
}

export function ScalePanel({ t, scale, preferences, degreeDisplay, onChange }: ScalePanelProps) {
  const { context, mode, degrees } = scale;
  const { modes, keySignature } = context;
  const { hiddenDegrees } = preferences;
  const text = t.theory;

  function toggle(number: number) {
    onChange({
      hiddenDegrees: hiddenDegrees.includes(number)
        ? hiddenDegrees.filter((value) => value !== number)
        : [...hiddenDegrees, number],
    });
  }

  return (
    <section className="scale-panel" aria-label={text.degrees}>
      <div className="scale-controls">
        <label>
          {text.tonality}
          <select value={context.parent} onChange={(e) => onChange({ parent: tonalities[e.currentTarget.selectedIndex] })}>
            {tonalities.map((note) => <option key={note}>{note}</option>)}
          </select>
        </label>
        <label>
          {text.family}
          <select
            value={context.family.id}
            onChange={(e) => onChange({ familyId: scaleFamilies[e.currentTarget.selectedIndex].id })}
          >
            {scaleFamilies.map(({ id }) => <option key={id} value={id}>{text.names[id]}</option>)}
          </select>
        </label>
        <label>
          {text.mode}
          <select
            value={preferences.modeIndex}
            disabled={modes.length === 1}
            onChange={(e) => onChange({ modeIndex: e.currentTarget.selectedIndex })}
          >
            {modes.map(({ id, tonic }, index) => (
              <option key={id} value={index}>{tonic.name} {text.names[id]}</option>
            ))}
          </select>
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={preferences.markersOnly}
            onChange={(event) => onChange({ markersOnly: event.currentTarget.checked })}
          />
          <span>{text.markers}</span>
        </label>
      </div>

      <div className="scale-summary">
        <div className="scale-context" aria-live="polite">
          {preferences.modeIndex > 0 && <span>{context.parent} {text.names[context.family.id]}</span>}
          <strong>{mode.tonic.name} {text.names[mode.id]}</strong>
          {keySignature && (
            <span>{text.signature}: {keySignature.length ? keySignature.join(" ") : text.natural}</span>
          )}
        </div>
        <fieldset className="degrees">
          <legend className="sr-only">{text.degrees}</legend>
          {degrees.map((degree) => {
            const label = degreeLabel(degree, degreeDisplay);
            return (
              <label key={degree.number} className={degree.number === 1 ? "degree root" : "degree"}>
                <input
                  type="checkbox"
                  aria-label={`${text.degree} ${degree.number}: ${label}`}
                  checked={!hiddenDegrees.includes(degree.number)}
                  onChange={() => toggle(degree.number)}
                />
                <strong>{label}</strong>
              </label>
            );
          })}
        </fieldset>
        <div className="degree-actions">
          <button type="button" disabled={!hiddenDegrees.length} onClick={() => onChange({ hiddenDegrees: [] })}>
            {text.all}
          </button>
          <button
            type="button"
            disabled={hiddenDegrees.length === degrees.length}
            onClick={() => onChange({ hiddenDegrees: degrees.map(d => d.number) })}
          >
            {text.none}
          </button>
        </div>
      </div>
    </section>
  );
}
