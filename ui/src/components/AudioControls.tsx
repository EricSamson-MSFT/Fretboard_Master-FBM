import { useEffect, useId, useRef, useState } from "react";
import { instrumentSound, maxHighlightOffsetMs, registers, sounds } from "../domain/audio";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";

export function VolumeControl({ t, onPreview }: { t: Messages; onPreview?: (volume: number) => void }) {
  const { audio, setAudio } = useAppStore();
  const slider = useRef<HTMLInputElement>(null);
  const id = useId();
  const [level, setLevel] = useState(audio.volume);
  const label = audio.muted ? t.audio.unmute : t.audio.mute;

  useEffect(() => {
    const input = slider.current;
    if (!input) return;
    input.valueAsNumber = audio.volume;
    setLevel(audio.volume);
    // Adjust the gain while dragging but persist only the committed value.
    const commit = () => setAudio({ volume: input.valueAsNumber });
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [audio.volume, setAudio]);

  return (
    <div className="audio-volume">
      <button className="button" type="button" onClick={() => setAudio({ muted: !audio.muted })}
        aria-label={label} title={label}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
          <path d="M2 9h4l6-5v16l-6-5H2z" />
          <path d={audio.muted ? "M16 9l6 6m0-6-6 6" : "M15 8q4 4 0 8m3-11q7 7 0 14"}
            fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      </button>
      <label className={onPreview ? "sr-only" : undefined} htmlFor={id}>{t.audio.volume}</label>
      <input type="range" id={id} ref={slider} min="0" max="100" step="1" defaultValue={audio.volume}
        aria-valuetext={`${level}%`} title={`${t.audio.volume}: ${level}%`}
        onInput={event => {
          setLevel(event.currentTarget.valueAsNumber);
          onPreview?.(event.currentTarget.valueAsNumber);
        }} />
    </div>
  );
}

function HighlightTiming({ t }: { t: Messages }) {
  const { audio, setAudio } = useAppStore();
  const slider = useRef<HTMLInputElement>(null);
  const [offset, setOffset] = useState(audio.highlightOffsetMs);
  const id = useId();
  const text = t.audio;
  const value = `${offset > 0 ? "+" : ""}${offset} ms`;

  useEffect(() => {
    const input = slider.current;
    if (!input) return;
    const commit = () => setAudio({ highlightOffsetMs: input.valueAsNumber });
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [setAudio]);

  return (
    <div className="highlight-timing">
      <label htmlFor={id}>{text.timing}</label>
      <strong>{value}</strong>
      <button type="button" className="button" title={text.resetTiming} aria-label={text.resetTiming}
        disabled={offset === 0} onClick={() => {
          setOffset(0);
          setAudio({ highlightOffsetMs: 0 });
        }}>↺</button>
      <div>
        <span>{text.earlier}</span>
        <input id={id} type="range" ref={slider} min={-maxHighlightOffsetMs} max={maxHighlightOffsetMs} step="10"
          value={offset} onChange={event => setOffset(event.currentTarget.valueAsNumber)}
          aria-valuetext={offset === 0 ? value : `${value} · ${offset < 0 ? text.earlier : text.later}`} />
        <span>{text.later}</span>
      </div>
    </div>
  );
}

export function AudioSettingsGroup({ t }: { t: Messages }) {
  const { audio, setAudio, selectedInstrument } = useAppStore();
  const text = t.audio;
  const choices = ["auto", ...sounds] as const;
  return (
    <fieldset className="audio-settings form-grid">
      <legend>{text.title}</legend>
      <label htmlFor="audio-sound">
        {text.sound}
        <select id="audio-sound" value={audio.sound}
          onChange={event => setAudio({ sound: choices[event.currentTarget.selectedIndex] })}>
          <option value="auto">{t.path.auto} · {text[instrumentSound("auto", selectedInstrument.kind)]}</option>
          {sounds.map(sound => <option key={sound} value={sound}>{text[sound]}</option>)}
        </select>
      </label>
      <label htmlFor="audio-register">
        {text.register}
        <select id="audio-register" value={audio.register}
          onChange={event => setAudio({ register: registers[event.currentTarget.selectedIndex] })}>
          <option value="0">{text.original}</option>
          <option value="1">{text.octave}</option>
          <option value="2">{text.twoOctaves}</option>
        </select>
      </label>
      <label className="toggle">
        <input type="checkbox" checked={audio.preview} onChange={event => setAudio({ preview: event.currentTarget.checked })} />
        {text.preview}
      </label>
      <label className="toggle">
        <input type="checkbox" checked={audio.arrows} onChange={event => setAudio({ arrows: event.currentTarget.checked })} />
        {text.arrows}
      </label>
      <VolumeControl t={t} />
      <HighlightTiming t={t} />
    </fieldset>
  );
}
