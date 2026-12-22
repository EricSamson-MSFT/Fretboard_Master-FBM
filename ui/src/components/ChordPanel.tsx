import {
  arpeggio, chordFromScale, positionsForMidi, toggleChordTone,
  type ChordDefinition, type ChordPreferences, type ChordVoicing,
} from "../domain/chords";
import type { FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import { levelOptions, type PlayerLevel } from "../domain/playerLevels";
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
  selectedMidi?: number;
  onChange: (change: Partial<ChordPreferences>) => void;
  onSelect: (position: FretPosition) => void;
}

export function ChordPanel({
  t, level, scale, chord, voicing, instrument, preferences, degreeDisplay, selectedMidi, onChange, onSelect,
}: ChordPanelProps) {
  const text = t.chords;
  const beginner = level === "beginner";
  const { triads, sevenths } = levelOptions[level];
  const qualities = [...triads, ...sevenths];
  const { source, scaleDegree, size, inversion, hiddenDegrees, descending } = preferences;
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
          {arpeggio(voicing, descending).map(pitch => {
            const [position] = positionsForMidi(instrument, pitch.midi).sort((a, b) => a.fret - b.fret);
            return (
              <li key={pitch.midi}>
                <button
                  type="button"
                  aria-pressed={selectedMidi === pitch.midi}
                  disabled={!position}
                  title={position ? text.locate : text.unavailable}
                  onClick={() => onSelect(position)}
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
