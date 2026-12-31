import { afterEach, expect, it, vi } from "vitest";
import { AudioEngine, schedulePractice } from "./audioEngine";
import { sampleRoot } from "./domain/audio";
import { midiToPitch } from "./domain/pitch";
import { practiceTimeline, rhythmGrid, type Cursor } from "./domain/practice";

const start: Cursor = { index: 0, direction: 1, status: "playing" };
const steps = [31, 33, 31].map((midi, i) => ({
  pitch: midiToPitch(midi), stringIndex: 0, fret: midi - 28, finger: 1 as const, degree: i === 1 ? 2 : 1, hand: 3,
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("uses the FreePats key splits and transposes the same bank's edge samples", () => {
  expect(sampleRoot("finger", 23)).toBe(28);
  expect(sampleRoot("finger", 43)).toBe(39);
  expect(sampleRoot("pick", 43)).toBe(40);
  expect(sampleRoot("guitar", 42)).toBe(41);
  expect(sampleRoot("guitar", 43)).toBe(45);
  expect(sampleRoot("piano", 110)).toBe(107);
});

it.each([
  ["beat", 1, 1], ["half", 0.5, 0.75], ["quarter", 1, 1.5],
  ["eighth", 2, 3], ["triplet", 3, 4.5], ["sixteenth", 4, 6],
] as const)("uses literal %s values against quarter and dotted-quarter clicks", (noteValue, simple, compound) => {
  const settings = { bpm: 100, mode: "once", noteValue } as const;
  expect(60 / rhythmGrid({ ...settings, meter: "4/4" }).duration).toBeCloseTo(100 * simple);
  expect(60 / rhythmGrid({ ...settings, meter: "6/8" }).duration).toBeCloseTo(100 * compound);
});

it("counts in two bars of 6/8, then plays three eighth notes per click and ends without a stray click", () => {
  vi.useFakeTimers();
  let now = 0;
  const play = vi.fn();
  const click = vi.fn();
  const show = vi.fn();
  const onPulse = vi.fn();
  schedulePractice({ now: () => now, play, click }, [...steps, ...steps], start, {
    bpm: 120, meter: "6/8", noteValue: "eighth", mode: "once", countIn: 2, metronome: true, clickVolume: 42,
  }, 0, show, vi.fn(), { onPulse });
  for (let ms = 0; ms < 3300; ms += 10) {
    now = ms / 1000;
    vi.advanceTimersByTime(10);
    if (ms < 1990) expect(show).not.toHaveBeenCalled();
  }
  expect(click.mock.calls.map(([, accent, volume]) => [accent, volume])).toEqual([
    [true, 42], [false, 42], [true, 42], [false, 42], [true, 42], [false, 42],
  ]);
  expect(onPulse.mock.calls.map(([p]) => p.remaining)).toEqual([4, 3, 2, 1, 0, 0]);
  expect(play).toHaveBeenCalledTimes(6);
  for (let i = 0; i < 6; i++) {
    expect(click.mock.calls[i][0]).toBeCloseTo(0.015 + i * 0.5);
    expect(play.mock.calls[i][1]).toBeCloseTo(2.015 + i / 6);
  }
  expect(show.mock.lastCall?.[0].status).toBe("finished");
  expect(vi.getTimerCount()).toBe(0);
});

it("keeps the meter through short loops and long notes, including standalone clicks", () => {
  const settings = { bpm: 60, meter: "3/4", mode: "loop", noteValue: "half", metronome: true } as const;
  const run = practiceTimeline(settings, start, 2, 0);
  const events = Array.from({ length: 7 }, () => run.next().value);
  expect(events.map(e => e && e.pulse?.beat)).toEqual([1, 2, 3, 1, 2, 3, 1]);
  expect(events.map(e => e && e.cursor?.index)).toEqual([0, undefined, 1, undefined, 0, undefined, 1]);
  const solo = practiceTimeline({ ...settings, metronome: false, countIn: 2, meter: "9/8" }, null, 0, 0);
  for (let i = 0; i < 10; i++) {
    expect(solo.next().value).toEqual({ at: i, pulse: { beat: i % 3 + 1, remaining: 0 } });
  }
});

it("keeps triplets aligned to the bar across thousands of measures", () => {
  const run = practiceTimeline({ bpm: 137, meter: "7/4", mode: "bounce", noteValue: "triplet", metronome: true },
    start, 3, 0);
  for (let i = 0; i < 42000; i++) run.next();
  expect(run.next().value).toMatchObject({
    at: expect.closeTo(14000 * 60 / 137, 8), pulse: { beat: 1 }, cursor: { index: 0 },
  });

});

it("preserves the next click across a tempo change on an offbeat", () => {
  const settings = { bpm: 60, meter: "4/4", noteValue: "eighth", metronome: true, mode: "loop" } as const;
  const run = practiceTimeline(settings, start, steps.length, 0);
  run.next();
  const offbeat = run.next().value;
  if (!offbeat || !offbeat.cursor) throw new Error("Expected an eighth note");
  const faster = practiceTimeline({ ...settings, bpm: 120 }, offbeat.cursor, steps.length, 0, true);
  expect(faster.next().value).toMatchObject({ at: 0.25, pulse: { beat: 2 }, cursor: { index: 2 } });
});

it("queues repeated pitches by occurrence, advancing the visual cursor only on the audio clock", () => {
  vi.useFakeTimers();
  let now = 0;
  const play = vi.fn();
  const show = vi.fn();
  const fail = vi.fn();
  const stop = schedulePractice({ now: () => now, play, click: vi.fn() }, steps, start, { bpm: 120, mode: "loop" }, 1, show, fail);
  const tick = (time: number) => { now = time; vi.advanceTimersByTime(20); };
  tick(0.42);
  expect(play).toHaveBeenCalledTimes(2);
  expect(show.mock.lastCall?.[0].index).toBe(0);
  tick(0.52);
  tick(1.02);
  tick(1.45);
  expect(show.mock.calls.map(([c]) => c.index)).toEqual([0, 1, 2]);
  expect(play.mock.calls.map(([note]) => note.midi)).toEqual([31, 33, 31, 33]);
  expect(play.mock.calls[3][1] - play.mock.calls[0][1]).toBeCloseTo(1.5);
  stop();
  tick(2.2);
  expect(play).toHaveBeenCalledTimes(4);
  expect(fail).not.toHaveBeenCalled();
});

it("skips stale beats after a delayed callback and holds the last note in Once", () => {
  vi.useFakeTimers();
  let now = 0;
  const show = vi.fn();
  const play = vi.fn();
  schedulePractice({ now: () => now, play, click: vi.fn() }, steps, start, { bpm: 60, mode: "once" }, 0, show, vi.fn());
  now = 2.2;
  vi.advanceTimersByTime(20);
  expect(play).toHaveBeenCalledTimes(2);
  expect(show.mock.lastCall?.[0]).toMatchObject({ index: 2, status: "playing" });
  now = 3.1;
  vi.advanceTimersByTime(20);
  expect(show.mock.lastCall?.[0]).toMatchObject({ index: 2, status: "finished" });
  expect(vi.getTimerCount()).toBe(0);
});

it.each([-300, -200, 0, 200, 300])("aligns visual occurrences at %i ms without moving beats or cutting off Once", highlightOffsetMs => {
  vi.useFakeTimers();
  let now = 0;
  const attacks: number[] = [];
  const visuals: { index: number; at: number; status: string }[] = [];
  const fail = vi.fn();
  schedulePractice({ now: () => now, play: (_, time) => attacks.push(time), click: vi.fn() },
    steps, start, { bpm: 240, mode: "once" }, 0,
    c => visuals.push({ index: c.index, at: now, status: c.status }), fail, { highlightOffsetMs });
  for (let ms = 0; ms < 1200; ms++) {
    now = ms / 1000;
    vi.advanceTimersByTime(1);
  }
  expect(fail).not.toHaveBeenCalled();
  expect(attacks).toHaveLength(3);
  expect(visuals.map(v => v.index)).toEqual([0, 1, 2, 2]);
  for (const [i, time] of attacks.entries()) {
    expect(time - attacks[0]).toBeCloseTo(i * 0.25);
    expect(Math.abs((visuals[i].at - time) * 1000 - highlightOffsetMs)).toBeLessThanOrEqual(17);
  }
  expect(visuals[3].status).toBe("finished");
  expect(visuals[3].at).toBeGreaterThanOrEqual(attacks[2] + 0.25);
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels pending frames when stopped before a delayed highlight", () => {
  vi.useFakeTimers();
  let now = 0;
  const show = vi.fn();
  const stop = schedulePractice({ now: () => now, play: vi.fn(), click: vi.fn() }, steps, start, { bpm: 240, mode: "loop" },
    0, show, vi.fn(), { highlightOffsetMs: 200 });
  now = 0.15;
  vi.advanceTimersByTime(150);
  stop();
  now = 1;
  vi.advanceTimersByTime(850);
  expect(show).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});

it("keeps practice and standalone clicks independent of live instrument gain", async () => {
  // Follow the gain chain from each source to the output at the end of its attack.
  class Node {
    context = { currentTime: 0 };
    destination?: Node;
    gain = {
      value: 1,
      setValueAtTime: vi.fn(),
      setTargetAtTime: (value: number) => { this.gain.value = value; },
      linearRampToValueAtTime: (value: number, time: number) => {
        if (time < 0.01) this.gain.value = value;
      },
      exponentialRampToValueAtTime: vi.fn(),
    };
    playbackRate = { value: 1 };
    frequency = { value: 0 };
    connect(destination: Node) { return this.destination = destination; }
    start() {}
    stop() {}
    peak(): number { return this.gain.value * (this.destination?.peak() ?? 1); }
  }
  const clicks: Node[] = [];
  const note = new Node();
  vi.stubGlobal("AudioContext", class {
    destination = new Node();
    createGain() { return new Node(); }
    createBufferSource() { return note; }
    createOscillator() { const click = new Node(); clicks.push(click); return click; }
    resume() { return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({ duration: 1 }); }
  });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }));
  const engine = new AudioEngine();
  engine.setVolume(5);
  await new Promise<void>((resolve, reject) => engine.start("pick", [31], output => {
    output.play({ midi: 31, offset: 0, duration: 1, gain: 1 }, 0);
    output.click(0, false, 100);
    output.click(0, true, 100);
    resolve();
  }, reject));
  const normal = clicks[0].peak();
  expect(normal).toBeGreaterThan(note.peak());
  expect(clicks[1].peak()).toBeGreaterThan(normal);
  await new Promise<void>((resolve, reject) => engine.start("pick", [], output => {
    output.click(0, false, 50);
    resolve();
  }, reject));
  engine.setVolume(0);
  expect(note.peak()).toBe(0);
  expect(clicks[0].peak()).toBe(normal);
  expect(clicks[2].peak()).toBeCloseTo(normal / 2);
  engine.setVolume(100);
  expect(note.peak()).toBeGreaterThan(0);
  expect(note.peak() + clicks[1].peak()).toBeLessThan(1);
  engine.stop();
  expect(clicks.every(click => click.peak() === 0)).toBe(true);
});

it("does not start a cancelled decode, reuses pending samples and allows retry after an error", async () => {
  const decodeAudioData = vi.fn().mockResolvedValue({ duration: 1 });
  vi.stubGlobal("AudioContext", class {
    createGain() { return { gain: {}, connect: vi.fn() }; }
    resume() { return Promise.resolve(); }
    decodeAudioData = decodeAudioData;
  });
  const fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 })
    .mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  vi.stubGlobal("fetch", fetch);
  const engine = new AudioEngine();
  const fail = vi.fn();
  const stale = vi.fn();
  const ready = vi.fn();
  engine.start("finger", [31], stale, fail);
  await vi.waitFor(() => expect(fail).toHaveBeenCalledOnce());
  const cancel = engine.start("finger", [31], stale, fail);
  engine.start("finger", [31, 31], ready, fail);
  cancel();
  await vi.waitFor(() => expect(ready).toHaveBeenCalledOnce());
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(decodeAudioData).toHaveBeenCalledOnce();
  expect(stale).not.toHaveBeenCalled();
});
