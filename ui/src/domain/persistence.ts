import type { InstrumentConfiguration } from "./models";
import { instrumentKinds, validateInstrumentInput } from "./instruments";
import { pitchNameToMidi } from "./pitch";

export const INSTRUMENTS_STORAGE_KEY = "fbm.instruments.v1";

export function isStoredInstrument(item: unknown): item is InstrumentConfiguration {
  if (!item || typeof item !== "object") return false;
  const instrument = item as Partial<InstrumentConfiguration>;
  return typeof instrument.id === "string" && !!instrument.id && typeof instrument.name === "string"
    && typeof instrument.isPreset === "boolean" && !!instrument.kind && instrumentKinds.includes(instrument.kind)
    && typeof instrument.fretCount === "number" && Array.isArray(instrument.strings)
    && instrument.strings.every(string => typeof string?.openPitchName === "string" && Number.isInteger(string.openMidi))
    && validateInstrumentInput(instrument.name, instrument.strings.map(s => s.openPitchName), instrument.fretCount).valid
    && instrument.strings.every(string => pitchNameToMidi(string.openPitchName) === string.openMidi);
}

export function parseInstruments(value: unknown): InstrumentConfiguration[] {
  if (!Array.isArray(value) || !value.every(item => isStoredInstrument(item) && !item.isPreset)) {
    throw new Error("Invalid saved instrument library");
  }
  return value;
}

export function loadCustomInstruments(storage: Pick<Storage, "getItem">): InstrumentConfiguration[] {
  try {
    const raw = storage.getItem(INSTRUMENTS_STORAGE_KEY);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isStoredInstrument).filter(item => !item.isPreset) : [];
  } catch {
    return [];
  }
}

export function saveCustomInstruments(
  storage: Pick<Storage, "setItem">,
  instruments: InstrumentConfiguration[],
): void {
  storage.setItem(
    INSTRUMENTS_STORAGE_KEY,
    JSON.stringify(instruments.filter((instrument) => !instrument.isPreset)),
  );
}
