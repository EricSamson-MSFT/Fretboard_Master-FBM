import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FretboardAppearance, FretPosition, InstrumentConfiguration } from "../domain/models";
import { applyTuning, INSTRUMENT_PRESETS, matchingTuning, presetTunings } from "../domain/instruments";
import { pitchAtOpenString } from "../domain/pitch";
import { buildFingerings } from "../domain/fingerings";
import type { ChordPreferences } from "../domain/chords";
import { buildScale, scaleFamilies, type DegreeDisplay, type ScalePreferences } from "../domain/scales";
import { fitVoicing, isPlayerLevel, musicForLevel, requiredUpgrade, type MusicSettings, type PlayerLevel } from "../domain/playerLevels";
import type { Language } from "../i18n";
import { desktopStorage } from "./desktopStorage";

interface FretboardDiagram extends MusicSettings {
  name: string;
  instrumentId: string;
  tuningPresetId?: string;
  appearance: FretboardAppearance;
  showNotes: boolean;
  position: Pick<FretPosition, "stringIndex" | "fret"> | null;
}

// Browser preview writes are synchronous. Desktop writes use SQLite transactions.
function updateLibrary(
  set: (state: Partial<AppState>) => void,
  previous: AppState,
  change: Partial<AppState>,
) {
  try {
    set(change);
  } catch (error) {
    set(previous);
    throw error;
  }
}

function fitFingering(scale: ScalePreferences, instrument: InstrumentConfiguration, reset = false): ScalePreferences {
  const choice = scale.fingering;
  if (!choice) return scale;
  const instance = buildScale(scale.parent, scale.familyId, scale.modeIndex);
  const patterns = buildFingerings(instrument, instance, choice.system);
  if (!patterns.length) return { ...scale, fingering: undefined };
  if (!reset && patterns[choice.index]) return scale;
  return { ...scale, fingering: { ...choice, index: 0 } };
}

function firstShape(chord: ChordPreferences) {
  return chord.shape && { ...chord.shape, index: 0 };
}

function instrumentSelection(instrument: InstrumentConfiguration, { scale, chord }: MusicSettings) {
  return {
    instrumentId: instrument.id,
    selectedInstrument: instrument,
    appearance: instrument.appearance,
    selectedPosition: null,
    scale: fitFingering(scale, instrument, true),
    chord: { ...chord, shape: firstShape(chord) },
  };
}

interface AppState extends MusicSettings {
  instrumentId: string;
  selectedInstrument: InstrumentConfiguration;
  customInstruments: InstrumentConfiguration[];
  appearance: FretboardAppearance;
  showNotes: boolean;
  theme: "system" | "light" | "dark";
  language: Language;
  leftHanded: boolean;
  degreeDisplay: DegreeDisplay;
  playerLevel: PlayerLevel;
  levelViews: Partial<Record<PlayerLevel, MusicSettings>>;
  diagrams: FretboardDiagram[];
  selectedPosition: FretPosition | null;
  selectInstrument: (instrument: InstrumentConfiguration) => void;
  selectTuning: (tuning: InstrumentConfiguration) => void;
  saveCustomInstrument: (instrument: InstrumentConfiguration) => void;
  deleteCustomInstrument: (id: string) => void;
  setAppearance: (appearance: FretboardAppearance) => void;
  setShowNotes: (showNotes: boolean) => void;
  setTheme: (theme: "system" | "light" | "dark") => void;
  setLanguage: (language: Language) => void;
  setLeftHanded: (leftHanded: boolean) => void;
  setDegreeDisplay: (degreeDisplay: DegreeDisplay) => void;
  setPlayerLevel: (level: PlayerLevel) => void;
  setScale: (change: Partial<ScalePreferences>) => void;
  setChord: (change: Partial<ChordPreferences>) => void;
  saveDiagram: (name: string) => void;
  loadDiagram: (name: string) => void;
  deleteDiagram: (name: string) => void;
  setSelectedPosition: (position: FretPosition | null) => void;
}

export const useAppStore = create<AppState>()(
  persist<AppState, [], [], unknown>(
    (set, get) => ({
      instrumentId: INSTRUMENT_PRESETS[0].id,
      selectedInstrument: INSTRUMENT_PRESETS[0],
      customInstruments: [],
      appearance: INSTRUMENT_PRESETS[0].appearance,
      showNotes: true,
      theme: "system",
      language: "en",
      leftHanded: false,
      degreeDisplay: "intervals",
      playerLevel: "beginner",
      levelViews: {},
      scale: { enabled: true, parent: "C", familyId: "major", modeIndex: 0, markersOnly: false, hiddenDegrees: [] },
      chord: {
        enabled: false, source: "direct", root: "C", quality: "M", scaleDegree: 1, size: 3,
        inversion: 0, hiddenDegrees: [], markersOnly: false, descending: false,
      },
      diagrams: [],
      selectedPosition: null,
      selectInstrument: (instrument) => set(instrumentSelection(instrument, get())),
      selectTuning: (tuning) => set(state => {
        const selectedInstrument = applyTuning(state.selectedInstrument, tuning);
        return { ...instrumentSelection(selectedInstrument, state), appearance: state.appearance };
      }),
      saveCustomInstrument: (instrument) => {
        const state = get();
        updateLibrary(set, state, {
          ...instrumentSelection(instrument, state),
          customInstruments: [
            ...state.customInstruments.filter((item) => item.id !== instrument.id),
            instrument,
          ],
        });
      },
      deleteCustomInstrument: (id) => {
        const state = get();
        const instrument = state.selectedInstrument;
        if (instrument.isPreset || instrument.id !== id || !state.customInstruments.some(item => item.id === id)) {
          throw new Error("Select a saved custom instrument before deleting it.");
        }
        const fallback = matchingTuning(instrument)
          ?? presetTunings(instrument.kind, instrument.strings.length)[0]
          ?? INSTRUMENT_PRESETS[0];
        updateLibrary(set, state, {
          ...instrumentSelection(fallback, state),
          customInstruments: state.customInstruments.filter(item => item.id !== id),
          diagrams: state.diagrams.filter(item => item.instrumentId !== id),
        });
      },
      setAppearance: (appearance) => set({ appearance }),
      setShowNotes: (showNotes) => set({ showNotes }),
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setLeftHanded: (leftHanded) => set({ leftHanded }),
      setDegreeDisplay: (degreeDisplay) => set({ degreeDisplay }),
      setPlayerLevel: (level) => set(({ playerLevel, levelViews, scale, chord, selectedInstrument }) => {
        if (level === playerLevel) return {};
        const view = musicForLevel(level, levelViews[level] ?? { scale, chord });
        return {
          playerLevel: level,
          levelViews: { ...levelViews, [playerLevel]: { scale, chord } },
          scale: fitFingering(view.scale, selectedInstrument),
          chord: { ...view.chord, enabled: chord.enabled },
        };
      }),
      setScale: (change) => set(({ scale, chord, selectedInstrument, playerLevel }) => {
        let next = { ...scale, ...change };
        if (next.parent !== scale.parent || next.familyId !== scale.familyId) next.modeIndex = 0;
        if (next.familyId !== scale.familyId || next.modeIndex !== scale.modeIndex) next.hiddenDegrees = [];
        if (next.parent !== scale.parent || next.familyId !== scale.familyId || next.modeIndex !== scale.modeIndex) {
          next = fitFingering(next, selectedInstrument, true);
        }
        if (chord.source === "scale" && next.familyId !== scale.familyId) {
          const family = scaleFamilies.find(item => item.id === next.familyId);
          return {
            scale: next,
            chord: fitVoicing(playerLevel, {
              ...chord, source: family?.modes.length === 7 ? "scale" : "direct",
              scaleDegree: 1, inversion: 0, hiddenDegrees: [], octaves: undefined, shape: firstShape(chord),
            }),
          };
        }
        if (chord.source === "scale" && (next.parent !== scale.parent || next.modeIndex !== scale.modeIndex)) {
          return { scale: next, chord: { ...chord, shape: firstShape(chord) } };
        }
        return { scale: next };
      }),
      setChord: (change) => set(({ chord, playerLevel }) => {
        const next = { ...chord, ...change };
        if (next.source !== chord.source || next.quality !== chord.quality || next.size !== chord.size) {
          next.inversion = 0;
          next.hiddenDegrees = [];
        }
        const changedVoices = next.inversion !== chord.inversion || next.voicing !== chord.voicing ||
          next.hiddenDegrees !== chord.hiddenDegrees;
        if (changedVoices) next.octaves = undefined;
        if (changedVoices || next.root !== chord.root || next.scaleDegree !== chord.scaleDegree || next.octaves !== chord.octaves) {
          next.shape = firstShape(next);
        }
        return { chord: fitVoicing(playerLevel, next) };
      }),
      saveDiagram: (name) => {
        const { instrumentId, selectedInstrument, appearance, showNotes, scale, chord, selectedPosition, diagrams } = get();
        if (!name.trim() || diagrams.some(item => item.name === name)) throw new Error("Invalid diagram name");
        const position = selectedPosition && { stringIndex: selectedPosition.stringIndex, fret: selectedPosition.fret };
        const tuningPresetId = selectedInstrument.isPreset ? undefined : matchingTuning(selectedInstrument)?.id;
        updateLibrary(set, get(), { diagrams: [...diagrams, {
          name, instrumentId, tuningPresetId, appearance, showNotes, scale, chord, position,
        }] });
      },
      loadDiagram: (name) => {
        const { diagrams, customInstruments, playerLevel } = get();
        const diagram = diagrams.find(item => item.name === name);
        if (!diagram) throw new Error("Diagram not found");
        if (requiredUpgrade(playerLevel, diagram)) throw new Error("Diagram requires a higher player level");
        const { instrumentId, appearance, showNotes, position } = diagram;
        const { scale, chord } = musicForLevel(playerLevel, diagram);
        const instrument = [...INSTRUMENT_PRESETS, ...customInstruments].find(item => item.id === instrumentId);
        if (!instrument) throw new Error("Diagram instrument not found");
        const tuning = INSTRUMENT_PRESETS.find(item => item.id === diagram.tuningPresetId);
        if (diagram.tuningPresetId && !tuning) throw new Error("Diagram tuning not found");
        const selectedInstrument = tuning ? applyTuning(instrument, tuning) : instrument;
        const selectedPosition = position && {
          ...position,
          pitch: pitchAtOpenString(selectedInstrument.strings[position.stringIndex].openMidi, position.fret),
        };
        set({ selectedInstrument, instrumentId, appearance, showNotes, scale: fitFingering(scale, selectedInstrument), chord, selectedPosition });
      },
      deleteDiagram: (name) => {
        const state = get();
        updateLibrary(set, state, { diagrams: state.diagrams.filter(item => item.name !== name) });
      },
      setSelectedPosition: (selectedPosition) => set({ selectedPosition }),
    }),
    {
      name: "fretboard-master.app.v1",
      ...(desktopStorage && { storage: desktopStorage, skipHydration: true }),
      onRehydrateStorage: () => (_state, error) => {
        if (error) console.error("Could not restore the FBM profile:", error);
      },
      merge: (saved, current) => {
        if (!saved || typeof saved !== "object") return current;
        // Before levels were introduced all controls were available.
        const playerLevel = "playerLevel" in saved && isPlayerLevel(saved.playerLevel)
          ? saved.playerLevel : "advanced";
        const state = { ...current, ...saved, playerLevel };
        // Older scale preferences combined label style and marker visibility.
        if (state.scale && "display" in state.scale) {
          const { display, ...scale } = state.scale;
          state.scale = { ...scale, markersOnly: display === "markers" };
          if (display === "notes" || display === "intervals") state.degreeDisplay = display;
        }
        const music = musicForLevel(playerLevel, state);
        return { ...state, ...music, scale: fitFingering(music.scale, state.selectedInstrument) };
      },
    },
  ),
);

export async function initializeProfile(onFailure: (error: unknown) => void) {
  if (!desktopStorage) return;
  await useAppStore.persist.rehydrate();
  if (!useAppStore.persist.hasHydrated()) throw new Error("Could not load the saved FBM profile");
  await desktopStorage.start(useAppStore.getState(), onFailure);
}
