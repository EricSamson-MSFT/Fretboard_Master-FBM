import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { messages } from "../i18n";
import { Fretboard } from "./Fretboard";

describe("Fretboard", () => {
  afterEach(cleanup);

  const inlayCases = [
    { instrument: { ...INSTRUMENT_PRESETS[2], fretCount: 21 }, showNotes: true },
    { instrument: INSTRUMENT_PRESETS[0], showNotes: true },
    { instrument: { ...INSTRUMENT_PRESETS[3], fretCount: 36 }, showNotes: false },
  ].flatMap(test => [false, true].map(leftHanded => ({ ...test, leftHanded })));

  it.each(inlayCases)("repeats inlays up to fret $instrument.fretCount (left-handed: $leftHanded)", ({ instrument, showNotes, leftHanded }) => {
    const { container } = render(
      <Fretboard
        t={messages.en}
        instrument={instrument}
        leftHanded={leftHanded}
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
    const frets = [3, 5, 7, 9, 12, 12, 15, 17, 19, 21, 24, 24, 27, 29, 31, 33, 36, 36]
      .filter(fret => fret <= instrument.fretCount);
    expect(dots).toHaveLength(frets.length);
    dots.forEach((dot, index) => {
      const fret = frets[index];
      const x = Number(dot.getAttribute("cx"));
      const y = Number(dot.getAttribute("cy"));
      expect(x).toBeCloseTo((wires[fret - 1] + wires[fret]) / 2);
      if (frets[index - 1] === fret) {
        expect(Number(dots[index - 1].getAttribute("cy"))).toBeLessThan(y);
      }
      const clearance = Math.min(...Array.from(notes, (note) =>
        Math.hypot(Number(note.getAttribute("cx")) - x, Number(note.getAttribute("cy")) - y)
          - Number(note.getAttribute("r")),
      ));
      expect(clearance).toBeGreaterThan(Number(dot.getAttribute("r")));
    });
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

  it("mirrors the neck and labels horizontally and tabs from the leftmost fret", async () => {
    const instrument = INSTRUMENT_PRESETS[3];
    const props = {
      t: messages.en, instrument, appearance: instrument.appearance, showNotes: true,
      selectedPosition: null, onPositionSelect: vi.fn(),
    };
    const { container, rerender } = render(<Fretboard {...props} />);
    const width = Number(screen.getByRole("group", { name: /interactive fretboard/i }).getAttribute("viewBox")?.split(" ")[2]);
    const points = () => [
      ...container.querySelector("polygon")!.getAttribute("points")!.trim().split(/\s+/).map(pair => pair.split(",").map(Number)),
      ...Array.from(container.querySelectorAll("line"), line => [
        [Number(line.getAttribute("x1")), Number(line.getAttribute("y1"))],
        [Number(line.getAttribute("x2")), Number(line.getAttribute("y2"))],
      ]).flat(),
      ...Array.from(container.querySelectorAll(".inlays circle"), dot => [
        Number(dot.getAttribute("cx")), Number(dot.getAttribute("cy")),
      ]),
      ...Array.from(container.querySelectorAll(".fret-number, .open-note"), label => [
        Number(label.getAttribute("x")), Number(label.getAttribute("y")),
      ]),
    ];
    const right = points();
    rerender(<Fretboard {...props} leftHanded />);
    expect(points()).toEqual(right.map(([x, y]) => [width - x, y]));
    await userEvent.tab();
    const first = screen.getByRole("button", { name: "String 5, fret 24, G4" });
    expect(first).toHaveFocus();
    expect(container.querySelector(".marker-note")?.getAttribute("x")).toBe(first.getAttribute("cx"));
    await userEvent.keyboard("{Enter}");
    expect(props.onPositionSelect).toHaveBeenCalledWith(expect.objectContaining({ stringIndex: 4, fret: 24 }));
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

    expect(screen.getByRole("group", { name: /standard guitar interactive fretboard/i })).toBeInTheDocument();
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
