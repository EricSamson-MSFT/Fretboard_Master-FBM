import type { ScalePathOptions } from "./fingerings";
import type { HandPath, HandPaths, HandStep } from "./handPaths";
import type { InstrumentConfiguration } from "./models";
import { pitchAtOpenString } from "./pitch";
import type { ScaleInstance } from "./scales";

export function horizontalStrings(instrument: InstrumentConfiguration, excluded: readonly number[] = []) {
  if (excluded.length < instrument.strings.length - 2) return undefined;
  const strings = instrument.strings.flatMap((_, i) => excluded.includes(i) ? [] : [i]);
  return strings.length <= 2 ? strings : undefined;
}

export function adjacentPair(strings: readonly number[]) {
  return strings.length === 2 && strings[1] === strings[0] + 1;
}

interface Stop {
  stringIndex: number;
  fret: number;
  degree: number;
}

const fingers = [1, 2, 3, 4] as const;

// Keep the cheapest way to arrive at each hand position. A deliberate shift
// is preferable to sliding the same finger along the string on every note.
function fingerRun(instrument: InstrumentConfiguration, stops: Stop[]) {
  type Candidate = { step: HandStep; cost: number; previous?: Candidate };
  let paths: Candidate[] = [];
  for (const stop of stops) {
    const { stringIndex, fret } = stop;
    const pitch = pitchAtOpenString(instrument.strings[stringIndex].openMidi, fret);
    const next: Candidate[] = [];
    const end = Math.min(instrument.fretCount - 3, Math.max(1, fret));
    for (let hand = Math.max(1, fret - 3); hand <= end; hand++) {
      const finger = fret ? fingers[fret - hand] : 0;
      let cost = paths.length ? Infinity : Math.max(0, finger - 1);
      let previous: Candidate | undefined;
      for (const path of paths) {
        const last = path.step;
        const move = Math.abs(hand - last.hand);
        const slide = last.stringIndex === stringIndex && finger && finger === last.finger;
        const total = path.cost + (move ? 8 + move : 0) + (slide ? 6 : 0);
        if (total < cost) {
          cost = total;
          previous = path;
        }
      }
      next.push({ cost, previous, step: { ...stop, pitch, hand, finger, shift: !!previous && previous.step.hand !== hand } });
    }
    paths = next;
  }
  const best = paths.reduce((a, b) => a.cost <= b.cost ? a : b);
  const steps: HandStep[] = [];
  for (let p: Candidate | undefined = best; p; p = p.previous) steps.push(p.step);
  return { steps: steps.reverse(), cost: best.cost };
}

function octave(
  instrument: InstrumentConfiguration, scale: ScaleInstance, strings: number[], root: number, wrap: boolean,
): HandStep[] | undefined {
  const { fretCount } = instrument;
  const tones = [...scale.degrees, scale.degrees[0]];
  const tonic = instrument.strings[strings[0]].openMidi + root;
  const pitches = scale.degrees.map(d => tonic + (d.note.chroma - scale.mode.tonic.chroma + 12) % 12);
  pitches.push(tonic + 12);
  let best: HandStep[] | undefined;
  let bestCost = Infinity;
  // One crossing at most. Prefer a balanced split if it doesn't add a difficult shift.
  const single = strings.length === 1;
  for (let split = single ? tones.length : 1; split <= (single ? tones.length : tones.length - 1); split++) {
    const stops: Stop[] = [];
    let register = 0;
    for (const [i, pitch] of pitches.entries()) {
      const stringIndex = strings[i < split ? 0 : 1];
      const open = instrument.strings[stringIndex].openMidi;
      const limit = Math.min(fretCount, 127 - open);
      // Once wrapped, stay in the lower octave even across the string change.
      if (wrap && pitch - open > limit) register = -12;
      const fret = pitch + register - open;
      if (fret < 0 || fret > limit) break;
      stops.push({ stringIndex, fret, degree: tones[i].number });
    }
    if (stops.length !== tones.length) continue;
    const run = fingerRun(instrument, stops);
    const cost = run.cost + Math.abs(2 * split - tones.length) * 6;
    if (cost < bestCost) {
      best = run.steps;
      bestCost = cost;
    }
  }
  return best;
}

function fullRange(instrument: InstrumentConfiguration, scale: ScaleInstance, strings: number[]) {
  const notes = new Map(scale.degrees.map(d => [d.note.chroma, d.number]));
  const steps: HandStep[] = [];
  for (const stringIndex of strings) {
    const open = instrument.strings[stringIndex].openMidi;
    const stops: Stop[] = [];
    for (let fret = 0; fret <= instrument.fretCount && open + fret <= 127; fret++) {
      const degree = notes.get((open + fret) % 12);
      if (degree) stops.push({ stringIndex, fret, degree });
    }
    if (!stops.length) return [];
    steps.push(...fingerRun(instrument, stops).steps);
  }
  return steps;
}

export function horizontalPaths(
  instrument: InstrumentConfiguration, scale: ScaleInstance, path: ScalePathOptions, strings: number[], allowWrap = false,
): HandPaths {
  const paths: HandPath[] = [];
  function add(steps: HandStep[] | undefined) {
    if (!steps?.length) return;
    const { stringIndex, fret, hand } = steps[0];
    paths.push({ anchor: { stringIndex, fret, hand }, steps });
  }
  if (strings.length === 1 || adjacentPair(strings)) {
    if (path.complete) {
      add(fullRange(instrument, scale, strings));
    } else {
      const open = instrument.strings[strings[0]].openMidi;
      const first = (scale.mode.tonic.chroma - open % 12 + 12) % 12;
      for (let fret = first; fret <= instrument.fretCount && open + fret <= 127; fret += 12) {
        add(octave(instrument, scale, strings, fret, false));
      }
      if (allowWrap && !paths.length) add(octave(instrument, scale, strings, first, true));
    }
  }
  const anchors = paths.map(p => p.anchor);
  const { anchor } = path;
  const index = !path.complete && anchor && anchor.stringIndex === strings[0]
    ? anchors.findIndex(a => a.stringIndex === anchor.stringIndex && a.fret === anchor.fret)
    : !paths.length ? -1 : path.direction === "head" ? paths.length - 1 : 0;
  return { anchors, paths, index, steps: paths[index]?.steps ?? [] };
}
