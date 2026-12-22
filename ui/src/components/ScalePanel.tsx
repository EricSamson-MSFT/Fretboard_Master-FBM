import {
  tonalities, type DegreeDisplay, type ScaleInstance, type ScalePreferences,
} from "../domain/scales";
import { levelOptions, modeAllowed, type PlayerLevel } from "../domain/playerLevels";
import type { Messages } from "../i18n";
import { DegreeStrip } from "./DegreeStrip";

interface ScalePanelProps {
  t: Messages;
  level: PlayerLevel;
  scale: ScaleInstance;
  preferences: ScalePreferences;
  degreeDisplay: DegreeDisplay;
  onChange: (change: Partial<ScalePreferences>) => void;
}

export function ScalePanel({ t, level, scale, preferences, degreeDisplay, onChange }: ScalePanelProps) {
  const { context, mode, degrees } = scale;
  const { modes, keySignature } = context;
  const { hiddenDegrees } = preferences;
  const text = t.theory;
  const beginner = level === "beginner";
  const { families } = levelOptions[level];
  const modeName = (id: typeof mode.id) => {
    if (beginner && id === "ionian") return text.names.major;
    if (beginner && id === "aeolian") return t.player.naturalMinor;
    return text.names[id];
  };

  function toggle(number: number) {
    onChange({
      hiddenDegrees: hiddenDegrees.includes(number)
        ? hiddenDegrees.filter((value) => value !== number)
        : [...hiddenDegrees, number],
    });
  }

  return (
    <section className="scale-panel" aria-label={text.degrees}>
      <div className={beginner ? "scale-controls basic-controls" : "scale-controls"}>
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
            onChange={(e) => onChange({ familyId: families[e.currentTarget.selectedIndex].id })}
          >
            {families.map(({ id }) => <option key={id} value={id}>{text.names[id]}</option>)}
          </select>
        </label>
        {(!beginner || context.family.id === "major") && (
          <label>
            {text.mode}
            <select
              value={preferences.modeIndex}
              disabled={modes.length === 1}
              onChange={(e) => onChange({ modeIndex: Number(e.currentTarget.value) })}
            >
              {modes.map(({ id, tonic }, index) => modeAllowed(level, context.family.id, index) && (
                <option key={id} value={index}>{tonic.name} {modeName(id)}</option>
              ))}
            </select>
          </label>
        )}
        {!beginner && (
          <label className="toggle">
            <input
              type="checkbox"
              checked={preferences.markersOnly}
              onChange={(event) => onChange({ markersOnly: event.currentTarget.checked })}
            />
            <span>{text.markers}</span>
          </label>
        )}
      </div>

      <div className="scale-summary">
        <div className="scale-context" aria-live="polite">
          {preferences.modeIndex > 0 && <span>{context.parent} {text.names[context.family.id]}</span>}
          <strong>{mode.tonic.name} {modeName(mode.id)}</strong>
          {keySignature && !beginner && (
            <span>{text.signature}: {keySignature.length ? keySignature.join(" ") : text.natural}</span>
          )}
        </div>
        <DegreeStrip
          kind="scale"
          t={t} degrees={degrees} display={degreeDisplay} hidden={hiddenDegrees} readOnly={beginner}
          onToggle={toggle}
          onShowAll={() => onChange({ hiddenDegrees: [] })}
          onClear={() => onChange({ hiddenDegrees: degrees.map(d => d.number) })}
        />
      </div>
    </section>
  );
}
