import {
  arpeggio, chordFromScale, positionsForMidi, preservesBass, toggleChordTone,
  type ChordDefinition, type ChordPreferences, type ChordVoicing,
} from "../domain/chords";
import type { ChordShape } from "../domain/chordShapes";
import type { FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import { levelOptions, voicingsFor, type PlayerLevel } from "../domain/playerLevels";
import { tonalities, type DegreeDisplay, type ScaleInstance } from "../domain/scales";
import type { Messages } from "../i18n";
import { DegreeStrip } from "./DegreeStrip";

interface ChordPanelProps {
  t: Messages;
  level: PlayerLevel;
  scale: ScaleInstance;
  chord: ChordDefinition;
  voicing: ChordVoicing;
  instrument: InstrumentConfiguration;
  preferences: ChordPreferences;
  degreeDisplay: DegreeDisplay;
  shapes: ChordShape[];
  shape?: ChordShape;
  selectedPosition: FretPosition | null;
  onChange: (change: Partial<ChordPreferences>) => void;
  onSelect: (position: FretPosition) => void;
}

export function ChordPanel({
  t, level, scale, chord, voicing, instrument, preferences, degreeDisplay, shapes, shape, selectedPosition, onChange, onSelect,
}: ChordPanelProps) {
  const text = t.chords;
  const beginner = level === "beginner";
  const { triads, sevenths } = levelOptions[level];
  const qualities = [...triads, ...sevenths];
  const { source, scaleDegree, size, inversion, hiddenDegrees, descending } = preferences;
  const choices = voicingsFor(level, chord.degrees.length);
  const shifts = [-1, 0, 1] as const;
  const shifted = Object.values(preferences.octaves ?? {}).some(Boolean);
  const shapeIndex = shape ? shapes.indexOf(shape) : -1;
  const sequence = shape ? (descending ? [...voicing.pitches].reverse() : voicing.pitches) : arpeggio(voicing, descending);
  const canHarmonize = scale.degrees.length === 7;
  const scaleName = `${scale.mode.tonic.name} ${t.theory.names[scale.mode.id]}`;
  return (
    <section className="scale-panel" aria-label={text.title}>
      <div className={beginner ? "scale-controls basic-controls" : "scale-controls chord-controls"}>
        {!beginner && (
          <label>
            {text.source}
            <select
              value={source}
              onChange={e => onChange({ source: e.currentTarget.value === "scale" ? "scale" : "direct" })}
            >
              <option value="direct">{text.direct}</option>
              <option value="scale" disabled={!canHarmonize}>{text.fromScale} · {scaleName}</option>
            </select>
          </label>
        )}
        {source === "direct" ? (
          <>
            <label>
              {text.root}
              <select value={preferences.root} onChange={e => onChange({ root: tonalities[e.currentTarget.selectedIndex] })}>
                {tonalities.map(note => <option key={note}>{note}</option>)}
              </select>
            </label>
            <label>
              {text.quality}
              <select value={preferences.quality} onChange={e => onChange({ quality: qualities[e.currentTarget.selectedIndex] })}>
                {[triads, sevenths].map(group => group.length > 0 && (
                  <optgroup key={group[0]} label={group === triads ? text.triad : text.seventh}>
                    {group.map(id => <option key={id} value={id}>{text.types[id]} ({id})</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              {t.theory.degree}
              <select value={scaleDegree} onChange={e => onChange({ scaleDegree: Number(e.currentTarget.value) })}>
                {scale.degrees.map(({ number }) => (
                  <option key={number} value={number}>{number} · {chordFromScale(scale, number, size).symbol}</option>
                ))}
              </select>
            </label>
            <label>
              {text.structure}
              <select value={size} onChange={e => onChange({ size: e.currentTarget.value === "4" ? 4 : 3 })}>
                <option value="3">{text.triad}</option>
                <option value="4">{text.seventh}</option>
              </select>
            </label>
          </>
        )}
        {!beginner && (
          <label>
            {text.inversion}
            <select value={inversion} onChange={e => onChange({ inversion: Number(e.currentTarget.value) })}>
              {chord.degrees.map(({ number, note }, index) => (
                <option key={number} value={index} disabled={hiddenDegrees.includes(number)}>
                  {text.inversions[index]} · {note.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!beginner && !canHarmonize && <p className="chord-hint">{text.needSeven}</p>}
      <div className="voicing-controls">
        {!beginner && (
          <label htmlFor="voicing">
            {t.voicing.title}
            <select
              id="voicing" value={preferences.voicing ?? "close"}
              onChange={event => onChange({ voicing: choices[event.currentTarget.selectedIndex] })}
            >
              {choices.map(type => <option key={type} value={type}>{t.voicing[type]}</option>)}
            </select>
          </label>
        )}
        <label htmlFor="chord-shape">
          {t.voicing.shape}
          <select
            id="chord-shape" value={shapeIndex} disabled={!shapes.length}
            aria-describedby="shape-help"
            onChange={event => {
              const index = Number(event.currentTarget.value);
              onChange({ shape: index < 0 ? undefined : { index, showFingers: preferences.shape?.showFingers ?? beginner } });
            }}
          >
            <option value={-1}>{t.fingering.full}</option>
            {shapes.map(({ frets, voicing }, index) => (
              <option key={index} value={index}>
                {index + 1} · {frets.map(fret => fret ?? "×").join(" ")} · {formatPitch(voicing.pitches[0])}
              </option>
            ))}
          </select>
        </label>
        {shape && !preferences.markersOnly && (
          <label className="toggle" htmlFor="chord-fingers">
            <input
              id="chord-fingers" type="checkbox" checked={preferences.shape?.showFingers ?? false}
              onChange={event => onChange({ shape: { index: shapeIndex, showFingers: event.currentTarget.checked } })}
            />
            {t.fingering.numbers}
          </label>
        )}
        <p id="shape-help" aria-live="polite">
          {voicing.pitches.length < 2 ? t.voicing.needTones : !shapes.length
            ? beginner ? text.unavailable : t.voicing.noShape
            : t.voicing.guide}
          {shape && preferences.shape?.showFingers && !preferences.markersOnly && <span>{t.fingering.legend}</span>}
        </p>
      </div>
      {level === "advanced" && (
        <details className="octave-controls">
          <summary>{t.voicing.octaves}{shifted && ` · ${t.voicing.modified}`}</summary>
          <div className="voicing-controls">
            {chord.degrees.filter(tone => !hiddenDegrees.includes(tone.number)).map(tone => {
              const current = preferences.octaves?.[tone.number] ?? 0;
              return (
                <label key={tone.number} htmlFor={`octave-${tone.number}`}>
                  {tone.note.name} · {tone.interval.displayLabel}
                  <select
                    id={`octave-${tone.number}`} value={current}
                    onChange={event => onChange({ octaves: {
                      ...preferences.octaves, [tone.number]: shifts[event.currentTarget.selectedIndex],
                    } })}
                  >
                    {shifts.map(shift => (
                      <option key={shift} value={shift} disabled={!preservesBass(voicing, tone, shift - current)}>
                        {shift > 0 ? "+1" : shift}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            <button type="button" className="button" disabled={!shifted} onClick={() => onChange({ octaves: undefined })}>
              {t.voicing.reset}
            </button>
            <p>{t.voicing.preserve}</p>
          </div>
        </details>
      )}
      <div className="scale-summary">
        <div className="scale-context" aria-live="polite">
          <strong>{voicing.symbol} · {text.types[chord.quality]}</strong>
          <span className={inversion ? "inverted" : undefined}>
            {text.bass}: {voicing.bass.note.name} · {voicing.pitches.map(formatPitch).join(" – ")}
          </span>
        </div>
        <DegreeStrip
          kind="chord"
          t={t} degrees={chord.degrees} display={degreeDisplay} hidden={hiddenDegrees} readOnly={beginner}
          onToggle={number => onChange(toggleChordTone(chord, preferences, number))}
          onShowAll={() => onChange({ hiddenDegrees: [] })}
        />
        {!beginner && (
          <label className="toggle">
            <input type="checkbox" checked={preferences.markersOnly} onChange={e => onChange({ markersOnly: e.currentTarget.checked })} />
            <span>{t.theory.markers}</span>
          </label>
        )}
      </div>
      <div className="arpeggio">
        {beginner ? <strong>{text.arpeggio}</strong> : (
          <label>
            {text.arpeggio}
            <select value={descending ? "down" : "up"} onChange={e => onChange({ descending: e.currentTarget.value === "down" })}>
              <option value="up">{text.up}</option>
              <option value="down">{text.down}</option>
            </select>
          </label>
        )}
        <ol aria-label={text.arpeggio}>
          {sequence.map(pitch => {
            const position = shape ? shape.positions.find(p => p.pitch.midi === pitch.midi)
              : positionsForMidi(instrument, pitch.midi).sort((a, b) => a.fret - b.fret)[0];
            return (
              <li key={pitch.midi}>
                <button
                  type="button"
                  aria-pressed={selectedPosition?.pitch.midi === pitch.midi && (!shape || selectedPosition.stringIndex === position?.stringIndex)}
                  disabled={!position}
                  title={position ? text.locate : text.unavailable}
                  onClick={() => position && onSelect({ stringIndex: position.stringIndex, fret: position.fret, pitch: position.pitch })}
                >
                  {formatPitch(pitch)}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
