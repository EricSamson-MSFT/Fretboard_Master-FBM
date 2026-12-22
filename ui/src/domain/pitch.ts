import { Note } from "tonal";
import type { Accidentals, Pitch, PitchClass } from "./models";

export function midiToPitch(midi: number): Pitch {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    throw new RangeError("MIDI pitch must be an integer from 0 through 127");
  }
  const name = Note.fromMidiSharps(midi);
  if (!name) throw new RangeError(`Could not resolve MIDI pitch ${midi}`);
  const match = /^([A-G])(#{1,2}|b{1,2})?(-?\d+)$/.exec(name);
  if (!match) throw new RangeError(`Unsupported pitch name ${name}`);
  const pitchClass = Note.pitchClass(name);
  return {
    letter: match[1],
    accidental: (match[2] ?? "") as Accidentals,
    octave: Number(match[3]),
    midi,
    pitchClass: { name: pitchClass, chroma: Note.chroma(pitchClass) },
  };
}

export function pitchNameToMidi(name: string): number {
  const midi = Note.midi(name);
  if (midi === null) throw new RangeError(`Invalid pitch name: ${name}`);
  return midi;
}

export function pitchAtOpenString(openMidi: number, fret: number): Pitch {
  if (!Number.isInteger(fret) || fret < 0) {
    throw new RangeError("Fret must be a non-negative integer");
  }
  return midiToPitch(openMidi + fret);
}

export function formatPitch(pitch: Pitch): string {
  return `${pitch.letter}${pitch.accidental}${pitch.octave}`;
}

export function spellPitch(pitch: Pitch, spelling: PitchClass): Pitch {
  const note = Note.get(`${spelling.name}0`);
  if (note.empty || note.chroma !== pitch.pitchClass.chroma || note.chroma !== spelling.chroma) {
    throw new RangeError(`${spelling.name} does not match MIDI ${pitch.midi}`);
  }
  const accidental = note.acc;
  // A diminished seventh above Cb is written Bbbb, not Ab.
  if (accidental !== "" && accidental !== "#" && accidental !== "##" &&
      accidental !== "b" && accidental !== "bb" && accidental !== "bbb") {
    throw new RangeError(`Unsupported accidental: ${accidental}`);
  }
  // B#3 sounds as C4 and Cb4 sounds as B3. Use the written letter's octave.
  const octave = (pitch.midi - note.height) / 12;
  return { letter: note.letter, accidental, octave, midi: pitch.midi, pitchClass: spelling };
}
