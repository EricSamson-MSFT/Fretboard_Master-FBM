import { describe, expect, it } from "vitest";
import { formatPitch, midiToPitch, pitchAtOpenString, pitchNameToMidi } from "./pitch";

describe("pitch calculation", () => {
  it("converts standard open strings and frets to the correct MIDI pitch", () => {
    expect(pitchNameToMidi("E2")).toBe(40);
    expect(formatPitch(pitchAtOpenString(40, 12))).toBe("E3");
    expect(formatPitch(pitchAtOpenString(45, 3))).toBe("C3");
  });

  it("preserves note letter, accidental, octave, MIDI, and pitch class", () => {
    const pitch = midiToPitch(61);
    expect(pitch).toMatchObject({
      letter: "C",
      accidental: "#",
      octave: 4,
      midi: 61,
      pitchClass: { name: "C#", chroma: 1 },
    });
  });

  it("rejects invalid MIDI values", () => {
    expect(() => midiToPitch(-1)).toThrow(RangeError);
    expect(() => pitchNameToMidi("not-a-note")).toThrow(RangeError);
  });
});
