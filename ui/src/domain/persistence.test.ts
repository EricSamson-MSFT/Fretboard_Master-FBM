import { describe, expect, it } from "vitest";
import { createCustomInstrument } from "./instruments";
import { INSTRUMENTS_STORAGE_KEY, loadCustomInstruments, saveCustomInstruments } from "./persistence";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("custom instrument persistence", () => {
  it("round-trips typed and legacy custom instruments through JSON storage", () => {
    const storage = memoryStorage();
    const instruments = [
      createCustomInstrument("Workshop Bass", ["C1", "G1", "D2", "A2"], 22, "beige", "bass"),
      createCustomInstrument("Guitar", ["D2", "A2", "D3", "G3", "B3", "E4"], 21, "natural", "guitar"),
      createCustomInstrument("Other", ["G3", "D4", "A4", "E5"], 20, "black"),
    ];
    saveCustomInstruments(storage, instruments);
    expect(storage.getItem(INSTRUMENTS_STORAGE_KEY)).toContain("Workshop Bass");
    expect(loadCustomInstruments(storage)).toEqual(instruments);
  });

  it("ignores malformed or invalid persisted data", () => {
    const storage = memoryStorage();
    storage.setItem(INSTRUMENTS_STORAGE_KEY, "{not-json");
    expect(loadCustomInstruments(storage)).toEqual([]);
  });
});
