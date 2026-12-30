import type { FingeringStep } from "./fingerings";
import type { InstrumentConfiguration } from "./models";
import { pitchAtOpenString } from "./pitch";
import type { ScaleDegree } from "./scales";

export const directions = ["head", "mediant", "bridge"] as const;
export type Direction = typeof directions[number];
export const extensions = ["auto", "head", "bridge"] as const;
export type Extension = typeof extensions[number];
export interface Anchor {
  stringIndex: number;
  fret: number;
  hand: number;
}

export interface PathOptions {
  direction: Direction;
  extension: Extension;
  anchor?: Anchor;
}

export interface HandStep extends FingeringStep {
  extension?: Exclude<Extension, "auto">;
  compression?: boolean;
  shift?: boolean;
}

export interface HandPath {
  anchor: Anchor;
  steps: HandStep[];
}

const startingFingers = { head: [4], mediant: [2, 3], bridge: [1] } as const;
const fingers = [1, 2, 3, 4] as const;

export function anchorsFor(
  instrument: InstrumentConfiguration, chroma: number, direction: Direction, allowNutRegion = false,
) {
  const anchors: Anchor[] = [];
  instrument.strings.forEach(({ openMidi }, stringIndex) => {
    const start = (chroma - openMidi % 12 + 12) % 12;
    for (let fret = start; fret <= instrument.fretCount && openMidi + fret <= 127; fret += 12) {
      if (!fret) {
        if (direction === "mediant") anchors.push({ stringIndex, fret, hand: 1 });
        continue;
      }
      for (const finger of startingFingers[direction]) {
        const hand = fret - finger + 1;
        // A headward arpeggio can put finger 4 on fret 3 and use the nut in place of finger 1.
        const atNut = allowNutRegion && direction === "head" && hand === 0;
        if ((hand >= 1 || atNut) && hand + 3 <= instrument.fretCount) anchors.push({ stringIndex, fret, hand });
      }
    }
  });
  return anchors;
}

export function changeDirection(
  instrument: InstrumentConfiguration, anchor: Anchor | undefined, direction: Direction, allowNutRegion = false,
) {
  if (!anchor) return;
  const { stringIndex, fret } = anchor;
  const string = instrument.strings[stringIndex];
  if (!string) return;
  const starts = anchorsFor(instrument, (string.openMidi + fret) % 12, direction, allowNutRegion);
  return starts.find(a => a.stringIndex === stringIndex && a.fret === fret) ?? anchor;
}

interface PathConstraints {
  excludedStrings?: readonly number[];
  allowPositionShift?: boolean;
  allowNutRegion?: boolean;
  fixedHand?: boolean;
}

export function handPaths(
  instrument: InstrumentConfiguration, tones: readonly ScaleDegree[],
  { direction, extension, anchor }: PathOptions, constraints: PathConstraints,
) {
  const anchors = anchorsFor(instrument, tones[0].note.chroma, direction, constraints.allowNutRegion);
  const paths = anchors.map(start => handPath(instrument, tones, start, extension, constraints));
  let index = paths.findIndex(path => path && path.steps.every(step => step.fret > 0));
  if (index === -1) index = paths.findIndex(Boolean);
  if (anchor) {
    index = anchors.findIndex(a => a.stringIndex === anchor.stringIndex &&
      a.fret === anchor.fret && a.hand === anchor.hand);
  }
  return { anchors, paths, index, steps: paths[index]?.steps ?? [] };
}

export type HandPaths = ReturnType<typeof handPaths>;

export function nearestStart(starts: readonly Anchor[], hand: number, current: Anchor) {
  if (!starts.length) return;
  return starts.reduce((best, start) => {
    const distance = Math.abs(start.hand - hand) - Math.abs(best.hand - hand);
    if (distance) return distance < 0 ? start : best;
    if (start === current || best === current) return current;
    return Math.abs(start.stringIndex - current.stringIndex) < Math.abs(best.stringIndex - current.stringIndex)
      ? start : best;
  });
}

type Candidate = { steps: HandStep[]; cost: number };

// A compression can prepare the next reach. It changes a finger, not the pitch
// or reference region. Decide this only after the neighbouring notes are known.
function prepareReaches(steps: HandStep[]) {
  return steps.map((step, i) => {
    const before = steps[i - 1];
    const after = steps[i + 1];
    if (!before || !after || step.extension || step.shift || before.hand !== step.hand) return step;
    if (after.extension === "head" && step.finger === 3 && before.finger === 1 && before.stringIndex === step.stringIndex) {
      return { ...step, finger: 4 as const, compression: true };
    }

    // Across three adjacent strings, a 4-3-1 descent keeps the index free
    // for the last note even when the middle fret is one above the index.
    if (before.finger === 4 && !before.extension && step.finger === 2 && after.finger === 1 &&
        before.stringIndex < step.stringIndex && step.stringIndex < after.stringIndex && after.hand === step.hand) {
      return { ...step, finger: 3 as const, compression: true };
    }
    return step;
  });
}

// Walk outward from each end of the fixed octave. An extension can bridge a
// missing pitch between strings, but must not expand the region indefinitely.
export function completeScale(
  instrument: InstrumentConfiguration, degrees: readonly ScaleDegree[], octave: HandPath, extension: Extension,
  excludedStrings: readonly number[] = [], fixedHand = false,
): HandPath {
  const { anchor, steps } = octave;
  const { hand } = anchor;
  const { strings, fretCount } = instrument;
  function continueFrom(end: HandStep, direction: 1 | -1) {
    const extra: HandStep[] = [];
    let last = end;
    let degreeIndex = 0;
    while (true) {
      degreeIndex = (degreeIndex + direction + degrees.length) % degrees.length;
      const degree = degrees[degreeIndex];
      const distance = (direction * (degree.note.chroma - last.pitch.pitchClass.chroma) + 12) % 12 || 12;
      const midi = last.pitch.midi + direction * distance;
      if (midi < 0 || midi > 127) break;
      let next: HandStep | undefined;
      let bestDistance = 4;
      for (const stringIndex of [last.stringIndex, last.stringIndex + direction]) {
        const string = strings[stringIndex];
        if (!string || excludedStrings.includes(stringIndex)) continue;
        const fret = midi - string.openMidi;
        if (fret < 0 || fret > fretCount || (!fret && hand !== 1)) continue;
        const outside = !fret ? 0 : Math.max(hand - fret, fret - hand - 3, 0);
        if (outside >= bestDistance) continue;
        const side = fret < hand ? "head" : "bridge";
        if (outside && extension !== "auto" && extension !== side) continue;
        // Bridge wide tuning gaps by moving the hand, never by stretching two frets.
        const shift = Math.max(0, outside - 1);
        const stillInHand = direction === 1 && fret >= last.hand && fret <= last.hand + 3;
        const target = stillInHand ? last.hand : hand + (side === "head" ? -shift : shift);
        const nextHand = Math.max(last.hand - 2, Math.min(last.hand + 2, target));
        if (fixedHand && nextHand !== hand) continue;
        const offset = fret - nextHand;
        if (offset < -1 || offset > 4 || nextHand < 1 || nextHand + 3 > fretCount) continue;
        const reach = !fret ? undefined : offset < 0 ? "head" : offset > 3 ? "bridge" : undefined;
        if (reach && extension !== "auto" && extension !== reach) continue;
        bestDistance = outside;
        next = {
          stringIndex, fret, hand: nextHand, degree: degree.number, pitch: pitchAtOpenString(string.openMidi, fret),
          finger: fret ? fingers[Math.max(0, Math.min(3, offset))] : 0,
          extension: reach, shift: last.hand !== nextHand,
        };
        if (!outside) break;
      }
      if (!next) break;
      extra.push(next);
      last = next;
    }
    while (extra.length) {
      const { fret } = extra[extra.length - 1];
      if (!fret || (fret >= hand && fret <= hand + 3)) break;
      extra.pop();
    }
    return extra;
  }
  const lower = continueFrom(steps[0], -1).reverse();
  lower.forEach((step, i) => { step.shift = i > 0 && lower[i - 1].hand !== step.hand; });
  const upper = continueFrom(steps[steps.length - 1], 1);
  const prepared = prepareReaches([...lower, ...steps, ...upper]);
  prepared.splice(lower.length, steps.length, ...steps);
  // The approach from below may have left the reference hand, e.g. across Drop D.
  if (lower.length && lower[lower.length - 1].hand !== steps[0].hand) {
    prepared[lower.length] = { ...steps[0], shift: true };
  }
  return { anchor, steps: prepared };
}

// Degrees are already in musical order. A repeated starting degree closes
// the octave only when explicitly included by the caller.
export function handPath(
  instrument: InstrumentConfiguration, degrees: readonly ScaleDegree[], anchor: Anchor,
  extension: Extension = "auto",
  { excludedStrings = [], allowPositionShift = false, allowNutRegion = false, fixedHand = false }: PathConstraints = {},
): HandPath | undefined {
  const { strings, fretCount } = instrument;
  const { stringIndex, fret, hand } = anchor;
  const open = strings[stringIndex]?.openMidi;
  const minHand = allowNutRegion && hand === 0 && (fret === 3 || fixedHand) ? 0 : 1;
  const startReach = !fret ? undefined : fret < hand ? "head" : fret > hand + 3 ? "bridge" : undefined;
  if (!degrees.length || open === undefined || excludedStrings.includes(stringIndex) ||
      !Number.isInteger(fret) || !Number.isInteger(hand) ||
      hand < minHand || hand + 3 > fretCount || fret < 0 || fret > fretCount ||
      (!fret && hand !== 1 && !(fixedHand && hand === 0)) || open + fret > 127 ||
      (startReach && (!fixedHand || fret < hand - 1 || fret > hand + 4 ||
        (extension !== "auto" && extension !== startReach))) ||
      (open + fret) % 12 !== degrees[0].note.chroma) return;
  let midi = open + fret;
  let paths: Candidate[] = [{
    steps: [{ ...anchor, pitch: pitchAtOpenString(open, fret), degree: degrees[0].number,
      finger: fret ? fingers[Math.max(0, Math.min(3, fret - hand))] : 0, extension: startReach }],
    cost: 0,
  }];
  for (const degree of degrees.slice(1)) {
    midi += (degree.note.chroma - midi % 12 + 12) % 12 || 12;
    if (midi > 127) return;
    const next = new Map<string, Candidate>();
    for (const path of paths) {
      const last = path.steps[path.steps.length - 1];
      for (let s = last.stringIndex; s <= last.stringIndex + 1 && s < strings.length; s++) {
        if (excludedStrings.includes(s)) continue;
        const fret = midi - strings[s].openMidi;
        if (fret < 0 || fret > fretCount || (!fret && (hand > 1 || last.hand > 1))) continue;
        const offset = fret - last.hand;
        const beyond = !fret ? 0 : offset < 0 ? offset : Math.max(0, offset - 3);
        const side = beyond < 0 ? "head" : "bridge";
        if (beyond && extension !== "auto" && extension !== side) continue;
        // Across a wide tuning gap (e.g. Drop D), relocate the whole hand
        // rather than asking a finger to stretch two frets beyond the region.
        const relocate = Math.abs(beyond) > 1;
        if (relocate && (fixedHand || !allowPositionShift || s === last.stringIndex || Math.abs(beyond) > 2)) continue;
        const reach = beyond && !relocate ? side : undefined;
        const finger = !fret ? 0 : fingers[Math.max(0, Math.min(3, offset))];
        // At the edge of a five-fret stretch, either return to the reference
        // position or settle into the neighbouring four-fret position.
        for (const move of fixedHand ? [0] : reach ? [0, beyond] : [beyond]) {
          const newHand = last.hand + move;
          if (newHand < minHand || newHand + 3 > fretCount) continue;
          const repeat = finger !== 0 && finger === last.finger;
          if (repeat && s === last.stringIndex && !reach && !last.extension) continue;
          // Prefer releasing the stretched finger and returning toward the
          // centre of the hand unless the next note needs the original region.
          const recovery = last.extension === "bridge" && !last.shift && finger >= 3;
          const cost = path.cost + (relocate ? 24 : reach ? 8 : 0) + (!fret && !fixedHand ? 12 : 0) + (repeat ? 5 : 0)
            + (move ? 1 : 0) + (recovery ? 2 : 0);
          const key = `${s}:${newHand}:${finger}:${reach ?? ""}:${move}`;
          if ((next.get(key)?.cost ?? Infinity) <= cost) continue;
          const step: HandStep = {
            stringIndex: s, fret, finger, hand: newHand, pitch: pitchAtOpenString(strings[s].openMidi, fret),
            degree: degree.number, extension: reach, shift: move !== 0,
          };
          next.set(key, { cost, steps: [...path.steps, step] });
        }
      }
    }
    paths = [...next.values()];
    if (!paths.length) return;
  }
  const best = paths.reduce((a, b) => a.cost <= b.cost ? a : b);
  return { anchor, steps: fixedHand && !best.steps.some(s => s.extension) ? best.steps : prepareReaches(best.steps) };
}
