import { arpeggioPaths, type ArpeggioPreferences } from "./arpeggios";
import { chordFromScale, type ChordDefinition } from "./chords";
import { scalePaths, type ScalePathOptions } from "./fingerings";
import type { Anchor, Direction, HandPath, HandPaths, HandStep } from "./handPaths";
import { horizontalStrings } from "./horizontalScales";
import { lockedArpeggio, lockedScale } from "./lockedRegion";
import type { InstrumentConfiguration } from "./models";
import type { PracticeSettings } from "./practice";
import { buildScale, type ScaleInstance } from "./scales";

const distances = { thirds: 2, fourths: 3, fifths: 4, sixths: 5 };

export function phraseSteps(
  steps: readonly HandStep[], hidden: readonly number[], pattern: PracticeSettings["pattern"] = "run", size = 3,
) {
  const visible = (step: HandStep) => !hidden.includes(step.degree);
  if (pattern === "run") return steps.filter(visible);
  if (pattern === "groups") {
    const notes = steps.filter(visible);
    return notes.flatMap((_, i) => i + size <= notes.length ? notes.slice(i, i + size) : []);
  }
  // Pair before filtering: removing the second degree must not turn a third into a fourth.
  return steps.flatMap((step, i) => {
    const other = steps[i + distances[pattern]];
    return other && visible(step) && visible(other) ? [step, other] : [];
  });
}

interface Stage {
  scale: ScaleInstance;
  chord?: ChordDefinition;
  inversion?: number;
  routes: HandPaths;
}

export interface Phrase {
  scale: ScaleInstance;
  chord?: ChordDefinition;
  inversion?: number;
  anchor: Anchor;
  positions: HandStep[];
  steps: HandStep[];
  descending: boolean;
  wrapped?: boolean;
  offset: number;
}

export interface Exercise {
  phrases: Phrase[];
  steps: HandStep[];
  loopStart: number;
  blocked?: Pick<Stage, "scale" | "chord" | "inversion"> & { octave?: boolean };
}

type Part = Omit<Phrase, "steps" | "descending" | "offset">;

export function exerciseOptions(
  settings: PracticeSettings, scale: ScaleInstance, arpeggio: ArpeggioPreferences | undefined,
  path: ScalePathOptions | undefined, beginner: boolean, instrument: InstrumentConfiguration,
) {
  const strings = path && horizontalStrings(instrument, path.excludedStrings);
  const seven = scale.degrees.length === 7;
  const canCycle = !!path && scale.context.modes.length > 1;
  const canHarmonize = seven && arpeggio?.source === "scale";
  const arp = beginner || !arpeggio || (settings.arpeggioExercise === "diatonic" && !canHarmonize)
    ? "single" : settings.arpeggioExercise ?? "single";
  const cycle = !!(arpeggio ? arp !== "single" : !beginner && canCycle && settings.scaleCycle);
  const pattern = beginner || arpeggio || (!seven && settings.pattern !== "groups") ? "run" : settings.pattern ?? "run";
  let order = settings.scaleOrder ?? "up";
  if (arpeggio) order = arpeggio.descending ? "down" : "up";
  else if (beginner || (!cycle && !strings && order === "alternate")) order = "up";
  if (arpeggio && cycle && settings.alternateArpeggios) order = "alternate";
  const canLock = cycle && !strings && arp !== "rotations";
  const hand = canLock ? (arpeggio ? settings.arpeggioHand : settings.scaleHand) : undefined;
  return { seven, canCycle, canHarmonize, arp, cycle, pattern, order, groupSize: settings.groupSize ?? 3,
    canLock, adaptive: settings.adaptiveInversion ?? true,
    strings, fullStrings: !!strings && !!path?.complete,
    hand: hand !== undefined && hand + 3 > instrument.fretCount ? undefined : hand,
    bounce: cycle && settings.mode === "bounce" };
}

export type ExerciseOptions = ReturnType<typeof exerciseOptions>;

function anchorMidi(instrument: InstrumentConfiguration, anchor: Anchor) {
  return instrument.strings[anchor.stringIndex].openMidi + anchor.fret;
}

function nextRegion(instrument: InstrumentConfiguration, routes: HandPaths, previous: Anchor, direction: Direction, home: number) {
  const from = anchorMidi(instrument, previous);
  const sign = direction === "head" ? -1 : 1;
  let best: Anchor | undefined;
  let cost = Infinity;
  for (const path of routes.paths) {
    if (!path) continue;
    const distance = sign * (anchorMidi(instrument, path.anchor) - from);
    // Never skip a missing degree by jumping to a different octave.
    if (distance <= 0 || distance > 12) continue;
    const change = path.anchor.hand - previous.hand;
    const againstDirection = direction !== "mediant" && sign * change < 0;
    const score = direction === "mediant" ? Math.abs(path.anchor.hand - home)
      : Math.abs(change) + (againstDirection ? instrument.fretCount : 0);
    if (score < cost) {
      best = path.anchor;
      cost = score;
    }
  }
  return best;
}

function cycleStages(
  instrument: InstrumentConfiguration, first: Stage, direction: Direction,
  next: (offset: number) => Stage, options: ExerciseOptions, hidden: number[],
): Exercise {
  const outward: Part[] = [];
  let stage = first;
  let previous: Anchor | undefined;
  while (true) {
    const { scale, chord, inversion, routes } = stage;
    const initial = routes.anchors[routes.index];
    const anchor = previous
      ? nextRegion(instrument, routes, previous, direction, outward[0].anchor.hand) ?? (options.strings ? initial : undefined)
      : initial;
    const path = anchor && routes.paths[routes.anchors.indexOf(anchor)];
    if (!path) break;
    const wrapped = !!options.strings && !options.fullStrings &&
      path.steps.some((s, i) => i > 0 && s.pitch.midi < path.steps[i - 1].pitch.midi);
    outward.push({ scale, chord, inversion, anchor, positions: path.steps, wrapped });
    if (options.strings && outward.length === scale.context.modes.length + 1) {
      return roundTripExercise(outward, options, hidden);
    }
    previous = anchor;
    stage = next(outward.length * (direction === "head" ? -1 : 1));
  }
  return roundTripExercise(outward, options, hidden, { scale: stage.scale, chord: stage.chord, inversion: stage.inversion });
}

function scalePass(positions: HandStep[], hidden: number[], options: ExerciseOptions, descending: boolean) {
  const runs = options.fullStrings && options.strings
    ? options.strings.map(index => positions.filter(s => s.stringIndex === index)) : [positions];
  if (options.order === "down") runs.reverse();
  return runs.flatMap((run, i) => {
    const reverse = options.order === "alternate" && i === 1 ? !descending : descending;
    return phraseSteps(reverse ? [...run].reverse() : run, hidden, options.pattern, options.groupSize);
  });
}

function markShifts(steps: HandStep[]) {
  return steps.map((step, i) => ({ ...step, shift: i > 0 && step.hand !== steps[i - 1].hand }));
}

function roundTripExercise(outward: Part[], options: ExerciseOptions, hidden: number[], blocked?: Exercise["blocked"]): Exercise {
  if (outward.length < 2) return { phrases: [], steps: [], loopStart: 0, blocked };
  // The return leg reuses the exact physical routes. Vertical direction is per phrase.
  const roundTrip = [...outward, ...outward.slice(0, -1).reverse()];
  const steps: HandStep[] = [];
  const phrases: Phrase[] = [];
  for (const [i, item] of roundTrip.entries()) {
    const descending = options.order === "down" || (options.order === "alternate" && i % 2 === 1);
    const notes = scalePass(item.positions, hidden, options, descending);
    if (!notes.length) return { phrases: [], steps: [], loopStart: 0 };
    if (options.bounce) notes.push(...notes.slice(0, -1).reverse());
    const played = options.strings ? markShifts(notes) : notes;
    phrases.push({ ...item, steps: played, descending, offset: steps.length });
    steps.push(...played);
  }
  return { phrases, steps, loopStart: phrases[0].steps.length, blocked };
}

function lockedCycle(
  instrument: InstrumentConfiguration, scale: ScaleInstance, routes: HandPaths, hand: number,
  options: ExerciseOptions, hidden: number[], path: ScalePathOptions | ArpeggioPreferences,
): Exercise {
  const arp = "inversion" in path ? path : undefined;
  const start = routes.anchors[routes.index];
  const firstMidi = start?.hand === hand ? anchorMidi(instrument, start) : Math.min(...instrument.strings.map(s => s.openMidi)) + hand;
  const { modes, family, parent } = scale.context;
  const mode = modes.indexOf(scale.mode);
  const outward: Part[] = [];
  let target = firstMidi;
  for (let i = 0; i <= modes.length; i++) {
    const current = arp ? scale : buildScale(parent, family.id, (mode + i) % modes.length);
    const chord = arp && chordFromScale(scale, (arp.scaleDegree - 1 + i) % 7 + 1, arp.size);
    const closing = i === modes.length;
    const line = closing && arp ? { ...arp, inversion: outward[0].inversion ?? arp.inversion } : arp;
    const tone = chord && line ? chord.degrees[line.inversion].note : current.mode.tonic;
    if (closing) target = anchorMidi(instrument, outward[0].anchor) + 12;
    else if (i) target += (tone.chroma - target % 12 + 12) % 12 || 12;
    const run: (HandPath & { inversion?: number }) | undefined = chord && line
      ? lockedArpeggio(instrument, hand, chord, line, target, options.adaptive, closing)
      : lockedScale(instrument, hand, current, path, target);
    if (!run) {
      return roundTripExercise(outward, options, hidden, { scale: current, chord, inversion: line?.inversion, octave: closing });
    }
    if (i === 0) target = anchorMidi(instrument, run.anchor);
    outward.push({
      scale: current, chord, anchor: run.anchor, positions: run.steps,
      inversion: run.inversion,
    });
  }
  return roundTripExercise(outward, options, hidden);
}

export function scaleExercise(
  instrument: InstrumentConfiguration, scale: ScaleInstance, positions: HandStep[], hidden: number[],
  options: ExerciseOptions, path?: ScalePathOptions, routes?: HandPaths,
): Exercise {
  if (!options.cycle || !path || !routes) {
    const notes = scalePass(positions, hidden, options, options.order === "down");
    if (options.order === "alternate" && !(options.fullStrings && options.strings?.length === 2)) {
      notes.push(...scalePass(positions, hidden, options, true));
    }
    return { steps: options.strings ? markShifts(notes) : notes, loopStart: 0, phrases: [] };
  }
  if (options.hand !== undefined) return lockedCycle(instrument, scale, routes, options.hand, options, hidden, path);
  const { modes, parent, family } = scale.context;
  const start = modes.indexOf(scale.mode);
  return cycleStages(instrument, { scale, routes }, path.direction, offset => {
    const index = ((start + offset) % modes.length + modes.length) % modes.length;
    const relative = buildScale(parent, family.id, index);
    return { scale: relative, routes: scalePaths(instrument, relative, { ...path, anchor: undefined }, true) };
  }, options, hidden);
}

export function arpeggioExercise(
  instrument: InstrumentConfiguration, scale: ScaleInstance, chord: ChordDefinition, settings: ArpeggioPreferences,
  routes: HandPaths, options: ExerciseOptions,
): Exercise {
  if (!options.cycle) return { steps: routes.steps, loopStart: 0, phrases: [] };
  if (options.hand !== undefined) return lockedCycle(instrument, scale, routes, options.hand, options, [], settings);
  const visible = chord.degrees.flatMap((tone, i) => settings.hiddenDegrees.includes(tone.number) ? [] : [i]);
  if (options.arp === "rotations" && visible.length < 2) return { phrases: [], steps: [], loopStart: 0 };
  const start = visible.indexOf(settings.inversion);
  return cycleStages(instrument, { scale, chord, inversion: settings.inversion, routes }, settings.direction, offset => {
    const degree = ((settings.scaleDegree - 1 + offset) % 7 + 7) % 7 + 1;
    const next = options.arp === "diatonic" ? chordFromScale(scale, degree, settings.size) : chord;
    const inversion = options.arp === "diatonic" ? settings.inversion
      : visible[((start + offset) % visible.length + visible.length) % visible.length];
    return { scale, chord: next, inversion, routes: arpeggioPaths(instrument, next, {
      ...settings, inversion, anchor: undefined, descending: false,
    }) };
  }, options, []);
}
