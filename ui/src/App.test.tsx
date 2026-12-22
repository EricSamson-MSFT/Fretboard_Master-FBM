import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { version } from "../../src-tauri/tauri.conf.json";
import App from "./App";
import { createCustomInstrument } from "./domain/instruments";
import { useAppStore } from "./state/appStore";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.persist.clearStorage();
  document.documentElement.lang = "en";
});

it("opens About in the current language and returns to the selected fret when closed", async () => {
  const user = userEvent.setup();
  render(<App />);
  const note = screen.getByRole("button", { name: "String 6, fret 2, F#4" });
  await user.click(note);
  await user.click(screen.getByRole("button", { name: "About" }));
  const about = screen.getByRole("dialog", { name: "About Fretboard Master" });
  expect(about).toHaveAccessibleDescription(/guitar or bass fretboard/i);
  expect(about).toHaveTextContent(`v${version}`);
  expect(about).toHaveTextContent("Erix");
  expect(about).toHaveTextContent("Apache License 2.0");
  expect(about).toHaveTextContent(/at your own risk.*author is not liable/i);
  await user.click(within(about).getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(note).toHaveClass("selected");

  await user.selectOptions(screen.getByLabelText("Language"), "fr");
  await user.click(screen.getByRole("button", { name: "À propos" }));
  const french = screen.getByRole("dialog", { name: "À propos Fretboard Master" });
  expect(french).toHaveTextContent("à vos propres risques");
  await user.click(within(french).getByRole("button", { name: "Fermer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("switches languages in place without losing the selected pitch", async () => {
  const user = userEvent.setup();
  render(<App />);
  const settings = screen.getByRole("group", { name: "Settings" });
  const language = within(settings).getByRole("combobox", { name: "Language" });
  expect(language).toHaveValue("en");
  await user.click(screen.getByRole("button", { name: "String 6, fret 2, F#4" }));

  for (const [code, preset, position] of [
    ["fr", "Guitare standard", "Corde 6, case 2, F#4"],
    ["es", "Guitarra estándar", "Cuerda 6, traste 2, F#4"],
    ["de", "Gitarre in Standardstimmung", "Saite 6, Bund 2, F#4"],
    ["it", "Chitarra standard", "Corda 6, tasto 2, F#4"],
    ["en", "Standard Guitar", "String 6, fret 2, F#4"],
  ]) {
    await user.selectOptions(language, code);
    expect(document.documentElement.lang).toBe(code);
    expect(screen.getByRole("heading", { name: preset })).toBeVisible();
    expect(screen.getByRole("button", { name: position })).toHaveClass("selected");
    expect(within(screen.getByRole("complementary")).getByText("F#4")).toBeVisible();
  }
});

it("switches handedness for all instruments without changing the selected note", async () => {
  const user = userEvent.setup();
  render(<App />);
  const settings = screen.getByRole("group", { name: "Settings" });
  const hand = within(settings).getByRole("combobox", { name: "Handedness" });
  expect(hand).toHaveDisplayValue("Right-handed");
  const note = screen.getByRole("button", { name: "String 6, fret 2, F#4" });
  const rightX = Number(note.getAttribute("cx"));
  await user.click(note);
  await user.selectOptions(hand, "Left-handed");
  expect(note).toHaveClass("selected");
  expect(Number(note.getAttribute("cx"))).toBeGreaterThan(rightX);
  expect(within(screen.getByRole("complementary")).getByText("F#4")).toBeVisible();

  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-4-standard");
  expect(hand).toHaveDisplayValue("Left-handed");
  const firstFret = screen.getByRole("button", { name: "String 1, fret 1, F1" });
  const lastFret = screen.getByRole("button", { name: "String 1, fret 24, E3" });
  expect(Number(firstFret.getAttribute("cx"))).toBeGreaterThan(Number(lastFret.getAttribute("cx")));
  await user.click(firstFret);
  await user.selectOptions(hand, "Right-handed");
  expect(firstFret).toHaveClass("selected");
  expect(Number(firstFret.getAttribute("cx"))).toBeLessThan(Number(lastFret.getAttribute("cx")));
});

it("rotates G major into A Dorian, filters every octave, and inspects open strings", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  const { container } = render(<App />);
  const board = container.querySelector(".fretboard-svg")!;
  const labels = () => Array.from(board.querySelectorAll(".marker-note"), (node) => node.textContent);
  const settings = screen.getByRole("group", { name: "Settings" });
  const display = within(settings).getByRole("combobox", { name: "Scale degrees" });
  const filters = within(screen.getByRole("group", { name: "Scale degrees" }));
  expect(display).toHaveDisplayValue("Intervals");
  expect(filters.getByRole("checkbox", { name: "Degree 3: 3" })).toBeChecked();
  expect(new Set(labels())).toEqual(new Set(["1", "2", "3", "4", "5", "6", "7"]));
  await user.selectOptions(display, "Notes");
  await user.selectOptions(screen.getByLabelText("Tonality"), "G");
  const mode = screen.getByRole("combobox", { name: "Mode" });
  expect(within(mode).getAllByRole("option").map(option => option.textContent)).toEqual([
    "G Ionian", "A Dorian", "B Phrygian", "C Lydian", "D Mixolydian", "E Aeolian", "F# Locrian",
  ]);
  const parentNotes = labels();
  await user.selectOptions(mode, "A Dorian");
  expect(labels()).toEqual(parentNotes);
  expect(screen.getByText("Key signature: F#")).toBeVisible();
  const open = screen.getByRole("button", { name: "String 2, fret 0, A2" });
  expect(open).toHaveClass("root");
  expect(board.querySelectorAll(".root")).toHaveLength(13);
  await user.click(open);
  expect(within(screen.getByRole("complementary")).getByText("A2")).toBeVisible();

  expect(filters.getByRole("checkbox", { name: "Degree 3: C" })).toBeChecked();
  await user.selectOptions(display, "Intervals");
  expect(new Set(labels())).toEqual(new Set(["1", "2", "b3", "4", "5", "6", "b7"]));
  expect(labels().filter(label => label === "b3")).toHaveLength(12);
  await user.click(filters.getByRole("checkbox", { name: "Degree 3: b3" }));
  expect(labels()).not.toContain("b3");
  expect(labels()).toHaveLength(parentNotes.length - 12);
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(labels()).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Show all" }));
  expect(labels()).toHaveLength(parentNotes.length);
  await user.click(screen.getByLabelText("Markers only"));
  await user.selectOptions(display, "Notes");
  expect(filters.getByRole("checkbox", { name: "Degree 3: C" })).toBeChecked();
  expect(labels()).toHaveLength(0);
  expect(board.querySelectorAll(".member, .root")).toHaveLength(parentNotes.length);
  await user.click(screen.getByLabelText("Markers only"));
  expect(labels()).toEqual(parentNotes);
});

it("starts each new tonality on the first mode of the active family", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("advanced");
  render(<App />);
  const tonality = screen.getByLabelText("Tonality");
  const mode = screen.getByLabelText("Mode");
  await user.selectOptions(mode, "D Dorian");
  await user.selectOptions(tonality, "G");
  expect(mode).toHaveDisplayValue("G Ionian");
  expect(screen.getByRole("button", { name: "String 4, fret 0, G3" })).toHaveClass("root");
  await user.selectOptions(mode, "A Dorian");
  expect(mode).toHaveDisplayValue("A Dorian");

  await user.selectOptions(screen.getByLabelText("Scale family"), "harmonic minor");
  await user.selectOptions(mode, "4");
  await user.selectOptions(tonality, "A");
  expect(mode).toHaveDisplayValue("A Harmonic minor");
});

it("respells a selection without moving it and clears stale filters on family changes", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  render(<App />);
  const tonality = screen.getByLabelText("Tonality");
  const mode = screen.getByLabelText("Mode");
  await user.selectOptions(tonality, "C#");
  const note = screen.getByRole("button", { name: "String 5, fret 1, B#3" });
  await user.click(note);
  const inspector = within(screen.getByRole("complementary"));
  expect(inspector.getByText("B#3")).toBeVisible();
  await user.selectOptions(tonality, "Db");
  expect(note).toHaveAccessibleName("String 5, fret 1, C4");
  expect(inspector.getByText("C4")).toBeVisible();
  expect(inspector.getByText("60")).toBeVisible();
  await user.selectOptions(mode, "6");
  await user.click(screen.getByRole("button", { name: "Clear" }));
  await user.selectOptions(screen.getByLabelText("Scale family"), "minor pentatonic");
  expect(mode).toHaveDisplayValue("Db Minor pentatonic");
  expect(screen.getAllByRole("checkbox", { name: /^Degree /, checked: true })).toHaveLength(5);
  await user.click(screen.getByRole("checkbox", { name: "Show scale" }));
  expect(mode).not.toBeInTheDocument();
  expect(screen.getByRole("checkbox", { name: "Show note names" })).toBeChecked();
  expect(note).toHaveClass("selected");
});

it("applies the same scale to Drop D bass, including the open and last frets", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Tonality"), "D");
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-4-standard");
  await user.selectOptions(screen.getByRole("combobox", { name: "Tuning" }), "Drop D");
  expect(screen.getByRole("button", { name: "String 1, fret 0, D1" })).toHaveClass("root");
  expect(screen.getByRole("button", { name: "String 1, fret 24, D3" })).toHaveClass("root");
});

it("uses the type and count for tuning defaults and keeps manual pitch edits", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Custom instrument" }));
  const editor = within(screen.getByRole("dialog"));
  const type = editor.getByLabelText("Instrument type");
  const count = editor.getByLabelText("Strings");
  const values = () => editor.getAllByRole<HTMLInputElement>("textbox", { name: /^String \d+$/ }).map(input => input.value);
  expect(type).toHaveDisplayValue("Guitar");
  expect(values()).toEqual(["E2", "A2", "D3", "G3", "B3", "E4"]);
  await user.selectOptions(type, "Bass");
  expect(values()).toEqual(["B0", "E1", "A1", "D2", "G2", "C3"]);
  await user.clear(count);
  await user.type(count, "5");
  expect(values()).toEqual(["B0", "E1", "A1", "D2", "G2"]);
  await user.clear(count);
  await user.type(count, "4");
  expect(values()).toEqual(["E1", "A1", "D2", "G2"]);
  await user.clear(editor.getByLabelText("String 1"));
  await user.type(editor.getByLabelText("String 1"), "Eb1");
  await user.clear(editor.getByLabelText("Frets"));
  await user.type(editor.getByLabelText("Frets"), "21");
  await user.click(editor.getByText("Save instrument"));
  expect(useAppStore.getState().selectedInstrument).toMatchObject({ kind: "bass", isPreset: false, fretCount: 21 });
  expect(useAppStore.getState().customInstruments[0].strings[0]).toMatchObject({ openPitchName: "Eb1", openMidi: 27 });
});

it("retunes a custom bass and its diagrams without replacing the saved instrument", async () => {
  const user = userEvent.setup();
  const bass = createCustomInstrument("My 21-fret bass", ["Eb1", "A1", "D2", "G2"], 21, "black", "bass");
  useAppStore.getState().saveCustomInstrument(bass);
  useAppStore.getState().selectInstrument(bass);
  render(<App />);
  const tuning = screen.getByRole("combobox", { name: "Tuning" });
  expect(tuning).toHaveDisplayValue("Saved tuning");
  await user.selectOptions(screen.getByLabelText("Fretboard"), "beige");
  await user.selectOptions(tuning, "Standard");
  expect(screen.getByRole("button", { name: "String 1, fret 0, E1" })).toBeVisible();
  await user.selectOptions(tuning, "Drop D");
  expect(screen.getByRole("heading", { name: bass.name })).toBeVisible();
  expect(screen.getByLabelText("Fretboard")).toHaveValue("beige");
  expect(screen.getByRole("button", { name: "String 1, fret 21, B2" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "String 1, fret 0, D1" }));
  await user.type(screen.getByLabelText("Diagram name"), "Drop D example");
  await user.click(screen.getByText("Save diagram"));
  await restartApp();
  const restored = screen.getByRole("combobox", { name: "Tuning" });
  expect(restored).toHaveDisplayValue("Drop D");
  await user.selectOptions(restored, "Saved tuning");
  expect(useAppStore.getState().selectedInstrument).toEqual(bass);
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Drop D example");
  await user.click(screen.getByText("Load"));
  expect(restored).toHaveDisplayValue("Drop D");
  expect(screen.getByRole("button", { name: "String 1, fret 0, D1" })).toHaveClass("selected");
  expect(useAppStore.getState().customInstruments).toEqual([bass]);
});

it("confirms deletion by instrument ID and removes only its diagrams, including alternate tunings", async () => {
  const user = userEvent.setup();
  const bass = createCustomInstrument("Studio bass", ["E1", "A1", "D2", "G2"], 21, "black", "bass");
  const other = createCustomInstrument("Studio bass", ["E1", "A1", "D2", "G2"], 24, "natural", "bass");
  const store = useAppStore.getState();
  store.saveCustomInstrument(other);
  store.saveCustomInstrument(bass);
  store.selectInstrument(other);
  store.saveDiagram("Keep this");
  store.selectInstrument(bass);
  store.saveDiagram("Standard exercise");
  render(<App />);
  await user.selectOptions(screen.getByRole("combobox", { name: "Tuning" }), "Drop D");
  await user.click(screen.getByRole("button", { name: "String 1, fret 0, D1" }));
  await user.type(screen.getByLabelText("Diagram name"), "Drop D exercise");
  await user.click(screen.getByText("Save diagram"));
  const remove = screen.getByRole("button", { name: "Delete instrument" });
  await user.click(remove);
  const dialog = within(screen.getByRole("dialog", { name: "Delete “Studio bass”?" }));
  expect(dialog.getAllByRole("listitem").map(item => item.textContent)).toEqual(["Standard exercise", "Drop D exercise"]);
  await user.click(dialog.getByText("Cancel"));
  expect(useAppStore.getState().diagrams).toHaveLength(3);
  expect(useAppStore.getState().customInstruments).toHaveLength(2);
  await user.click(remove);
  await user.click(screen.getByText("Delete instrument and diagrams"));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Saved diagrams" })).toHaveValue("");
  expect(screen.getByText("Delete")).toBeDisabled();
  await restartApp();
  expect(useAppStore.getState().customInstruments).toEqual([other]);
  expect(useAppStore.getState().diagrams.map(item => item.name)).toEqual(["Keep this"]);
  expect(useAppStore.getState().selectedPosition).toBeNull();
  expect(screen.getByRole("combobox", { name: "Instrument" })).toHaveValue("bass-4-drop-d");
  expect(screen.queryByRole("button", { name: "Delete instrument" })).not.toBeInTheDocument();
  expect(() => store.deleteCustomInstrument("bass-4-drop-d")).toThrow(/custom instrument/);
});

it("restores the instrument, position and diagrams when deletion cannot be saved", async () => {
  const user = userEvent.setup();
  const instrument = createCustomInstrument("Legacy", ["E1", "A1", "D2", "G2"], 21, "black");
  const store = useAppStore.getState();
  store.saveCustomInstrument(instrument);
  store.selectInstrument(instrument);
  store.saveDiagram("Practice");
  render(<App />);
  await user.click(screen.getByRole("button", { name: "String 1, fret 0, E1" }));
  const before = useAppStore.getState();
  await user.click(screen.getByRole("button", { name: "Delete instrument" }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new DOMException("Storage full", "QuotaExceededError");
  });
  await user.click(screen.getByText("Delete instrument and diagrams"));
  expect(screen.getByRole("alert")).toHaveTextContent("Could not delete the instrument");
  expect(useAppStore.getState()).toEqual(before);
  await restartApp();
  expect(screen.getByRole("heading", { name: "Legacy" })).toBeVisible();
  expect(screen.getByRole("option", { name: "Practice" })).toBeInTheDocument();
});

it("deletes a custom instrument without diagrams and falls back to a preset", async () => {
  const user = userEvent.setup();
  const guitar = createCustomInstrument("Seven", ["B1", "E2", "A2", "D3", "G3", "B3", "E4"], 24, "black", "guitar");
  const store = useAppStore.getState();
  store.saveCustomInstrument(guitar);
  store.selectInstrument(guitar);
  render(<App />);
  await user.click(screen.getByRole("button", { name: "Delete instrument" }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryByRole("list")).not.toBeInTheDocument();
  await user.click(dialog.getByRole("button", { name: "Delete instrument" }));
  expect(useAppStore.getState().customInstruments).toHaveLength(0);
  expect(screen.getByRole("combobox", { name: "Instrument" })).toHaveValue("guitar-standard");
});

it("offers compatible presets for an older untyped instrument without guessing its tuning", async () => {
  const user = userEvent.setup();
  const original = createCustomInstrument("Legacy", ["E2", "A2", "D3", "G3"], 21, "natural");
  useAppStore.getState().saveCustomInstrument(original);
  useAppStore.getState().selectInstrument(original);
  render(<App />);
  const tuning = screen.getByRole("combobox", { name: "Tuning" });
  expect(tuning).toHaveDisplayValue("Saved tuning");
  await user.selectOptions(tuning, "Drop D 4-String Bass");
  expect(useAppStore.getState().selectedInstrument.strings[0].openPitchName).toBe("D1");
  await user.selectOptions(tuning, "Saved tuning");
  expect(useAppStore.getState().selectedInstrument).toEqual(original);
});

it("keeps a previous markers-only choice separate from the new global interval default", async () => {
  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  const scale = { enabled: true, parent: "G", familyId: "major", modeIndex: 1, display: "markers", hiddenDegrees: [3] };
  localStorage.setItem(key, JSON.stringify({ state: { scale }, version: 0 }));
  await useAppStore.persist.rehydrate();
  render(<App />);
  expect(screen.getByLabelText("Player level")).toHaveDisplayValue("Advanced");
  expect(screen.getByLabelText("Markers only")).toBeChecked();
  expect(screen.getByRole("combobox", { name: "Scale degrees" })).toHaveValue("intervals");
  expect(screen.getByRole("checkbox", { name: "Degree 3: b3" })).not.toBeChecked();
});

async function restartApp() {
  cleanup();
  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  const saved = localStorage.getItem(key);
  if (!saved) throw new Error("Preferences were not saved");
  useAppStore.setState(useAppStore.getInitialState(), true);
  localStorage.setItem(key, saved);
  await useAppStore.persist.rehydrate();
  render(<App />);
}

it("starts new players with a guided scale and keeps natural minor relative to the parent", async () => {
  const user = userEvent.setup();
  render(<App />);
  const settings = within(screen.getByRole("group", { name: "Settings" }));
  expect(settings.getByLabelText("Player level")).toHaveDisplayValue("Beginner");
  const family = screen.getByLabelText("Scale family");
  expect(within(family).queryByRole("option", { name: "Minor blues" })).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Markers only")).not.toBeInTheDocument();
  expect(screen.queryByText("Clear")).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Mode"), "A Natural minor");
  expect(screen.getByText(/Find A \(1\) on the neck/)).toBeVisible();
  const root = screen.getByRole("button", { name: "String 2, fret 0, A2" });
  expect(root).toHaveClass("root");
  await user.click(root);
  expect(screen.getByText(/You found A.*find B \(2\) next/)).toBeVisible();
  await user.selectOptions(family, "minor pentatonic");
  expect(screen.queryByLabelText("Mode")).not.toBeInTheDocument();
  expect(screen.getByText("C Minor pentatonic")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  expect(within(screen.getByLabelText("Chord quality")).getAllByRole("option")).toHaveLength(2);
  expect(screen.queryByLabelText("Build from")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Inversion")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Arpeggio" })).not.toBeInTheDocument();
  expect(screen.getByRole("list", { name: "Arpeggio" })).toBeVisible();
});

it("guides beginners through one octave on the mirrored neck without changing the degree setting", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const system = screen.getByRole("combobox", { name: "Fingering" });
  expect(system).toHaveValue("full");
  expect(within(system).getAllByRole("option").map(item => item.textContent)).toEqual(["Full neck", "Guided position"]);
  await user.selectOptions(system, "position");
  expect(container.querySelectorAll(".marker-note")).toHaveLength(8);
  expect(screen.getByText("Next: string 2, fret 3, finger 2.")).toBeVisible();
  const first = screen.getByRole("button", { name: "String 2, fret 3, C3" });
  expect(first).toHaveClass("root");
  expect(first).toHaveAttribute("aria-description", expect.stringContaining("Finger 2"));
  const x = Number(first.getAttribute("cx"));
  await user.selectOptions(screen.getByLabelText("Handedness"), "left");
  expect(Number(first.getAttribute("cx"))).toBeCloseTo(1000 - x);
  await user.click(screen.getByLabelText("Finger numbers"));
  const label = container.querySelector(`.marker-note[x="${first.getAttribute("cx")}"][y="${Number(first.getAttribute("cy")) + 4}"]`);
  expect(label).toHaveTextContent("2");
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(first).toHaveClass("selected");
  expect(screen.getByText("Next: string 2, fret 5, finger 4.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Previous note" }));
  expect(screen.getByText(/Octave reached/)).toBeVisible();
  await user.selectOptions(system, "full");
  expect(screen.getByLabelText("Scale degrees", { selector: "select" })).toHaveValue("intervals");
  expect(container.querySelectorAll(".marker-note").length).toBeGreaterThan(8);
});

it("adapts Intermediate patterns to the tuning and scale, and steps only through visible notes", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("Player level"), "intermediate");
  const system = screen.getByRole("combobox", { name: "Fingering" });
  await user.selectOptions(system, "caged");
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^C · Frets 0–3/);
  await user.selectOptions(screen.getByRole("combobox", { name: "Tuning" }), "Drop D");
  expect(system).toHaveValue("full");
  expect(within(system).queryByText("CAGED")).not.toBeInTheDocument();
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-4-standard");
  await user.selectOptions(system, "three");
  expect(container.querySelectorAll(".marker-note")).toHaveLength(12);
  await user.click(screen.getByRole("checkbox", { name: "Degree 1: 1" }));
  expect(container.querySelectorAll(".position-marker.root")).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(useAppStore.getState().selectedPosition).toMatchObject({ stringIndex: 0, fret: 10 });
  await user.click(screen.getByText("Clear"));
  expect(screen.getByRole("button", { name: /Next note/ })).toBeDisabled();
  await user.selectOptions(screen.getByLabelText("Scale family"), "minor blues");
  expect(system).toHaveValue("full");
  expect(within(system).queryByText("3 notes per string")).not.toBeInTheDocument();
  await user.selectOptions(system, "bass");
  await user.click(screen.getByLabelText("Finger numbers"));
  expect(container.querySelectorAll(".marker-note")).toHaveLength(7);
  expect(Array.from(container.querySelectorAll(".marker-note"), el => el.textContent)).not.toContain("3");
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  expect(system).not.toBeInTheDocument();
});

it("restores a saved shape and its level after restarting, without exposing CAGED to beginners", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Player level"), "intermediate");
  await user.selectOptions(screen.getByLabelText("Fingering", { selector: "select" }), "caged");
  await user.selectOptions(screen.getByLabelText("Pattern"), "3");
  await user.click(screen.getByLabelText("Finger numbers"));
  await user.type(screen.getByLabelText("Diagram name"), "E shape");
  await user.click(screen.getByText("Save diagram"));
  await user.selectOptions(screen.getByLabelText("Player level"), "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Intermediate");
  await restartApp();
  await user.selectOptions(screen.getByLabelText("Player level"), "intermediate");
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^E · Frets 7–10/);
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-5-standard");
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "E shape");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^E · Frets 7–10/);
  expect(screen.getByLabelText("Finger numbers")).toBeChecked();
  await user.selectOptions(screen.getByLabelText("Language"), "fr");
  expect(screen.getByRole("combobox", { name: "Doigté" })).toHaveValue("caged");
});

it("limits intermediate choices and restores advanced work after switching levels and restarting", async () => {
  const user = userEvent.setup();
  render(<App />);
  const level = screen.getByLabelText("Player level");
  const view = screen.getByLabelText("View");
  await user.selectOptions(level, "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "harmonic minor");
  await user.selectOptions(screen.getByLabelText("Mode"), "4");
  await user.selectOptions(view, "chords");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "dim7");
  await user.selectOptions(screen.getByLabelText("Inversion"), "3");
  await user.click(screen.getByLabelText("Markers only"));
  await user.selectOptions(level, "intermediate");
  const quality = screen.getByLabelText("Chord quality");
  expect(quality).toHaveValue("dim");
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
  expect(screen.getByLabelText("Markers only")).not.toBeChecked();
  expect(within(quality).queryByRole("option", { name: /dim7/ })).not.toBeInTheDocument();
  await user.selectOptions(quality, "m7b5");
  expect(screen.getByText("Cm7b5 · Half-diminished")).toBeVisible();
  await user.selectOptions(view, "scales");
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("C Ionian");
  const family = screen.getByLabelText("Scale family");
  expect(within(family).queryByRole("option", { name: "Harmonic minor" })).not.toBeInTheDocument();
  await user.selectOptions(family, "minor blues");
  await user.selectOptions(level, "beginner");
  await restartApp();
  expect(screen.getByLabelText("Player level")).toHaveValue("beginner");
  await user.selectOptions(screen.getByLabelText("Player level"), "advanced");
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("G Phrygian dominant");
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  expect(screen.getByLabelText("Chord quality")).toHaveValue("dim7");
  expect(screen.getByLabelText("Inversion")).toHaveValue("3");
  expect(screen.getByLabelText("Markers only")).toBeChecked();
});

it("keeps the scale chord but adapts the remembered direct quality for Intermediate", async () => {
  const user = userEvent.setup();
  render(<App />);
  const level = screen.getByLabelText("Player level");
  await user.selectOptions(level, "advanced");
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "dim7");
  const source = screen.getByLabelText("Build from");
  await user.selectOptions(source, "scale");
  await user.selectOptions(screen.getByLabelText("Degree"), "2");
  await user.selectOptions(level, "intermediate");
  expect(screen.getByLabelText("Degree")).toHaveValue("2");
  await user.selectOptions(source, "direct");
  expect(screen.getByLabelText("Chord quality")).toHaveValue("dim");
  expect(screen.getByText("Cdim · Diminished")).toBeVisible();
});

it("keeps the sounding root when simplifying a returning player's scale-derived seventh", async () => {
  const initial = useAppStore.getInitialState();
  const state = {
    scale: { ...initial.scale, parent: "C#" },
    chord: { ...initial.chord, enabled: true, source: "scale", scaleDegree: 3, size: 4, inversion: 2 },
  };
  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  localStorage.setItem(key, JSON.stringify({ version: 0, state }));
  await useAppStore.persist.rehydrate();
  render(<App />);
  const level = screen.getByLabelText("Player level");
  expect(level).toHaveValue("advanced");
  expect(screen.getByLabelText("Degree")).toHaveDisplayValue("3 · E#m7");
  await userEvent.selectOptions(level, "beginner");
  expect(screen.getByLabelText("Root")).toHaveValue("F");
  expect(screen.getByLabelText("Chord quality")).toHaveValue("m");
  expect(screen.queryByLabelText("Inversion")).not.toBeInTheDocument();
  await userEvent.selectOptions(level, "advanced");
  expect(screen.getByLabelText("Degree")).toHaveDisplayValue("3 · E#m7");
  expect(screen.getByLabelText("Inversion")).toHaveValue("2");
});

it("keeps incompatible diagrams intact and explains how to open them", async () => {
  const user = userEvent.setup();
  render(<App />);
  const level = screen.getByLabelText("Player level");
  await user.selectOptions(level, "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "melodic minor");
  await user.type(screen.getByLabelText("Diagram name"), "Jazz");
  await user.click(screen.getByText("Save diagram"));
  await user.selectOptions(level, "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Advanced");
  expect(() => useAppStore.getState().loadDiagram("Jazz")).toThrow(/higher player level/);
  await user.selectOptions(level, "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "major");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Scale family")).toHaveValue("melodic minor");
  expect(level).toHaveValue("advanced");
});

it("restores language, handedness and degree notation without changing a custom instrument", async () => {
  useAppStore.getState().setPlayerLevel("advanced");
  const custom = createCustomInstrument("My Jazz Bass", ["E1", "A1", "D2", "G2"], 20, "black");
  useAppStore.getState().saveCustomInstrument(custom);
  useAppStore.getState().selectInstrument(custom);
  render(<App />);
  await userEvent.selectOptions(screen.getByLabelText("Handedness"), "left");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Scale degrees" }), "notes");
  await userEvent.selectOptions(screen.getByLabelText("Scale family"), "harmonic minor");
  await userEvent.selectOptions(screen.getByLabelText("Mode"), "4");
  await userEvent.click(screen.getByRole("checkbox", { name: /^Degree 2:/ }));
  await userEvent.selectOptions(screen.getByLabelText("Language"), "fr");
  await restartApp();
  expect(screen.getByLabelText("Langue")).toHaveValue("fr");
  expect(screen.getByLabelText("Main dominante")).toHaveDisplayValue("Gaucher");
  expect(screen.getByRole("combobox", { name: "Degrés de la gamme" })).toHaveValue("notes");
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("G Phrygien dominant");
  expect(screen.getByRole("checkbox", { name: "Degré 2: Ab" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Corde 4, case 0, G2" })).toHaveClass("root");
  expect(useAppStore.getState().customInstruments).toEqual([custom]);
  expect(screen.getByRole("heading", { name: "My Jazz Bass" })).toBeVisible();
  expect(screen.getByRole("group", { name: /Manche interactif : My Jazz Bass/ })).toBeVisible();
});

it("keeps the harmonic root while inverting, filtering and stepping through a direct chord", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "maj7");
  const inversion = screen.getByLabelText("Inversion");
  await user.selectOptions(inversion, "1");
  const steps = within(screen.getByRole("list", { name: "Arpeggio" }));
  const sequence = () => steps.getAllByRole("button").map(button => button.textContent);
  expect(sequence()).toEqual(["E2", "G2", "B2", "C3", "E3"]);
  expect(screen.getByRole("button", { name: "String 1, fret 0, E2" })).toHaveClass("bass");
  expect(screen.getByRole("button", { name: "String 2, fret 3, C3" })).toHaveClass("root");
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 5: 5" }));
  expect(sequence()).toEqual(["E2", "B2", "C3", "E3"]);
  expect(screen.getByRole("button", { name: "String 1, fret 3, G2" })).toHaveClass("muted");
  await user.selectOptions(screen.getByRole("combobox", { name: "Arpeggio" }), "down");
  expect(sequence()).toEqual(["E3", "C3", "B2", "E2"]);
  await user.click(steps.getByRole("button", { name: "E3" }));
  expect(container.querySelectorAll(".unison")).toHaveLength(3);
  expect(within(screen.getByRole("complementary")).getByText("E3")).toBeVisible();
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 3: 3" }));
  expect(inversion).toHaveValue("0");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "m");
  expect(within(inversion).getAllByRole("option")).toHaveLength(3);
  expect(sequence()).toEqual(["C4", "G3", "Eb3", "C3"]);
});

it("shows beginner triad grips and targets only their exact strings when stepping", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  expect(screen.queryByLabelText("Voicing")).not.toBeInTheDocument();
  expect(screen.queryByText("Octave shifts")).not.toBeInTheDocument();
  const shape = screen.getByLabelText("Chord shape");
  expect(shape).toHaveDisplayValue("Full neck");
  await user.selectOptions(shape, "0");
  expect(shape).toHaveDisplayValue(/× 3 2 0 × ×/);
  expect(screen.getByLabelText("Finger numbers")).toBeChecked();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(3);
  const sequence = within(screen.getByRole("list", { name: "Arpeggio" }));
  expect(sequence.getAllByRole("button").map(button => button.textContent)).toEqual(["C3", "E3", "G3"]);
  const root = screen.getByRole("button", { name: "String 2, fret 3, C3" });
  const x = Number(root.getAttribute("cx"));
  await user.selectOptions(screen.getByLabelText("Handedness"), "left");
  expect(Number(root.getAttribute("cx"))).toBeCloseTo(1000 - x);
  await user.click(sequence.getByText("C3"));
  expect(root).toHaveClass("selected", "root");
  expect(screen.getByRole("button", { name: "String 1, fret 8, C3" })).toHaveClass("muted");
  await user.click(sequence.getByText("G3"));
  expect(screen.getByRole("button", { name: "String 4, fret 0, G3" })).toHaveClass("selected");
  expect(within(screen.getByRole("complementary")).getByText("Finger")).toBeVisible();
  await user.selectOptions(shape, "-1");
  expect(sequence.getAllByRole("button")).toHaveLength(4);
});

it("keeps Drop 2 in Intermediate and explains unavailable bass shapes without faking a grip", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("Player level"), "intermediate");
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-4-standard");
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "maj7");
  const voicing = screen.getByLabelText("Voicing");
  expect(within(voicing).getAllByRole("option").map(o => o.textContent)).toEqual(["Close", "Drop 2"]);
  expect(screen.queryByText("Octave shifts")).not.toBeInTheDocument();
  await user.selectOptions(voicing, "drop2");
  await user.selectOptions(screen.getByLabelText("Chord shape"), "0");
  expect(screen.getByText(/Bass: C · C2 – G2 – B2 – E3/)).toBeVisible();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(4);
  await user.selectOptions(screen.getByLabelText("Inversion"), "1");
  expect(screen.getByText("Cmaj7/E · Major seventh")).toBeVisible();
  expect(screen.getByLabelText("Chord shape")).toBeDisabled();
  expect(screen.getByText(/No shape fits/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Inversion"), "2");
  expect(screen.getByLabelText("Chord shape")).toBeEnabled();
  expect(screen.getByText("Cmaj7/G · Major seventh")).toBeVisible();
  expect(container.querySelectorAll(".position-marker.bass")).toHaveLength(1);
});

it("restores Advanced drop shapes and octave shifts and guards saved diagrams on downgrade", async () => {
  const user = userEvent.setup();
  render(<App />);
  const level = screen.getByLabelText("Player level");
  await user.selectOptions(level, "advanced");
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  await user.selectOptions(screen.getByLabelText("Structure"), "4");
  const voicing = screen.getByLabelText("Voicing");
  await user.selectOptions(voicing, "drop24");
  expect(screen.getByText(/C3 – G3 – E4 – B4/)).toBeVisible();
  await user.selectOptions(voicing, "drop3");
  expect(screen.getByText(/C3 – B3 – E4 – G4/)).toBeVisible();
  await user.click(screen.getByText("Octave shifts"));
  expect(within(screen.getByLabelText("B · 7")).getByText("-1")).toBeDisabled();
  await user.selectOptions(screen.getByLabelText("G · 5"), "-1");
  expect(screen.getByText(/C3 – G3 – B3 – E4/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Chord shape"), "1");
  const savedShape = screen.getByLabelText<HTMLSelectElement>("Chord shape").selectedOptions[0].textContent;
  await user.type(screen.getByLabelText("Diagram name"), "Spread");
  await user.click(screen.getByText("Save diagram"));
  await user.selectOptions(level, "intermediate");
  expect(voicing).toHaveValue("close");
  expect(screen.getByRole("status")).toHaveTextContent("Advanced");
  expect(screen.getByText("Load")).toBeDisabled();
  await user.selectOptions(level, "advanced");
  expect(voicing).toHaveValue("drop3");
  expect(screen.getByLabelText("G · 5")).toHaveValue("-1");
  await user.selectOptions(screen.getByLabelText("Structure"), "3");
  expect(voicing).toHaveValue("close");
  expect(screen.getByLabelText("G · 5")).toHaveValue("0");
  await restartApp();
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Spread");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Voicing")).toHaveValue("drop3");
  expect(screen.getByLabelText<HTMLSelectElement>("Chord shape").selectedOptions[0].textContent).toBe(savedShape);
  await user.click(screen.getByText(/Octave shifts/));
  expect(screen.getByLabelText("G · 5")).toHaveValue("-1");
  await user.click(screen.getByText("Reset shifts"));
  expect(screen.getByLabelText("G · 5")).toHaveValue("0");
});

it("harmonizes the active mode independently of scale filters and guards non-heptatonic families", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  render(<App />);
  const view = screen.getByLabelText("View");
  await user.selectOptions(screen.getByLabelText("Mode"), "D Dorian");
  await user.click(screen.getByRole("button", { name: "Clear" }));
  await user.selectOptions(view, "chords");
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  await user.selectOptions(screen.getByLabelText("Structure"), "4");
  expect(screen.getByText("Dm7 · Minor seventh")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Degree"), "4");
  expect(screen.getByText("G7 · Dominant seventh")).toBeVisible();
  await user.selectOptions(view, "scales");
  expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
  await user.selectOptions(screen.getByLabelText("Scale family"), "major pentatonic");
  await user.selectOptions(view, "chords");
  expect(screen.getByRole("option", { name: /Current scale/ })).toBeDisabled();
  expect(screen.getByLabelText("Build from")).toHaveValue("direct");
});

it("recalls a custom-instrument chord diagram after restart without changing global preferences", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  const custom = createCustomInstrument("My bass", ["D1", "A1", "D2", "G2"], 20, "black");
  useAppStore.getState().saveCustomInstrument(custom);
  useAppStore.getState().selectInstrument(custom);
  render(<App />);
  await user.selectOptions(screen.getByLabelText("View"), "chords");
  await user.selectOptions(screen.getByLabelText("Root"), "D");
  await user.selectOptions(screen.getByLabelText("Inversion"), "1");
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 5: 5" }));
  await user.click(screen.getByRole("button", { name: "String 1, fret 4, F#1" }));
  await user.type(screen.getByLabelText("Diagram name"), "D without fifth");
  await user.click(screen.getByText("Save diagram"));
  await user.selectOptions(screen.getByLabelText("View"), "scales");
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "guitar-standard");
  await user.selectOptions(screen.getByLabelText("Handedness"), "left");
  await user.selectOptions(screen.getByRole("combobox", { name: "Scale degrees" }), "notes");
  await restartApp();
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "D without fifth");
  await user.click(screen.getByText("Load"));
  expect(screen.getByText("D/F# · Major")).toBeVisible();
  expect(screen.getByRole("checkbox", { name: "Chord tone 5: A" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "String 1, fret 4, F#1" })).toHaveClass("selected");
  expect(screen.getByLabelText("Handedness")).toHaveValue("left");
  expect(screen.getByRole("heading", { name: "My bass" })).toBeVisible();
  await user.click(screen.getByText("Delete"));
  await user.click(screen.getByText("Confirm deletion"));
  await restartApp();
  expect(screen.getByRole("combobox", { name: "Saved diagrams" })).toBeDisabled();
});

it("does not overwrite a named scale diagram or list a failed save", async () => {
  const user = userEvent.setup();
  render(<App />);
  const input = screen.getByLabelText("Diagram name");
  const save = screen.getByText("Save diagram");
  const library = screen.getByRole("combobox", { name: "Saved diagrams" });
  await user.type(input, "First");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new DOMException("Storage full", "QuotaExceededError");
  });
  await user.click(save);
  expect(screen.getByRole("status")).toHaveTextContent("Could not save");
  expect(library).toBeDisabled();
  await user.click(save);
  await user.selectOptions(screen.getByLabelText("Tonality"), "F");
  await user.type(input, " First ");
  await user.click(save);
  expect(screen.getByRole("status")).toHaveTextContent("already exists");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Tonality")).toHaveValue("C");
});
