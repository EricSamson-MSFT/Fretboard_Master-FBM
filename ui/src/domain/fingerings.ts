import type { FingeredPosition, InstrumentConfiguration } from "./models";
import { pitchAtOpenString } from "./pitch";
import type { ScaleInstance } from "./scales";
import type { PlayerLevel } from "./playerLevels";
import { completeScale, handPaths, type HandPath, type PathOptions } from "./handPaths";
import { horizontalPaths, horizontalStrings } from "./horizontalScales";

export type FingeringSystem = "position" | "caged" | "three" | "bass";
export interface FingeringChoice {
  system: FingeringSystem;
  index: number;
  showFingers: boolean;
  path?: ScalePathOptions;
}

export interface ScalePathOptions extends PathOptions {
  complete?: boolean;
  excludedStrings?: number[];
}

function fitOctaveRegion(octave: HandPath): HandPath {
  const frets = octave.steps.map(step => step.fret);
  const low = Math.min(...frets);
  const high = Math.max(...frets);
  if (low === 0 || high - low > 3) return octave;

  // Direction guides the search, but a single 1FF position needs no reach or shift.
  const hand = Math.max(high - 3, Math.min(low, octave.anchor.hand));
  if (hand === octave.anchor.hand) return octave;
  return {
    anchor: { ...octave.anchor, hand },
    steps: octave.steps.map(({ stringIndex, fret, pitch, degree }) => ({
      stringIndex, fret, pitch, degree, hand, finger: four[fret - hand],
    })),
  };
}

export function scalePaths(instrument: InstrumentConfiguration, scale: ScaleInstance, path: ScalePathOptions, allowWrap = false) {
  const strings = horizontalStrings(instrument, path.excludedStrings);
  if (strings) return horizontalPaths(instrument, scale, path, strings, allowWrap);
  const routes = handPaths(instrument, [...scale.degrees, scale.degrees[0]], path, {
    allowPositionShift: true, excludedStrings: path.excludedStrings,
  });
  const { anchor, direction } = path;
  // Only Mediant offers two distinct hand choices at the same string and fret.
  const index = anchor && direction !== "mediant"
    ? routes.anchors.findIndex(a => a.stringIndex === anchor.stringIndex && a.fret === anchor.fret)
    : routes.index;
  const paths = routes.paths.map(route => {
    if (!route) return;
    const octave = direction === "mediant" ? route : fitOctaveRegion(route);
    return path.complete ? completeScale(instrument, scale.degrees, octave, path.extension, path.excludedStrings) : octave;
  });
  const anchors = paths.map((route, i) => route?.anchor ?? routes.anchors[i]);
  return { anchors, paths, index, steps: paths[index]?.steps ?? [] };
}

export interface FingeringStep extends FingeredPosition {
  degree: number;
  hand: number;
}

export interface Fingering {
  steps: FingeringStep[];
  shape?: "C" | "A" | "G" | "E" | "D";
  firstFret: number;
  lastFret: number;
}

export function fingeringSystems(instrument: InstrumentConfiguration, scale: ScaleInstance, level: PlayerLevel) {
  const systems: FingeringSystem[] = ["position"];
  if (level === "beginner") return systems;
  const { kind, strings } = instrument;
  const family = scale.context.family.id;
  // CAGED survives a uniform transposition, but not a changed string interval (e.g. Drop D).
  const standard = [0, 5, 10, 15, 19, 24];
  if (kind === "guitar" && strings.length === 6 &&
      strings.every((string, i) => string.openMidi - strings[0].openMidi === standard[i]) &&
      (family === "major" || family === "major pentatonic" || family === "minor pentatonic")) {
    systems.push("caged");
  }
  if (scale.degrees.length === 7) systems.push("three");
  if (kind === "bass") systems.push("bass");
  return systems;
}

function pattern(steps: FingeringStep[], shape?: Fingering["shape"]): Fingering {
  const frets = steps.map(step => step.fret);
  return { steps, shape, firstFret: Math.min(...frets), lastFret: Math.max(...frets) };
}

// Relative to the movable open chord's nut: major tonic on the low E string,
// and index-finger offsets for each string from low to high.
const shapes = [
  { shape: "C", tonic: 8, offsets: [0, 0, 0, 0, 0, 0] },
  { shape: "A", tonic: 5, offsets: [-1, -1, -1, -1, 0, -1] },
  { shape: "G", tonic: 3, offsets: [0, 0, 0, -1, 0, 0] },
  { shape: "E", tonic: 0, offsets: [-1, -1, -1, -1, -1, -1] },
  { shape: "D", tonic: 10, offsets: [0, 0, -1, -1, 0, 0] },
] as const;

const four = [1, 2, 3, 4] as const;
const compact = [1, 2, 4] as const;

export function buildFingerings(
  instrument: InstrumentConfiguration, scale: ScaleInstance, system: FingeringSystem,
): Fingering[] {
  if (!fingeringSystems(instrument, scale, "advanced").includes(system)) return [];
  const { strings, fretCount } = instrument;
  const fingers = system === "bass" ? compact : four;
  const notes = new Map(scale.degrees.map(degree => [degree.note.chroma, degree]));
  const result: Fingering[] = [];

  function step(stringIndex: number, fret: number, hand: number): FingeringStep | undefined {
    const open = strings[stringIndex].openMidi;
    if (fret < 0 || fret > fretCount || open + fret > 127) return;
    const degree = notes.get((open + fret) % 12);
    if (!degree) return;
    const finger = fret === 0 && hand === 1 ? 0 : fingers[fret - hand];
    if (finger === undefined) return;
    return { stringIndex, fret, hand, finger, degree: degree.number, pitch: pitchAtOpenString(open, fret) };
  }

  if (system === "caged") {
    const relativeMajor = scale.context.family.id === "minor pentatonic" ? 3 : 0;
    const tonic = (scale.context.modes[0].tonic.chroma + relativeMajor - strings[0].openMidi % 12 + 12) % 12;
    for (const { shape, tonic: offset, offsets } of shapes) {
      for (let nut = (tonic - offset + 12) % 12; nut <= fretCount; nut += 12) {
        const steps: FingeringStep[] = [];
        for (const [i, shift] of offsets.entries()) {
          const base = nut + shift;
          for (let fret = base; fret <= base + 3; fret++) {
            // An open shape can put a scale tone just behind the nut.
            const note = fret < 0 && i > 0
              ? step(i - 1, strings[i].openMidi + fret - strings[i - 1].openMidi, 1)
              : step(i, fret, Math.max(1, base));
            if (note) steps.push(note);
          }
        }
        if (nut + Math.max(...offsets) + 3 <= fretCount && steps.some(s => s.degree === 1)) {
          result.push(pattern(steps, shape));
        }
      }
    }
    return result.sort((a, b) => a.firstFret - b.firstFret);
  }

  function nextMidi(midi: number) {
    do { midi++; } while (!notes.has(midi % 12));
    return midi;
  }

  if (system === "three") {
    for (let start = 0; start <= fretCount; start++) {
      let midi = strings[0].openMidi + start;
      if (!notes.has(midi % 12)) continue;
      const steps: FingeringStep[] = [];
      for (const [i, string] of strings.entries()) {
        const first = midi - string.openMidi;
        const hand = Math.max(1, first);
        const previous = steps.at(-1);
        if (previous && Math.abs(hand - previous.hand) > 3) break;
        for (let n = 0; n < 3; n++) {
          const fret = midi - string.openMidi;
          // Shift one fret for a whole-step pair rather than requiring a five-fret stretch.
          if (fret - first > 4) break;
          const note = step(i, fret, Math.max(hand, fret - 3));
          if (!note) break;
          steps.push(note);
          midi = nextMidi(midi);
        }
        if (steps.length !== (i + 1) * 3) break;
      }
      if (steps.length === strings.length * 3) result.push(pattern(steps));
    }
    return result.sort((a, b) => Number(b.steps[0].degree === 1) - Number(a.steps[0].degree === 1));
  }

  // Search one octave from each tonic. Each note stays on this string or
  // crosses to its neighbour. Keep the least movement for each hand location.
  const maxMovement = (system === "bass" ? 4 : 2) + Math.max(0, scale.degrees.length - 7);
  for (let i = 0; i < strings.length - 1; i++) {
    const open = strings[i].openMidi;
    for (let root = (scale.mode.tonic.chroma - open % 12 + 12) % 12; root <= fretCount; root += 12) {
      let midi = open + root;
      let paths: { steps: FingeringStep[]; movement: number; slides: number }[] = [];
      for (let hand = Math.max(1, root - fingers.length + 1); hand <= Math.max(1, root); hand++) {
        const note = step(i, root, hand);
        if (note) paths.push({ steps: [note], movement: 0, slides: 0 });
      }
      for (let n = 0; n < scale.degrees.length && paths.length; n++) {
        midi = nextMidi(midi);
        const next = new Map<string, typeof paths[number]>();
        for (const path of paths) {
          const last = path.steps[path.steps.length - 1];
          for (let s = last.stringIndex; s <= last.stringIndex + 1 && s < strings.length; s++) {
            const fret = midi - strings[s].openMidi;
            for (let hand = Math.max(1, fret - fingers.length + 1); hand <= Math.max(1, fret); hand++) {
              const shift = Math.abs(hand - last.hand);
              const movement = path.movement + shift;
              if (shift > 2 || movement > maxMovement) continue;
              const key = `${s}:${hand}`;
              const existing = next.get(key);
              if (existing && existing.movement < movement) continue;
              const note = step(s, fret, hand);
              if (!note) continue;
              const slides = path.slides + Number(s === last.stringIndex && note.finger === last.finger);
              if (existing && existing.movement === movement && existing.slides <= slides) continue;
              next.set(key, { steps: [...path.steps, note], movement, slides });
            }
          }
        }
        paths = [...next.values()];
      }
      const best = paths.sort((a, b) => a.movement - b.movement || a.slides - b.slides)[0];
      if (best) result.push(pattern(best.steps));
    }
  }
  return result.sort((a, b) => a.firstFret - b.firstFret || a.steps[0].pitch.midi - b.steps[0].pitch.midi);
}
