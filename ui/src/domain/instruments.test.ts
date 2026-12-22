import { describe, expect, it } from "vitest";
import { createCustomInstrument, INSTRUMENT_PRESETS, validateInstrument } from "./instruments";

describe("instrument presets and validation", () => {
  it("provides the required guitar and bass presets", () => {
    expect(INSTRUMENT_PRESETS.map((instrument) => instrument.name)).toEqual([
      "Standard Guitar",
      "Drop D Guitar",
      "Standard 4-String Bass",
      "Standard 5-String Bass",
      "Standard 6-String Bass",
      "Drop D 4-String Bass",
    ]);
  });

  it("accepts alternate tunings", () => {
    const instrument = createCustomInstrument("Drop A 5", ["A0", "E1", "A1", "D2", "G2"], 24, "black");
    expect(validateInstrument(instrument).valid).toBe(true);
    expect(instrument.strings[0].openMidi).toBe(21);
  });

  it("rejects invalid string and fret counts", () => {
    const instrument = createCustomInstrument("Test", ["E2", "A2", "D3", "G3", "B3", "E4"], 24, "natural");
    instrument.strings = [];
    instrument.fretCount = 48;
    expect(validateInstrument(instrument).errors).toContain("String count must be between 4 and 8.");
  });
});
