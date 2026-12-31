import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "../domain/instruments";
import { INSTRUMENTS_STORAGE_KEY } from "../domain/persistence";
import { pitchAtOpenString } from "../domain/pitch";

const key = "fretboard-master.app.v1";
const bass = createCustomInstrument("Basse d’été", ["Eb1", "A1", "D2", "G2"], 21, "black", "bass");
const legacy = {
  instrumentId: bass.id, selectedInstrument: bass, customInstruments: [bass],
  appearance: "beige", theme: "dark", language: "fr", showNotes: false,
  selectedPosition: { stringIndex: 1, fret: 3, pitch: pitchAtOpenString(33, 3) },
};

beforeEach(() => {
  vi.stubGlobal("isTauri", true);
  vi.resetModules();
});

afterEach(() => {
  clearMocks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

it("imports a pre-level profile once, preserves the original and uses only SQLite after restart", async () => {
  const original = JSON.stringify({ version: 0, state: legacy });
  localStorage.setItem(key, original);
  let stored: unknown;
  const writes: number[] = [];
  mockIPC((command, args) => {
    if (command === "load_profile") return stored ?? null;
    if (command !== "save_profile" || !args || !("revision" in args) || !("state" in args)) {
      throw new Error("Unexpected profile request");
    }
    expect(args.revision).toBe(writes.length);
    writes.push(writes.length);
    stored = [writes.length, JSON.parse(JSON.stringify(args.state))];
    return writes.length;
  });
  const { useAppStore, initializeProfile } = await import("./appStore");
  const { desktopStorage } = await import("./desktopStorage");
  expect(useAppStore.persist.hasHydrated()).toBe(false);
  await initializeProfile(vi.fn());
  expect(stored).toEqual([1, expect.objectContaining({ ...legacy, playerLevel: "advanced", diagrams: [] })]);
  useAppStore.getState().setLanguage("it");
  useAppStore.getState().setLeftHanded(true);
  useAppStore.getState().setAudio({ sound: "pick", volume: 61, register: 1 });
  await desktopStorage?.flush();
  expect(localStorage.getItem(key)).toBe(original);
  expect(writes).toEqual([0, 1, 2, 3]);
  vi.resetModules();
  const restarted = await import("./appStore");
  const read = vi.spyOn(Storage.prototype, "getItem");
  await restarted.initializeProfile(vi.fn());
  expect(read).not.toHaveBeenCalled();
  expect(restarted.useAppStore.getState()).toMatchObject({ ...legacy, language: "it", leftHanded: true });
  expect(restarted.useAppStore.getState().audio).toMatchObject({ sound: "pick", volume: 61, register: 1 });
  expect(writes).toHaveLength(4);
});

it("keeps the selected tuning override separate from the saved instrument and restores M4/M5 diagrams", async () => {
  const { useAppStore, initializeProfile } = await import("./appStore");
  const { view: _view, arpeggio: _arpeggio, ...initial } = useAppStore.getInitialState();
  const scale = { ...initial.scale, fingering: { system: "bass", index: 1, showFingers: true } };
  const chord = {
    ...initial.chord, enabled: true, descending: true, quality: "maj7", voicing: "drop3", octaves: { 5: -1 },
    shape: { index: 0, showFingers: true },
  };
  const profile = {
    ...initial, ...legacy, leftHanded: true, playerLevel: "advanced", degreeDisplay: "notes",
    selectedInstrument: { ...bass, strings: INSTRUMENT_PRESETS[5].strings },
    scale, chord, levelViews: { beginner: { scale: initial.scale, chord: initial.chord } },
    diagrams: [{
      name: "Essai", instrumentId: bass.id, tuningPresetId: "bass-4-drop-d",
      appearance: "black", showNotes: true, position: { stringIndex: 1, fret: 3 }, scale, chord,
    }],
  };
  const raw = JSON.stringify({ version: 0, state: profile });
  localStorage.setItem(key, raw);
  const save = vi.fn().mockReturnValue(1);
  mockIPC((command, args) => command === "load_profile" ? null : save(JSON.parse(JSON.stringify(args))));
  await initializeProfile(vi.fn());
  expect(save).toHaveBeenCalledOnce();
  const { enabled, descending, ...grip } = chord;
  const migrated = {
    view: "chords", chord: grip, scale,
    arpeggio: expect.objectContaining({ quality: "maj7", descending: true, closeOctave: false }),
  };
  expect(save.mock.calls[0][0]).toMatchObject({
    revision: 0,
    state: {
      ...migrated, selectedInstrument: profile.selectedInstrument, customInstruments: [bass],
      diagrams: [{ ...profile.diagrams[0], ...migrated }],
    },
  });
  expect(useAppStore.getState().arpeggio).not.toHaveProperty("voicing");
  expect(useAppStore.getState().arpeggio).not.toHaveProperty("shape");
  expect(localStorage.getItem(key)).toBe(raw);
});

it("keeps audio preferences from before highlight calibration and starts at zero offset", async () => {
  const { useAppStore, initializeProfile } = await import("./appStore");
  const audio = { sound: "piano", register: 1, volume: 42, muted: false, preview: true, arrows: false };
  mockIPC(command => {
    if (command === "load_profile") return [1, { ...legacy, audio }];
    throw new Error("Unexpected write during hydration");
  });
  await initializeProfile(vi.fn());
  expect(useAppStore.getState().audio).toEqual({ ...audio, highlightOffsetMs: 0 });
});

it("hydrates a rootless thirteenth from SQLite without changing the arpeggio catalog", async () => {
  const { useAppStore, initializeProfile } = await import("./appStore");
  const initial = useAppStore.getInitialState();
  const chord = { ...initial.chord, quality: "13", voicing: "rootless", inversion: 1, shape: { index: 0, showFingers: true } };
  const profile = JSON.parse(JSON.stringify({
    ...initial, view: "chords", playerLevel: "intermediate", selectedInstrument: INSTRUMENT_PRESETS[2],
    instrumentId: INSTRUMENT_PRESETS[2].id, chord,
  }));
  mockIPC(command => {
    if (command === "load_profile") return [1, profile];
    throw new Error("Unexpected write during hydration");
  });
  await initializeProfile(vi.fn());
  expect(useAppStore.getState().chord).toEqual(chord);
  expect(useAppStore.getState().arpeggio).toEqual(initial.arpeggio);
});

it("starts a new profile in Beginner without writing to WebView storage", async () => {
  const { initializeProfile } = await import("./appStore");
  const save = vi.fn().mockReturnValue(1);
  mockIPC((command, args) => command === "load_profile" ? null : save(args));
  await initializeProfile(vi.fn());
  expect(save).toHaveBeenCalledWith(expect.objectContaining({
    revision: 0, state: expect.objectContaining({ playerLevel: "beginner", customInstruments: [], diagrams: [] }),
  }));
  expect(localStorage.getItem(key)).toBeNull();
});

it("preserves a standalone instrument library when no application profile exists", async () => {
  const { initializeProfile } = await import("./appStore");
  const original = JSON.stringify([bass]);
  localStorage.setItem(INSTRUMENTS_STORAGE_KEY, original);
  const save = vi.fn().mockReturnValue(1);
  mockIPC((command, args) => command === "load_profile" ? null : save(args));
  await initializeProfile(vi.fn());
  expect(save).toHaveBeenCalledWith(expect.objectContaining({
    state: expect.objectContaining({ customInstruments: [bass] }),
  }));
  expect(localStorage.getItem(INSTRUMENTS_STORAGE_KEY)).toBe(original);
});

it.each([
  "{bad", '{"version":1,"state":{}}',
  JSON.stringify({ state: { ...legacy, diagrams: [null] } }),
  JSON.stringify({ state: { ...legacy, backgroundColor: "#XYZ123" } }),
  JSON.stringify({ state: { ...legacy, audio: { sound: "finger", register: 2, volume: 101, muted: false, preview: true, arrows: true } } }),
  JSON.stringify({ state: { ...legacy, audio: { sound: "pick", register: 1, volume: 50, muted: false, preview: true, arrows: true, highlightOffsetMs: -301 } } }),
  JSON.stringify({ state: { ...legacy, practice: { bpm: 0, mode: "loop" } } }),
  JSON.stringify({ state: { ...legacy, practice: { bpm: 90, mode: "loop", defaultBpm: 241 } } }),
  JSON.stringify({ state: { ...legacy, practice: { bpm: 90, mode: "loop", meter: "0/8" } } }),
  JSON.stringify({ state: { ...legacy, practice: { bpm: 60, mode: "loop", pattern: "groups", groupSize: 1 } } }),
  JSON.stringify({ state: { ...legacy, practice: { bpm: 60, mode: "loop", arpeggioHand: -1 } } }),
  JSON.stringify({ state: { ...legacy, scale: {} } }),
  JSON.stringify({ state: { ...legacy, scale: {
    parent: "G", familyId: "major", modeIndex: 1, hiddenDegrees: [],
    fingering: { system: "position", index: 0, showFingers: true, path: { direction: "bridge", extension: "sideways" } },
  } } }),
  JSON.stringify({ state: { ...legacy, view: "arpeggios", arpeggio: { direction: "sideways" } } }),
])(
  "does not write defaults over an unreadable or unsupported legacy profile (%#)",
  async raw => {
    const { initializeProfile } = await import("./appStore");
    localStorage.setItem(key, raw);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const request = vi.fn().mockReturnValue(null);
    mockIPC(request);
    await expect(initializeProfile(vi.fn())).rejects.toThrow(/load/);
    expect(request).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(key)).toBe(raw);
  },
);

it("never imports stale WebView data when SQLite cannot be opened", async () => {
  const { initializeProfile } = await import("./appStore");
  vi.spyOn(console, "error").mockImplementation(() => {});
  localStorage.setItem(key, JSON.stringify({ state: legacy }));
  const read = vi.spyOn(Storage.prototype, "getItem");
  mockIPC(() => { throw new Error("Could not open database"); });
  await expect(initializeProfile(vi.fn())).rejects.toThrow(/load/);
  expect(read).not.toHaveBeenCalled();
});

it("leaves the source available for a retry if the first transaction fails", async () => {
  const { initializeProfile } = await import("./appStore");
  const raw = JSON.stringify({ version: 0, state: legacy });
  localStorage.setItem(key, raw);
  mockIPC(command => {
    if (command === "load_profile") return null;
    throw new Error("Disk full");
  });
  await expect(initializeProfile(vi.fn())).rejects.toThrow("Disk full");
  expect(localStorage.getItem(key)).toBe(raw);
});

it("serializes pending changes and stops writes after a failed transaction", async () => {
  const { initializeProfile, useAppStore } = await import("./appStore");
  const { desktopStorage } = await import("./desktopStorage");
  const failed = vi.fn();
  const save = vi.fn().mockResolvedValueOnce(1).mockRejectedValueOnce(new Error("Disk full"));
  mockIPC(command => command === "load_profile" ? null : save());
  await initializeProfile(failed);
  useAppStore.getState().setLanguage("es");
  useAppStore.getState().setTheme("dark");
  await expect(desktopStorage?.flush()).rejects.toThrow("Disk full");
  expect(failed).toHaveBeenCalledOnce();
  expect(save).toHaveBeenCalledTimes(2);
});
