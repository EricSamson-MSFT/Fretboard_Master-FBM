import { Note } from "tonal";
import {
  buildChord, chordFromScale, sevenths, triads,
  type ChordDefinition, type ChordPreferences, type ChordQuality, type VoicingType,
} from "./chords";
import { buildScale, scaleFamilies, tonalities, type FamilyId, type ScalePreferences } from "./scales";

export const playerLevels = ["beginner", "intermediate", "advanced"] as const;
export type PlayerLevel = typeof playerLevels[number];

export function isPlayerLevel(value: unknown): value is PlayerLevel {
  return playerLevels.some(level => level === value);
}

export interface MusicSettings {
  scale: ScalePreferences;
  chord: ChordPreferences;
}

const basics: FamilyId[] = ["major", "major pentatonic", "minor pentatonic"];
const intermediateFamilies: FamilyId[] = [...basics, "major blues", "minor blues"];
const commonSevenths: ChordQuality[] = ["maj7", "7", "m7", "m7b5"];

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
  const choices: VoicingType[] = ["close"];
  if (level !== "beginner") choices.push("drop2");
  if (level === "advanced" && size === 4) choices.push("drop3", "drop24");
  return choices;
}

function spacingAllowed(level: PlayerLevel, chord: ChordPreferences) {
  const size = chord.source === "scale" ? chord.size : triads.some(id => id === chord.quality) ? 3 : 4;
  return voicingsFor(level, size).includes(chord.voicing ?? "close");
}

function shiftsAllowed(level: PlayerLevel, chord: ChordPreferences) {
  return level === "advanced" || !Object.values(chord.octaves ?? {}).some(Boolean);
}

export function fitVoicing(level: PlayerLevel, chord: ChordPreferences): ChordPreferences {
  const allowed = spacingAllowed(level, chord);
  if (allowed && shiftsAllowed(level, chord)) return chord;
  return {
    ...chord, voicing: allowed ? chord.voicing : "close", octaves: undefined,
    shape: chord.shape && { ...chord.shape, index: 0 },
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
      (!scale.fingering || scale.fingering.system === "position")));
}

function qualityAllowed(level: PlayerLevel, quality: ChordQuality) {
  const options = levelOptions[level];
  return [...options.triads, ...options.sevenths].includes(quality);
}

function chordAllowed(level: PlayerLevel, { scale, chord }: MusicSettings) {
  if (chord.source === "scale") return level !== "beginner" && scaleAllowed(level, scale);
  return qualityAllowed(level, chord.quality)
    && (level !== "beginner" || (
      chord.inversion === 0 && !chord.markersOnly && !chord.descending && chord.hiddenDegrees.length === 0
    ));
}

export function requiredUpgrade(level: PlayerLevel, settings: MusicSettings): PlayerLevel | null {
  const { scale, chord } = settings;
  const minimum = playerLevels.find(candidate => chord.enabled
    ? chordAllowed(candidate, settings) && spacingAllowed(candidate, chord) && shiftsAllowed(candidate, chord)
    : !scale.enabled || scaleAllowed(candidate, scale));
  if (!minimum) throw new RangeError("Unsupported diagram settings");
  return playerLevels.indexOf(level) < playerLevels.indexOf(minimum) ? minimum : null;
}

function triadForLevel(level: PlayerLevel, chord: ChordDefinition): ChordQuality {
  const fifth = chord.degrees[2].interval.chromaticDistance;
  if (level !== "beginner" && fifth === 6) return "dim";
  if (level !== "beginner" && fifth === 8) return "aug";
  return chord.degrees[1].interval.chromaticDistance === 3 ? "m" : "M";
}

function chordForLevel(level: PlayerLevel, settings: MusicSettings): ChordPreferences {
  const { chord, scale } = settings;
  if (chordAllowed(level, settings)) {
    // Scale chords retain the last direct quality for when the player switches back.
    if (chord.source === "scale" && !qualityAllowed(level, chord.quality)) {
      return { ...chord, quality: triadForLevel(level, buildChord(chord.root, chord.quality)) };
    }
    return chord;
  }
  const original = chord.source === "direct"
    ? buildChord(chord.root, chord.quality)
    : chordFromScale(buildScale(scale.parent, scale.familyId, scale.modeIndex), chord.scaleDegree, chord.size);
  // A scale-derived root can have a spelling (e.g. E#) unavailable in the direct picker.
  const root = tonalities.find(note => note === original.root.name)
    ?? tonalities.find(note => Note.chroma(note) === original.root.chroma);
  if (!root) throw new RangeError(`Unsupported root: ${original.root.name}`);
  return {
    ...chord, source: "direct", root, quality: triadForLevel(level, original), inversion: 0,
    descending: false, hiddenDegrees: [], markersOnly: false,
    voicing: "close", octaves: undefined, shape: chord.shape && { ...chord.shape, index: 0 },
  };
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
  };
}
