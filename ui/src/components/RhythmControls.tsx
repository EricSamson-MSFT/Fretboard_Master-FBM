import { useEffect, useRef, useState } from "react";
import { countIns, maxTempo, meters, minTempo, noteValues, rhythmGrid } from "../domain/practice";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";
import type { usePractice } from "../state/usePractice";

export function TempoControl({ t, field = "bpm" }: { t: Messages; field?: "bpm" | "defaultBpm" | "clickVolume" }) {
  const { practice, setPractice } = useAppStore();
  const slider = useRef<HTMLInputElement>(null);
  const saved = practice[field];
  const [value, setValue] = useState(saved);
  const volume = field === "clickVolume";
  const id = field === "bpm" ? "practice-tempo" : field;
  const formatted = volume ? `${value}%` : `${value} BPM`;
  const reset = `${t.rhythm.reset} (${practice.defaultBpm} BPM)`;

  useEffect(() => {
    const input = slider.current;
    if (!input) return;
    input.valueAsNumber = saved;
    setValue(saved);
    // Native change commits once on release instead of writing every drag position.
    const commit = () => setPractice({ [field]: input.valueAsNumber });
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [field, saved, setPractice]);

  return (
    <div className="practice-tempo">
      <label htmlFor={id}>{field === "bpm" ? t.practice.tempo : t.rhythm[field]}</label>
      <input id={id} type="range" ref={slider} min={volume ? 0 : minTempo} max={volume ? 100 : maxTempo}
        step={1} defaultValue={saved} aria-valuetext={formatted} onInput={e => setValue(e.currentTarget.valueAsNumber)} />
      <strong>{formatted}</strong>
      {field === "bpm" && <button type="button" className="button tempo-reset" title={reset} aria-label={reset}
        disabled={practice.bpm === practice.defaultBpm}
        onClick={() => setPractice({ bpm: practice.defaultBpm })}>↺</button>}
    </div>
  );
}

export function RhythmControls({ t, transport, standaloneOnly = false }: {
  t: Messages; transport: ReturnType<typeof usePractice>; standaloneOnly?: boolean;
}) {
  const { practice, setPractice } = useAppStore();
  const { solo, pulse, toggleSolo } = transport;
  const { beatsPerBar } = rhythmGrid(practice);
  const text = t.rhythm;
  const compound = practice.meter.endsWith("/8");
  const unit = compound ? text.compound : text.simple;
  return (
    <div className="rhythm-row">
      {!standaloneOnly && <label className="toggle">
        <input type="checkbox" checked={practice.metronome}
          onChange={e => setPractice({ metronome: e.currentTarget.checked })} />
        {text.metronome}
      </label>}
      <label htmlFor="meter" title={unit}>
        {text.meter}
        <select id="meter" value={practice.meter} aria-description={unit}
          onChange={e => setPractice({ meter: meters[e.currentTarget.selectedIndex] })}>
          {meters.map(meter => <option key={meter}>{meter}</option>)}
        </select>
      </label>
      {!standaloneOnly && <>
        <label htmlFor="note-value">
          {text.noteValue}
          <select id="note-value" value={practice.noteValue}
            onChange={e => setPractice({ noteValue: noteValues[e.currentTarget.selectedIndex] })}>
            {noteValues.map(value => <option key={value} value={value}>{text[value]}</option>)}
          </select>
        </label>
        <label htmlFor="count-in">
          {text.countIn}
          <select id="count-in" value={practice.countIn}
            onChange={e => setPractice({ countIn: countIns[e.currentTarget.selectedIndex] })}>
            {[text.off, text.oneBar, text.twoBars].map((label, i) => <option key={i} value={i}>{label}</option>)}
          </select>
        </label>
      </>}
      {standaloneOnly && <TempoControl t={t} />}
      <button type="button" className={solo ? "button primary" : "button"} onClick={toggleSolo}>
        {solo ? text.stop : text.solo}
      </button>
      <div className="pulse" role="group" aria-label={unit} title={unit}>
        {Array.from({ length: beatsPerBar }, (_, i) => (
          <span key={i} aria-current={pulse?.beat === i + 1 ? "true" : undefined}>{i + 1}</span>
        ))}
      </div>
    </div>
  );
}
