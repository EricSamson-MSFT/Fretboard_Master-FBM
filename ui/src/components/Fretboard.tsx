import { useId, useRef, useState, type KeyboardEvent } from "react";
import { nearestStart, type Anchor, type HandPaths } from "../domain/handPaths";
import type { ChordRegion, ChordShape } from "../domain/chordShapes";
import type { FingeredPosition, FretPosition, InstrumentConfiguration } from "../domain/models";
import { formatPitch, pitchAtOpenString } from "../domain/pitch";
import { degreeLabel, describePitch, type DegreeDisplay, type ScaleDegree } from "../domain/scales";
import { instrumentName, type Messages } from "../i18n";
import type { RegionLock } from "./PathControls";

type RegionTarget = Anchor | number;

function navigate(event: KeyboardEvent<SVGElement>, target: Element | null | undefined) {
  if (!(target instanceof SVGElement)) return;
  event.preventDefault();
  target.focus();
  target.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

interface FretboardProps {
  t: Messages;
  leftHanded?: boolean;
  instrument: InstrumentConfiguration;
  appearance: InstrumentConfiguration["appearance"];
  degrees?: readonly ScaleDegree[];
  bassDegree?: number;
  arpeggio?: boolean;
  routes?: HandPaths;
  grips?: {
    current: ChordShape;
    choices: ChordRegion[];
    onChange: (inversion: number, frets: (number | null)[], position: FretPosition | null) => void;
  };
  onAnchorChange?: (anchor: Anchor, position: FretPosition | null) => void;
  onPreview?: (midi: number, arrow?: boolean) => void;
  hiddenDegrees?: number[];
  degreeDisplay?: DegreeDisplay;
  patternSteps?: readonly FingeredPosition[];
  showFingers?: boolean;
  showNotes: boolean;
  selectedPosition: FretPosition | null;
  practicing?: boolean;
  practiceAnchor?: Anchor;
  practiceStep?: FingeredPosition;
  lock?: RegionLock;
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
  arpeggio = false,
  routes,
  grips,
  onAnchorChange,
  onPreview,
  hiddenDegrees = [],
  degreeDisplay = "intervals",
  patternSteps,
  showFingers,
  showNotes,
  selectedPosition,
  practicing,
  practiceAnchor,
  practiceStep,
  lock,
  onPositionSelect,
}: FretboardProps) {
  const titleId = useId();
  const descriptionId = useId();
  const drag = useRef<{ pointerId: number; x: number; fretPixels: number; start: RegionTarget; target: RegionTarget } | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<RegionTarget>();
  const [focus, setFocus] = useState<{ stringIndex: number; fret: number }>();
  const [onGrip, setOnGrip] = useState(false);
  const starts = grips?.choices.map(g => g.shape.anchor) ?? routes?.anchors.filter((_, i) => routes.paths[i]) ?? [];
  const current = lock?.hand ?? grips?.current.anchor ?? routes?.paths[routes.index]?.anchor;
  const previewPath = typeof preview === "object" ? routes?.paths.find(path => path?.anchor === preview) : undefined;
  const previewGrip = typeof preview === "object" ? grips?.choices.find(g => g.shape.anchor === preview)?.shape : undefined;
  const grip = previewGrip ?? grips?.current;
  const active = practiceAnchor ?? grip?.anchor ?? previewPath?.anchor ?? routes?.paths[routes.index]?.anchor;
  const region = typeof preview === "number" ? preview : active?.hand ?? lock?.hand;
  const lastFret = (region ?? 1) + (grip?.difficulty === "stretch" ? 4 : 3);
  const shownSteps = grip?.positions ?? previewPath?.steps ?? patternSteps;
  const shownBass = grip?.voicing.bass.number ?? bassDegree;
  const movable = !!lock || (!!active && starts.some(start => start.hand !== region));
  const regionLabel = region !== undefined && `${t.frets} ${region}–${lastFret}`;
  const moveHint = lock ? t.practice.move : grips ? t.voicing.move : t.path.move;
  const palette = colors[appearance];
  const width = 1000;
  // Reflect coordinates only, keeping text upright and pitch calculations independent of orientation.
  const displayX = (x: number) => leftHanded ? width - x : x;
  const left = 82;
  const openX = 56;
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
  const regionLeft = region === 0 ? openX - 16 : left + ((region ?? 1) - 1) * fretWidth;
  const regionRight = left + lastFret * fretWidth;
  const gripX = displayX((regionLeft + regionRight) / 2);
  const gripY = neckTop((regionLeft + regionRight) / 2) - 7;
  const endY = neckBottom(right);
  const fretCenter = (fret: number) => left + (fret - 0.5) * fretWidth;
  // Use the nearest gap on odd-string necks so the middle string never hides a dot.
  const centerGap = Math.floor(stringCount / 2) - 0.5;
  const outerGap = Math.round(stringCount / 4) - 0.5;
  const inlayRadius = Math.min(fretWidth * 0.4, nutSpacing / 2 - 11);
  const displayStrings = instrument.strings.map((string, stringIndex) => ({ string, stringIndex })).reverse();
  const firstFret = degrees ? 0 : 1;
  const tabStop = focus && focus.stringIndex < stringCount && focus.fret >= firstFret && focus.fret <= instrument.fretCount
    ? focus : { stringIndex: stringCount - 1, fret: leftHanded ? instrument.fretCount : firstFret };
  const rows = displayStrings.map(({ string, stringIndex }) =>
    Array.from({ length: instrument.fretCount + 1 - firstFret }, (_, column) => {
      const fret = leftHanded ? instrument.fretCount - column : column + firstFret;
      const position = { stringIndex, fret, pitch: pitchAtOpenString(string.openMidi, fret) };
      const { degree, pitch } = describePitch(position.pitch, degrees);
      // An octave wrap can revisit the same fret with another finger.
      const step = practiceStep?.stringIndex === stringIndex && practiceStep.fret === fret
        ? practiceStep : shownSteps?.find(item => item.stringIndex === stringIndex && item.fret === fret);
      const allowed = degree && !hiddenDegrees.includes(degree.number);
      const visible = !degrees || (allowed && (!shownSteps || !!step));
      const matches = allowed && !(grips && step) ? starts.filter(a => a.stringIndex === stringIndex && a.fret === fret) : [];
      // A ring moves the starting note, so move the hand by the same fret interval.
      const start = !grips && active?.fret ? nearestStart(matches, active.hand + (fret - active.fret), active) : matches[0];
      const text = step && showFingers ? String(step.finger) : degree ? degreeLabel(degree, degreeDisplay) : pitch.pitchClass.name;
      const x = fret === 0 ? openX : fretCenter(fret);
      return {
        position, degree, visible, text, pitch, step, start,
        x: displayX(x), y: stringY(stringIndex, fret === 0 ? left : x),
      };
    }),
  );
  const positions = rows.flat();

  function navigateNote(event: KeyboardEvent<SVGCircleElement>, column: number) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const cell = event.currentTarget.parentElement;
    const row = cell?.parentElement;
    // The rendered cells are in visual order, including on mirrored necks.
    let target: Element | null | undefined;
    switch (event.key) {
      case "ArrowLeft": target = cell?.previousElementSibling; break;
      case "ArrowRight": target = cell?.nextElementSibling; break;
      case "Home": target = row?.firstElementChild; break;
      case "End": target = row?.lastElementChild; break;
      case "ArrowUp":
        if (!row?.previousElementSibling && movable) {
          return navigate(event, event.currentTarget.ownerSVGElement?.querySelector(".region-grip"));
        }
        target = row?.previousElementSibling?.children[column];
        break;
      case "ArrowDown": target = row?.nextElementSibling?.children[column]; break;
    }
    navigateToNote(event, target);
  }

  function navigateToNote(event: KeyboardEvent<SVGElement>, cell: Element | null | undefined) {
    const destination = cell?.firstElementChild;
    if (!(destination instanceof SVGElement) || destination === event.currentTarget) return;
    navigate(event, destination);
    if (destination.dataset.midi) onPreview?.(Number(destination.dataset.midi), true);
  }

  function renderCell({ position, degree, visible, pitch, x, y, step, start }: typeof positions[number], column: number) {
    const isSelected = !previewPath && !previewGrip &&
      selectedPosition?.stringIndex === position.stringIndex && selectedPosition.fret === position.fret;
    const label = t.position(position.stringIndex + 1, position.fret, formatPitch(pitch));
    const marker = !degrees ? "" : !visible ? "muted" : degree?.number === 1 ? "root"
      : degree?.number === shownBass ? "bass" : "member";
    const samePitch = bassDegree !== undefined && !patternSteps && visible && selectedPosition?.pitch.midi === pitch.midi;
    const toneLabel = arpeggio ? t.path.tone : bassDegree === undefined ? t.theory.degree : t.chords.tone;
    const outside = arpeggio ? t.path.outside : bassDegree === undefined ? t.theory.outside : t.chords.outside;
    const finger = step && visible ? `, ${t.fingering.finger} ${step.finger}` : "";
    const alternate = start && start !== active;
    const inRegion = movable && region !== undefined && position.fret >= region && position.fret <= lastFret;
    const focusable = !(movable && onGrip) && tabStop.stringIndex === position.stringIndex && tabStop.fret === position.fret;
    return (
      <g key={position.fret} role="gridcell">
        <circle
          cx={x}
          cy={y}
          r={isSelected ? 13 : 11}
          className={["position-marker", marker, samePitch && "unison", isSelected && "selected",
            alternate && "alternate-start", inRegion && "in-region"].filter(Boolean).join(" ")}
          role="button"
          data-midi={position.pitch.midi}
          tabIndex={focusable ? 0 : -1}
          onFocus={() => setFocus({ stringIndex: position.stringIndex, fret: position.fret })}
          aria-label={label}
          aria-pressed={isSelected}
          aria-current={isSelected && practicing ? "step" : undefined}
          aria-description={degrees && (degree
            ? `${toneLabel} ${degree.number}, ${t.theory.interval} ${degree.interval.displayLabel}${finger}${alternate ? `, ${t.path.startHere}` : ""}`
            : outside)}
          onClick={() => select(position, start)}
          onKeyDown={event => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (event.key === "Enter") select(position, start);
            } else navigateNote(event, column);
          }}
          onKeyUp={event => {
            if (event.key === " ") select(position, start);
          }}
        >
          {alternate ? <title>{t.path.startHere} · {label}</title> : showNotes && visible && <title>{label}{finger}</title>}
        </circle>
      </g>
    );
  }

  function cancelDrag() {
    drag.current = null;
    setPreview(undefined);
  }

  function clampHand(hand: number) {
    return Math.max(lock?.min ?? 0, Math.min(instrument.fretCount - 3, Math.round(hand)));
  }

  function moveByKey(event: KeyboardEvent<SVGGElement>) {
    const key = event.key;
    const delta = key === "ArrowRight" ? 1 : -1;
    const direction = leftHanded ? -delta : delta;
    if (lock) {
      const next = clampHand(lock.hand + direction);
      if (next === lock.hand) return;
      event.preventDefault();
      return lock.onChange(next);
    }
    if (!active) return;
    const ahead = starts.filter(start => (start.hand - active.hand) * direction > 0);
    const next = nearestStart(ahead, active.hand, active);
    if (next) {
      event.preventDefault();
      moveTo(next, null);
    }
  }

  function moveTo(anchor: Anchor, position: FretPosition | null) {
    if (!grips) return onAnchorChange?.(anchor, position);
    const target = grips.choices.find(g => g.shape.anchor === anchor);
    if (!target) throw new Error("Chord grip is no longer available");
    grips.onChange(target.inversion, target.shape.frets, position);
  }

  function select(position: FretPosition, start?: Anchor) {
    if (start) {
      moveTo(start, position);
      onPreview?.(position.pitch.midi);
    } else onPositionSelect(position);
  }

  function selectStart() {
    if (lock) {
      document.getElementById("locked-region")?.focus();
      return;
    }
    if (!movable || !active) return;
    const { stringIndex, fret } = active;
    select({ stringIndex, fret, pitch: pitchAtOpenString(instrument.strings[stringIndex].openMidi, fret) }, active);
  }

  return (
    <figure className={leftHanded ? "fretboard-card mirrored" : "fretboard-card"}>
      <svg
        className="fretboard-svg"
        data-practicing={practicing || undefined}
        viewBox={`0 0 ${width} ${endY + 36}`}
        role="group"
        aria-labelledby={`${titleId} ${descriptionId}`}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          suppressClick.current = false;
          const target = event.target;
          if (current === undefined || !movable || !(target instanceof SVGElement) || !target.closest(".region-grip, .in-region")) return;
          const fretPixels = event.currentTarget.getBoundingClientRect().width * fretWidth / width;
          target.setPointerCapture(event.pointerId);
          drag.current = { pointerId: event.pointerId, x: event.clientX, fretPixels, start: current, target: current };
        }}
        onPointerMove={event => {
          const gesture = drag.current;
          if (!gesture || gesture.pointerId !== event.pointerId || gesture.start !== current) return;
          const dx = event.clientX - gesture.x;
          if (!suppressClick.current && Math.abs(dx) < 4) return;
          suppressClick.current = true;
          const hand = (typeof current === "number" ? current : current.hand) + (leftHanded ? -dx : dx) / gesture.fretPixels;
          const next = typeof current === "number" ? clampHand(hand) : nearestStart(starts, hand, current);
          if (next !== undefined && next !== gesture.target) {
            gesture.target = next;
            setPreview(next);
          }
        }}
        onPointerUp={event => {
          const gesture = drag.current;
          if (gesture?.pointerId !== event.pointerId) return;
          cancelDrag();
          if (gesture.start !== current || gesture.target === current) return;
          if (typeof gesture.target === "number") lock?.onChange(gesture.target);
          else moveTo(gesture.target, null);
        }}
        onLostPointerCapture={event => {
          if (drag.current?.pointerId === event.pointerId) cancelDrag();
        }}
        onPointerCancel={cancelDrag}
        onKeyDown={event => {
          if (event.key === "Escape") cancelDrag();
        }}
        onClickCapture={event => {
          if (suppressClick.current && event.detail > 0) event.stopPropagation();
        }}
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

        {region !== undefined && (
          <g className={movable ? "region-grip" : undefined} role={movable ? "button" : undefined}
            tabIndex={movable ? (onGrip ? 0 : -1) : undefined} aria-label={movable ? `${regionLabel}. ${moveHint}` : undefined}
            onFocus={() => setOnGrip(true)}
            onBlur={() => setOnGrip(false)}
            onClick={selectStart}
            onKeyDown={event => {
              if (!movable || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
              if (event.key === "ArrowDown") {
                const column = leftHanded ? instrument.fretCount - tabStop.fret : tabStop.fret - firstFret;
                navigateToNote(event, event.currentTarget.ownerSVGElement?.querySelector('[role="row"]')?.children[column]);
              }
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                moveByKey(event);
              }
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (event.key === "Enter") selectStart();
              }
            }}
            onKeyUp={event => {
              if (event.key === " ") selectStart();
            }}
          >
            <polygon
              points={`${displayX(regionLeft)},${neckTop(regionLeft)} ${displayX(regionRight)},${neckTop(regionRight)}
                       ${displayX(regionRight)},${neckBottom(regionRight)} ${displayX(regionLeft)},${neckBottom(regionLeft)}`}
              fill="#818cf8" fillOpacity="0.27" stroke={grip?.difficulty === "stretch" ? "#ffcf67" : "#c7d2fe"}
              strokeDasharray={grip?.difficulty === "stretch" ? "7 4" : undefined} strokeWidth="2"
            />
            {movable && <path transform={`translate(${gripX} ${gripY})`}
              d="M-18 0H18 M-13 -4L-18 0L-13 4 M13 -4L18 0L13 4"
              stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" fill="none" />}
          </g>
        )}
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
              {showNotes && (
                <text x={displayX(degrees ? 20 : 34)} y={y + 5} textAnchor="middle" className="open-note">
                  {string.openPitchName}
                </text>
              )}
            </g>
          );
        })}

        {grip?.barres.map(({ fret, first, last, finger }) => {
          const x = fretCenter(fret);
          return (
            <line key={finger} className="barre" x1={displayX(x)} x2={displayX(x)}
              y1={stringY(first, x)} y2={stringY(last, x)} stroke="#67e8f9" strokeWidth="9"
              strokeLinecap="round" aria-hidden="true" pointerEvents="none" />
          );
        })}
        <g role="grid" aria-labelledby={titleId} aria-description={`${t.path.navigate}${movable ? ` ${t.path.gripKey}` : ""}`}>
          {rows.map((row, i) => (
            <g role="row" key={displayStrings[i].string.id}
              aria-label={`${t.string} ${stringCount - i} · ${displayStrings[i].string.openPitchName}`}>
              {row.map(renderCell)}
            </g>
          ))}
        </g>

        {practicing && selectedPosition && !previewPath && (
          <circle aria-hidden="true" pointerEvents="none" fill="none" stroke="white" strokeWidth="2" r="16.5"
            cx={displayX(selectedPosition.fret ? fretCenter(selectedPosition.fret) : openX)}
            cy={stringY(selectedPosition.stringIndex, selectedPosition.fret ? fretCenter(selectedPosition.fret) : left)} />
        )}
        {grip && displayStrings.map(({ stringIndex, string }) => {
          if (grip.frets[stringIndex] !== null) return null;
          const ring = starts.some(a => a.stringIndex === stringIndex && a.fret === 0);
          return (
            <text key={string.id} x={displayX(openX)} y={stringY(stringIndex, left) + 5}
              textAnchor="middle" className="open-note" style={ring ? { fill: "#ffcf67" } : undefined}
              aria-hidden="true" pointerEvents="none">×</text>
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
      <figcaption className={movable || grip ? "region-hint" : "sr-only"}>
        <span className={grip ? undefined : "sr-only"} aria-live="polite">
          {grip && `${grip.voicing.symbol} · `}{regionLabel}
          {grip && ` · ${t.voicing[grip.difficulty]}`}
        </span>
        {movable ? `${grip ? " · " : ""}${moveHint}` : !grip && t.selectPosition}
        {movable && <span className="grip-key"> {t.path.gripKey}</span>}
      </figcaption>
    </figure>
  );
}
