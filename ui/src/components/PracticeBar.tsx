import { useEffect, useRef, useState } from "react";
import { arpeggioExercises, groupSizes, maxTempo, minTempo, patterns, repeatModes } from "../domain/practice";
import type { Exercise, ExerciseOptions } from "../domain/exercises";
import type { ScaleInstance } from "../domain/scales";
import type { Messages } from "../i18n";
import { useAppStore } from "../state/appStore";
import type { usePractice } from "../state/usePractice";

interface PracticeBarProps {
  t: Messages;
  transport: ReturnType<typeof usePractice>;
  exercise: Exercise;
  options: ExerciseOptions;
  currentScale: ScaleInstance;
  arpeggio: boolean;
  needsPattern: boolean;
  initialHand: number;
  onRegionChange: (hand: number | undefined) => void;
}

function stageName(t: Messages, stage: NonNullable<Exercise["blocked"]>) {
  if (stage.chord) {
    const bass = stage.chord.degrees[stage.inversion ?? 0];
    return stage.chord.symbol + (stage.inversion ? `/${bass.note.name}` : "");
  }
  const { mode } = stage.scale;
  return `${mode.tonic.name} ${t.theory.names[mode.id]}`;
}

export function PracticeBar({
  t, transport, exercise, options, currentScale, arpeggio, needsPattern, initialHand, onRegionChange,
}: PracticeBarProps) {
  const { practice, setPractice, playerLevel, arpeggio: line } = useAppStore();
  const { length } = exercise.steps;
  const { phrase } = transport;
  const stage = phrase ?? exercise.phrases[0];
  const secondPass = options.fullStrings && options.order === "alternate" && options.strings?.length === 2 &&
    transport.position?.stringIndex === options.strings[1];
  const text = t.practice;
  const locked = options.hand !== undefined;
  const lockHint = !arpeggio && !options.canLock && [
    !options.canCycle && text.modeHint,
    options.strings && text.lockStrings,
    !options.cycle && text.lockCycle,
  ].filter(Boolean).join(" ");
  const adapted = locked && stage?.inversion !== undefined && stage.inversion !== line.inversion;
  const shifted = locked && stage && stage.anchor.hand !== options.hand;
  const limit = exercise.blocked && (locked
    ? text.lockedLimit(stageName(t, exercise.blocked) + (exercise.blocked.octave ? " (8va)" : ""))
    : text.limit(stageName(t, exercise.blocked), !!length));
  const { playing, status, index, toggle, restart, stop, move } = transport;
  const notes = phrase?.steps ?? exercise.steps;
  const size = options.pattern === "groups" ? options.groupSize : 2;
  const local = Math.max(0, index - (phrase?.offset ?? 0));
  const offset = options.bounce ? Math.min(local, notes.length - 1 - local) : local;
  const group = Math.floor(offset / size) * size;
  const playLabel = playing ? text.pause : status === "paused" ? text.resume : text.play;
  const slider = useRef<HTMLInputElement>(null);
  const [tempo, setTempo] = useState(practice.bpm);

  useEffect(() => {
    const input = slider.current;
    if (!input) return;
    // Preview the slider while dragging, but commit just once to SQLite on release.
    const commit = () => {
      setTempo(input.valueAsNumber);
      setPractice({ bpm: input.valueAsNumber });
    };
    input.addEventListener("change", commit);
    return () => input.removeEventListener("change", commit);
  }, [setPractice]);

  return (
    <section className="practice-bar" aria-label={text.title}>
      {playerLevel !== "beginner" && (
        <div className="exercise-row">
          {arpeggio ? (
            <label htmlFor="arp-exercise">
              {text.exercise}
              <select id="arp-exercise" value={options.arp}
                onChange={e => setPractice({ arpeggioExercise: arpeggioExercises[e.currentTarget.selectedIndex] })}>
                {arpeggioExercises.map(value => (
                  <option key={value} value={value} disabled={value === "diatonic" && !options.canHarmonize}>
                    {text[value]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <>
              <label htmlFor="scale-exercise">
                {text.exercise}
                <select id="scale-exercise" value={options.pattern}
                  onChange={e => setPractice({ pattern: patterns[e.currentTarget.selectedIndex] })}>
                  {patterns.map(value => (
                    <option key={value} value={value} disabled={!options.seven && value !== "run" && value !== "groups"}>
                      {text[value]}
                    </option>
                  ))}
                </select>
              </label>
              {options.pattern === "groups" && (
                <label htmlFor="group-size">
                  {text.groupSize}
                  <select id="group-size" value={options.groupSize}
                    onChange={e => setPractice({ groupSize: groupSizes[e.currentTarget.selectedIndex] })}>
                    {groupSizes.map(size => <option key={size}>{size}</option>)}
                  </select>
                </label>
              )}
              <label className="toggle" title={text.modeHint}>
                <input type="checkbox" id="mode-cycle" disabled={!options.canCycle} checked={options.cycle}
                  onChange={e => setPractice({ scaleCycle: e.currentTarget.checked })} />
                {text.modes}
              </label>
            </>
          )}
          {(!arpeggio || options.canLock) && (
            <label className="toggle" htmlFor="lock-region">
              <input id="lock-region" type="checkbox" checked={locked} disabled={!options.canLock}
                aria-describedby={lockHint ? "lock-hint" : undefined}
                onChange={e => onRegionChange(e.currentTarget.checked ? initialHand : undefined)} />
              {text.lock}
            </label>
          )}
          {lockHint && <span id="lock-hint" className="exercise-hint">{lockHint}</span>}
          {locked && arpeggio && (
            <label htmlFor="inversion-strategy">
              {text.strategy}
              <select id="inversion-strategy" value={options.adaptive ? "adaptive" : "strict"}
                onChange={e => setPractice({ adaptiveInversion: e.currentTarget.value === "adaptive" })}>
                <option value="adaptive">{text.adaptive}</option>
                <option value="strict">{text.strict}</option>
              </select>
            </label>
          )}
          {stage && limit && (
            <details className="exercise-limit">
              <summary title={limit}>
                {text.turn} · {stageName(t, exercise.phrases[(exercise.phrases.length - 1) / 2])}
              </summary>
              <span className="exercise-hint">{limit}</span>
            </details>
          )}
          {stage && (
            <strong className="practice-stage" aria-live="polite">
              {exercise.phrases.indexOf(stage) + 1}/{exercise.phrases.length} · {stageName(t, stage)} {stage.descending !== secondPass ? "↓" : "↑"}
              {adapted && ` · ${text.adaptive}`}
              {shifted && ` · ${text.resolution}`}
              {stage.wrapped && ` · ${t.fingering.wrap}`}
            </strong>
          )}
          {arpeggio && !options.cycle && !options.canHarmonize && (
            <span className="exercise-hint">{text.diatonicHint}</span>
          )}
        </div>
      )}
      {limit && (!length || (locked && phrase && exercise.phrases.indexOf(phrase) === (exercise.phrases.length - 1) / 2)) && (
        <div className="exercise-hint boundary" aria-live="polite">
          {limit}
        </div>
      )}
      <div className="transport">
        <button type="button" className="button" onClick={restart} disabled={!length}
          title={text.restart} aria-label={text.restart}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 7a7 7 0 1 1 0 6M4 2v5h5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        <button type="button" className="button" onClick={() => move(-1)} disabled={!length}
          title={t.fingering.previous} aria-label={t.fingering.previous}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h2v14H3zM17 3 6 10l11 7z" /></svg>
        </button>
        <button type="button" className="button primary play" onClick={toggle} disabled={!length}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={playing ? "M4 3h4v14H4zM12 3h4v14h-4z" : "M5 2v16l13-8z"} />
          </svg>
          {playLabel}
        </button>
        <button type="button" className="button" onClick={() => move(1)} disabled={!length}
          title={t.fingering.next} aria-label={t.fingering.next}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15 3h2v14h-2zM3 3l11 7-11 7z" /></svg>
        </button>
        <button type="button" className="button" onClick={stop} disabled={!status} title={text.stop} aria-label={text.stop}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3h14v14H3z" /></svg>
        </button>
      </div>
      {length > 0 ? (
        <div className="practice-progress">
          <div className="practice-count">
            <span>{index + 1} / {length}</span>
            {options.pattern !== "run" && (
              <span className="exercise-notes">
                {notes.slice(group, group + size).map((step, i) => (
                  <span key={i} aria-current={index >= 0 && group + i === offset ? "step" : undefined}>
                    {currentScale.degrees[step.degree - 1].note.name}
                  </span>
                ))}
              </span>
            )}
          </div>
          <progress value={index + 1} max={length} aria-label={text.progress} />
        </div>
      ) : <span className="practice-hint">{needsPattern ? text.choose :
        !exercise.blocked && (options.pattern !== "run" || options.arp === "rotations") ? text.tooFew : text.unavailable}</span>}
      <div className="practice-tempo">
        <label htmlFor="practice-tempo">{text.tempo}</label>
        <input id="practice-tempo" ref={slider} type="range" min={minTempo} max={maxTempo} step={1}
          defaultValue={practice.bpm} aria-valuetext={`${tempo} BPM`} onInput={e => setTempo(e.currentTarget.valueAsNumber)} />
        <strong>{tempo} BPM</strong>
      </div>
      <label htmlFor="practice-mode">
        {text.repeat}
        <select id="practice-mode" value={practice.mode} onChange={e => setPractice({ mode: repeatModes[e.currentTarget.selectedIndex] })}>
          {repeatModes.map(mode => <option key={mode} value={mode}>{text[mode]}</option>)}
        </select>
      </label>
    </section>
  );
}
