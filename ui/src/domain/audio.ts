import type { InstrumentConfiguration, Pitch } from "./models";

export const sounds = ["finger", "pick", "guitar", "piano"] as const;
export type Sound = typeof sounds[number];
export const registers = [0, 1, 2] as const;
export const maxHighlightOffsetMs = 300;

export interface AudioSettings {
  sound: Sound | "auto";
  register: typeof registers[number];
  volume: number;
  highlightOffsetMs: number;
  muted: boolean;
  preview: boolean;
  arrows: boolean;
}

export const audioDefaults: AudioSettings = {
  sound: "auto", register: 2, volume: 35, highlightOffsetMs: 0, muted: false, preview: true, arrows: true,
};

export function instrumentSound(choice: AudioSettings["sound"], kind: InstrumentConfiguration["kind"]): Sound {
  if (choice !== "auto") return choice;
  return kind === "bass" ? "finger" : kind === "guitar" ? "guitar" : "piano";
}

// FreePats SFZ regions: inclusive upper key and recorded MIDI key. Continue
// transposing the edge recordings outside the map, never the requested note.
const ranges = {
  guitar: [[38, 36], [42, 41], [46, 45], [49, 48], [53, 52], [56, 55], [61, 59],
    [65, 64], [69, 67], [72, 71], [76, 74], [82, 80], [86, 85]],
  piano: [[26, 24], [32, 30], [36, 35], [40, 39], [44, 42], [48, 47], [52, 51], [55, 54],
    [58, 57], [61, 60], [64, 63], [67, 66], [70, 69], [73, 72], [76, 75], [79, 78],
    [82, 81], [85, 84], [88, 87], [91, 90], [94, 93], [97, 96], [100, 99], [103, 102],
    [105, 105], [108, 107]],
};

export function sampleRoot(sound: Sound, midi: number) {
  if (sound === "finger" || sound === "pick") return Math.max(28, Math.min(midi, sound === "finger" ? 39 : 40));
  const map = ranges[sound];
  return (map.find(([high]) => midi <= high) ?? map[map.length - 1])[1];
}

export interface NoteEvent {
  midi: number;
  offset: number;
  duration: number;
  gain: number;
}

export function chordEvents(pitches: readonly Pitch[], register: AudioSettings["register"], strum: boolean): NoteEvent[] {
  return pitches.map(({ midi }, index) => ({
    midi: midi + register * 12, offset: strum ? index * 0.045 : 0, duration: 2.4, gain: 1 / pitches.length,
  }));
}
