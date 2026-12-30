import { expect, it } from "vitest";
import { buildFingerings, scalePaths } from "./fingerings";
import { directions } from "./handPaths";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./instruments";
import { buildScale, scaleFamilies, tonalities } from "./scales";

const [guitar, dropD, bass] = INSTRUMENT_PRESETS;

it("plays G Ionian along E or across E/A with a moving four-fret hand", () => {
  const jazz = { ...bass, fretCount: 21 };
  const scale = buildScale("G", "major");
  for (const direction of directions) {
    const path = { direction, extension: "auto" } as const;
    const single = scalePaths(jazz, scale, { ...path, excludedStrings: [1, 2, 3] });
    const pair = scalePaths(jazz, scale, { ...path, excludedStrings: [2, 3] });
    expect(single.steps.map(s => s.fret)).toEqual([3, 5, 7, 8, 10, 12, 14, 15]);
    expect(single.steps.every(s => s.stringIndex === 0)).toBe(true);
    expect(pair.steps.map(s => [s.stringIndex, s.fret])).toEqual([
      [0, 3], [0, 5], [0, 7], [0, 8], [1, 5], [1, 7], [1, 9], [1, 10],
    ]);
    for (const { steps, anchors, paths, index } of [single, pair]) {
      expect(paths[index]?.anchor).toBe(anchors[index]);
      expect(steps.map(s => s.pitch.midi)).toEqual([31, 33, 35, 36, 38, 40, 42, 43]);
      expect(steps.filter(s => s.shift)).toHaveLength(2);
      expect(steps.every(s => s.finger === s.fret - s.hand + 1 && s.finger >= 1 && s.finger <= 4)).toBe(true);
    }
  }
});

it("keeps alternate tonics on a single string and rejects disjoint pairs and truncated octaves", () => {
  const path = { direction: "bridge", extension: "auto" } as const;
  const scale = buildScale("G", "major");
  const high = scalePaths(bass, scale, { ...path, excludedStrings: [0, 1, 2], anchor: { stringIndex: 3, fret: 12, hand: 12 } });
  expect(high.steps.map(s => s.fret)).toEqual([12, 14, 16, 17, 19, 21, 23, 24]);
  expect(scalePaths(bass, scale, { ...path, excludedStrings: [1, 3], complete: true }).steps).toEqual([]);
  const short = { ...bass, fretCount: 12 };
  expect(scalePaths(short, scale, { ...path, excludedStrings: [1, 2, 3] }).steps).toEqual([]);
  const open = scalePaths(short, scale, { ...path, excludedStrings: [0, 1, 2] });
  expect(open.steps[0]).toMatchObject({ stringIndex: 3, fret: 0, finger: 0 });
  expect(open.steps.at(-1)).toMatchObject({ fret: 12, hand: 9 });
});

it("includes every matching fret on both Drop D strings, including duplicate pitches and terminal frets", () => {
  const { steps } = scalePaths({ ...dropD, fretCount: 12 }, buildScale("G", "major"), {
    direction: "mediant", extension: "auto", excludedStrings: [2, 3, 4, 5], complete: true,
  });
  expect(steps.map(s => s.pitch.midi)).toEqual([38, 40, 42, 43, 45, 47, 48, 50, 45, 47, 48, 50, 52, 54, 55, 57]);
  expect(steps.filter(s => s.finger === 0).map(s => s.stringIndex)).toEqual([0, 1]);
});

it("never jumps back up an octave at a string crossing after a cycle wraps", () => {
  const scale = buildScale("G", "major", 2);
  const { steps } = scalePaths({ ...dropD, fretCount: 12 }, scale, {
    direction: "mediant", extension: "auto", excludedStrings: [2, 3, 4, 5],
  }, true);
  expect(steps.map(s => s.pitch.midi)).toEqual([47, 48, 50, 52, 54, 55, 57, 47]);
});

it.each(["head", "auto"] as const)("fits G Ionian to frets 2–5 before completing it (To bridge, %s reach)", extension => {
  const scale = buildScale("G", "major");
  const path = { direction: "bridge", extension, anchor: { stringIndex: 0, fret: 3, hand: 3 } } as const;
  const octave = scalePaths(bass, scale, path);
  const anchor = octave.anchors[octave.index];
  expect(anchor).toEqual({ stringIndex: 0, fret: 3, hand: 2 });
  expect(octave.paths[octave.index]?.anchor).toBe(anchor);
  expect(octave.steps.map(s => [s.stringIndex, s.fret, s.finger])).toEqual([
    [0, 3, 2], [0, 5, 4], [1, 2, 1], [1, 3, 2], [1, 5, 4], [2, 2, 1], [2, 4, 3], [2, 5, 4],
  ]);
  const complete = scalePaths(bass, scale, { ...path, anchor, complete: true });
  expect(complete.steps).toHaveLength(12);
  expect(complete.steps.slice(1, 9)).toEqual(octave.steps);
  expect(complete.steps.every(s => s.hand === 2 && s.finger === s.fret - 1 &&
    !s.shift && !s.extension && !s.compression)).toBe(true);
  const stretched = scalePaths(bass, scale, { ...path, anchor, extension: "bridge" });
  expect(stretched.steps[0]).toMatchObject({ fret: 3, finger: 1, hand: 3 });
  expect(stretched.steps.some(s => s.extension === "bridge")).toBe(true);
});

it("extends the G major octave on both sides without reaching beyond frets 2–5", () => {
  const scale = buildScale("G", "major");
  const path = { direction: "mediant", extension: "auto", anchor: { stringIndex: 0, fret: 3, hand: 2 } } as const;
  const octave = scalePaths(bass, scale, path);
  const { steps } = scalePaths(bass, scale, { ...path, complete: true });
  expect(steps.map(step => scale.degrees[step.degree - 1].note.name)).toEqual(
    ["F#", "G", "A", "B", "C", "D", "E", "F#", "G", "A", "B", "C"],
  );
  expect(steps.slice(1, 9)).toEqual(octave.steps);
  expect(steps.map(s => [s.stringIndex, s.fret, s.finger])).toEqual([
    [0, 2, 1], [0, 3, 2], [0, 5, 4], [1, 2, 1], [1, 3, 2], [1, 5, 4],
    [2, 2, 1], [2, 4, 3], [2, 5, 4], [3, 2, 1], [3, 4, 3], [3, 5, 4],
  ]);
});

it.each(["head", "bridge"] as const)("preserves A Dorian's %s extension and connects the next B", extension => {
  const scale = buildScale("G", "major", 1);
  const path = { direction: "bridge", extension, anchor: { stringIndex: 0, fret: 5, hand: 5 } } as const;
  const octave = scalePaths(bass, scale, path);
  const { steps } = scalePaths(bass, scale, { ...path, complete: true });
  expect(steps.slice(0, 8)).toEqual(octave.steps);
  expect(steps.slice(8).map(s => s.pitch.midi)).toEqual([47, 48, 50]);
  expect(steps[8]).toMatchObject(extension === "head" ? { stringIndex: 3, fret: 4 } : { stringIndex: 2, fret: 9 });
  expect(steps.every(s => !s.extension || s.extension === extension)).toBe(true);
});

it("marks the return from the low Drop D string to the original octave hand", () => {
  const path = { direction: "bridge", extension: "bridge", complete: true,
    anchor: { stringIndex: 1, fret: 10, hand: 10 } } as const;
  const { steps } = scalePaths(dropD, buildScale("G", "major"), path);
  expect(steps.slice(3, 5)).toMatchObject([
    { stringIndex: 0, fret: 16, hand: 12, shift: true },
    { stringIndex: 1, fret: 10, hand: 10, shift: true },
  ]);
  expect(steps.every((step, i) => !!step.shift === (i > 0 && steps[i - 1].hand !== step.hand))).toBe(true);
});

it("bridges the Drop D gap even at the last four frets without skipping a pitch or overextending", () => {
  const scale = buildScale("C#", "major");
  const { steps } = scalePaths(dropD, scale, {
    direction: "mediant", extension: "auto", complete: true, anchor: { stringIndex: 2, fret: 23, hand: 21 },
  });
  expect(steps[0]).toMatchObject({ stringIndex: 0, fret: 22 });
  expect(steps.every((s, i) => s.fret <= dropD.fretCount && s.fret >= s.hand - 1 && s.fret <= s.hand + 4 &&
    (!i || (s.degree === steps[i - 1].degree % 7 + 1 && s.pitch.midi > steps[i - 1].pitch.midi)))).toBe(true);
});

it("also fits a headward E Phrygian octave on guitar without a false bridge extension", () => {
  const scale = buildScale("C", "major", 2);
  const { steps } = scalePaths(guitar, scale, {
    direction: "head", extension: "bridge", anchor: { stringIndex: 2, fret: 14, hand: 11 },
  });
  expect(steps.map(s => s.fret)).toEqual([14, 15, 12, 14, 12, 13, 15, 12]);
  expect(steps.every(s => s.hand === 12 && s.finger === s.fret - 11 && !s.extension && !s.shift)).toBe(true);
});

it("plays the whole modal octave in every direction, using 1FF when the octave fits", () => {
  for (const instrument of [guitar, dropD, bass]) {
    for (const family of ["major", "minor pentatonic", "melodic minor"] as const) {
      const scale = buildScale("C", family, 1);
      for (const direction of directions) {
        const { steps } = scalePaths(instrument, scale, { direction, extension: "auto" });
        expect(steps.map(s => s.pitch.midi - steps[0].pitch.midi)).toEqual([
          ...scale.degrees.map(d => d.interval.chromaticDistance), 12,
        ]);
        expect(steps[0].pitch.pitchClass.chroma).toBe(scale.mode.tonic.chroma);
        const frets = steps.map(s => s.fret);
        if (direction !== "mediant" && Math.min(...frets) > 0 && Math.max(...frets) - Math.min(...frets) <= 3) {
          expect(steps.every(s => s.hand === steps[0].hand && s.finger === s.fret - s.hand + 1)).toBe(true);
        } else {
          expect({ head: [4], mediant: [2, 3], bridge: [1] }[direction]).toContain(steps[0].finger);
        }
      }
    }
  }
});

it("crosses the wide Drop D bass gap with a hand shift rather than a two-fret stretch", () => {
  const dropBass = INSTRUMENT_PRESETS.find(instrument => instrument.id === "bass-4-drop-d")!;
  const scale = buildScale("G", "major", 1);
  const anchor = { stringIndex: 0, fret: 7, hand: 4 };
  const { steps } = scalePaths(dropBass, scale, { direction: "head", extension: "auto", anchor });
  expect(steps).toHaveLength(8);
  expect(steps[1]).toMatchObject({ stringIndex: 1, fret: 2, finger: 1, shift: true, hand: 2 });
  expect(steps[1].extension).toBeUndefined();
});

it("does not silently substitute a different start for an impossible directional scale", () => {
  const scale = buildScale("G", "major");
  const anchor = { stringIndex: 0, fret: 3, hand: 3 };
  const blocked = scalePaths(bass, scale, { direction: "head", extension: "auto", anchor });
  expect(blocked.steps).toEqual([]);
  expect(blocked.paths.some(Boolean)).toBe(true);
  expect(scalePaths(bass, scale, { direction: "bridge", extension: "auto", anchor }).steps[0])
    .toMatchObject({ stringIndex: 0, fret: 3, hand: 2, finger: 2 });
});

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
