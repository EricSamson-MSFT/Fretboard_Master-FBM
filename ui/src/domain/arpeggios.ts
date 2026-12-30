import type { ChordDefinition, HarmonyPreferences } from "./chords";
import { handPaths, type Direction, type PathOptions } from "./handPaths";
import type { InstrumentConfiguration } from "./models";

export interface ArpeggioPreferences extends HarmonyPreferences, PathOptions {
  descending: boolean;
  closeOctave: boolean;
  showFingers: boolean;
  excludedStrings: number[];
}

export function recommendedDirection(quality: HarmonyPreferences["quality"]): Direction {
  return quality === "m" ? "bridge" : "mediant";
}

export function arpeggioDefaults(harmony: HarmonyPreferences, descending = false): ArpeggioPreferences {
  const { source, root, quality, scaleDegree, size, inversion, hiddenDegrees, markersOnly } = harmony;
  return {
    source, root, quality, scaleDegree, size, inversion, hiddenDegrees, markersOnly, descending,
    direction: recommendedDirection(quality),
    extension: "auto", closeOctave: false, showFingers: false, excludedStrings: [],
  };
}

export function buildArpeggio(chord: ChordDefinition, settings: ArpeggioPreferences) {
  const { inversion, hiddenDegrees, closeOctave } = settings;
  const first = chord.degrees[inversion];
  if (!first || hiddenDegrees.includes(first.number)) throw new RangeError("The starting tone must be visible.");
  const rotated = [...chord.degrees.slice(inversion), ...chord.degrees.slice(0, inversion)];
  const tones = rotated.filter(tone => !hiddenDegrees.includes(tone.number));
  if (closeOctave) tones.push(first);
  return tones;
}

export function arpeggioPaths(instrument: InstrumentConfiguration, chord: ChordDefinition, settings: ArpeggioPreferences) {
  const tones = buildArpeggio(chord, settings);
  const routes = handPaths(instrument, tones, settings, { excludedStrings: settings.excludedStrings, allowNutRegion: true });
  return settings.descending ? { ...routes, steps: [...routes.steps].reverse() } : routes;
}
