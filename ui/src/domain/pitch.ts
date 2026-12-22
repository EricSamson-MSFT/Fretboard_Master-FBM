import { Note } from "tonal";
import type { Accidentals, Pitch } from "./models";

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
