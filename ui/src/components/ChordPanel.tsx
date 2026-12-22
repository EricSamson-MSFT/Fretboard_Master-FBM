import {
  arpeggio, chordFromScale, positionsForMidi, sevenths, toggleChordTone, triads,
  type ChordDefinition, type ChordPreferences, type ChordVoicing,
} from "../domain/chords";
import type { FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import { degreeLabel, tonalities, type DegreeDisplay, type ScaleInstance } from "../domain/scales";
import type { Messages } from "../i18n";

interface ChordPanelProps {
  t: Messages;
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

const qualities = [...triads, ...sevenths];

export function ChordPanel({
  t, scale, chord, voicing, instrument, preferences, degreeDisplay, selectedMidi, onChange, onSelect,
}: ChordPanelProps) {
  const text = t.chords;
  const { source, scaleDegree, size, inversion, hiddenDegrees, descending } = preferences;
  const canHarmonize = scale.degrees.length === 7;
  const scaleName = `${scale.mode.tonic.name} ${t.theory.names[scale.mode.id]}`;
  return (
    <section className="scale-panel" aria-label={text.title}>
      <div className="scale-controls chord-controls">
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
                {[triads, sevenths].map(group => (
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
      </div>
      {!canHarmonize && <p className="chord-hint">{text.needSeven}</p>}
      <div className="scale-summary">
        <div className="scale-context" aria-live="polite">
          <strong>{voicing.symbol} · {text.types[chord.quality]}</strong>
          <span className={inversion ? "inverted" : undefined}>
            {text.bass}: {voicing.bass.note.name} · {voicing.pitches.map(formatPitch).join(" – ")}
          </span>
        </div>
        <fieldset className="degrees">
          <legend className="sr-only">{text.tones}</legend>
          {chord.degrees.map(tone => {
            const checked = !hiddenDegrees.includes(tone.number);
            const label = degreeLabel(tone, degreeDisplay);
            return (
              <label key={tone.number} className={tone.number === 1 ? "degree root" : "degree"}>
                <input
                  type="checkbox"
                  aria-label={`${text.tone} ${tone.number}: ${label}`}
                  checked={checked}
                  disabled={checked && voicing.pitches.length === 1}
                  onChange={() => onChange(toggleChordTone(chord, preferences, tone.number))}
                />
                <strong>{label}</strong>
              </label>
            );
          })}
        </fieldset>
        <div className="degree-actions">
          <button type="button" disabled={!hiddenDegrees.length} onClick={() => onChange({ hiddenDegrees: [] })}>
            {t.theory.all}
          </button>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={preferences.markersOnly} onChange={e => onChange({ markersOnly: e.currentTarget.checked })} />
          <span>{t.theory.markers}</span>
        </label>
      </div>
      <div className="arpeggio">
        <label>
          {text.arpeggio}
          <select value={descending ? "down" : "up"} onChange={e => onChange({ descending: e.currentTarget.value === "down" })}>
            <option value="up">{text.up}</option>
            <option value="down">{text.down}</option>
          </select>
        </label>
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
