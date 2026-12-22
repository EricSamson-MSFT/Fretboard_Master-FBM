import { useId } from "react";
import type { FingeredPosition, FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch, pitchAtOpenString } from "../domain/pitch";
import { degreeLabel, describePitch, type DegreeDisplay, type ScaleDegree } from "../domain/scales";
import { instrumentName, type Messages } from "../i18n";

interface FretboardProps {
  t: Messages;
  leftHanded?: boolean;
  instrument: InstrumentConfiguration;
  appearance: InstrumentConfiguration["appearance"];
  degrees?: readonly ScaleDegree[];
  bassDegree?: number;
  hiddenDegrees?: number[];
  degreeDisplay?: DegreeDisplay;
  patternSteps?: readonly FingeredPosition[];
  showFingers?: boolean;
  showNotes: boolean;
  selectedPosition: FretPosition | null;
  onPositionSelect: (position: FretPosition) => void;
}

const colors = {
  black: { neck: "#171717", edge: "#2e2e2e", string: "#d1d5db", inlay: "#a5a49e" },
  "dark-brown": { neck: "#3b2417", edge: "#5c3a26", string: "#d6d3d1", inlay: "#bcae99" },
  natural: { neck: "#b9834b", edge: "#825832", string: "#e7e5e4", inlay: "#51341f" },
  beige: { neck: "#d8c4a5", edge: "#b49a72", string: "#57534e", inlay: "#705a40" },
};

export function Fretboard({
  t,
  leftHanded = false,
  instrument,
  appearance,
  degrees,
  bassDegree,
  hiddenDegrees = [],
  degreeDisplay = "intervals",
  patternSteps,
  showFingers,
  showNotes,
  selectedPosition,
  onPositionSelect,
}: FretboardProps) {
  const titleId = useId();
  const descriptionId = useId();
  const palette = colors[appearance];
  const width = 1000;
  // Reflect coordinates only, keeping text upright and pitch calculations independent of orientation.
  const displayX = (x: number) => leftHanded ? width - x : x;
  const left = 82;
  const right = 926;
  const fretWidth = (right - left) / instrument.fretCount;
  const stringCount = instrument.strings.length;
  const nutSpacing = instrument.kind === "bass" ? 38 : 32;
  const endSpacing = nutSpacing + 8;
  const middleString = (stringCount - 1) / 2;
  const centerY = 28 + middleString * endSpacing;
  const stringY = (index: number, x: number) => {
    const spacing = nutSpacing + (endSpacing - nutSpacing) * (x - left) / (right - left);
    return centerY + (middleString - index) * spacing;
  };
  const neckTop = (x: number) => stringY(stringCount - 1, x) - 14;
  const neckBottom = (x: number) => stringY(0, x) + 14;
  const endY = neckBottom(right);
  const fretCenter = (fret: number) => left + (fret - 0.5) * fretWidth;
  // Use the nearest gap on odd-string necks so the middle string never hides a dot.
  const centerGap = Math.floor(stringCount / 2) - 0.5;
  const outerGap = Math.round(stringCount / 4) - 0.5;
  const inlayRadius = Math.min(fretWidth * 0.4, nutSpacing / 2 - 11);
  const displayStrings = instrument.strings.map((string, stringIndex) => ({ string, stringIndex })).reverse();
  const firstFret = degrees ? 0 : 1;
  const positions = displayStrings.flatMap(({ string, stringIndex }) =>
    Array.from({ length: instrument.fretCount + 1 - firstFret }, (_, column) => {
      const fret = leftHanded ? instrument.fretCount - column : column + firstFret;
      const position = { stringIndex, fret, pitch: pitchAtOpenString(string.openMidi, fret) };
      const { degree, pitch } = describePitch(position.pitch, degrees);
      const step = patternSteps?.find(item => item.stringIndex === stringIndex && item.fret === fret);
      const visible = !degrees || (degree !== undefined && !hiddenDegrees.includes(degree.number) && (!patternSteps || !!step));
      const text = step && showFingers ? String(step.finger) : degree ? degreeLabel(degree, degreeDisplay) : pitch.pitchClass.name;
      const x = fret === 0 ? 56 : fretCenter(fret);
      return {
        position, degree, visible, text, pitch, step,
        x: displayX(x), y: stringY(stringIndex, fret === 0 ? left : x),
      };
    }),
  );

  return (
    <figure className={leftHanded ? "fretboard-card mirrored" : "fretboard-card"}>
      <svg
        className="fretboard-svg"
        viewBox={`0 0 ${width} ${endY + 36}`}
        role="group"
        aria-labelledby={`${titleId} ${descriptionId}`}
      >
        <title id={titleId}>{t.boardTitle(instrumentName(instrument, t))}</title>
        <desc id={descriptionId}>{t.boardDescription(stringCount, instrument.fretCount)}</desc>
        <polygon
          points={`${displayX(left - 6)},${neckTop(left)} ${displayX(right + 6)},${neckTop(right)}
                   ${displayX(right + 6)},${endY} ${displayX(left - 6)},${neckBottom(left)}`}
          fill={palette.neck}
          stroke={palette.edge}
          strokeWidth="5"
          strokeLinejoin="round"
        />

        <g className="inlays" fill={palette.inlay} aria-hidden="true" pointerEvents="none">
          {Array.from({ length: instrument.fretCount }, (_, index) => {
            const fret = index + 1;
            const offset = fret % 12;
            if (offset !== 0 && ![3, 5, 7, 9].includes(offset)) return null;
            const x = fretCenter(fret);
            const gaps = offset === 0 ? [stringCount - 1 - outerGap, outerGap] : [centerGap];
            return gaps.map(gap => (
              <circle key={`${fret}-${gap}`} cx={displayX(x)} cy={stringY(gap, x)} r={inlayRadius} />
            ));
          })}
        </g>

        {Array.from({ length: instrument.fretCount + 1 }, (_, fret) => {
          const x = left + fret * fretWidth;
          return (
            <g key={`fret-${fret}`}>
              <line
                x1={displayX(x)}
                y1={neckTop(x) + 2}
                x2={displayX(x)}
                y2={neckBottom(x) - 2}
                stroke={fret === 0 ? "#f8fafc" : "#a7a29a"}
                strokeWidth={fret === 0 ? 8 : 2}
              />
              {fret > 0 && (
                <text x={displayX(fretCenter(fret))} y={endY + 24} textAnchor="middle" className="fret-number">
                  {fret}
                </text>
              )}
            </g>
          );
        })}

        {displayStrings.map(({ string, stringIndex }) => {
          const y = stringY(stringIndex, left);
          const thickness = 1.5 + (instrument.strings.length - stringIndex) * 0.12;
          return (
            <g key={string.id}>
              <line x1={displayX(left)} y1={y} x2={displayX(right)} y2={stringY(stringIndex, right)} stroke={palette.string} strokeWidth={thickness} />
              {bassDegree !== undefined && patternSteps && !patternSteps.some(p => p.stringIndex === stringIndex) && (
                <text x={displayX(56)} y={y + 5} textAnchor="middle" className="open-note" aria-hidden="true">×</text>
              )}
              {showNotes && (
                <text x={displayX(degrees ? 20 : 34)} y={y + 5} textAnchor="middle" className="open-note">
                  {string.openPitchName}
                </text>
              )}
            </g>
          );
        })}

        {positions.map(({ position, degree, visible, pitch, x, y, step }) => {
          const isSelected =
            selectedPosition?.stringIndex === position.stringIndex &&
            selectedPosition.fret === position.fret;
          const label = t.position(position.stringIndex + 1, position.fret, formatPitch(pitch));
          const marker = !degrees ? "" : !visible ? "muted" : degree?.number === 1 ? "root"
            : degree?.number === bassDegree ? "bass" : "member";
          const samePitch = bassDegree !== undefined && !patternSteps && visible && selectedPosition?.pitch.midi === pitch.midi;
          const toneLabel = bassDegree === undefined ? t.theory.degree : t.chords.tone;
          const outside = bassDegree === undefined ? t.theory.outside : t.chords.outside;
          const finger = step && visible ? `, ${t.fingering.finger} ${step.finger}` : "";
          return (
            <circle
              key={`${position.stringIndex}-${position.fret}`}
              cx={x}
              cy={y}
              r={isSelected ? 13 : 11}
              className={["position-marker", marker, samePitch && "unison", isSelected && "selected"].filter(Boolean).join(" ")}
              role="button"
              tabIndex={0}
              aria-label={label}
              aria-pressed={isSelected}
              aria-description={degrees && (degree
                ? `${toneLabel} ${degree.number}, ${t.theory.interval} ${degree.interval.displayLabel}${finger}`
                : outside)}
              onClick={() => onPositionSelect(position)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onPositionSelect(position);
                }
              }}
            >
              {showNotes && visible && <title>{label}{finger}</title>}
            </circle>
          );
        })}

        {showNotes && positions.map(({ position, visible, text, x, y }) => {
          if (!visible) return null;
          return (
            <text
              key={`note-${position.stringIndex}-${position.fret}`}
              x={x}
              y={y + 4}
              textAnchor="middle"
              className={text.length > 2 ? "marker-note compact" : "marker-note"}
              aria-hidden="true"
              pointerEvents="none"
            >
              {text}
            </text>
          );
        })}
      </svg>
      <figcaption className="sr-only">{t.selectPosition}</figcaption>
    </figure>
  );
}
