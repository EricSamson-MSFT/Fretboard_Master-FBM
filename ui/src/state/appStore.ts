import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FretboardAppearance, FretPosition, InstrumentConfiguration } from "../domain/models";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { pitchAtOpenString } from "../domain/pitch";
import type { ChordPreferences } from "../domain/chords";
import { scaleFamilies, type DegreeDisplay, type ScalePreferences } from "../domain/scales";
import type { Language } from "../i18n";

interface FretboardDiagram {
  name: string;
  instrumentId: string;
  appearance: FretboardAppearance;
  showNotes: boolean;
  scale: ScalePreferences;
  chord: ChordPreferences;
  position: Pick<FretPosition, "stringIndex" | "fret"> | null;
}

// Zustand updates memory before synchronous localStorage writes. Don't keep a
// failed save in the list or lose a diagram when a deletion fails.
function replaceDiagrams(
  set: (state: { diagrams: FretboardDiagram[] }) => void,
  previous: FretboardDiagram[],
  next: FretboardDiagram[],
) {
  try {
    set({ diagrams: next });
  } catch (error) {
    set({ diagrams: previous });
    throw error;
  }
}

interface AppState {
  instrumentId: string;
  selectedInstrument: InstrumentConfiguration;
  customInstruments: InstrumentConfiguration[];
  appearance: FretboardAppearance;
  showNotes: boolean;
  theme: "system" | "light" | "dark";
  language: Language;
  leftHanded: boolean;
  degreeDisplay: DegreeDisplay;
  scale: ScalePreferences;
  chord: ChordPreferences;
  diagrams: FretboardDiagram[];
  selectedPosition: FretPosition | null;
  selectInstrument: (instrument: InstrumentConfiguration) => void;
  saveCustomInstrument: (instrument: InstrumentConfiguration) => void;
  setAppearance: (appearance: FretboardAppearance) => void;
  setShowNotes: (showNotes: boolean) => void;
  setTheme: (theme: "system" | "light" | "dark") => void;
  setLanguage: (language: Language) => void;
  setLeftHanded: (leftHanded: boolean) => void;
  setDegreeDisplay: (degreeDisplay: DegreeDisplay) => void;
  setScale: (change: Partial<ScalePreferences>) => void;
  setChord: (change: Partial<ChordPreferences>) => void;
  saveDiagram: (name: string) => void;
  loadDiagram: (name: string) => void;
  deleteDiagram: (name: string) => void;
  setSelectedPosition: (position: FretPosition | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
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
      scale: { enabled: true, parent: "C", familyId: "major", modeIndex: 0, markersOnly: false, hiddenDegrees: [] },
      chord: {
        enabled: false, source: "direct", root: "C", quality: "M", scaleDegree: 1, size: 3,
        inversion: 0, hiddenDegrees: [], markersOnly: false, descending: false,
      },
      diagrams: [],
      selectedPosition: null,
      selectInstrument: (instrument) =>
        set({
          instrumentId: instrument.id,
          selectedInstrument: instrument,
          appearance: instrument.appearance,
          selectedPosition: null,
        }),
      saveCustomInstrument: (instrument) =>
        set((state) => ({
          customInstruments: [
            ...state.customInstruments.filter((item) => item.id !== instrument.id),
            instrument,
          ],
        })),
      setAppearance: (appearance) => set({ appearance }),
      setShowNotes: (showNotes) => set({ showNotes }),
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setLeftHanded: (leftHanded) => set({ leftHanded }),
      setDegreeDisplay: (degreeDisplay) => set({ degreeDisplay }),
      setScale: (change) => set(({ scale, chord }) => {
        const next = { ...scale, ...change };
        if (next.parent !== scale.parent || next.familyId !== scale.familyId) next.modeIndex = 0;
        if (next.familyId !== scale.familyId || next.modeIndex !== scale.modeIndex) next.hiddenDegrees = [];
        if (chord.source === "scale" && next.familyId !== scale.familyId) {
          const family = scaleFamilies.find(item => item.id === next.familyId);
          return {
            scale: next,
            chord: {
              ...chord, source: family?.modes.length === 7 ? "scale" : "direct",
              scaleDegree: 1, inversion: 0, hiddenDegrees: [],
            },
          };
        }
        return { scale: next };
      }),
      setChord: (change) => set(({ chord }) => {
        const next = { ...chord, ...change };
        if (next.source !== chord.source || next.quality !== chord.quality || next.size !== chord.size) {
          next.inversion = 0;
          next.hiddenDegrees = [];
        }
        return { chord: next };
      }),
      saveDiagram: (name) => {
        const { instrumentId, appearance, showNotes, scale, chord, selectedPosition, diagrams } = get();
        if (!name.trim() || diagrams.some(item => item.name === name)) throw new Error("Invalid diagram name");
        const position = selectedPosition && { stringIndex: selectedPosition.stringIndex, fret: selectedPosition.fret };
        replaceDiagrams(set, diagrams, [...diagrams, { name, instrumentId, appearance, showNotes, scale, chord, position }]);
      },
      loadDiagram: (name) => {
        const { diagrams, customInstruments } = get();
        const diagram = diagrams.find(item => item.name === name);
        if (!diagram) throw new Error("Diagram not found");
        const { instrumentId, appearance, showNotes, scale, chord, position } = diagram;
        const selectedInstrument = [...INSTRUMENT_PRESETS, ...customInstruments].find(item => item.id === instrumentId);
        if (!selectedInstrument) throw new Error("Diagram instrument not found");
        const selectedPosition = position && {
          ...position,
          pitch: pitchAtOpenString(selectedInstrument.strings[position.stringIndex].openMidi, position.fret),
        };
        set({ selectedInstrument, instrumentId, appearance, showNotes, scale, chord, selectedPosition });
      },
      deleteDiagram: (name) => {
        const { diagrams } = get();
        replaceDiagrams(set, diagrams, diagrams.filter(item => item.name !== name));
      },
      setSelectedPosition: (selectedPosition) => set({ selectedPosition }),
    }),
    {
      name: "fretboard-master.app.v1",
      merge: (saved, current) => {
        if (!saved || typeof saved !== "object") return current;
        const state = { ...current, ...saved };
        // Older scale preferences combined label style and marker visibility.
        if (state.scale && "display" in state.scale) {
          const { display, ...scale } = state.scale;
          state.scale = { ...scale, markersOnly: display === "markers" };
          if (display === "notes" || display === "intervals") state.degreeDisplay = display;
        }
        return state;
      },
    },
  ),
);
