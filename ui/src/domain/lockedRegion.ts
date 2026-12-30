import { buildArpeggio, type ArpeggioPreferences } from "./arpeggios";
import type { ChordDefinition } from "./chords";
import type { ScalePathOptions } from "./fingerings";
import { completeScale, handPath, type Anchor, type HandPath, type HandStep } from "./handPaths";
import type { InstrumentConfiguration } from "./models";
import type { ScaleDegree, ScaleInstance } from "./scales";

interface Region {
  instrument: InstrumentConfiguration;
  hand: number;
  settings: ScalePathOptions;
}

function starts({ instrument, hand, settings }: Region, tone: ScaleDegree) {
  const result: Anchor[] = [];
  for (const [stringIndex, string] of instrument.strings.entries()) {
    if (settings.excludedStrings?.includes(stringIndex)) continue;
    const first = settings.extension === "bridge" ? hand : Math.max(0, hand - 1);
    const last = Math.min(instrument.fretCount, hand + (settings.extension === "head" ? 3 : 4));
    for (let fret = first; fret <= last; fret++) {
      const midi = string.openMidi + fret;
      if (midi <= 127 && midi % 12 === tone.note.chroma) result.push({ stringIndex, fret, hand });
    }
  }
  return result;
}

function reachCount(path: HandPath) {
  return path.steps.filter(step => step.extension).length;
}

function fixedRun(region: Region, tones: ScaleDegree[], target: number, exact = false) {
  const { instrument, settings } = region;
  let best: HandPath | undefined;
  let distance = Infinity;
  for (const anchor of starts(region, tones[0])) {
    const midi = instrument.strings[anchor.stringIndex].openMidi + anchor.fret;
    if (exact && midi !== target) continue;
    const run = handPath(instrument, tones, anchor, settings.extension, {
      fixedHand: true, allowNutRegion: true, excludedStrings: settings.excludedStrings,
    });
    if (!run) continue;
    const delta = Math.abs(midi - target);
    if (!best || reachCount(run) < reachCount(best) || (reachCount(run) === reachCount(best) && delta < distance)) {
      best = run;
      distance = delta;
    }
  }
  return best;
}

export function lockedArpeggio(
  instrument: InstrumentConfiguration, hand: number, chord: ChordDefinition, settings: ArpeggioPreferences,
  target: number, adaptive: boolean, closing: boolean,
) {
  const region = { instrument, hand, settings };
  const tones = buildArpeggio(chord, settings);
  const requested = fixedRun(region, tones, target, closing);
  if (requested) return { ...requested, inversion: settings.inversion };

  // Only the final triad may leave home to resolve on the octave. Prefer
  // a nearby four-fret position to a shift followed by another stretch.
  if (closing) {
    if (settings.size !== 3) return;
    let best: HandPath | undefined;
    for (let shift = 1; shift <= 3 && hand + shift + 3 <= instrument.fretCount; shift++) {
      const path = fixedRun({ ...region, hand: hand + shift }, tones, target, true);
      if (path && (!best || reachCount(path) < reachCount(best))) best = path;
      if (best && !reachCount(best)) break;
    }
    return best && { ...best, inversion: settings.inversion };
  }
  if (!adaptive) return;
  let best: (HandPath & { inversion: number }) | undefined;
  for (const [inversion, tone] of chord.degrees.entries()) {
    if (inversion === settings.inversion || settings.hiddenDegrees.includes(tone.number)) continue;
    const run = fixedRun(region, buildArpeggio(chord, { ...settings, inversion }), target);
    if (run && (!best || reachCount(run) < reachCount(best) ||
      (reachCount(run) === reachCount(best) &&
        Math.abs(run.steps[0].pitch.midi - target) < Math.abs(best.steps[0].pitch.midi - target)))) {
      best = { ...run, inversion };
    }
  }
  return best;
}

export function lockedScale(
  instrument: InstrumentConfiguration, hand: number, scale: ScaleInstance, settings: ScalePathOptions, target: number,
) {
  const region = { instrument, hand, settings };
  const tones = [...scale.degrees, scale.degrees[0]];
  const run = fixedRun(region, tones, target);
  if (run) return settings.complete
    ? completeScale(instrument, scale.degrees, run, settings.extension, settings.excludedStrings, true)
    : run;

  // No continuous octave fits. Keep the modal degree order and wrap the
  // register, never the hand. Use the underlying solver for finger identity.
  const choices = scale.degrees.map(tone => starts(region, tone).flatMap(anchor =>
    handPath(instrument, [tone], anchor, settings.extension, { fixedHand: true })?.steps ?? []));
  if (choices.some(group => !group.length)) return;
  const steps: HandStep[] = [];
  const remaining = new Set(choices.flat().filter(s => !s.extension).map(s => s.pitch.midi));
  for (let i = 0; i < tones.length || (settings.complete && remaining.size); i++) {
    const group = choices[i % choices.length];
    const last = steps.at(-1);
    const inside = group.filter(s => !s.extension);
    const unused = settings.complete && inside.filter(s => remaining.has(s.pitch.midi));
    const candidates = unused && unused.length ? unused : inside.length ? inside : group;
    const next = candidates.reduce((best, step) => {
      const from = last?.pitch.midi ?? target;
      if (last && (step.pitch.midi > from) !== (best.pitch.midi > from)) return step.pitch.midi > from ? step : best;
      return Math.abs(step.pitch.midi - from) < Math.abs(best.pitch.midi - from) ? step : best;
    });
    steps.push(next);
    remaining.delete(next.pitch.midi);
  }
  const { stringIndex, fret } = steps[0];
  return { anchor: { hand, stringIndex, fret }, steps };
}
