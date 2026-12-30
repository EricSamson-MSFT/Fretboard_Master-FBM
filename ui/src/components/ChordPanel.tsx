import {
  chordFromScale, directGroups, isPractical, preservesBass, sevenths, toggleChordTone,
  type ChordDefinition, type ChordPreferences, type ChordQuality, type ChordVoicing, type HarmonyPreferences,
} from "../domain/chords";
import type { ChordShape } from "../domain/chordShapes";
import { formatPitch } from "../domain/pitch";
import { levelOptions, voicingsFor, type PlayerLevel } from "../domain/playerLevels";
import { tonalities, type DegreeDisplay, type ScaleInstance } from "../domain/scales";
import type { Messages } from "../i18n";
import { DegreeStrip } from "./DegreeStrip";

interface HarmonyProps {
  t: Messages;
  level: PlayerLevel;
  scale: ScaleInstance;
  chord: ChordDefinition;
  preferences: HarmonyPreferences;
  onChange: (change: Partial<HarmonyPreferences>) => void;
}

interface ChordPanelProps extends HarmonyProps {
  voicing: ChordVoicing;
  preferences: ChordPreferences;
  degreeDisplay: DegreeDisplay;
  shapes: ChordShape[];
  shape?: ChordShape;
  canPlayRootless: boolean;
  stringCount: number;
  onChange: (change: Partial<ChordPreferences>) => void;
}

export function HarmonyControls({
  t, level, scale, chord, preferences, onChange, melodic = false,
}: HarmonyProps & { melodic?: boolean }) {
  const text = t.chords;
  const beginner = level === "beginner";
  const { triads } = levelOptions[level];
  const availableSevenths = melodic && !beginner ? sevenths : levelOptions[level].sevenths;
  const groups: { label: string; items: readonly ChordQuality[] }[] = [
    { label: text.triad, items: triads },
    { label: text.seventh, items: availableSevenths },
  ];
  if (!melodic && !beginner) {
    for (const [key, items] of directGroups) groups.push({ label: text.groups[key], items });
  }
  const qualities = groups.flatMap(group => group.items);
  const { source, scaleDegree, size, inversion, hiddenDegrees } = preferences;
  const canHarmonize = scale.degrees.length === 7;
  const scaleName = `${scale.mode.tonic.name} ${t.theory.names[scale.mode.id]}`;
  return (
    <>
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
              {melodic ? t.path.quality : text.quality}
              <select value={preferences.quality} onChange={e => onChange({ quality: qualities[e.currentTarget.selectedIndex] })}>
                {groups.map(({ label, items }) => items.length > 0 && (
                  <optgroup key={label} label={label}>
                    {items.map(id => <option key={id} value={id}>{text.types[id]} ({id})</option>)}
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
    </>
  );
}

export function ChordPanel(props: ChordPanelProps) {
  const { t, level, chord, preferences, degreeDisplay, shapes, shape, canPlayRootless, onChange } = props;
  const voicing = shape?.voicing ?? props.voicing;
  const text = t.chords;
  const beginner = level === "beginner";
  const { inversion, hiddenDegrees } = preferences;
  const choices = voicingsFor(level, chord.degrees.length);
  const practical = isPractical(preferences.voicing);
  const shifts = [-1, 0, 1] as const;
  const shifted = Object.values(preferences.octaves ?? {}).some(Boolean);
  const shapeIndex = shape ? shapes.indexOf(shape) : -1;
  return (
    <section className="scale-panel" aria-label={text.title}>
      <HarmonyControls {...props} />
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
              onChange({ shape: index < 0 ? undefined : {
                frets: shapes[index].frets, showFingers: preferences.shape?.showFingers ?? beginner,
              } });
            }}
          >
            <option value={-1}>{t.fingering.full}</option>
            {shapes.map(({ frets, voicing, barres, difficulty }, index) => (
              <option key={index} value={index}>
                {index + 1} · {frets.map(fret => fret ?? "×").join(" ")} · {formatPitch(voicing.pitches[0])}
                {` · ${t.voicing[difficulty]}`}{barres.length > 0 && ` · ${t.voicing.barre}`}
              </option>
            ))}
          </select>
        </label>
        <p id="shape-help" aria-live="polite">
          {voicing.pitches.length > props.stringCount ? t.voicing.needStrings(voicing.pitches.length, props.stringCount)
            : voicing.pitches.length < 2 ? t.voicing.needTones : !shapes.length
            ? beginner ? text.unavailable : t.voicing.noShape
            : shape ? (
              <>
                <strong>{t.voicing[shape.difficulty]}</strong>
                {shape.barres.map(({ finger, fret, first, last }) => (
                  <span key={finger}>{t.voicing.barre} · {t.fingering.finger} {finger} · {t.fret} {fret} · {t.strings} {first + 1}–{last + 1}</span>
                ))}
              </>
            ) : shapes[0].difficulty === "stretch" ? t.voicing.onlyStretch : t.voicing.guide}
          {shape && preferences.shape?.showFingers && !preferences.markersOnly && <span>{t.fingering.legend}</span>}
        </p>
        {canPlayRootless && (
          <button type="button" className="button" onClick={() => onChange({ voicing: "rootless", shape: {
            showFingers: preferences.shape?.showFingers ?? false,
          } })}>{t.voicing.tryRootless}</button>
        )}
      </div>
      {practical && (
        <p className="chord-hint" aria-live="polite">
          <strong>{t.voicing.omitted}: </strong>
          {voicing.omitted.map(tone => `${tone.note.name} (${tone.interval.displayLabel})`).join(", ")}
          {" · "}{preferences.voicing === "rootless" ? t.voicing.rootlessReason : t.voicing.rootedReason}
        </p>
      )}
      {level === "advanced" && !practical && (
        <details className="extra-options">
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
                      <option key={shift} value={shift} disabled={!preservesBass(props.voicing, tone, shift - current)}>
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
          t={t} degrees={chord.degrees} display={degreeDisplay} hidden={hiddenDegrees} readOnly={beginner || practical}
          onToggle={number => onChange(toggleChordTone(chord, preferences, number))}
          onShowAll={() => onChange({ hiddenDegrees: [] })}
        />
      </div>
    </section>
  );
}
