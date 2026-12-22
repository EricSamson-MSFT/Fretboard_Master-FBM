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

it("keeps a previous markers-only choice separate from the new global interval default", async () => {
  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  const scale = { enabled: true, parent: "G", familyId: "major", modeIndex: 1, display: "markers", hiddenDegrees: [3] };
  localStorage.setItem(key, JSON.stringify({ state: { scale }, version: 0 }));
  await useAppStore.persist.rehydrate();
  render(<App />);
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

it("restores language, handedness and degree notation without changing a custom instrument", async () => {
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

it("harmonizes the active mode independently of scale filters and guards non-heptatonic families", async () => {
  const user = userEvent.setup();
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
