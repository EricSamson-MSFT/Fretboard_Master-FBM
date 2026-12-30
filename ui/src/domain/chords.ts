import { ChordType, Note } from "tonal";
import type { FretPosition, InstrumentConfiguration, Pitch, PitchClass } from "./models";
import { midiToPitch, spellPitch } from "./pitch";
import { describeInterval, transposePitchClass, type ScaleDegree, type ScaleInstance, type Tonality } from "./scales";

export const triads = ["M", "m", "dim", "aug"] as const;
export const sevenths = ["maj7", "7", "m7", "m7b5", "dim7", "mMaj7", "maj7#5", "7#5"] as const;
export const directGroups = [
  ["sixths", ["6", "m6"]],
  ["suspended", ["sus2", "sus4"]],
  ["ninths", ["9", "maj9", "m9", "add9"]],
  ["elevenths", ["11", "m11", "maj7#11"]],
  ["thirteenths", ["13", "m13", "maj13"]],
  ["altered", ["7b5", "7b9", "7#9", "7#11", "7b13", "7alt"]],
] as const;
export const directQualities = directGroups.flatMap(([, items]) => [...items]);
export type ChordQuality = typeof triads[number] | typeof sevenths[number] | typeof directQualities[number];
export type VoicingType = "close" | "drop2" | "drop3" | "drop24" | "rooted" | "rootless" | "full";
export type OctaveShifts = Partial<Record<number, -1 | 0 | 1>>;

export interface ChordDefinition {
  root: PitchClass;
  quality: ChordQuality;
  symbol: string;
  degrees: ScaleDegree[];
}

export interface ChordVoicing {
  symbol: string;
  bass: ScaleDegree;
  pitches: Pitch[];
  omitted: ScaleDegree[];
  allowDoubling: boolean;
}

export interface HarmonyPreferences {
  source: "direct" | "scale";
  root: Tonality;
  quality: ChordQuality;
  scaleDegree: number;
  size: 3 | 4;
  inversion: number;
  hiddenDegrees: number[];
  markersOnly: boolean;
}

export interface ChordPreferences extends HarmonyPreferences {
  voicing?: VoicingType;
  octaves?: OctaveShifts;
  shape?: { index?: number; frets?: (number | null)[]; showFingers: boolean };
}

// Tonal abbreviates some extensions as practical voicings. Keep the complete
// tertian formula here so the voicing layer can explain every omission.
const completeFormulas: Partial<Record<ChordQuality, string[]>> = {
  "11": ["1P", "3M", "5P", "7m", "9M", "11P"],
  "13": ["1P", "3M", "5P", "7m", "9M", "11P", "13M"],
  m13: ["1P", "3m", "5P", "7m", "9M", "11P", "13M"],
  maj13: ["1P", "3M", "5P", "7M", "9M", "11P", "13M"],
  "7b13": ["1P", "3M", "5P", "7m", "13m"],
};

export function chordIntervals(quality: ChordQuality) {
  const type = ChordType.get(quality);
  if (type.empty) throw new RangeError(`Unknown chord quality: ${quality}`);
  return completeFormulas[quality] ?? type.intervals;
}

function defineChord(notes: PitchClass[], quality: ChordQuality, formula: readonly string[]): ChordDefinition {
  const root = notes[0];
  return {
    root, quality,
    symbol: root.name + (quality === "M" ? "" : quality),
    degrees: notes.map((note, index) => ({
      number: parseInt(formula[index], 10),
      note,
      interval: describeInterval(formula[index]),
    })),
  };
}

export function buildChord(root: Tonality, quality: ChordQuality): ChordDefinition {
  const formula = chordIntervals(quality);
  return defineChord(formula.map(interval => transposePitchClass(root, interval)), quality, formula);
}

export function chordFromScale(scale: ScaleInstance, degree: number, size: 3 | 4): ChordDefinition {
  if (scale.degrees.length !== 7 || !Number.isInteger(degree) || degree < 1 || degree > 7) {
    throw new RangeError("Choose a degree from a seven-note scale.");
  }
  const notes = Array.from({ length: size }, (_, i) => scale.degrees[(degree - 1 + i * 2) % 7].note);
  const formula = notes.map(note => Note.distance(notes[0].name, note.name));
  const qualities = size === 3 ? triads : sevenths;
  const quality = qualities.find(id => ChordType.get(id).intervals.every((value, i) => value === formula[i]));
  if (!quality) throw new RangeError(`Unsupported chord formula: ${formula.join(" ")}`);
  return defineChord(notes, quality, formula);
}

export function resolveHarmony(scale: ScaleInstance, settings: HarmonyPreferences) {
  return settings.source === "scale" ? chordFromScale(scale, settings.scaleDegree, settings.size)
    : buildChord(settings.root, settings.quality);
}

export function toggleChordTone(chord: ChordDefinition, settings: HarmonyPreferences, number: number) {
  const hiddenDegrees = settings.hiddenDegrees.includes(number)
    ? settings.hiddenDegrees.filter(value => value !== number)
    : [...settings.hiddenDegrees, number];
  const firstVisible = chord.degrees.findIndex(tone => !hiddenDegrees.includes(tone.number));
  if (firstVisible === -1) throw new RangeError("Keep at least one chord tone.");
  const inversion = hiddenDegrees.includes(chord.degrees[settings.inversion].number)
    ? firstVisible : settings.inversion;
  return { hiddenDegrees, inversion };
}

// Relative to the requested sounding bass, these are the voices that stay
// in the upper octave after the drop. Indices refer to the rotated close chord.
const upperVoices: Partial<Record<VoicingType, readonly number[]>> = {
  drop2: [1], drop3: [1, 2], drop24: [1, 3],
};

export function isPractical(voicing?: VoicingType) {
  return voicing === "rooted" || voicing === "rootless";
}

function omittedTones(chord: ChordDefinition, voicing: VoicingType) {
  if (!isPractical(voicing)) return [];
  const highest = chord.degrees[chord.degrees.length - 1].number;
  const keep = new Set([3, 7, highest]);
  if (voicing === "rooted") keep.add(1);
  else if (highest > 9) keep.add(9);
  else if (chord.quality === "7alt") keep.add(5);
  return chord.degrees.filter(tone => !keep.has(tone.number));
}

export function voiceChord(
  chord: ChordDefinition,
  inversion: number,
  hiddenDegrees: readonly number[],
  lowestMidi: number,
  voicing: VoicingType = chord.degrees.length > 4 ? "rooted" : "close",
  octaves: OctaveShifts = {},
): ChordVoicing {
  const bass = chord.degrees[inversion];
  const omitted = omittedTones(chord, voicing);
  if (!bass || hiddenDegrees.includes(bass.number) || omitted.includes(bass)) {
    throw new RangeError("The inversion needs a visible bass tone.");
  }
  if (!Number.isInteger(lowestMidi) || lowestMidi < 0 || lowestMidi > 127) throw new RangeError("Invalid instrument range.");
  if (chord.degrees.length !== 4 && (voicing === "drop3" || voicing === "drop24")) {
    throw new RangeError("Drop 3 and Drop 2 & 4 require a four-note chord such as a seventh.");
  }
  const distanceFromBass = (tone: ScaleDegree) => (tone.note.chroma - bass.note.chroma + 12) % 12;
  const ordered = [...chord.degrees.slice(inversion), ...chord.degrees.slice(0, inversion)];
  if (upperVoices[voicing]) ordered.sort((a, b) => distanceFromBass(a) - distanceFromBass(b));
  let previous = -1;
  const voices = ordered.flatMap((tone, index) => {
    const { note, number } = tone;
    let distance = distanceFromBass(tone);
    if (voicing === "full" || isPractical(voicing)) {
      while (distance <= previous) distance += 12;
      previous = distance;
    }
    if (hiddenDegrees.includes(number) || omitted.includes(tone)) return [];
    const lift = upperVoices[voicing]?.includes(index) ? 1 : 0;
    const shift = octaves[number] ?? 0;
    if (![-1, 0, 1].includes(shift)) throw new RangeError("Move each tone by at most one octave.");
    return [{ note, offset: distance + 12 * (lift + shift) }];
  }).sort((a, b) => a.offset - b.offset);
  if (voices[0].note.chroma !== bass.note.chroma) throw new RangeError("An octave shift cannot change the selected bass.");
  let base = lowestMidi + (bass.note.chroma - lowestMidi % 12 + 12) % 12;
  const top = voices[voices.length - 1].offset;
  // Keep the entire spread and its closing bass in MIDI range as a unit.
  if (base + voices[0].offset < 0) base += 12;
  while (base + (Math.floor(top / 12) + 1) * 12 > 127) base -= 12;
  const pitches = voices.map(({ note, offset }) => spellPitch(midiToPitch(base + offset), note));
  const allowDoubling = voicing === "close" && triads.some(id => id === chord.quality) &&
    !hiddenDegrees.length && !Object.values(octaves).some(Boolean);
  return { symbol: inversion ? `${chord.symbol}/${bass.note.name}` : chord.symbol, bass, pitches, omitted, allowDoubling };
}

export function preservesBass(voicing: ChordVoicing, tone: ScaleDegree, octaveChange: number) {
  const index = voicing.pitches.findIndex(pitch => pitch.pitchClass.chroma === tone.note.chroma);
  if (index < 0) return false;
  const shifted = voicing.pitches[index].midi + 12 * octaveChange;
  return index === 0 ? voicing.pitches.length === 1 || shifted < voicing.pitches[1].midi
    : shifted > voicing.pitches[0].midi;
}

export function positionsForMidi(instrument: InstrumentConfiguration, midi: number): FretPosition[] {
  return instrument.strings.flatMap(({ openMidi }, stringIndex) => {
    const fret = midi - openMidi;
    return fret >= 0 && fret <= instrument.fretCount ? [{ stringIndex, fret, pitch: midiToPitch(midi) }] : [];
  });
}
