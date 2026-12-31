import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FretboardAppearance, FretPosition, InstrumentConfiguration } from "../domain/models";
import { applyTuning, INSTRUMENT_PRESETS, matchingTuning, presetTunings } from "../domain/instruments";
import { pitchAtOpenString } from "../domain/pitch";
import { buildFingerings, scalePaths } from "../domain/fingerings";
import { horizontalStrings } from "../domain/horizontalScales";
import { arpeggioDefaults, arpeggioPaths, recommendedDirection, type ArpeggioPreferences } from "../domain/arpeggios";
import { changeDirection, type Anchor } from "../domain/handPaths";
import { isPractical, resolveHarmony, type ChordPreferences } from "../domain/chords";
import { buildScale, scaleFamilies, type DegreeDisplay, type ScalePreferences } from "../domain/scales";
import {
  fitVoicing, isPlayerLevel, musicForLevel, playerLevels, requiredUpgrade, savedView, upgradeMusic,
  type MusicalView, type MusicSettings, type PlayerLevel,
} from "../domain/playerLevels";
import type { Language } from "../i18n";
import { rhythmDefaults, type PracticeSettings, type RhythmSettings } from "../domain/practice";
import { audioDefaults, type AudioSettings } from "../domain/audio";
import { desktopStorage } from "./desktopStorage";

interface FretboardDiagram extends MusicSettings {
  view: MusicalView;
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
  if (choice.path) {
    const { anchor, excludedStrings } = choice.path;
    const count = instrument.strings.length;
    const excluded = excludedStrings?.filter(i => i < count);
    const string = anchor && instrument.strings[anchor.stringIndex];
    const valid = !reset && anchor && string && anchor.hand + 3 <= instrument.fretCount &&
      (string.openMidi + anchor.fret) % 12 === instance.mode.tonic.chroma;
    return { ...scale, fingering: { ...choice, path: {
      ...choice.path, anchor: valid ? anchor : undefined, excludedStrings: excluded?.length === count ? [] : excluded,
    } } };
  }
  const patterns = buildFingerings(instrument, instance, choice.system);
  if (!patterns.length) return { ...scale, fingering: undefined };
  if (!reset && patterns[choice.index]) return scale;
  return { ...scale, fingering: { ...choice, index: 0 } };
}

function firstShape(chord: ChordPreferences) {
  return chord.shape && { showFingers: chord.shape.showFingers };
}

function instrumentSelection(instrument: InstrumentConfiguration, { scale, chord, arpeggio }: MusicSettings) {
  const fitted = fitFingering(scale, instrument, true);
  if (fitted.fingering?.path) fitted.fingering.path.excludedStrings = [];
  return {
    instrumentId: instrument.id,
    selectedInstrument: instrument,
    appearance: instrument.appearance,
    selectedPosition: null,
    scale: fitted,
    chord: { ...chord, shape: firstShape(chord) },
    arpeggio: { ...arpeggio, anchor: undefined, excludedStrings: [] },
  };
}

interface AppState extends MusicSettings {
  view: MusicalView;
  setView: (view: MusicalView) => void;
  setArpeggio: (change: Partial<ArpeggioPreferences>) => void;
  instrumentId: string;
  selectedInstrument: InstrumentConfiguration;
  customInstruments: InstrumentConfiguration[];
  appearance: FretboardAppearance;
  showNotes: boolean;
  theme: "system" | "light" | "dark";
  backgroundColor: string | null;
  language: Language;
  leftHanded: boolean;
  degreeDisplay: DegreeDisplay;
  playerLevel: PlayerLevel;
  practice: PracticeSettings & RhythmSettings;
  audio: AudioSettings;
  setAudio: (change: Partial<AudioSettings>) => void;
  setPractice: (change: Partial<PracticeSettings>) => void;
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
  setBackgroundColor: (backgroundColor: string | null) => void;
  setLanguage: (language: Language) => void;
  setLeftHanded: (leftHanded: boolean) => void;
  setDisplay: (display: DegreeDisplay | "markers" | "fingers") => void;
  setPlayerLevel: (level: PlayerLevel) => void;
  setScale: (change: Partial<ScalePreferences>) => void;
  setChord: (change: Partial<ChordPreferences>) => void;
  setChordGrip: (inversion: number, frets: (number | null)[], position: FretPosition | null) => void;
  saveDiagram: (name: string, chordFrets?: (number | null)[]) => void;
  loadDiagram: (name: string) => void;
  deleteDiagram: (name: string) => void;
  setSelectedPosition: (position: FretPosition | null) => void;
  setPathAnchor: (anchor: Anchor, position: FretPosition | null) => void;
}

const initialChord: ChordPreferences = {
  source: "direct", root: "C", quality: "M", scaleDegree: 1, size: 3,
  inversion: 0, hiddenDegrees: [], markersOnly: false,
};

export const useAppStore = create<AppState>()(
  persist<AppState, [], [], unknown>(
    (set, get) => ({
      instrumentId: INSTRUMENT_PRESETS[0].id,
      selectedInstrument: INSTRUMENT_PRESETS[0],
      customInstruments: [],
      appearance: INSTRUMENT_PRESETS[0].appearance,
      showNotes: true,
      theme: "system",
      backgroundColor: null,
      language: "en",
      leftHanded: false,
      degreeDisplay: "intervals",
      playerLevel: "beginner",
      practice: { ...rhythmDefaults, bpm: rhythmDefaults.defaultBpm, mode: "loop" },
      audio: audioDefaults,
      setAudio: change => set(({ audio }) => ({ audio: { ...audio, ...change } })),
      setPractice: (change) => set(({ practice }) => ({ practice: { ...practice, ...change } })),
      levelViews: {},
      scale: { enabled: true, parent: "C", familyId: "major", modeIndex: 0, markersOnly: false, hiddenDegrees: [] },
      view: "scales",
      setView: (view) => set({ view, selectedPosition: null }),
      chord: initialChord,
      arpeggio: arpeggioDefaults(initialChord),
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
      setTheme: (theme) => set({ theme, backgroundColor: null }),
      setBackgroundColor: (backgroundColor) => set({ backgroundColor }),
      setLanguage: (language) => set({ language }),
      setLeftHanded: (leftHanded) => set({ leftHanded }),
      setDisplay: (display) => set(({ view, degreeDisplay, scale, chord, arpeggio }) => {
        const notation = display === "intervals" || display === "notes" ? display : degreeDisplay;
        const markersOnly = display === "markers";
        const showFingers = display === "fingers";
        if (view === "scales") {
          const fingering = scale.fingering && { ...scale.fingering, showFingers };
          return { degreeDisplay: notation, scale: { ...scale, markersOnly, fingering } };
        }
        if (view === "chords") {
          const shape = chord.shape && { ...chord.shape, showFingers };
          return { degreeDisplay: notation, chord: { ...chord, markersOnly, shape } };
        }
        return { degreeDisplay: notation, arpeggio: { ...arpeggio, markersOnly, showFingers } };
      }),
      setPlayerLevel: (level) => set(({ playerLevel, levelViews, scale, chord, arpeggio, selectedInstrument }) => {
        if (level === playerLevel) return {};
        const view = musicForLevel(level, levelViews[level] ?? { scale, chord, arpeggio });
        const line = view.arpeggio;
        const count = selectedInstrument.strings.length;
        const excludedStrings = line.excludedStrings.filter(i => i < count);
        const { anchor } = line;
        const start = anchor && selectedInstrument.strings[anchor.stringIndex];
        const first = anchor && resolveHarmony(
          buildScale(view.scale.parent, view.scale.familyId, view.scale.modeIndex), line,
        ).degrees[line.inversion];
        return {
          playerLevel: level,
          levelViews: { ...levelViews, [playerLevel]: { scale, chord, arpeggio } },
          scale: fitFingering(view.scale, selectedInstrument),
          chord: view.chord,
          arpeggio: {
            ...line,
            excludedStrings: excludedStrings.length === count ? [] : excludedStrings,
            anchor: anchor && start && anchor.hand + 3 <= selectedInstrument.fretCount &&
              (start.openMidi + anchor.fret) % 12 === first?.note.chroma ? anchor : undefined,
          },
        };
      }),
      setScale: (change) => set(({ scale, chord, arpeggio, selectedInstrument, playerLevel }) => {
        let next = { ...scale, ...change };
        if (next.parent !== scale.parent || next.familyId !== scale.familyId) next.modeIndex = 0;
        if (next.familyId !== scale.familyId || next.modeIndex !== scale.modeIndex) next.hiddenDegrees = [];
        if (next.parent === scale.parent && next.familyId === scale.familyId && next.modeIndex === scale.modeIndex) {
          if (next.fingering?.path !== scale.fingering?.path) return { scale: next, selectedPosition: null };
          return { scale: next };
        }
        next = fitFingering(next, selectedInstrument, true);
        const family = scaleFamilies.find(item => item.id === next.familyId);
        const source = family?.modes.length === 7 ? "scale" : "direct";
        const nextArpeggio: ArpeggioPreferences = arpeggio.source !== "scale" ? arpeggio : {
          ...arpeggio, anchor: undefined,
          ...(next.familyId !== scale.familyId && { source, scaleDegree: 1, inversion: 0, hiddenDegrees: [] }),
        };
        if (chord.source === "scale" && next.familyId !== scale.familyId) {
          return {
            scale: next,
            arpeggio: nextArpeggio,
            chord: fitVoicing(playerLevel, {
              ...chord, source,
              scaleDegree: 1, inversion: 0, hiddenDegrees: [], octaves: undefined, shape: firstShape(chord),
            }),
          };
        }
        return { scale: next, arpeggio: nextArpeggio, chord: chord.source === "scale" ? { ...chord, shape: firstShape(chord) } : chord };
      }),
      setArpeggio: (change) => set(({ arpeggio, playerLevel, selectedInstrument }) => {
        const next = { ...arpeggio, ...change };
        const structure = next.source !== arpeggio.source || next.size !== arpeggio.size || next.quality !== arpeggio.quality;
        if (structure) {
          next.inversion = 0;
          next.hiddenDegrees = [];
        }
        if (playerLevel === "beginner") next.direction = recommendedDirection(next.quality);
        if (next.inversion !== arpeggio.inversion || next.root !== arpeggio.root ||
            next.source !== arpeggio.source || next.scaleDegree !== arpeggio.scaleDegree) {
          next.anchor = undefined;
        } else if (next.anchor && next.direction !== arpeggio.direction) {
          next.anchor = changeDirection(selectedInstrument, next.anchor, next.direction, true);
        }
        if ("showFingers" in change || "markersOnly" in change) return { arpeggio: next };
        return { arpeggio: next, selectedPosition: null };
      }),
      setChordGrip: (inversion, frets, selectedPosition) => set(({ chord }) => ({
        chord: { ...chord, inversion, shape: { frets, showFingers: chord.shape?.showFingers ?? false } },
        selectedPosition,
      })),
      setChord: (change) => set(({ chord, playerLevel }) => {
        const next = { ...chord, ...change };
        if (next.source !== chord.source || next.quality !== chord.quality || next.size !== chord.size) {
          next.inversion = 0;
          next.hiddenDegrees = [];
          if (isPractical(chord.voicing) || chord.voicing === "full") next.voicing = undefined;
        } else if (next.voicing !== chord.voicing && (isPractical(next.voicing) || next.voicing === "full")) {
          next.inversion = next.voicing === "rootless" ? 1 : 0;
          next.hiddenDegrees = [];
        }
        const changedVoices = next.inversion !== chord.inversion || next.voicing !== chord.voicing ||
          next.hiddenDegrees !== chord.hiddenDegrees;
        if (changedVoices) next.octaves = undefined;
        if (changedVoices || next.root !== chord.root || next.scaleDegree !== chord.scaleDegree || next.octaves !== chord.octaves) {
          next.shape = firstShape(next);
        }
        return { chord: fitVoicing(playerLevel, next), ...(change.shape !== undefined && { selectedPosition: null }) };
      }),
      saveDiagram: (name, chordFrets) => {
        const { instrumentId, selectedInstrument, appearance, showNotes, view, scale, chord, arpeggio, selectedPosition, diagrams } = get();
        if (!name.trim() || diagrams.some(item => item.name === name)) throw new Error("Invalid diagram name");
        const position = selectedPosition && { stringIndex: selectedPosition.stringIndex, fret: selectedPosition.fret };
        const tuningPresetId = selectedInstrument.isPreset ? undefined : matchingTuning(selectedInstrument)?.id;
        let savedScale = scale;
        if (view === "scales" && scale.enabled && scale.fingering?.path) {
          const { path } = scale.fingering;
          const instance = buildScale(scale.parent, scale.familyId, scale.modeIndex);
          const { anchors, index, steps } = scalePaths(selectedInstrument, instance, path,
            get().practice.scaleCycle && instance.context.modes.length > 1);
          if (!steps.length) throw new Error("No playable scale path to save");
          const anchor = path.complete && horizontalStrings(selectedInstrument, path.excludedStrings) ? undefined : anchors[index];
          savedScale = { ...scale, fingering: { ...scale.fingering, path: { ...path, anchor } } };
        }
        let savedLine = arpeggio;
        if (view === "arpeggios") {
          const harmony = resolveHarmony(buildScale(scale.parent, scale.familyId, scale.modeIndex), arpeggio);
          const { steps, anchors, index } = arpeggioPaths(selectedInstrument, harmony, arpeggio);
          if (!steps.length) throw new Error("No playable arpeggio to save");
          savedLine = { ...arpeggio, anchor: anchors[index] };
        }
        const savedChord = view === "chords" && chord.shape && chordFrets
          ? { ...chord, shape: { frets: chordFrets, showFingers: chord.shape.showFingers } } : chord;
        updateLibrary(set, get(), { diagrams: [...diagrams, {
          name, instrumentId, tuningPresetId, appearance, showNotes, view, scale: savedScale, chord: savedChord, arpeggio: savedLine, position,
        }] });
      },
      loadDiagram: (name) => {
        const { diagrams, customInstruments, playerLevel, practice } = get();
        const diagram = diagrams.find(item => item.name === name);
        if (!diagram) throw new Error("Diagram not found");
        if (requiredUpgrade(playerLevel, diagram)) throw new Error("Diagram requires a higher player level");
        const { instrumentId, appearance, showNotes, position } = diagram;
        const { scale, chord, arpeggio } = musicForLevel(playerLevel, diagram);
        const instrument = [...INSTRUMENT_PRESETS, ...customInstruments].find(item => item.id === instrumentId);
        if (!instrument) throw new Error("Diagram instrument not found");
        const tuning = INSTRUMENT_PRESETS.find(item => item.id === diagram.tuningPresetId);
        if (diagram.tuningPresetId && !tuning) throw new Error("Diagram tuning not found");
        const selectedInstrument = tuning ? applyTuning(instrument, tuning) : instrument;
        const selectedPosition = position && {
          ...position,
          pitch: pitchAtOpenString(selectedInstrument.strings[position.stringIndex].openMidi, position.fret),
        };
        const fitted = fitFingering(scale, selectedInstrument);
        const path = fitted.fingering?.path;
        let needsCycle = false;
        if (!practice.scaleCycle && diagram.view === "scales" && fitted.enabled && path?.anchor && !path.complete &&
            horizontalStrings(selectedInstrument, path.excludedStrings)) {
          const instance = buildScale(fitted.parent, fitted.familyId, fitted.modeIndex);
          needsCycle = instance.context.modes.length > 1 && !scalePaths(selectedInstrument, instance, path).steps.length &&
            scalePaths(selectedInstrument, instance, path, true).steps.length > 0;
        }
        set({ selectedInstrument, instrumentId, appearance, showNotes, view: diagram.view,
          scale: fitted, chord, arpeggio, selectedPosition, ...(needsCycle && { practice: { ...practice, scaleCycle: true } }) });
      },
      deleteDiagram: (name) => {
        const state = get();
        updateLibrary(set, state, { diagrams: state.diagrams.filter(item => item.name !== name) });
      },
      setPathAnchor: (anchor, selectedPosition) => set(({ view, scale, arpeggio }) => {
        if (view === "arpeggios") return { arpeggio: { ...arpeggio, anchor }, selectedPosition };
        const { fingering } = scale;
        if (view !== "scales" || !fingering?.path) throw new Error("No directional fingering selected");
        const path = { ...fingering.path, anchor };
        return { scale: { ...scale, fingering: { ...fingering, path } }, selectedPosition };
      }),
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
        state.audio = { ...audioDefaults, ...state.audio };
        state.practice = { ...rhythmDefaults, ...state.practice };
        // Older scale preferences combined label style and marker visibility.
        if (state.scale && "display" in state.scale) {
          const { display, ...scale } = state.scale;
          state.scale = { ...scale, markersOnly: display === "markers" };
          if (display === "notes" || display === "intervals") state.degreeDisplay = display;
        }
        const view = savedView("view" in saved ? state.view : undefined, state.chord);
        const upgraded = upgradeMusic({ ...state, view, arpeggio: "arpeggio" in saved ? state.arpeggio : undefined });
        const music = musicForLevel(playerLevel, upgraded);
        const levelViews: AppState["levelViews"] = {};
        for (const level of playerLevels) {
          const cached = state.levelViews[level];
          if (cached) levelViews[level] = upgradeMusic(cached);
        }
        const diagrams = state.diagrams.map(diagram => ({
          ...upgradeMusic(diagram), view: savedView(diagram.view, diagram.chord),
        }));
        return { ...upgraded, ...music, levelViews, diagrams,
          scale: fitFingering(music.scale, state.selectedInstrument) };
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
