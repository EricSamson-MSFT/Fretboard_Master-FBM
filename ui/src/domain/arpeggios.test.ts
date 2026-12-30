import { expect, it } from "vitest";
import { arpeggioDefaults, arpeggioPaths } from "./arpeggios";
import { buildChord, chordFromScale, sevenths, triads } from "./chords";
import { directions, handPath } from "./handPaths";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./instruments";
import { buildScale } from "./scales";

const bass = createCustomInstrument("Jazz bass", ["E1", "A1", "D2", "G2"], 21, "natural", "bass");
const defaults = arpeggioDefaults({
  source: "direct", root: "C", quality: "M", scaleDegree: 1, size: 3,
  inversion: 0, hiddenDegrees: [], markersOnly: false,
});

it.each([
  ["M", "head", 5, [[0, 8, 4], [1, 7, 3], [2, 5, 1]]],
  ["M", "mediant", 7, [[0, 8, 2], [1, 7, 1], [1, 10, 4]]],
  ["M", "bridge", 8, [[0, 8, 1], [0, 12, 4], [1, 10, 2]]],
  ["m", "head", 5, [[0, 8, 4], [1, 6, 3], [2, 5, 1]]],
  ["m", "mediant", 7, [[0, 8, 2], [1, 6, 1], [1, 10, 4]]],
  ["m", "bridge", 8, [[0, 8, 1], [0, 11, 4], [1, 10, 3]]],
] as const)("plays C%s toward %s with the requested fingers, also transposed to D", (quality, direction, hand, expected) => {
  for (const transpose of [0, 2]) {
    const chord = buildChord(transpose ? "D" : "C", quality);
    const anchor = { stringIndex: 0, fret: 8 + transpose, hand: hand + transpose };
    const { steps } = arpeggioPaths(bass, chord, { ...defaults, quality, direction, anchor });
    expect(steps.map(s => [s.stringIndex, s.fret - transpose, s.finger])).toEqual(expected);
  }
});

it("offers the nut-region G triad without replacing higher fretted starts or ignoring excluded strings", () => {
  const chord = chordFromScale(buildScale("G", "major"), 1, 3);
  const settings = { ...defaults, source: "scale", direction: "head" } as const;
  const anchor = { stringIndex: 0, fret: 3, hand: 0 };
  const routes = arpeggioPaths(bass, chord, settings);
  expect(routes.paths.flatMap(path => path ? [path.anchor] : [])).toEqual([
    anchor, { stringIndex: 0, fret: 15, hand: 12 }, { stringIndex: 1, fret: 10, hand: 7 },
  ]);
  expect(routes.steps[0]).toMatchObject({ stringIndex: 0, fret: 15 });
  const { steps } = arpeggioPaths(bass, chord, { ...settings, anchor });
  expect(steps.map(s => [s.stringIndex, s.fret, s.finger, s.pitch.midi])).toEqual([
    [0, 3, 4, 31], [1, 2, 3, 35], [2, 0, 0, 38],
  ]);
  expect(arpeggioPaths(bass, chord, { ...settings, anchor, descending: true }).steps).toEqual([...steps].reverse());
  expect(arpeggioPaths(bass, chord, { ...settings, anchor, excludedStrings: [2] }).steps).toEqual([]);
});

it("keeps G major in 1FF and distinguishes both A Dorian solutions at the same anchor", () => {
  const octave = (mode: number) => {
    const { degrees } = buildScale("G", "major", mode);
    return [...degrees, degrees[0]];
  };
  const major = handPath(bass, octave(0), { stringIndex: 0, fret: 3, hand: 2 });
  expect(major?.steps.map(s => s.finger)).toEqual([2, 4, 1, 2, 4, 1, 3, 4]);
  expect(major?.steps.every(s => s.hand === 2 && !s.extension && !s.compression)).toBe(true);
  const anchor = { stringIndex: 0, fret: 5, hand: 5 };
  const head = handPath(bass, octave(1), anchor, "head")?.steps;
  const bridge = handPath(bass, octave(1), anchor, "bridge")?.steps;
  expect(head?.map(s => s.finger)).toEqual([1, 3, 4, 1, 4, 1, 2, 4]);
  expect(head?.[4]).toMatchObject({ stringIndex: 1, fret: 7, compression: true });
  expect(head?.[5]).toMatchObject({ stringIndex: 2, fret: 4, extension: "head", shift: true });
  expect(head?.at(-1)?.hand).toBe(4);
  expect(bridge?.map(s => s.finger)).toEqual([1, 3, 4, 1, 3, 4, 1, 3]);
  expect(bridge?.[5]).toMatchObject({ stringIndex: 1, fret: 9, extension: "bridge", shift: false });
  expect(bridge?.every(s => s.hand === 5)).toBe(true);
  expect(head?.map(s => s.pitch.midi)).toEqual(bridge?.map(s => s.pitch.midi));
});

it("keeps G and B on the D string for Cmaj7, reverses precisely and never moves a blocked anchor", () => {
  const chord = buildChord("C", "maj7");
  const settings = { ...defaults, direction: "head", anchor: { stringIndex: 0, fret: 8, hand: 5 } } as const;
  const { steps } = arpeggioPaths(bass, chord, settings);
  expect(steps.map(s => [s.stringIndex, s.fret])).toEqual([[0, 8], [1, 7], [2, 5], [2, 9]]);
  expect(arpeggioPaths(bass, chord, { ...settings, descending: true }).steps).toEqual([...steps].reverse());
  expect(arpeggioPaths(bass, chord, { ...settings, excludedStrings: [1] }).steps).toEqual([]);
  const head = arpeggioPaths(bass, chord, { ...settings, extension: "head" });
  expect(head.steps.at(-1)).toMatchObject({ stringIndex: 3, fret: 4, extension: "head" });
  expect(arpeggioPaths(bass, chord, { ...settings, extension: "head", excludedStrings: [3] }).steps).toEqual([]);
});

it("orders every triad and seventh inversion by pitch and string with an optional octave", () => {
  for (const instrument of INSTRUMENT_PRESETS) {
    for (const quality of [...triads, ...sevenths]) {
      const chord = buildChord("C#", quality);
      for (const [inversion, first] of chord.degrees.entries()) {
        for (const direction of directions) {
          const settings = { ...defaults, quality, direction, inversion };
          const { steps } = arpeggioPaths(instrument, chord, settings);
          expect(steps.length, `${instrument.id} ${quality} ${inversion} ${direction}`).toBe(chord.degrees.length);
          expect(steps[0].degree).toBe(first.number);
          expect(steps.every((s, i) => {
            const previous = steps[i - 1];
            return s.fret >= 0 && s.fret <= instrument.fretCount &&
              s.pitch.midi === instrument.strings[s.stringIndex].openMidi + s.fret &&
              s.pitch.pitchClass.chroma === chord.degrees[(inversion + i) % steps.length].note.chroma &&
              (!previous || (s.pitch.midi > previous.pitch.midi &&
                s.stringIndex >= previous.stringIndex && s.stringIndex <= previous.stringIndex + 1));
          })).toBe(true);
          const closed = arpeggioPaths(instrument, chord, { ...settings, closeOctave: true }).steps;
          if (closed.length) expect(closed[closed.length - 1].pitch.midi - closed[0].pitch.midi).toBe(12);
        }
      }
    }
  }
});
