import { describe, expect, it } from "vitest";
import { arpeggio, buildChord, chordFromScale, positionsForMidi, sevenths, triads, voiceChord } from "./chords";
import { INSTRUMENT_PRESETS } from "./instruments";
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
