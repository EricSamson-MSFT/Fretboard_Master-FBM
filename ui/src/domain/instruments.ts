import type { FretboardAppearance, InstrumentConfiguration, InstrumentString } from "./models";
import { pitchNameToMidi } from "./pitch";

function strings(names: string[]): InstrumentString[] {
  return names.map((openPitchName, index) => ({
    id: `string-${index + 1}`,
    label: `String ${index + 1}`,
    openPitchName,
    openMidi: pitchNameToMidi(openPitchName),
  }));
}

export const INSTRUMENT_PRESETS: InstrumentConfiguration[] = [
  {
    id: "guitar-standard",
    name: "Standard Guitar",
    kind: "guitar",
    strings: strings(["E2", "A2", "D3", "G3", "B3", "E4"]),
    fretCount: 24,
    appearance: "natural",
    isPreset: true,
  },
  {
    id: "guitar-drop-d",
    name: "Drop D Guitar",
    kind: "guitar",
    strings: strings(["D2", "A2", "D3", "G3", "B3", "E4"]),
    fretCount: 24,
    appearance: "natural",
    isPreset: true,
  },
  {
    id: "bass-4-standard",
    name: "Standard 4-String Bass",
    kind: "bass",
    strings: strings(["E1", "A1", "D2", "G2"]),
    fretCount: 24,
    appearance: "dark-brown",
    isPreset: true,
  },
  {
    id: "bass-5-standard",
    name: "Standard 5-String Bass",
    kind: "bass",
    strings: strings(["B0", "E1", "A1", "D2", "G2"]),
    fretCount: 24,
    appearance: "dark-brown",
    isPreset: true,
  },
  {
    id: "bass-6-standard",
    name: "Standard 6-String Bass",
    kind: "bass",
    strings: strings(["B0", "E1", "A1", "D2", "G2", "C3"]),
    fretCount: 24,
    appearance: "dark-brown",
    isPreset: true,
  },
  {
    id: "bass-4-drop-d",
    name: "Drop D 4-String Bass",
    kind: "bass",
    strings: strings(["D1", "A1", "D2", "G2"]),
    fretCount: 24,
    appearance: "dark-brown",
    isPreset: true,
  },
];

export interface InstrumentValidationResult {
  valid: boolean;
  errors: string[];
}

export const defaultValidationMessages = {
  name: "Instrument name is required.",
  strings: "String count must be between 4 and 8.",
  frets: "Fret count must be between 12 and 36.",
  pitch: (number: number) => `String ${number} has an invalid open pitch.`,
};

export function validateInstrumentInput(
  name: string,
  pitches: string[],
  fretCount: number,
  messages = defaultValidationMessages,
): InstrumentValidationResult {
  const errors: string[] = [];
  if (!name.trim()) errors.push(messages.name);
  if (pitches.length < 4 || pitches.length > 8) {
    errors.push(messages.strings);
  }
  if (!Number.isInteger(fretCount) || fretCount < 12 || fretCount > 36) {
    errors.push(messages.frets);
  }
  pitches.forEach((pitch, index) => {
    try {
      const midi = pitchNameToMidi(pitch);
      if (midi < 0 || midi > 127) errors.push(messages.pitch(index + 1));
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      errors.push(messages.pitch(index + 1));
    }
  });
  return { valid: errors.length === 0, errors };
}

export function validateInstrument(instrument: InstrumentConfiguration): InstrumentValidationResult {
  return validateInstrumentInput(
    instrument.name,
    instrument.strings.map((string) => string.openPitchName),
    instrument.fretCount,
  );
}

export function createCustomInstrument(
  name: string,
  stringNames: string[],
  fretCount: number,
  appearance: FretboardAppearance,
): InstrumentConfiguration {
  const instrument: InstrumentConfiguration = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim(),
    kind: "custom",
    strings: strings(stringNames),
    fretCount,
    appearance,
    isPreset: false,
  };
  const validation = validateInstrument(instrument);
  if (!validation.valid) throw new RangeError(validation.errors.join(" "));
  return instrument;
}
