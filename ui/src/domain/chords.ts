import { ChordType, Note } from "tonal";
import type { FretPosition, InstrumentConfiguration, Pitch, PitchClass } from "./models";
import { midiToPitch, spellPitch } from "./pitch";
import { intervalBetween, transposePitchClass, type ScaleDegree, type ScaleInstance, type Tonality } from "./scales";

export const triads = ["M", "m", "dim", "aug"] as const;
export const sevenths = ["maj7", "7", "m7", "m7b5", "dim7", "mMaj7", "maj7#5", "7#5"] as const;
export type ChordQuality = typeof triads[number] | typeof sevenths[number];
export type VoicingType = "close" | "drop2" | "drop3" | "drop24";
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
}

export interface ChordPreferences {
  enabled: boolean;
  source: "direct" | "scale";
  root: Tonality;
  quality: ChordQuality;
  scaleDegree: number;
  size: 3 | 4;
  inversion: number;
  hiddenDegrees: number[];
  markersOnly: boolean;
  descending: boolean;
  voicing?: VoicingType;
  octaves?: OctaveShifts;
  shape?: { index: number; showFingers: boolean };
}

function defineChord(notes: PitchClass[], quality: ChordQuality): ChordDefinition {
  const root = notes[0];
  return {
    root, quality,
    symbol: root.name + (quality === "M" ? "" : quality),
    degrees: notes.map((note, index) => ({
      number: 1 + 2 * index,
      note,
      interval: intervalBetween(root.name, note.name),
    })),
  };
}

export function buildChord(root: Tonality, quality: ChordQuality): ChordDefinition {
  const type = ChordType.get(quality);
  if (type.empty) throw new RangeError(`Unknown chord quality: ${quality}`);
  const notes = type.intervals.map(interval => transposePitchClass(root, interval));
  return defineChord(notes, quality);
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
  return defineChord(notes, quality);
}

export function toggleChordTone(chord: ChordDefinition, settings: ChordPreferences, number: number) {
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
const upperVoices: Record<VoicingType, readonly number[]> = {
  close: [], drop2: [1], drop3: [1, 2], drop24: [1, 3],
};

export function voiceChord(
  chord: ChordDefinition,
  inversion: number,
  hiddenDegrees: readonly number[],
  lowestMidi: number,
  voicing: VoicingType = "close",
  octaves: OctaveShifts = {},
): ChordVoicing {
  const bass = chord.degrees[inversion];
  if (!bass || hiddenDegrees.includes(bass.number)) throw new RangeError("The inversion needs a visible bass tone.");
  if (!Number.isInteger(lowestMidi) || lowestMidi < 0 || lowestMidi > 127) throw new RangeError("Invalid instrument range.");
  if (chord.degrees.length !== 4 && (voicing === "drop3" || voicing === "drop24")) {
    throw new RangeError("Drop 3 and Drop 2 & 4 require a seventh chord.");
  }
  const ordered = [...chord.degrees.slice(inversion), ...chord.degrees.slice(0, inversion)];
  const voices = ordered.flatMap(({ note, number }, index) => {
    if (hiddenDegrees.includes(number)) return [];
    const distance = (note.chroma - bass.note.chroma + 12) % 12;
    const lift = upperVoices[voicing].includes(index) ? 1 : 0;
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
  return { symbol: inversion ? `${chord.symbol}/${bass.note.name}` : chord.symbol, bass, pitches };
}

export function arpeggio(voicing: ChordVoicing, descending: boolean): Pitch[] {
  const first = voicing.pitches[0].midi;
  const last = voicing.pitches[voicing.pitches.length - 1].midi;
  const closing = first + 12 * (Math.floor((last - first) / 12) + 1);
  const octave = spellPitch(midiToPitch(closing), voicing.bass.note);
  const sequence = [...voicing.pitches, octave];
  return descending ? sequence.reverse() : sequence;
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
