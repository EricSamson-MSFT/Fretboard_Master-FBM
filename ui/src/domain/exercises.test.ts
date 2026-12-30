import { expect, it } from "vitest";
import { arpeggioDefaults, arpeggioPaths } from "./arpeggios";
import { resolveHarmony } from "./chords";
import { arpeggioExercise, exerciseOptions, phraseSteps, scaleExercise } from "./exercises";
import { scalePaths, type ScalePathOptions } from "./fingerings";
import { createCustomInstrument } from "./instruments";
import { nextBeat, type PracticeSettings } from "./practice";
import { buildScale } from "./scales";

const bass = createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass");
const major = buildScale("G", "major");
const mediant = { direction: "mediant", extension: "auto" } as const;
const settings: PracticeSettings = { mode: "loop", bpm: 60, scaleCycle: true };

function cycle(scale = major, path: ScalePathOptions = mediant, options = settings, instrument = bass) {
  const plan = exerciseOptions(options, scale, undefined, path, false, instrument);
  const routes = scalePaths(instrument, scale, path, plan.cycle);
  return scaleExercise(instrument, scale, routes.steps, [], plan, path, routes);
}

it("wraps only when needed to cover every mode on a short string and suspends a saved lock", () => {
  const path = { ...mediant, excludedStrings: [1, 2, 3] };
  const { phrases, blocked } = cycle(major, path, { ...settings, scaleHand: 2, scaleOrder: "alternate" });
  expect(blocked).toBeUndefined();
  expect(phrases).toHaveLength(15);
  expect(phrases.slice(0, 8).map(p => p.scale.mode.tonic.name)).toEqual(["G", "A", "B", "C", "D", "E", "F#", "G"]);
  expect(phrases[1].steps.map(s => s.fret)).toEqual([17, 15, 14, 12, 10, 8, 7, 5]);
  expect(phrases[4].steps.map(s => s.fret)).toEqual([10, 12, 14, 15, 17, 19, 20, 10]);
  expect(phrases.filter(p => p.wrapped).map(p => p.scale.mode.tonic.name)).toEqual(["D", "D"]);
  expect(phrases[5].anchor.fret).toBe(0);
  expect(phrases.every(p => p.steps.every(s => s.stringIndex === 0))).toBe(true);
});

it("alternates complete strings and reverses the starting direction on successive modes", () => {
  const path = { ...mediant, excludedStrings: [2, 3], complete: true };
  const { phrases } = cycle(major, path, { ...settings, scaleOrder: "alternate" });
  const endpoints = (i: number) => [0, 1].map(index => {
    const notes = phrases[i].steps.filter(s => s.stringIndex === index);
    return [notes[0].fret, notes.at(-1)?.fret];
  });
  expect(endpoints(0)).toEqual([[0, 20], [21, 0]]);
  expect(endpoints(1)).toEqual([[20, 0], [0, 21]]);
  const down = cycle(major, path, { ...settings, scaleCycle: false, scaleOrder: "down" }).steps;
  expect(down.map(s => s.pitch.midi)).toEqual(phrases[0].positions.map(s => s.pitch.midi).reverse());
  expect(down.every((s, i) => s.shift === (i > 0 && s.hand !== down[i - 1].hand))).toBe(true);
});

it.each(["groups", "thirds"] as const)("keeps %s on each full string but crosses strings within an octave", pattern => {
  const path = { ...mediant, excludedStrings: [2, 3] };
  const config = { ...settings, pattern, scaleCycle: false };
  const { steps } = cycle(major, { ...path, complete: true }, config);
  const size = pattern === "groups" ? 3 : 2;
  for (let i = 0; i < steps.length; i += size) {
    expect(steps.slice(i, i + size).every(s => s.stringIndex === steps[i].stringIndex)).toBe(true);
  }
  const octave = cycle(major, path, config).steps;
  expect(octave).toHaveLength(6 * size);
  expect(octave.some((s, i) => i % size !== 0 && s.stringIndex !== octave[i - 1].stringIndex)).toBe(true);
});

it("plays overlapping groups and true diatonic intervals without renumbering filtered degrees", () => {
  const { steps } = scalePaths(bass, major, mediant);
  const notes = (pattern: PracticeSettings["pattern"], hidden: number[] = [], size = 3) =>
    phraseSteps(steps, hidden, pattern, size).map(s => major.degrees[s.degree - 1].note.name).join(" ");
  expect(notes("groups")).toBe("G A B A B C B C D C D E D E F# E F# G");
  expect(notes("groups", [], 6)).toBe("G A B C D E A B C D E F# B C D E F# G");
  expect(notes("thirds")).toBe("G B A C B D C E D F# E G");
  expect(notes("thirds", [2])).toBe("G B B D C E D F# E G");
  expect(notes("fourths")).toBe("G C A D B E C F# D G");
  expect(notes("fifths")).toBe("G D A E B F# C G");
  expect(notes("sixths")).toBe("G E A F# B G");
});

it("keeps parent spelling and turns around at the last playable register, not at the first octave", () => {
  const { phrases, blocked, steps, loopStart } = cycle(major, mediant, { ...settings, scaleOrder: "alternate" });
  expect(phrases.slice(0, 9).map(p => p.scale.mode.tonic.name)).toEqual(["G", "A", "B", "C", "D", "E", "F#", "G", "A"]);
  expect(phrases[7].positions[0].pitch.midi - phrases[0].positions[0].pitch.midi).toBe(12);
  expect(phrases[3].anchor.hand).toBe(2);
  expect(phrases[12].scale.mode.tonic.name).toBe("E");
  expect(blocked?.scale.mode.tonic.name).toBe("F#");
  for (const [i, phrase] of phrases.entries()) {
    expect(phrase.anchor).toEqual(phrases[phrases.length - 1 - i].anchor);
    expect(phrase.steps).toEqual(i % 2 ? [...phrase.positions].reverse() : phrase.positions);
  }
  expect(nextBeat({ status: "playing", index: steps.length - 1, direction: 1 }, steps.length, "loop", loopStart).index)
    .toBe(phrases[1].offset);
});

it("uses lower degrees toward the head and the fifth rotation before the pentatonic octave", () => {
  const down = cycle(major, { ...mediant, direction: "head" });
  expect(down.phrases.slice(0, 4).map(p => p.scale.mode.tonic.name)).toEqual(["G", "F#", "E", "D"]);
  expect(down.phrases[1].anchor.hand).toBeLessThan(down.phrases[0].anchor.hand);
  const pentatonic = cycle(buildScale("G", "major pentatonic"), { ...mediant, direction: "bridge" });
  expect(pentatonic.phrases.slice(0, 6).map(p => p.scale.mode.tonic.name)).toEqual(["G", "A", "B", "D", "E", "G"]);
  expect(pentatonic.phrases[5].positions[0].pitch.midi - pentatonic.phrases[0].positions[0].pitch.midi).toBe(12);
});

it("keeps string limits in complete mode and turns before the first unavailable degree", () => {
  const result = cycle(major, { ...mediant, excludedStrings: [3], complete: true },
    { ...settings, pattern: "thirds" }, { ...bass, fretCount: 12 });
  expect(result.phrases.map(p => p.scale.mode.tonic.name)).toEqual(["G", "A", "B", "C", "D", "C", "B", "A", "G"]);
  expect(result.blocked?.scale.mode.tonic.name).toBe("E");
  expect(result.steps.every(s => s.stringIndex !== 3)).toBe(true);
  for (const phrase of result.phrases) expect(phrase.steps).toEqual(phraseSteps(phrase.positions, [], "thirds"));
  const blocked = cycle(major, { ...mediant, excludedStrings: [0] }, settings, { ...bass, fretCount: 12 });
  expect(blocked.steps).toEqual([]);
  expect(blocked.blocked?.scale.mode.tonic.name).toBe("A");
});

it("distinguishes scale harmonization from rotations and respects inversions, filters and the closing octave", () => {
  const defaults = arpeggioDefaults({
    root: "C", quality: "maj7", source: "scale", size: 4, scaleDegree: 1,
    hiddenDegrees: [], inversion: 0, markersOnly: false,
  });
  function build(arp = defaults) {
    const chord = resolveHarmony(major, arp);
    const options = exerciseOptions({ ...settings, arpeggioExercise: arp.source === "scale" ? "diatonic" : "rotations" },
      major, arp, undefined, false, bass);
    return arpeggioExercise(bass, major, chord, arp, arpeggioPaths(bass, chord, arp), options).phrases;
  }
  expect(build().slice(0, 8).map(p => p.chord?.symbol)).toEqual(["Gmaj7", "Am7", "Bm7", "Cmaj7", "D7", "Em7", "F#m7b5", "Gmaj7"]);
  const triads = build({ ...defaults, size: 3, inversion: 1 });
  expect(triads.slice(0, 4).map(p => p.chord?.symbol)).toEqual(["G", "Am", "Bm", "C"]);
  expect(triads.every(p => p.steps[0].degree === 3)).toBe(true);
  const rotations = build({ ...defaults, source: "direct" });
  expect(rotations.slice(0, 5).map(p => p.steps.map(s => s.degree))).toEqual([
    [1, 3, 5, 7], [3, 5, 7, 1], [5, 7, 1, 3], [7, 1, 3, 5], [1, 3, 5, 7],
  ]);
  const filtered = build({ ...defaults, source: "direct", closeOctave: true, hiddenDegrees: [5], descending: true });
  expect(filtered.length).toBeGreaterThan(1);
  expect(filtered.every(p => p.chord?.symbol === "Cmaj7" && !p.steps.some(s => s.degree === 5) &&
    p.steps[0].pitch.midi - p.steps[p.steps.length - 1].pitch.midi === 12)).toBe(true);
});

function lockedLine(size: 3 | 4, adaptiveInversion = true) {
  const arp = arpeggioDefaults({
    root: "G", quality: "M", source: "scale", size, scaleDegree: 1,
    inversion: 0, hiddenDegrees: [], markersOnly: false,
  });
  const chord = resolveHarmony(major, arp);
  const options = exerciseOptions({
    ...settings, arpeggioExercise: "diatonic", arpeggioHand: 2, adaptiveInversion,
  }, major, arp, undefined, false, bass);
  return arpeggioExercise(bass, major, chord, arp, arpeggioPaths(bass, chord, arp), options);
}

it("keeps all seven G major triads in frets 2–5 and moves only for the final octave triad", () => {
  const { phrases, blocked } = lockedLine(3);
  expect(blocked).toBeUndefined();
  expect(phrases.map(p => p.chord?.symbol)).toEqual([
    "G", "Am", "Bm", "C", "D", "Em", "F#dim", "G", "F#dim", "Em", "D", "C", "Bm", "Am", "G",
  ]);
  expect(phrases.slice(0, 7).map(p => p.steps.map(s => s.finger))).toEqual([
    [2, 1, 4], [4, 2, 1], [1, 4, 3], [2, 1, 4], [4, 3, 1], [1, 4, 3], [3, 1, 4],
  ]);
  expect(phrases[7].steps.map(s => [s.stringIndex, s.fret, s.pitch.midi])).toEqual([
    [2, 5, 43], [3, 4, 47], [3, 7, 50],
  ]);
  expect(phrases[7].anchor.hand).toBe(4);
  for (const [i, phrase] of phrases.entries()) {
    expect(phrase.inversion).toBe(0);
    if (i !== 7) expect(phrase.steps.every(s => s.hand === 2 && !s.extension && !s.shift)).toBe(true);
    expect(phrase.positions).toEqual(phrases[14 - i].positions);
  }
});

it("adapts only Em7 when necessary and turns before it in strict mode", () => {
  const adaptive = lockedLine(4);
  expect(adaptive.phrases.slice(0, 7).map(p => p.inversion)).toEqual([0, 0, 0, 0, 0, 3, 0]);
  expect(adaptive.phrases[5].steps.map(s => s.pitch.midi)).toEqual([38, 40, 43, 47]);
  expect(adaptive.steps.every(s => s.hand === 2 && !s.shift)).toBe(true);
  expect(adaptive.blocked).toMatchObject({ octave: true, chord: { symbol: "Gmaj7" } });
  const strict = lockedLine(4, false);
  expect(strict.blocked?.chord?.symbol).toBe("Em7");
  expect(strict.phrases.map(p => p.chord?.symbol)).toEqual(["Gmaj7", "Am7", "Bm7", "Cmaj7", "D7", "Cmaj7", "Bm7", "Am7", "Gmaj7"]);
});

it("wraps modal pitches inside the locked region without hand shifts and honors excluded strings", () => {
  const exercise = cycle(major, mediant, { ...settings, scaleHand: 2 });
  expect(exercise.phrases).toHaveLength(15);
  expect(exercise.phrases[4].steps.map(s => s.pitch.midi)).toEqual([38, 40, 42, 43, 45, 47, 48, 38]);
  for (const phrase of exercise.phrases) {
    expect(phrase.positions.map(s => s.degree)).toEqual([1, 2, 3, 4, 5, 6, 7, 1]);
    expect(phrase.positions.every(s => s.hand === 2 && !s.shift && s.fret >= 2 && s.fret <= 5)).toBe(true);
  }
  const restricted = cycle(major, { ...mediant, extension: "head", complete: true, excludedStrings: [3] },
    { ...settings, scaleHand: 5, scaleOrder: "alternate" });
  expect(restricted.steps.some(s => s.extension === "head")).toBe(true);
  expect(restricted.steps.every(s => !s.shift && s.hand === 5 && s.stringIndex !== 3 && s.fret >= 4 && s.fret <= 8)).toBe(true);
});
