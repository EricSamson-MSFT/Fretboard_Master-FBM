import { Interval as TonalInterval, Key, Note, ScaleType } from "tonal";
import type { Interval, Pitch, PitchClass } from "./models";
import type { FingeringChoice } from "./fingerings";
import { spellPitch } from "./pitch";

export const tonalities = [
  "C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B", "Cb",
] as const;
export type Tonality = typeof tonalities[number];

// Each mode starts on the corresponding note of the spelled parent scale.
export const scaleFamilies = [
  { id: "major", signature: "major", modes: ["ionian", "dorian", "phrygian", "lydian", "mixolydian", "aeolian", "locrian"] },
  { id: "harmonic minor", signature: "minor", modes: [
    "harmonic minor", "locrian6", "ionianAugmented", "dorianSharp4", "phrygianDominant", "lydianSharp2", "ultralocrian",
  ] },
  { id: "melodic minor", signature: "minor", modes: [
    "melodic minor", "dorianFlat2", "lydianAugmented", "lydianDominant", "mixolydianFlat6", "locrian2", "altered",
  ] },
  { id: "major pentatonic", signature: "major", modes: ["major pentatonic", "egyptian", "manGong", "ritusen", "minor pentatonic"] },
  { id: "minor pentatonic", signature: "minor", modes: ["minor pentatonic", "major pentatonic", "egyptian", "manGong", "ritusen"] },
  { id: "major blues", signature: "major", modes: ["major blues"] },
  { id: "minor blues", signature: "minor", modes: ["minor blues"] },
  { id: "whole tone", signature: null, modes: ["whole tone"] },
  { id: "whole-half diminished", signature: null, modes: ["whole-half diminished"] },
  { id: "half-whole diminished", signature: null, modes: ["half-whole diminished"] },
  { id: "chromatic", signature: null, modes: ["chromatic"] },
] as const;

export type ScaleFamily = typeof scaleFamilies[number];
export type FamilyId = ScaleFamily["id"];
export interface ScaleMode {
  id: ScaleFamily["modes"][number];
  tonic: PitchClass;
}

export interface TonalContext {
  parent: Tonality;
  family: ScaleFamily;
  keySignature: string[] | null;
  modes: ScaleMode[];
}

export interface ScaleDegree {
  number: number;
  note: PitchClass;
  interval: Interval;
}

export interface ScaleInstance {
  context: TonalContext;
  mode: ScaleMode;
  degrees: ScaleDegree[];
}

export type DegreeDisplay = "intervals" | "notes";

export function degreeLabel(degree: ScaleDegree, display: DegreeDisplay): string {
  return display === "notes" ? degree.note.name : degree.interval.displayLabel;
}

export interface ScalePreferences {
  enabled: boolean;
  parent: Tonality;
  familyId: FamilyId;
  modeIndex: number;
  markersOnly: boolean;
  hiddenDegrees: number[];
  fingering?: FingeringChoice;
}

export function describePitch(pitch: Pitch, degrees?: readonly ScaleDegree[]) {
  const degree = degrees?.find(({ note }) => note.chroma === pitch.pitchClass.chroma);
  return { degree, pitch: degree ? spellPitch(pitch, degree.note) : pitch };
}

function keySignature(tonic: Tonality, kind: ScaleFamily["signature"]) {
  if (!kind) return null;
  // Raised degrees of harmonic and melodic minor are accidentals, not signature changes.
  const notes = kind === "minor" ? Key.minorKey(tonic).natural.scale : Key.majorKey(tonic).scale;
  const altered = notes.filter((note) => Note.accidentals(note) !== "");
  const order = altered[0]?.includes("b") ? "BEADGCF" : "FCGDAEB";
  return altered.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
}

function parentIntervals(tonic: Tonality, family: FamilyId) {
  // Spell the whole-tone scale as a dominant collection, with b7 rather than #6.
  if (family === "whole tone") return ["1P", "2M", "3M", "4A", "5A", "7m"];
  if (family === "chromatic" && !tonic.includes("b")) {
    return ["1P", "1A", "2M", "2A", "3M", "4P", "4A", "5P", "5A", "6M", "7m", "7M"];
  }
  const definition = ScaleType.get(family);
  if (definition.empty) throw new RangeError(`Unknown scale family: ${family}`);
  return definition.intervals;
}

export function intervalBetween(tonic: string, note: string): Interval {
  return describeInterval(Note.distance(tonic, note));
}

export function describeInterval(name: string): Interval {
  const interval = TonalInterval.get(name);
  if (interval.empty) throw new RangeError(`Invalid interval: ${name}`);
  const alteration = (interval.alt < 0 ? "b" : "#").repeat(Math.abs(interval.alt));
  return {
    diatonicName: interval.name,
    chromaticDistance: interval.semitones,
    displayLabel: `${alteration}${interval.num}`,
  };
}

export function transposePitchClass(root: string, interval: string): PitchClass {
  const note = Note.get(Note.transpose(root, interval));
  if (note.empty) throw new RangeError(`Cannot transpose ${root} by ${interval}`);
  return { name: note.pc, chroma: note.chroma };
}

export function buildScale(parent: Tonality, familyId: FamilyId, modeIndex = 0): ScaleInstance {
  const family = scaleFamilies.find(({ id }) => id === familyId);
  if (!family) throw new RangeError(`Unknown scale family: ${familyId}`);
  const notes = parentIntervals(parent, familyId).map(interval => transposePitchClass(parent, interval));
  const modes = family.modes.map((id, index) => ({ id, tonic: notes[index] }));
  const mode = modes[modeIndex];
  if (!mode) throw new RangeError(`Invalid mode ${modeIndex} for ${familyId}`);
  const rotated = [...notes.slice(modeIndex), ...notes.slice(0, modeIndex)];
  return {
    context: { parent, family, modes, keySignature: keySignature(parent, family.signature) },
    mode,
    degrees: rotated.map((note, index) => ({
      number: index + 1,
      note,
      interval: intervalBetween(mode.tonic.name, note.name),
    })),
  };
}
