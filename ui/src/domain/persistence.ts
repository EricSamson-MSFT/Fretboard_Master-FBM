import type { InstrumentConfiguration } from "./models";
import { instrumentKinds, validateInstrument } from "./instruments";

export const INSTRUMENTS_STORAGE_KEY = "fbm.instruments.v1";

export function loadCustomInstruments(storage: Pick<Storage, "getItem">): InstrumentConfiguration[] {
  try {
    const raw = storage.getItem(INSTRUMENTS_STORAGE_KEY);
    if (!raw) return [];
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is InstrumentConfiguration => {
      if (!item || typeof item !== "object") return false;
      const instrument = item as InstrumentConfiguration;
      return !instrument.isPreset && instrumentKinds.includes(instrument.kind) && validateInstrument(instrument).valid;
    });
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
