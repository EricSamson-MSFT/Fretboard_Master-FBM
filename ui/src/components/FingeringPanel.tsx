import type { Fingering, FingeringStep, FingeringSystem, ScalePathOptions } from "../domain/fingerings";
import type { ExerciseOptions } from "../domain/exercises";
import { changeDirection, type HandPaths, type HandStep } from "../domain/handPaths";
import { adjacentPair } from "../domain/horizontalScales";
import type { InstrumentConfiguration } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import { describePitch, type ScaleInstance, type ScalePreferences } from "../domain/scales";
import type { Messages } from "../i18n";
import { DirectionPicker, ExtensionPicker, LockedRegionPicker, RegionPicker, stepDetails, StringPicker, VerticalPicker, type RegionLock } from "./PathControls";

interface FingeringPanelProps {
  t: Messages;
  beginner: boolean;
  scale: ScaleInstance;
  instrument: InstrumentConfiguration;
  routes?: HandPaths;
  practiceRegion?: number;
  options: ExerciseOptions;
  onOrder: (order: ExerciseOptions["order"]) => void;
  previous?: HandStep;
  lock?: RegionLock;
  startNote: string;
  preferences: ScalePreferences;
  systems: FingeringSystem[];
  patterns: Fingering[];
  steps: HandStep[];
  selectedIndex: number;
  onChange: (change: Partial<ScalePreferences>) => void;
  playing: boolean;
}

export function FingeringPanel({
  t, beginner, scale, instrument, routes, practiceRegion, options, onOrder, previous, lock, startNote, preferences, systems, patterns, steps, selectedIndex, onChange, playing,
}: FingeringPanelProps) {
  const { strings } = options;
  const text = t.fingering;
  const choice = preferences.fingering;
  const path = choice?.path;
  const region = practiceRegion ?? routes?.anchors[routes.index]?.hand;
  const available = lock ? steps.length > 0 : routes ? routes.steps.length > 0 : patterns.length > 0;
  function choosePath(path?: ScalePathOptions) {
    onChange({ fingering: { system: "position", index: 0, showFingers: choice?.showFingers ?? false, path } });
  }
  const current = steps[selectedIndex];
  const lastFret = current && Math.min(instrument.fretCount, current.hand + (choice?.system === "bass" ? 2 : 3));
  const invalidPair = strings?.length === 2 && !adjacentPair(strings);
  const name = (step: FingeringStep) => formatPitch(describePitch(step.pitch, scale.degrees).pitch);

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
      {!beginner && !lock && (
        <DirectionPicker t={t} direction={path?.direction} onAutomatic={() => choosePath()}
          onChange={direction => choosePath({
            ...path, direction, extension: path?.extension ?? "auto",
            anchor: strings ? path?.anchor : changeDirection(instrument, path?.anchor, direction),
          })} />
      )}
      {!beginner && choice && <VerticalPicker t={t} order={options.order} alternate={options.cycle || !!strings}
        onChange={onOrder} />}
      {path && routes ? (
        <>
          {lock ? <LockedRegionPicker t={t} lock={lock} instrument={instrument} /> : !(strings && path.complete) &&
            <RegionPicker t={t} instrument={instrument} routes={routes} note={startNote}
              anchor={path.anchor} onChange={anchor => choosePath({ ...path, anchor })} />}
          {strings ? <span>{text.horizontal}</span> :
            <ExtensionPicker t={t} extension={path.extension} onChange={extension => choosePath({ ...path, extension })} />}
          <label className="toggle" htmlFor="complete-scale">
            <input id="complete-scale" type="checkbox" checked={!!path.complete}
              onChange={event => choosePath({ ...path, anchor: strings ? undefined : path.anchor, complete: event.currentTarget.checked })} />
            {strings ? text.fullStrings : text.completeScale}
          </label>
          <StringPicker t={t} instrument={instrument} excluded={path.excludedStrings ?? []}
            onChange={excludedStrings => {
              const horizontal = strings || instrument.strings.length - excludedStrings.length <= 2;
              const anchor = horizontal || (path.anchor && excludedStrings.includes(path.anchor.stringIndex))
                ? undefined : path.anchor;
              choosePath({ ...path, anchor, excludedStrings });
            }} />
        </>
      ) : choice && patterns.length > 0 && (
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
      )}
      {!choice ? <p>{beginner ? text.start : text.available}</p> : !available ? (
        !lock && <p role="alert">{invalidPair ? text.adjacent : strings ? text.noRange : routes ? text.noRoute : text.unavailable}</p>
      ) : (
        <div className="fingering-info">
          <strong aria-live={playing ? "off" : "polite"}>
            {region && `${t.frets} ${region}–${region + 3} · `}
            {!steps.length ? text.filtered : !current ? text.startStep : (
              <>
                {t.position(current.stringIndex + 1, current.fret, name(current))} · {text.finger} {current.finger}
                {(current.finger !== 0 || (previous && previous.hand !== current.hand)) && ` · ${stepDetails(t, current, previous, lastFret)}`}
              </>
            )}
          </strong>
          {choice.showFingers && !preferences.markersOnly && <span>{text.legend}</span>}
        </div>
      )}
    </section>
  );
}
