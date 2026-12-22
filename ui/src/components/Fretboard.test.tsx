import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { messages } from "../i18n";
import { Fretboard } from "./Fretboard";

describe("Fretboard", () => {
  afterEach(cleanup);

  it.each([
    { instrument: INSTRUMENT_PRESETS[0], showNotes: true },
    { instrument: INSTRUMENT_PRESETS[3], showNotes: false },
  ])("places inlays between frets and clear of notes on $instrument.name", ({ instrument, showNotes }) => {
    const { container } = render(
      <Fretboard
        t={messages.en}
        instrument={instrument}
        appearance={instrument.appearance}
        showNotes={showNotes}
        selectedPosition={null}
        onPositionSelect={vi.fn()}
      />,
    );

    const dots = container.querySelectorAll(".inlays circle");
    const wires = Array.from(container.querySelectorAll("line"))
      .filter((line) => line.getAttribute("x1") === line.getAttribute("x2"))
      .map((line) => Number(line.getAttribute("x1")));
    const notes = container.querySelectorAll(".position-marker");
    const frets = [3, 5, 7, 9, 12, 12];
    expect(dots).toHaveLength(frets.length);
    dots.forEach((dot, index) => {
      const fret = frets[index];
      const x = Number(dot.getAttribute("cx"));
      const y = Number(dot.getAttribute("cy"));
      expect(x).toBeCloseTo((wires[fret - 1] + wires[fret]) / 2);
      const clearance = Math.min(...Array.from(notes, (note) =>
        Math.hypot(Number(note.getAttribute("cx")) - x, Number(note.getAttribute("cy")) - y)
          - Number(note.getAttribute("r")),
      ));
      expect(clearance).toBeGreaterThan(Number(dot.getAttribute("r")));
    });
    expect(Number(dots[4].getAttribute("cy"))).toBeLessThan(Number(dots[5].getAttribute("cy")));
  });

  it("keeps the nut narrower than the last fret and the notes centered on each string", () => {
    const instrument = INSTRUMENT_PRESETS[0];
    const { container } = render(
      <Fretboard
        t={messages.en}
        instrument={instrument}
        appearance={instrument.appearance}
        showNotes
        selectedPosition={null}
        onPositionSelect={vi.fn()}
      />,
    );
    const strings = Array.from(container.querySelectorAll("line"))
      .filter((line) => line.getAttribute("x1") !== line.getAttribute("x2"));
    const span = (end: string) => Number(strings.at(-1)?.getAttribute(end)) - Number(strings[0].getAttribute(end));
    expect(span("y1")).toBeLessThan(span("y2"));
    const notes = container.querySelectorAll(".position-marker");
    strings.forEach((line, row) => {
      const start = Number(line.getAttribute("y1"));
      const end = Number(line.getAttribute("y2"));
      for (let i = 0; i < instrument.fretCount; i++) {
        const note = notes[row * instrument.fretCount + i];
        const fraction = (Number(note.getAttribute("cx")) - Number(line.getAttribute("x1"))) /
          (Number(line.getAttribute("x2")) - Number(line.getAttribute("x1")));
        expect(Number(note.getAttribute("cy"))).toBeCloseTo(start + fraction * (end - start));
      }
    });
  });

  it("shows high E above low E and keeps selections tied to the original strings", async () => {
    const onPositionSelect = vi.fn();
    render(
      <Fretboard
        t={messages.en}
        instrument={INSTRUMENT_PRESETS[0]}
        appearance="natural"
        showNotes
        selectedPosition={null}
        onPositionSelect={onPositionSelect}
      />,
    );

    expect(screen.getByRole("img", { name: /standard guitar interactive fretboard/i })).toBeInTheDocument();
    const high = screen.getByRole("button", { name: "String 6, fret 1, F4" });
    const low = screen.getByRole("button", { name: "String 1, fret 1, F2" });
    const openY = (pitch: string) => Number(screen.getByText(pitch, { selector: "text" }).getAttribute("y"));
    expect(openY("E4")).toBeLessThan(openY("E2"));
    expect(Number(high.getAttribute("cy"))).toBeLessThan(Number(low.getAttribute("cy")));

    await userEvent.tab();
    expect(high).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onPositionSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ stringIndex: 5, fret: 1 }),
    );
    await userEvent.click(low);
    expect(onPositionSelect).toHaveBeenLastCalledWith(
      expect.objectContaining({ stringIndex: 0, fret: 1 }),
    );
  });
});
