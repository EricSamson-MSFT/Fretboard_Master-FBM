import { describe, expect, it } from "vitest";
import { buildChord, chordFromScale, positionsForMidi, preservesBass, sevenths, triads, voiceChord } from "./chords";
import { chordRegions, chordShapes, selectedShape } from "./chordShapes";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./instruments";
import { formatPitch, pitchNameToMidi } from "./pitch";
import { buildScale, tonalities } from "./scales";

describe("chord construction", () => {
  it.each([
    ["6", "C E G A", "1 3 5 6"],
    ["m6", "C Eb G A", "1 b3 5 6"],
    ["sus2", "C D G", "1 2 5"],
    ["sus4", "C F G", "1 4 5"],
    ["add9", "C E G D", "1 3 5 9"],
    ["11", "C E G Bb D F", "1 3 5 b7 9 11"],
    ["maj7#11", "C E G B F#", "1 3 5 7 #11"],
    ["13", "C E G Bb D F A", "1 3 5 b7 9 11 13"],
    ["m13", "C Eb G Bb D F A", "1 b3 5 b7 9 11 13"],
    ["maj13", "C E G B D F A", "1 3 5 7 9 11 13"],
    ["7b9", "C E G Bb Db", "1 3 5 b7 b9"],
    ["7#9", "C E G Bb D#", "1 3 5 b7 #9"],
    ["7b13", "C E G Bb Ab", "1 3 5 b7 b13"],
  ] as const)("spells C%s by interval identity, independent of its practical voicing", (quality, notes, intervals) => {
    const { degrees } = buildChord("C", quality);
    expect(degrees.map(d => d.note.name).join(" ")).toBe(notes);
    expect(degrees.map(d => d.interval.displayLabel).join(" ")).toBe(intervals);
    expect(degrees.map(d => d.number)).toEqual(intervals.split(" ").map(n => Number(n.replace(/[b#]/g, ""))));
  });

  it("keeps the C13 formula, drops the fifth first and offers a real rootless alternative on four strings", () => {
    const bass = createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass");
    const chord = buildChord("C", "13");
    const rooted = voiceChord(chord, 0, [], 28);
    expect(rooted.pitches.map(formatPitch)).toEqual(["C2", "E2", "Bb2", "A3"]);
    expect(rooted.omitted.map(d => d.number)).toEqual([5, 9, 11]);
    expect(chordShapes(bass, rooted)).toMatchObject([{
      frets: [8, 12, 8, 9], difficulty: "stretch", barres: [{ fret: 8, first: 0, last: 2, finger: 1 }],
    }]);
    const rootless = voiceChord(chord, 1, [], 28, "rootless");
    expect(rootless.pitches.map(formatPitch)).toEqual(["E1", "Bb1", "D2", "A2"]);
    expect(rootless.omitted.map(d => d.number)).toEqual([1, 5, 11]);
    const shapes = chordShapes(bass, rootless);
    expect(shapes[0].frets).toEqual([0, 1, 0, 2]);
    expect(shapes.map(s => s.frets)).toContainEqual([12, 13, 12, 14]);
    expect(() => voiceChord(chord, 0, [], 28, "rootless")).toThrow(/bass/);
    expect(() => voiceChord(chord, 2, [], 28, "rooted")).toThrow(/bass/);
    const full = voiceChord(chord, 0, [], 28, "full");
    expect(full.pitches.map(formatPitch)).toEqual(["C2", "E2", "G2", "Bb2", "D3", "F3", "A3"]);
    expect(chordShapes(bass, full)).toEqual([]);
  });

  it("redistributes upper notes only in practical grips and never invents a fifth finger", () => {
    const guitar = INSTRUMENT_PRESETS[0];
    const chord = buildChord("C", "9");
    const rooted = voiceChord(chord, 0, [], 40, "rooted");
    expect(rooted.omitted.map(d => d.note.name)).toEqual(["G"]);
    const shapes = chordShapes(guitar, rooted);
    expect(shapes.some(s => s.voicing.pitches.map(p => p.pitchClass.name).join(" ") !== "C E Bb D")).toBe(true);
    for (const { positions } of shapes) {
      expect(positions[0].pitch.pitchClass.name).toBe("C");
      expect(new Set(positions.map(p => p.pitch.pitchClass.name))).toEqual(new Set(["C", "E", "Bb", "D"]));
      expect(positions.every((p, i) => !i || p.pitch.midi > positions[i - 1].pitch.midi)).toBe(true);
    }
    const custom = createCustomInstrument("Five", ["B1", "D#2", "F#2", "A2", "C#3"], 12, "natural", "bass");
    const five = chordShapes(custom, voiceChord(chord, 0, [], 35, "full"));
    expect(five[0].frets).toEqual([1, 1, 1, 1, 1]);
    expect(five[0].barres).toEqual([{ first: 0, last: 4, fret: 1, finger: 1 }]);
    const split = createCustomInstrument("Split", ["B1", "E2", "F#2", "G2", "A2"], 12, "natural", "bass");
    const separated = chordShapes(split, voiceChord(chord, 0, [], 35, "full"));
    expect(separated.find(s => s.frets.join() === "1,0,1,3,5")?.barres).toEqual([]);
  });

  it("allows doubled triads and a full F barre, without doubling drops or octave-shifted notes", () => {
    const guitar = INSTRUMENT_PRESETS[0];
    const chord = buildChord("F", "M");
    const shapes = chordShapes(guitar, voiceChord(chord, 0, [], 40));
    const full = shapes.find(s => s.frets.join() === "1,3,3,2,1,1")!;
    expect(full.barres).toEqual([{ first: 0, last: 5, fret: 1, finger: 1 }]);
    expect(full.positions.map(p => p.finger)).toEqual([1, 3, 4, 2, 1, 1]);
    expect(full.voicing.pitches.map(formatPitch)).toEqual(["F2", "C3", "F3", "A3", "C4", "F4"]);
    expect(shapes[0].barres).toEqual([]);
    const firstStretch = shapes.findIndex(s => s.difficulty === "stretch");
    expect(firstStretch).toBeGreaterThan(0);
    expect(shapes.slice(firstStretch).every(s => s.difficulty === "stretch")).toBe(true);
    for (const fixed of [voiceChord(chord, 0, [], 40, "drop2"), voiceChord(chord, 0, [], 40, "close", { 3: 1 })]) {
      expect(chordShapes(guitar, fixed).every(s => s.positions.length === 3)).toBe(true);
    }
  });

  it("recovers the pre-ranking C major grip by its old index instead of its new rank", () => {
    const shapes = chordShapes(INSTRUMENT_PRESETS[0], voiceChord(buildChord("C", "M"), 0, [], 40));
    const saved = selectedShape(shapes, { index: 1, showFingers: true });
    expect(saved?.frets).toEqual([null, null, null, 5, 5, 3]);
    expect(saved).not.toBe(shapes[1]);
  });

  it("keeps chord movement within allowed inversions and leaves a custom register intact", () => {
    const guitar = INSTRUMENT_PRESETS[0];
    const chord = buildChord("C", "13");
    const settings = {
      source: "direct", quality: "13", root: "C", scaleDegree: 1, size: 3,
      inversion: 1, markersOnly: false, voicing: "rootless",
    } as const;
    const shapes = chordShapes(guitar, voiceChord(chord, 1, [], 40, "rootless"));
    const moves = chordRegions(guitar, chord, { ...settings, hiddenDegrees: [] }, shapes, true);
    expect(new Set(moves.map(m => m.inversion))).toEqual(new Set([1, 3, 4, 6]));
    const major = buildChord("C", "M");
    const shifted = chordShapes(guitar, voiceChord(major, 0, [], 40, "close", { 3: 1 }));
    expect(shifted.length).toBeGreaterThan(0);
    const locked = chordRegions(guitar, major, {
      ...settings, quality: "M", voicing: "close", inversion: 0, hiddenDegrees: [], octaves: { 3: 1 },
    }, shifted, true);
    expect(locked.every(m => m.inversion === 0)).toBe(true);
  });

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
        const sequence = result.pitches;
        expect(sequence.every((pitch, i) => !i || pitch.midi > sequence[i - 1].midi)).toBe(true);
        expect(sequence[0].pitchClass).toEqual(bass.note);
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
          for (const { positions, voicing, frets: strings, barres, difficulty } of chordShapes(instrument, original)) {
            expect(new Set(positions.map(p => p.stringIndex)).size).toBe(4);
            const fretted = positions.filter(p => p.fret);
            for (const p of fretted) {
              const shared = fretted.filter(other => other.finger === p.finger);
              if (shared.length === 1) continue;
              const barre = barres.find(b => b.finger === p.finger)!;
              expect(barre.fret).toBe(p.fret);
              expect(strings.slice(barre.first, barre.last + 1).every(f => f !== null && f >= p.fret)).toBe(true);
            }
            const frets = fretted.map(p => p.fret);
            const span = Math.max(...frets) - Math.min(...frets);
            expect(span).toBeLessThanOrEqual(4);
            expect(difficulty === "stretch").toBe(span === 4);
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

  it("keeps root-relative intervals separate from the inverted bass and filtered voicing", () => {
    const chord = buildChord("C", "maj7");
    const voiced = voiceChord(chord, 1, [5], 48);
    expect(voiced.symbol).toBe("Cmaj7/E");
    expect(voiced.bass.interval.displayLabel).toBe("3");
    expect(voiced.pitches.map(formatPitch)).toEqual(["E3", "B3", "C4"]);
    expect(chord.degrees.map(d => d.number)).toEqual([1, 3, 5, 7]);
    expect(() => voiceChord(chord, 1, [3], 40)).toThrow(RangeError);
    expect(() => voiceChord(buildChord("C", "M"), 3, [], 40)).toThrow(RangeError);
  });

  it("preserves sounding pitch and close spacing in every inversion", () => {
    for (const root of tonalities) {
      for (const quality of [...triads, ...sevenths]) {
        const chord = buildChord(root, quality);
        chord.degrees.forEach((bass, inversion) => {
          const { pitches } = voiceChord(chord, inversion, [], 23);
          expect(pitches[0].pitchClass).toEqual(bass.note);
          expect(pitches.at(-1)!.midi - pitches[0].midi).toBeLessThan(12);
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
    expect(high.pitches.map(p => p.midi)).toEqual([107, 111, 114]);
  });
});
