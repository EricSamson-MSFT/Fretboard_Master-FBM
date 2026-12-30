import { directions, extensions, type Anchor, type Direction, type Extension, type HandPaths, type HandStep } from "../domain/handPaths";
import type { InstrumentConfiguration } from "../domain/models";
import { scaleOrders, type PracticeSettings } from "../domain/practice";
import type { Messages } from "../i18n";

interface DirectionProps {
  t: Messages;
  direction?: Direction;
  onChange: (direction: Direction) => void;
  onAutomatic?: () => void;
}

export function DirectionPicker({ t, direction, onChange, onAutomatic }: DirectionProps) {
  return (
    <label htmlFor="horizontal">
      {t.path.horizontal}
      <select id="horizontal" value={direction ?? "auto"} onChange={event => {
        const value = event.currentTarget.value;
        if (value === "auto") return onAutomatic?.();
        const selected = directions.find(item => item === value);
        if (selected) onChange(selected);
      }}>
        {onAutomatic && <option value="auto">{t.path.auto}</option>}
        {directions.map(value => <option key={value} value={value}>{t.path[value]}</option>)}
      </select>
    </label>
  );
}

export function VerticalPicker({ t, order, alternate, onChange }: {
  t: Messages; order: NonNullable<PracticeSettings["scaleOrder"]>; alternate: boolean;
  onChange: (order: NonNullable<PracticeSettings["scaleOrder"]>) => void;
}) {
  return (
    <label htmlFor="vertical">
      {t.path.vertical}
      <select id="vertical" value={order} onChange={event => onChange(scaleOrders[event.currentTarget.selectedIndex])}>
        <option value="up">{t.chords.up}</option>
        <option value="down">{t.chords.down}</option>
        {alternate && <option value="alternate">{t.practice.alternate}</option>}
      </select>
    </label>
  );
}

export function ExtensionPicker({ t, extension, onChange }: {
  t: Messages; extension: Extension; onChange: (extension: Extension) => void;
}) {
  return (
    <label htmlFor="reach">
      {t.path.extension}
      <select id="reach" value={extension} onChange={event => onChange(extensions[event.currentTarget.selectedIndex])}>
        {extensions.map(value => <option key={value} value={value}>{t.path[value]}</option>)}
      </select>
    </label>
  );
}

export function StringPicker({ t, instrument, excluded, onChange }: {
  t: Messages; instrument: InstrumentConfiguration; excluded: number[]; onChange: (excluded: number[]) => void;
}) {
  const active = instrument.strings.filter((_, i) => !excluded.includes(i));
  return (
    <details className="extra-options string-options">
      <summary>
        {t.strings}{!!excluded.length && ` · ${active.length <= 2
          ? active.map(s => s.openPitchName).join(" ") : `${active.length}/${instrument.strings.length}`}`}
      </summary>
      <fieldset className="degrees path-strings">
        <legend className="sr-only">{t.strings}</legend>
        {instrument.strings.map(({ id, openPitchName }, i) => {
          const checked = !excluded.includes(i);
          return (
            <label className="degree" key={id}>
              <input type="checkbox" aria-label={`${t.string} ${i + 1}: ${openPitchName}`} checked={checked}
                disabled={checked && active.length === 1}
                onChange={() => onChange(checked ? [...excluded, i] : excluded.filter(s => s !== i))} />
              {openPitchName}
            </label>
          );
        })}
      </fieldset>
    </details>
  );
}

export interface RegionLock {
  hand: number;
  min: number;
  onChange: (hand: number) => void;
}

export function LockedRegionPicker({ t, lock, instrument }: {
  t: Messages; lock: RegionLock; instrument: InstrumentConfiguration;
}) {
  return (
    <label htmlFor="locked-region">
      {t.practice.region}
      <select id="locked-region" value={lock.hand} onChange={event => lock.onChange(Number(event.currentTarget.value))}>
        {Array.from({ length: instrument.fretCount - 2 - lock.min }, (_, i) => {
          const hand = lock.min + i;
          return <option key={hand} value={hand}>{t.frets} {hand}–{hand + 3}</option>;
        })}
      </select>
    </label>
  );
}

interface RegionProps {
  t: Messages;
  note: string;
  instrument: InstrumentConfiguration;
  routes: HandPaths;
  anchor?: Anchor;
  onChange: (anchor?: Anchor) => void;
}

export function RegionPicker({ t, note, instrument, routes, anchor, onChange }: RegionProps) {
  const { anchors, paths, index } = routes;
  const startLabel = ({ stringIndex, fret }: Anchor) =>
    `${t.string} ${stringIndex + 1} · ${instrument.strings[stringIndex]?.openPitchName ?? ""} · ${t.fret} ${fret}`;
  return (
    <label htmlFor="path-anchor">
      {t.path.anchor} · {note}
      <select id="path-anchor" value={!anchor ? -1 : index < 0 ? -2 : index}
        onChange={event => onChange(anchors[Number(event.currentTarget.value)])}>
        <option value={-1}>{t.path.auto}</option>
        {anchor && index < 0 && <option value={-2} disabled>{startLabel(anchor)}</option>}
        {anchors.map((start, i) => (
          <option key={i} value={i} disabled={!paths[i]}>
            {startLabel(start)} · {t.frets} {start.hand}–{start.hand + 3}
          </option>
        ))}
      </select>
    </label>
  );
}

export function stepDetails(t: Messages, step: HandStep, previous?: HandStep, lastFret = step.hand + 3) {
  const shift = previous && previous.hand !== step.hand;
  const repeated = previous && step.finger && previous.finger === step.finger &&
    previous.stringIndex === step.stringIndex && previous.fret !== step.fret;
  return [
    repeated && `${t.path.moveFinger} ${step.finger}`,
    step.compression && t.path.compression,
    step.extension && `${t.path.extension}: ${t.path[step.extension]}`,
    shift ? `${t.path.shift}: ${step.hand}–${lastFret}` :
      step.hand === 0 ? `${t.frets} 0–3` : `${t.fingering.hand} ${step.hand}`,
  ].filter(Boolean).join(" · ");
}
