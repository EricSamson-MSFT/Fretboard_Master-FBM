import { Note } from "tonal";
import {
  buildChord, chordIntervals, directQualities, resolveHarmony, sevenths, triads,
  type ChordDefinition, type ChordPreferences, type ChordQuality, type HarmonyPreferences, type VoicingType,
} from "./chords";
import { arpeggioDefaults, recommendedDirection, type ArpeggioPreferences } from "./arpeggios";
import { buildScale, scaleFamilies, tonalities, type FamilyId, type ScalePreferences } from "./scales";

export const playerLevels = ["beginner", "intermediate", "advanced"] as const;
export type PlayerLevel = typeof playerLevels[number];

export function isPlayerLevel(value: unknown): value is PlayerLevel {
  return playerLevels.some(level => level === value);
}

export const musicalViews = ["scales", "arpeggios", "chords"] as const;
export type MusicalView = typeof musicalViews[number];

export interface MusicSettings {
  scale: ScalePreferences;
  chord: ChordPreferences;
  arpeggio: ArpeggioPreferences;
}

// v0.5.1 and earlier stored the view and arpeggio direction inside the chord.
export function upgradeMusic<T extends Omit<MusicSettings, "arpeggio"> & { arpeggio?: ArpeggioPreferences }>(settings: T) {
  const old = settings.chord;
  const descending = "descending" in old && old.descending === true;
  const chord = { ...old };
  if ("enabled" in chord) delete chord.enabled;
  if ("descending" in chord) delete chord.descending;
  return {
    ...settings, chord,
    arpeggio: settings.arpeggio ?? arpeggioDefaults(chord, descending),
  };
}

export function savedView(view: MusicalView | undefined, chord: ChordPreferences): MusicalView {
  return view ?? ("enabled" in chord && chord.enabled === true ? "chords" : "scales");
}

const basics: FamilyId[] = ["major", "major pentatonic", "minor pentatonic"];
const intermediateFamilies: FamilyId[] = [...basics, "major blues", "minor blues"];
const commonSevenths: ChordQuality[] = ["maj7", "7", "m7", "m7b5", "7#5"];

export const levelOptions = {
  beginner: {
    families: scaleFamilies.filter(family => basics.includes(family.id)),
    triads: triads.filter(id => id === "M" || id === "m"),
    sevenths: [],
  },
  intermediate: {
    families: scaleFamilies.filter(family => intermediateFamilies.includes(family.id)),
    triads,
    sevenths: sevenths.filter(id => commonSevenths.includes(id)),
  },
  advanced: { families: scaleFamilies, triads, sevenths },
};

export function voicingsFor(level: PlayerLevel, size: number): VoicingType[] {
  if (level !== "beginner" && size > 4) return ["rooted", "rootless", "full"];
  const choices: VoicingType[] = ["close"];
  if (level !== "beginner") choices.push("drop2");
  if (level === "advanced" && size === 4) choices.push("drop3", "drop24");
  return choices;
}

function spacingOptions(level: PlayerLevel, chord: ChordPreferences) {
  const size = chord.source === "scale" ? chord.size : chordIntervals(chord.quality).length;
  return voicingsFor(level, size);
}

function shiftsAllowed(level: PlayerLevel, chord: ChordPreferences) {
  return level === "advanced" || !Object.values(chord.octaves ?? {}).some(Boolean);
}

export function fitVoicing(level: PlayerLevel, chord: ChordPreferences): ChordPreferences {
  const options = spacingOptions(level, chord);
  const allowed = options.includes(chord.voicing ?? "close");
  if (allowed && shiftsAllowed(level, chord)) return chord;
  return {
    ...chord, voicing: allowed ? chord.voicing : options[0], octaves: undefined,
    shape: chord.shape && { showFingers: chord.shape.showFingers },
  };
}

export function modeAllowed(level: PlayerLevel, family: FamilyId, index: number) {
  // Natural minor is the sixth relative mode of major, not a new parent key.
  return level !== "beginner" || index === 0 || (family === "major" && index === 5);
}

function scaleAllowed(level: PlayerLevel, scale: ScalePreferences) {
  return levelOptions[level].families.some(family => family.id === scale.familyId)
    && modeAllowed(level, scale.familyId, scale.modeIndex)
    && (level !== "beginner" || (!scale.markersOnly && scale.hiddenDegrees.length === 0 &&
      (!scale.fingering || (scale.fingering.system === "position" && !scale.fingering.path))));
}

function qualityAllowed(level: PlayerLevel, quality: ChordQuality) {
  const options = levelOptions[level];
  return [...options.triads, ...options.sevenths].some(id => id === quality) ||
    (level !== "beginner" && directQualities.some(id => id === quality));
}

function chordAllowed(level: PlayerLevel, { scale, chord }: MusicSettings) {
  if (chord.source === "scale") return level !== "beginner" && scaleAllowed(level, scale);
  return qualityAllowed(level, chord.quality)
    && (level !== "beginner" || (
      chord.inversion === 0 && !chord.markersOnly && chord.hiddenDegrees.length === 0
    ));
}

function arpeggioAllowed(level: PlayerLevel, { scale, arpeggio }: MusicSettings) {
  if (arpeggio.source === "scale") return level !== "beginner" && scaleAllowed(level, scale);
  if (level !== "beginner") return true;
  return qualityAllowed(level, arpeggio.quality) && arpeggio.inversion === 0 && !arpeggio.markersOnly &&
    !arpeggio.hiddenDegrees.length && arpeggio.direction === recommendedDirection(arpeggio.quality) &&
    arpeggio.extension === "auto" && !arpeggio.excludedStrings.length;
}

export function requiredUpgrade(level: PlayerLevel, settings: MusicSettings & { view: MusicalView }): PlayerLevel | null {
  const { scale, chord, view } = settings;
  const minimum = playerLevels.find(candidate => {
    if (view === "arpeggios") return arpeggioAllowed(candidate, settings);
    if (view === "chords") return chordAllowed(candidate, settings) &&
      spacingOptions(candidate, chord).includes(chord.voicing ?? "close") && shiftsAllowed(candidate, chord);
    return !scale.enabled || scaleAllowed(candidate, scale);
  });
  if (!minimum) throw new RangeError("Unsupported diagram settings");
  return playerLevels.indexOf(level) < playerLevels.indexOf(minimum) ? minimum : null;
}

function triadForLevel(level: PlayerLevel, chord: ChordDefinition): ChordQuality {
  const fifth = chord.degrees[2].interval.chromaticDistance;
  if (level !== "beginner" && fifth === 6) return "dim";
  if (level !== "beginner" && fifth === 8) return "aug";
  return chord.degrees[1].interval.chromaticDistance === 3 ? "m" : "M";
}

function simplifyHarmony(level: PlayerLevel, scale: ScalePreferences, chord: HarmonyPreferences): HarmonyPreferences {
  const original = resolveHarmony(buildScale(scale.parent, scale.familyId, scale.modeIndex), chord);
  // A scale-derived root can have a spelling (e.g. E#) unavailable in the direct picker.
  const root = tonalities.find(note => note === original.root.name)
    ?? tonalities.find(note => Note.chroma(note) === original.root.chroma);
  if (!root) throw new RangeError(`Unsupported root: ${original.root.name}`);
  return {
    source: "direct", root, quality: triadForLevel(level, original), inversion: 0,
    hiddenDegrees: [], markersOnly: false, scaleDegree: chord.scaleDegree, size: chord.size,
  };
}

function chordForLevel(level: PlayerLevel, settings: MusicSettings): ChordPreferences {
  const { chord, scale } = settings;
  if (!chordAllowed(level, settings)) {
    return {
      ...simplifyHarmony(level, scale, chord),
      voicing: "close", shape: chord.shape && { showFingers: chord.shape.showFingers },
    };
  }
  if (chord.source === "scale" && !qualityAllowed(level, chord.quality)) {
    return { ...chord, quality: triadForLevel(level, buildChord(chord.root, chord.quality)) };
  }
  return chord;
}

export function musicForLevel(level: PlayerLevel, settings: MusicSettings): MusicSettings {
  const { scale } = settings;
  const options = levelOptions[level];
  const familyId = options.families.some(family => family.id === scale.familyId) ? scale.familyId : "major";
  const modeIndex = familyId === scale.familyId && modeAllowed(level, familyId, scale.modeIndex)
    ? scale.modeIndex : 0;
  return {
    scale: scaleAllowed(level, scale) ? scale : {
      ...scale, familyId, modeIndex, markersOnly: false, hiddenDegrees: [], fingering: undefined,
    },
    chord: fitVoicing(level, chordForLevel(level, settings)),
    arpeggio: arpeggioAllowed(level, settings) ? settings.arpeggio :
      arpeggioDefaults(simplifyHarmony(level, scale, settings.arpeggio), settings.arpeggio.descending),
  };
}
