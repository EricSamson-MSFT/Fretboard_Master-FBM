import { describe, expect, it } from "vitest";
import { arpeggio, buildChord, chordFromScale, positionsForMidi, preservesBass, sevenths, triads, voiceChord } from "./chords";
import { chordShapes } from "./chordShapes";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./instruments";
import { formatPitch, pitchNameToMidi } from "./pitch";
import { buildScale, tonalities } from "./scales";

describe("chord construction", () => {
  it("spells altered thirds, fifths and sevenths by identity", () => {
    const dim = buildChord("C", "dim7");
    expect(dim.degrees.map(d => d.note.name)).toEqual(["C", "Eb", "Gb", "Bbb"]);
    expect(dim.degrees.map(d => d.interval.displayLabel)).toEqual(["1", "b3", "b5", "bb7"]);
    expect(buildChord("C#", "aug").degrees.map(d => d.note.name)).toEqual(["C#", "E#", "G##"]);
    expect(buildChord("Gb", "m7b5").degrees.map(d => d.note.name)).toEqual(["Gb", "Bbb", "Dbb", "Fb"]);
  });

  describe("spread voicings and simultaneous chord shapes", () => {
    const chord = buildChord("C", "maj7");

    it.each([
      ["drop2", ["C3 G3 B3 E4", "E3 B3 C4 G4", "G3 C4 E4 B4", "B3 E4 G4 C5"]],
      ["drop3", ["C3 B3 E4 G4", "E3 C4 G4 B4", "G3 E4 B4 C5", "B3 G4 C5 E5"]],
      ["drop24", ["C3 G3 E4 B4", "E3 B3 G4 C5", "G3 C4 B4 E5", "B3 E4 C5 G5"]],
    ] as const)("keeps the selected sounding bass in every %s inversion", (type, expected) => {
      chord.degrees.forEach((bass, inversion) => {
        const result = voiceChord(chord, inversion, [], 48, type);
        expect(result.pitches.map(formatPitch).join(" ")).toBe(expected[inversion]);
        expect(result.symbol).toBe(inversion ? `Cmaj7/${bass.note.name}` : "Cmaj7");
        const sequence = arpeggio(result, false);
        expect(sequence.every((pitch, i) => !i || pitch.midi > sequence[i - 1].midi)).toBe(true);
        expect(sequence.at(-1)?.pitchClass).toEqual(bass.note);
        expect(arpeggio(result, true)).toEqual(sequence.reverse());
      });
    });

    it("displaces individual spelled tones, orders crossings and protects the inversion", () => {
      const seventh = chordFromScale(buildScale("C#", "major"), 1, 4);
      const spread = voiceChord(seventh, 0, [], 48, "drop2", { 3: -1, 5: 1 });
      expect(spread.pitches.map(formatPitch)).toEqual(["C#3", "E#3", "B#3", "G#4"]);
      expect(preservesBass(spread, seventh.degrees[0], 1)).toBe(false);
      expect(preservesBass(spread, seventh.degrees[2], -1)).toBe(true);
      expect(() => voiceChord(seventh, 0, [], 48, "drop2", { 7: -1 })).toThrow(/bass/);
      expect(voiceChord(chord, 0, [5], 48, "drop3").pitches.map(formatPitch)).toEqual(["C3", "B3", "E4"]);
      expect(voiceChord(buildChord("C", "m"), 0, [], 48, "drop2").pitches.map(formatPitch)).toEqual(["C3", "G3", "Eb4"]);
      expect(() => voiceChord(buildChord("C", "m"), 0, [], 48, "drop3")).toThrow(/seventh/);
    });

    it("finds real drop grips and never substitutes a closer voicing when no shape fits", () => {
      const [guitar, , bass] = INSTRUMENT_PRESETS;
      const drop2 = voiceChord(chord, 0, [], 40, "drop2");
      const drop3 = voiceChord(chord, 0, [], 40, "drop3");
      expect(chordShapes(guitar, drop2).map(shape => shape.frets)).toContainEqual([null, 3, 5, 4, 5, null]);
      expect(chordShapes(guitar, drop3).map(shape => shape.frets)).toContainEqual([null, 3, null, 4, 5, 3]);
      expect(chordShapes(bass, drop3)).toEqual([]);
      expect(chordShapes(bass, drop2).map(shape => shape.frets)).toContainEqual([8, 10, 9, 9]);
      expect(chordShapes(guitar, voiceChord(chord, 0, [3, 5, 7], 40))).toEqual([]);
    });

    it("matches the entire voicing in one register with distinct strings and reachable fingers", () => {
      const custom = createCustomInstrument("Short", ["D2", "G2", "C3", "F3", "A3", "D4"], 13, "black", "guitar");
      for (const instrument of [...INSTRUMENT_PRESETS, custom]) {
        for (const type of ["close", "drop2", "drop3", "drop24"] as const) {
          const original = voiceChord(chord, 1, [], instrument.strings[0].openMidi, type);
          for (const { positions, voicing } of chordShapes(instrument, original)) {
            expect(new Set(positions.map(p => p.stringIndex)).size).toBe(4);
            const fretted = positions.filter(p => p.fret);
            expect(new Set(fretted.map(p => p.finger)).size).toBe(fretted.length);
            const frets = fretted.map(p => p.fret);
            expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(3);
            const shift = positions[0].pitch.midi - original.pitches[0].midi;
            expect(shift % 12).toBe(0);
            positions.forEach(({ pitch, stringIndex, fret, finger }, i) => {
              expect(fret).toBeGreaterThanOrEqual(0);
              expect(fret).toBeLessThanOrEqual(instrument.fretCount);
              expect(finger === 0).toBe(fret === 0);
              expect(pitch.midi).toBe(instrument.strings[stringIndex].openMidi + fret);
              expect(pitch.midi).toBe(original.pitches[i].midi + shift);
              expect(voicing.pitches[i].midi).toBe(pitch.midi);
            });
          }
        }
      }
    });
  });

  it("stacks thirds relative to the mode and wraps at the last degree", () => {
    const dorian = buildScale("G", "major", 1);
    expect(dorian.degrees.map(d => chordFromScale(dorian, d.number, 4).symbol)).toEqual(
      ["Am7", "Bm7", "Cmaj7", "D7", "Em7", "F#m7b5", "Gmaj7"],
    );
    expect(chordFromScale(buildScale("A", "harmonic minor"), 7, 4).symbol).toBe("G#dim7");
    expect(chordFromScale(buildScale("C", "melodic minor"), 1, 4).symbol).toBe("CmMaj7");
    expect(chordFromScale(buildScale("C", "melodic minor"), 3, 3).symbol).toBe("Ebaug");
    expect(() => chordFromScale(buildScale("C", "major pentatonic"), 1, 3)).toThrow(RangeError);
  });

  it("keeps root-relative intervals separate from the inverted bass and filtered arpeggio", () => {
    const chord = buildChord("C", "maj7");
    const voiced = voiceChord(chord, 1, [5], 48);
    expect(voiced.symbol).toBe("Cmaj7/E");
    expect(voiced.bass.interval.displayLabel).toBe("3");
    expect(voiced.pitches.map(formatPitch)).toEqual(["E3", "B3", "C4"]);
    expect(arpeggio(voiced, true).map(formatPitch)).toEqual(["E4", "C4", "B3", "E3"]);
    expect(chord.degrees.map(d => d.number)).toEqual([1, 3, 5, 7]);
    expect(() => voiceChord(chord, 1, [3], 40)).toThrow(RangeError);
    expect(() => voiceChord(buildChord("C", "M"), 3, [], 40)).toThrow(RangeError);
  });

  it("preserves sounding pitch and closes every inversion one octave higher", () => {
    for (const root of tonalities) {
      for (const quality of [...triads, ...sevenths]) {
        const chord = buildChord(root, quality);
        chord.degrees.forEach((bass, inversion) => {
          const pitches = arpeggio(voiceChord(chord, inversion, [], 23), false);
          expect(pitches[0].pitchClass).toEqual(bass.note);
          expect(pitches.at(-1)!.midi - pitches[0].midi).toBe(12);
          pitches.forEach((pitch, i) => {
            expect(pitchNameToMidi(formatPitch(pitch))).toBe(pitch.midi);
            if (i) expect(pitch.midi).toBeGreaterThan(pitches[i - 1].midi);
          });
        });
      }
    }
  });

  it("locates the exact octave across strings, including open and final frets", () => {
    expect(positionsForMidi(INSTRUMENT_PRESETS[0], 64).map(p => p.fret)).toEqual([24, 19, 14, 9, 5, 0]);
    expect(positionsForMidi(INSTRUMENT_PRESETS[0], 39)).toEqual([]);
    const high = voiceChord(buildChord("B", "M"), 0, [], 108);
    expect(arpeggio(high, false).map(p => p.midi)).toEqual([107, 111, 114, 119]);
  });
});
