import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { scalePaths } from "../domain/fingerings";
import { buildScale } from "../domain/scales";
import { messages } from "../i18n";
import { Fretboard } from "./Fretboard";

describe("Fretboard", () => {
  afterEach(cleanup);

  it.each([false, true])("has one tab stop for notes and the movable grip (left-handed: %s)", async leftHanded => {
    const user = userEvent.setup();
    const instrument = INSTRUMENT_PRESETS[2];
    const scale = buildScale("G", "major");
    const routes = scalePaths(instrument, scale, { direction: "mediant", extension: "auto" });
    const select = vi.fn();
    const move = vi.fn();
    const { container } = render(<>
      <Fretboard t={messages.en} instrument={instrument} leftHanded={leftHanded} appearance="natural" showNotes
        degrees={scale.degrees} selectedPosition={null} onPositionSelect={select} patternSteps={routes.steps}
        routes={routes} onAnchorChange={move} />
      <button>After neck</button>
    </>);
    await user.tab();
    const entry = screen.getByRole("button", { name: leftHanded ? "String 4, fret 24, G4" : "String 4, fret 0, G2" });
    expect(entry).toHaveFocus();
    expect(fireEvent.keyDown(entry, { key: "ArrowLeft" })).toBe(true);
    await user.keyboard("{ArrowRight}{ArrowDown}");
    const target = screen.getByRole("button", { name: leftHanded ? "String 3, fret 23, C#4" : "String 3, fret 1, D#2" });
    expect(target).toHaveFocus();
    expect(select).not.toHaveBeenCalled();
    await user.keyboard(" ");
    expect(select).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ stringIndex: 2, fret: leftHanded ? 23 : 1 }));
    await user.tab();
    expect(screen.getByText("After neck")).toHaveFocus();
    await user.tab({ shift: true });
    expect(target).toHaveFocus();
    await user.keyboard("{ArrowUp}{Home}{ArrowUp}");
    expect(screen.getByRole("button", { name: /Frets 2–5.*Drag/ })).toHaveFocus();
    expect(container.querySelectorAll('svg [tabindex="0"]')).toHaveLength(1);
    await user.keyboard(leftHanded ? "{ArrowLeft}" : "{ArrowRight}");
    expect(move).toHaveBeenCalledOnce();
    await user.keyboard("{ArrowDown}");
    expect(entry).toHaveFocus();
  });

  it.each([false, true])("previews a snapped scale and commits only on release (left-handed: %s)", leftHanded => {
    const instrument = INSTRUMENT_PRESETS[2];
    const scale = buildScale("G", "major");
    const routes = scalePaths(instrument, scale, { direction: "mediant", extension: "auto", complete: true });
    const onAnchorChange = vi.fn();
    const { container } = render(<Fretboard t={messages.en} instrument={instrument}
      leftHanded={leftHanded} appearance="natural" showNotes degrees={scale.degrees}
      selectedPosition={null} onPositionSelect={vi.fn()} patternSteps={routes.steps} routes={routes}
      onAnchorChange={onAnchorChange} />);
    const grip = screen.getByRole("button", { name: /Frets 2–5.*Drag/ });
    const svg = container.querySelector("svg")!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 180));
    Object.assign(grip, { setPointerCapture: vi.fn() });
    const pointer = { pointerId: 1, isPrimary: true, button: 0 };
    const drag = () => {
      fireEvent.pointerDown(grip, { ...pointer, clientX: 400 });
      fireEvent.pointerMove(grip, { ...pointer, clientX: leftHanded ? 250 : 550 });
    };
    drag();
    expect(grip).toHaveAccessibleName(/Frets 8–11/);
    expect(onAnchorChange).not.toHaveBeenCalled();
    fireEvent.pointerCancel(grip, pointer);
    expect(grip).toHaveAccessibleName(/Frets 2–5/);
    expect(onAnchorChange).not.toHaveBeenCalled();
    drag();
    fireEvent.pointerUp(grip, pointer);
    expect(onAnchorChange).toHaveBeenCalledExactlyOnceWith({ stringIndex: 1, fret: 10, hand: 8 }, null);
  });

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
