import { expect, it } from "vitest";
import { buildFingerings } from "./fingerings";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./instruments";
import { buildScale, scaleFamilies, tonalities } from "./scales";

const [guitar, dropD, bass] = INSTRUMENT_PRESETS;

it("plays the five CAGED shapes around their movable roots, including modal and relative minor patterns", () => {
  const shapes = buildFingerings(guitar, buildScale("C", "major"), "caged").slice(0, 5);
  expect(shapes.map(p => p.shape)).toEqual(["C", "A", "G", "E", "D"]);
  const anchors = [[1, 3], [1, 3], [0, 8], [0, 8], [2, 10]];
  shapes.forEach(({ steps }, i) => {
    expect(steps).toContainEqual(expect.objectContaining({
      stringIndex: anchors[i][0], fret: anchors[i][1], degree: 1,
    }));
  });
  const coords = (mode: number) => buildFingerings(guitar, buildScale("C", "major", mode), "caged")
    .map(p => p.steps.map(s => [s.stringIndex, s.fret]));
  expect(coords(5)).toEqual(coords(0));
  const minor = buildFingerings(guitar, buildScale("A", "minor pentatonic"), "caged");
  expect(minor[0].shape).toBe("C");
  expect(minor[0].steps.filter(s => s.degree === 1).map(s => s.pitch.midi)).toEqual([45, 57]);
  expect(buildFingerings(dropD, buildScale("C", "major"), "caged")).toEqual([]);
});

it("keeps CAGED runs continuous even where an open shape crosses the nut", () => {
  for (const parent of tonalities) {
    for (const family of ["major", "major pentatonic", "minor pentatonic"] as const) {
      const scale = buildScale(parent, family);
      const patterns = buildFingerings(guitar, scale, "caged");
      expect(new Set(patterns.map(pattern => pattern.shape)).size).toBe(5);
      for (const { steps } of patterns) {
        expect(steps.every((step, i) => !i || (
          step.degree === steps[i - 1].degree % scale.degrees.length + 1 &&
          step.pitch.midi > steps[i - 1].pitch.midi && step.pitch.midi - steps[i - 1].pitch.midi <= 3
        )), `${parent} ${family}`).toBe(true);
      }
    }
  }
});

it("plays exactly three consecutive notes on every string, within bounds, including Drop D and extended instruments", () => {
  const seven = createCustomInstrument("Seven", ["B1", "E2", "A2", "D3", "G3", "B3", "E4"], 19, "natural", "guitar");
  for (const instrument of [...INSTRUMENT_PRESETS, seven]) {
    for (const family of ["major", "melodic minor", "harmonic minor"] as const) {
      const scale = buildScale("Db", family, 3);
      const patterns = buildFingerings(instrument, scale, "three");
      expect(patterns.length).toBeGreaterThan(0);
      for (const { steps } of patterns) {
        expect(steps).toHaveLength(instrument.strings.length * 3);
        expect(steps.every(({ stringIndex, fret, degree, pitch, hand, finger }, i) =>
          stringIndex === Math.floor(i / 3) && fret >= 0 && fret <= instrument.fretCount &&
          pitch.midi === instrument.strings[stringIndex].openMidi + fret &&
          finger === (fret === 0 ? 0 : fret - hand + 1) &&
          (!i || (degree === steps[i - 1].degree % 7 + 1 && pitch.midi > steps[i - 1].pitch.midi))
        )).toBe(true);
      }
    }
  }
  expect(buildFingerings(guitar, buildScale("G", "minor pentatonic"), "three")).toEqual([]);
});

it("keeps octave routes rooted in the chosen mode and respects compact bass reach", () => {
  for (const family of scaleFamilies) {
    const scale = buildScale("C", family.id, family.modes.length - 1);
    for (const system of ["position", "bass"] as const) {
      const patterns = buildFingerings(bass, scale, system);
      expect(patterns.length, `${family.id} ${system}`).toBeGreaterThan(0);
      for (const { steps } of patterns) {
        expect(steps.map(step => step.pitch.midi - steps[0].pitch.midi)).toEqual([
          ...scale.degrees.map(d => d.interval.chromaticDistance), 12,
        ]);
        expect(steps[0].pitch.pitchClass.chroma).toBe(scale.mode.tonic.chroma);
        expect(steps.every(({ fret, finger, hand }, i) =>
          (!i || Math.abs(hand - steps[i - 1].hand) <= 2) &&
          (fret === 0 ? finger === 0 : finger === (system === "bass" ? [1, 2, 4] : [1, 2, 3, 4])[fret - hand])
        )).toBe(true);
      }
    }
  }
});

it("does not invent missing pitches or extend beyond the last fret on unusual tunings", () => {
  const instrument = createCustomInstrument("Wide", ["C1", "C2", "C3", "C4"], 12, "black");
  const scale = buildScale("Db", "major");
  expect(buildFingerings(instrument, scale, "position")).toEqual([]);
  expect(buildFingerings(instrument, scale, "three")).toEqual([]);
});
