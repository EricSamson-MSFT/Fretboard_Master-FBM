import { describe, expect, it } from "vitest";
import { buildScale, scaleFamilies, tonalities, type ScaleInstance } from "./scales";
import { formatPitch, midiToPitch, pitchNameToMidi, spellPitch } from "./pitch";

const notes = (scale: ScaleInstance) => scale.degrees.map((degree) => degree.note.name).join(" ");
const labels = (scale: ScaleInstance) => scale.degrees.map((degree) => degree.interval.displayLabel).join(" ");

describe("relative modes", () => {
  it("keeps the parent G major spelling while recentering the intervals on A", () => {
    const dorian = buildScale("G", "major", 1);
    expect(dorian.context.modes.map(({ tonic }) => tonic.name)).toEqual(["G", "A", "B", "C", "D", "E", "F#"]);
    expect(dorian.context.keySignature).toEqual(["F#"]);
    expect(notes(dorian)).toBe("A B C D E F# G");
    expect(labels(dorian)).toBe("1 2 b3 4 5 6 b7");
    expect(labels(buildScale("G", "major", 3))).toBe("1 2 3 #4 5 6 7");
    expect(labels(buildScale("G", "major", 6))).toBe("1 b2 b3 4 b5 b6 b7");
  });

  it("distinguishes raised minor degrees from the parent signature", () => {
    const harmonic = buildScale("C", "harmonic minor", 4);
    expect(harmonic.context.keySignature).toEqual(["Bb", "Eb", "Ab"]);
    expect(notes(harmonic)).toBe("G Ab B C D Eb F");
    expect(labels(harmonic)).toBe("1 b2 3 4 5 b6 b7");
    expect(labels(buildScale("A", "harmonic minor", 6))).toBe("1 b2 b3 b4 b5 b6 bb7");
    expect(notes(buildScale("C", "melodic minor"))).toBe("C D Eb F G A B");
    expect(labels(buildScale("C", "melodic minor", 6))).toBe("1 b2 b3 b4 b5 b6 b7");
  });

  it("preserves diatonic gaps and blue notes rather than renumbering the notes", () => {
    expect(notes(buildScale("C", "major pentatonic", 4))).toBe("A C D E G");
    expect(labels(buildScale("A", "minor pentatonic", 1))).toBe("1 2 3 5 6");
    expect(labels(buildScale("C", "major blues"))).toBe("1 2 b3 3 5 6");
    expect(labels(buildScale("C", "minor blues"))).toBe("1 b3 4 b5 5 b7");
  });

  it("covers both diminished patterns, whole tones and all twelve chromatic notes", () => {
    expect(labels(buildScale("C", "whole-half diminished"))).toBe("1 2 b3 4 b5 b6 6 7");
    expect(labels(buildScale("C", "half-whole diminished"))).toBe("1 b2 b3 3 #4 5 6 b7");
    expect(labels(buildScale("C", "whole tone"))).toBe("1 2 3 #4 #5 b7");
    expect(buildScale("C", "chromatic").degrees.map(d => d.note.chroma)).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    );
    expect(() => buildScale("C", "major pentatonic", 5)).toThrow(RangeError);
  });

  it("preserves written octaves, double accidentals and enharmonic choices", () => {
    const sharp = buildScale("C#", "major");
    expect(notes(sharp)).toBe("C# D# E# F# G# A# B#");
    expect(notes(buildScale("Db", "major"))).toBe("Db Eb F Gb Ab Bb C");
    expect(notes(buildScale("G#", "harmonic minor"))).toBe("G# A# B C# D# E F##");
    expect(notes(buildScale("Gb", "harmonic minor"))).toBe("Gb Ab Bbb Cb Db Ebb F");
    expect(formatPitch(spellPitch(midiToPitch(60), sharp.degrees[6].note))).toBe("B#3");
    expect(formatPitch(spellPitch(midiToPitch(59), buildScale("Gb", "major").degrees[3].note))).toBe("Cb4");
  });

  it("round-trips every offered key, family and rotation without altering sounding pitches", () => {
    for (const key of tonalities) {
      for (const family of scaleFamilies) {
        const parent = buildScale(key, family.id);
        const names = parent.degrees.map(d => d.note.name).sort();
        family.modes.forEach((_, index) => {
          const { degrees, mode } = buildScale(key, family.id, index);
          expect(degrees.map(d => d.note.name).sort()).toEqual(names);
          let previous = -1;
          for (const { interval, note } of degrees) {
            expect(interval.chromaticDistance).toBeGreaterThan(previous);
            previous = interval.chromaticDistance;
            const midi = 60 + mode.tonic.chroma + interval.chromaticDistance;
            expect(pitchNameToMidi(formatPitch(spellPitch(midiToPitch(midi), note)))).toBe(midi);
          }
        });
      }
    }
  });
});
