import type { ArpeggioPreferences, arpeggioPaths } from "../domain/arpeggios";
import { toggleChordTone, type ChordDefinition } from "../domain/chords";
import type { HandStep } from "../domain/handPaths";
import type { ExerciseOptions, Phrase } from "../domain/exercises";
import { useAppStore } from "../state/appStore";
import type { FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch } from "../domain/pitch";
import type { PlayerLevel } from "../domain/playerLevels";
import { describePitch, type DegreeDisplay, type ScaleInstance } from "../domain/scales";
import type { Messages } from "../i18n";
import { HarmonyControls } from "./ChordPanel";
import { DegreeStrip } from "./DegreeStrip";
import { DirectionPicker, ExtensionPicker, LockedRegionPicker, RegionPicker, stepDetails, StringPicker, VerticalPicker, type RegionLock } from "./PathControls";

interface ArpeggioPanelProps {
  t: Messages;
  level: PlayerLevel;
  scale: ScaleInstance;
  chord: ChordDefinition;
  instrument: InstrumentConfiguration;
  preferences: ArpeggioPreferences;
  degreeDisplay: DegreeDisplay;
  routes: ReturnType<typeof arpeggioPaths>;
  selectedIndex: number;
  previous?: HandStep;
  playing: boolean;
  phrase?: Phrase;
  lock?: RegionLock;
  cycle: boolean;
  order: ExerciseOptions["order"];
  onChange: (change: Partial<ArpeggioPreferences>) => void;
  onSelect: (position: FretPosition, occurrence: number) => void;
}

export function ArpeggioPanel(props: ArpeggioPanelProps) {
  const { t, level, chord, instrument, preferences, degreeDisplay, routes, selectedIndex, onChange, onSelect } = props;
  const { direction, extension, excludedStrings, inversion, hiddenDegrees } = preferences;
  const { phrase, cycle, order, lock } = props;
  const setPractice = useAppStore(state => state.setPractice);
  const line = phrase?.chord ?? chord;
  const region = phrase?.anchor ?? routes.anchors[routes.index];
  const steps = phrase?.steps ?? (lock ? [] : routes.steps);
  const beginner = level === "beginner";
  const text = t.path;
  const pitch = (step: HandStep) => formatPitch(describePitch(step.pitch, line.degrees).pitch);
  const location = (step: HandStep) =>
    `${t.position(step.stringIndex + 1, step.fret, pitch(step))} · ${t.fingering.finger} ${step.finger}`;
  const current = steps[selectedIndex];

  return (
    <section className="scale-panel" aria-label={text.title}>
      <HarmonyControls {...props} melodic />
      <div className="voicing-controls path-controls">
        {lock ? <LockedRegionPicker t={t} lock={lock} instrument={instrument} /> :
          !beginner && <DirectionPicker t={t} direction={direction} onChange={direction => onChange({ direction })} />}
        <VerticalPicker t={t} order={order} alternate={cycle} onChange={value => {
          if (cycle) setPractice({ alternateArpeggios: value === "alternate" });
          if (value !== "alternate") onChange({ descending: value === "down" });
        }} />
        {!lock && <RegionPicker t={t} instrument={instrument} routes={routes} note={chord.degrees[inversion].note.name}
          anchor={preferences.anchor} onChange={anchor => onChange({ anchor })} />}
        {!beginner && <ExtensionPicker t={t} extension={extension} onChange={extension => onChange({ extension })} />}
        <label className="toggle" htmlFor="closing-octave">
          <input id="closing-octave" type="checkbox" checked={preferences.closeOctave}
            onChange={e => onChange({ closeOctave: e.currentTarget.checked })} />
          {text.octave}
        </label>
        {!beginner && <StringPicker t={t} instrument={instrument} excluded={excludedStrings}
          onChange={excludedStrings => onChange({ excludedStrings })} />}
      </div>
      <div className="scale-summary">
        <div className="scale-context">
          <strong>{line.symbol} · {t.chords.types[line.quality]}</strong>
          {steps.length > 0 && <span>{lock ? t.chords.inversions[phrase?.inversion ?? inversion] : text[direction]} · {t.frets} {region.hand}–{region.hand + 3}</span>}
        </div>
        <DegreeStrip
          kind="arpeggio" t={t} degrees={line.degrees} display={degreeDisplay} hidden={hiddenDegrees} readOnly={beginner}
          onToggle={number => onChange(toggleChordTone(chord, preferences, number))}
          onShowAll={() => onChange({ hiddenDegrees: [] })}
        />
      </div>
      {!steps.length ? !lock && <p className="chord-hint" role="alert">{text.unavailable}</p> : (
        <div className="path-navigation">
          <div className="arpeggio">
            <ol aria-label={t.chords.arpeggio}>
              {steps.map((step, i) => (
                <li key={i}>
                  <button type="button" aria-pressed={selectedIndex === i} aria-description={location(step)}
                    title={location(step)} onClick={() => onSelect(step, i)}>{pitch(step)}</button>
                </li>
              ))}
            </ol>
          </div>
          <div className="fingering-info path-info">
            <strong aria-live={props.playing ? "off" : "polite"}>
              {current ? `${location(current)} · ${stepDetails(t, current, props.previous)}` : `${t.fingering.startStep} ${location(steps[0])}`}
            </strong>
            {preferences.showFingers && !preferences.markersOnly && <span>{t.fingering.legend}</span>}
          </div>
        </div>
      )}
    </section>
  );
}
