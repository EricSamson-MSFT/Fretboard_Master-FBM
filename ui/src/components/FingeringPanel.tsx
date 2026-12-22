import type { Fingering, FingeringStep, FingeringSystem } from "../domain/fingerings";
import type { FretPosition } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import { describePitch, type ScaleInstance, type ScalePreferences } from "../domain/scales";
import type { Messages } from "../i18n";

interface FingeringPanelProps {
  t: Messages;
  beginner: boolean;
  scale: ScaleInstance;
  preferences: ScalePreferences;
  systems: FingeringSystem[];
  patterns: Fingering[];
  steps: FingeringStep[];
  selectedIndex: number;
  onChange: (change: Partial<ScalePreferences>) => void;
  onSelect: (position: FretPosition) => void;
}

export function FingeringPanel({
  t, beginner, scale, preferences, systems, patterns, steps, selectedIndex, onChange, onSelect,
}: FingeringPanelProps) {
  const text = t.fingering;
  const choice = preferences.fingering;
  const current = steps[selectedIndex];
  const name = (step: FingeringStep) => formatPitch(describePitch(step.pitch, scale.degrees).pitch);
  const move = (direction: number) => {
    const index = selectedIndex < 0 ? (direction > 0 ? 0 : steps.length - 1)
      : (selectedIndex + direction + steps.length) % steps.length;
    const { stringIndex, fret, pitch } = steps[index];
    onSelect({ stringIndex, fret, pitch });
  };

  return (
    <section className="fingering-panel">
      <label htmlFor="fingering-system">
        {text.title}
        <select
          id="fingering-system"
          value={choice?.system ?? "full"}
          onChange={event => {
            const system = systems.find(item => item === event.currentTarget.value);
            onChange({ fingering: system ? { system, index: 0, showFingers: choice?.showFingers ?? false } : undefined });
          }}
        >
          <option value="full">{text.full}</option>
          {systems.map(system => (
            <option key={system} value={system}>{beginner ? text.guided : text[system]}</option>
          ))}
        </select>
      </label>
      {!choice ? <p>{beginner ? text.start : text.available}</p> : !patterns.length ? (
        <p aria-live="polite">{text.unavailable}</p>
      ) : (
        <>
          <label htmlFor="fingering-pattern">
            {text.pattern}
            <select
              id="fingering-pattern"
              value={choice.index}
              onChange={event => onChange({ fingering: { ...choice, index: Number(event.currentTarget.value) } })}
            >
              {patterns.map(({ firstFret, lastFret, shape, steps }, index) => (
                <option key={index} value={index}>
                  {shape ? `${shape} · ` : ""}{t.frets} {firstFret}–{lastFret} · {name(steps[0])} ({t.string} {steps[0].stringIndex + 1})
                </option>
              ))}
            </select>
          </label>
          {!preferences.markersOnly && (
            <label className="toggle" htmlFor="show-fingers">
              <input
                id="show-fingers" type="checkbox" checked={choice.showFingers}
                onChange={event => onChange({ fingering: { ...choice, showFingers: event.currentTarget.checked } })}
              />
              {text.numbers}
            </label>
          )}
          <div className="step-controls">
            <button type="button" className="button" disabled={!steps.length} onClick={() => move(-1)} aria-label={text.previous}>‹</button>
            <span>{selectedIndex + 1} / {steps.length}</span>
            <button type="button" className="button primary" disabled={!steps.length} onClick={() => move(1)}>{text.next} ›</button>
          </div>
          <div className="fingering-info">
            <strong aria-live="polite">
              {!steps.length ? text.filtered : !current ? text.startStep : (
                <>
                  {t.position(current.stringIndex + 1, current.fret, name(current))} · {text.finger} {current.finger}
                  {current.finger !== 0 && ` · ${text.hand} ${current.hand}`}
                </>
              )}
            </strong>
            <span>{text.legend}</span>
          </div>
        </>
      )}
    </section>
  );
}
