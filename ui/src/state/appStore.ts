import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FretboardAppearance, FretPosition, InstrumentConfiguration } from "../domain/models";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import type { Language } from "../i18n";

interface AppState {
  instrumentId: string;
  selectedInstrument: InstrumentConfiguration;
  customInstruments: InstrumentConfiguration[];
  appearance: FretboardAppearance;
  showNotes: boolean;
  theme: "system" | "light" | "dark";
  language: Language;
  leftHanded: boolean;
  selectedPosition: FretPosition | null;
  selectInstrument: (instrument: InstrumentConfiguration) => void;
  saveCustomInstrument: (instrument: InstrumentConfiguration) => void;
  setAppearance: (appearance: FretboardAppearance) => void;
  setShowNotes: (showNotes: boolean) => void;
  setTheme: (theme: "system" | "light" | "dark") => void;
  setLanguage: (language: Language) => void;
  setLeftHanded: (leftHanded: boolean) => void;
  setSelectedPosition: (position: FretPosition | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      instrumentId: INSTRUMENT_PRESETS[0].id,
      selectedInstrument: INSTRUMENT_PRESETS[0],
      customInstruments: [],
      appearance: INSTRUMENT_PRESETS[0].appearance,
      showNotes: true,
      theme: "system",
      language: "en",
      leftHanded: false,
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
      setSelectedPosition: (selectedPosition) => set({ selectedPosition }),
    }),
    { name: "fretboard-master.app.v1" },
  ),
);
