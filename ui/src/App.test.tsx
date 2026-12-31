import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { clearMocks, mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import { version } from "../../src-tauri/tauri.conf.json";
import App from "./App";
import { AudioEngine } from "./audioEngine";
import { AppTitleBar } from "./components/AppTitleBar";
import { createCustomInstrument, INSTRUMENT_PRESETS } from "./domain/instruments";
import { messages } from "./i18n";
import { useAppStore } from "./state/appStore";

type User = ReturnType<typeof userEvent.setup>;

async function openSettings(user: User) {
  const t = messages[useAppStore.getState().language];
  await user.click(screen.getByRole("button", { name: t.settings }));
  return within(screen.getByRole("dialog", { name: t.settings }));
}

async function done(user: User) {
  await user.click(screen.getByRole("button", { name: messages[useAppStore.getState().language].ui.done }));
}

async function setting(user: User, name: string, value: string) {
  const settings = await openSettings(user);
  await user.selectOptions(settings.getByRole("combobox", { name }), value);
  await done(user);
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

function display(name: string) {
  return screen.getByRole("radio", { name });
}

function filters() {
  return screen.getByRole("button", { name: /^Filters/ });
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  clearMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.persist.clearStorage();
  document.documentElement.lang = "en";
});

it("moves focus between tabs without saving a view until the player activates it", async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.getByRole("tabpanel", { name: "Scales" })).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Tonality"), "G");
  await user.click(tab("Scales"));
  await user.keyboard("{ArrowRight}");
  expect(tab("Arpeggios")).toHaveFocus();
  expect(useAppStore.getState().view).toBe("scales");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("tabpanel", { name: "Arpeggios" })).toBeVisible();
  await user.keyboard("{End} ");
  expect(tab("Chords")).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{Home}{Enter}");
  expect(screen.getByLabelText("Tonality")).toHaveValue("G");
  expect(tab("Scales")).toHaveFocus();
});

it("opens instrument settings from the summary and returns to the same workspace after editing", async () => {
  const user = userEvent.setup();
  render(<App />);
  expect(screen.queryByLabelText("Tuning")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Standard Guitar.*6 Strings.*Standard.*24 Frets/ }));
  const settings = within(screen.getByRole("dialog", { name: "Settings" }));
  expect(settings.getByLabelText("Instrument")).toHaveFocus();
  await user.selectOptions(settings.getByLabelText("Theme"), "dark");
  await user.selectOptions(settings.getByLabelText("Instrument"), "bass-4-standard");
  await user.selectOptions(settings.getByLabelText("Tuning"), "Drop D");
  expect(settings.getByRole("group", { name: "Open-string pitches" })).toHaveTextContent("D1A1D2G2");
  await user.click(settings.getByRole("button", { name: "Custom instrument" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  await done(user);
  expect(screen.getByRole("button", { name: /Drop D 4-String Bass.*4 Strings/ })).toBeVisible();
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("applies a picked background across the app, remembers it and resets to the current theme", async () => {
  const user = userEvent.setup();
  render(<App />);
  const settings = await openSettings(user);
  await user.selectOptions(settings.getByLabelText("Theme"), "dark");
  const picker = settings.getByLabelText("App background");
  expect(settings.getByRole("button", { name: "Reset" })).toBeDisabled();
  fireEvent.change(picker, { target: { value: "#fdf6e4" } });
  expect(screen.getByRole("banner").parentElement).toHaveStyle({ backgroundColor: "#fdf6e4", color: "#000" });
  await done(user);
  await restartApp();
  const restored = await openSettings(user);
  expect(restored.getByLabelText("App background")).toHaveValue("#fdf6e4");
  fireEvent.change(restored.getByLabelText("App background"), { target: { value: "#173050" } });
  const shell = screen.getByRole("banner").parentElement;
  expect(shell).toHaveStyle({ backgroundColor: "#173050", color: "#fff" });
  await user.click(restored.getByRole("button", { name: "Reset" }));
  expect(shell).not.toHaveStyle({ backgroundColor: "#173050" });
  expect(restored.getByLabelText("Theme")).toHaveValue("dark");
  await done(user);
  await restartApp();
  expect((await openSettings(user)).getByRole("button", { name: "Reset" })).toBeDisabled();
});

it("keeps the notation beneath per-view finger and marker overlays, including on restart", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("advanced");
  render(<App />);
  expect(screen.queryByRole("radio", { name: "Fingers" })).not.toBeInTheDocument();
  await user.click(display("Notes"));
  await user.selectOptions(screen.getByLabelText("Fingering"), "position");
  await user.click(display("Fingers"));
  await user.click(tab("Arpeggios"));
  expect(display("Notes")).toBeChecked();
  await user.click(display("Markers"));
  await restartApp();
  expect(display("Markers")).toBeChecked();
  await user.click(tab("Scales"));
  expect(display("Fingers")).toBeChecked();
  await user.selectOptions(screen.getByLabelText("Fingering"), "full");
  expect(display("Notes")).toBeChecked();
  await user.click(tab("Chords"));
  expect(display("Notes")).toBeChecked();
});

it("requests a normal window close on Windows so the SQLite close handler can finish", async () => {
  vi.stubGlobal("isTauri", true);
  vi.stubEnv("TAURI_ENV_PLATFORM", "windows");
  mockWindows("main");
  const commands: string[] = [];
  mockIPC(command => { commands.push(command); });
  const user = userEvent.setup();
  render(<AppTitleBar t={messages.en} />);
  await user.click(await screen.findByRole("button", { name: "Minimize" }));
  await user.click(screen.getByRole("button", { name: "Maximize or restore" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(commands).toEqual([
    "plugin:window|set_decorations", "plugin:window|minimize", "plugin:window|toggle_maximize", "plugin:window|close",
  ]);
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

  await setting(user, "Language", "fr");
  await user.click(screen.getByRole("button", { name: "À propos" }));
  const french = screen.getByRole("dialog", { name: "À propos Fretboard Master" });
  expect(french).toHaveTextContent("à vos propres risques");
  await user.click(within(french).getByRole("button", { name: "Fermer" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("switches languages in place without losing the selected pitch", async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "String 6, fret 2, F#4" }));
  const settings = await openSettings(user);
  const language = settings.getByRole("combobox", { name: "Language" });
  expect(language).toHaveValue("en");

  for (const [code, preset, position] of [
    ["fr", "Guitare standard", "Corde 6, case 2, F#4"],
    ["es", "Guitarra estándar", "Cuerda 6, traste 2, F#4"],
    ["de", "Gitarre in Standardstimmung", "Saite 6, Bund 2, F#4"],
    ["it", "Chitarra standard", "Corda 6, tasto 2, F#4"],
    ["en", "Standard Guitar", "String 6, fret 2, F#4"],
  ]) {
    await user.selectOptions(language, code);
    expect(document.documentElement.lang).toBe(code);
    expect(settings.getByDisplayValue(preset)).toBeVisible();
    expect(screen.getByRole("button", { name: position })).toHaveClass("selected");
    expect(within(screen.getByRole("complementary")).getByText("F#4")).toBeVisible();
  }
  await done(user);
});

it("switches handedness for all instruments without changing the selected note", async () => {
  const user = userEvent.setup();
  render(<App />);
  const note = screen.getByRole("button", { name: "String 6, fret 2, F#4" });
  const rightX = Number(note.getAttribute("cx"));
  await user.click(note);
  const settings = await openSettings(user);
  const hand = settings.getByRole("combobox", { name: "Handedness" });
  expect(hand).toHaveDisplayValue("Right-handed");
  await user.selectOptions(hand, "Left-handed");
  await done(user);
  expect(note).toHaveClass("selected");
  expect(Number(note.getAttribute("cx"))).toBeGreaterThan(rightX);
  expect(within(screen.getByRole("complementary")).getByText("F#4")).toBeVisible();

  const manager = await openSettings(user);
  await user.selectOptions(manager.getByLabelText("Instrument"), "bass-4-standard");
  expect(manager.getByLabelText("Handedness")).toHaveDisplayValue("Left-handed");
  await done(user);
  const firstFret = screen.getByRole("button", { name: "String 1, fret 1, F1" });
  const lastFret = screen.getByRole("button", { name: "String 1, fret 24, E3" });
  expect(Number(firstFret.getAttribute("cx"))).toBeGreaterThan(Number(lastFret.getAttribute("cx")));
  await user.click(firstFret);
  await setting(user, "Handedness", "Right-handed");
  expect(firstFret).toHaveClass("selected");
  expect(Number(firstFret.getAttribute("cx"))).toBeLessThan(Number(lastFret.getAttribute("cx")));
});

it("rotates G major into A Dorian, filters every octave, and inspects open strings", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  const { container } = render(<App />);
  const board = container.querySelector(".fretboard-svg")!;
  const labels = () => Array.from(board.querySelectorAll(".marker-note"), (node) => node.textContent);
  await user.click(filters());
  const degrees = within(screen.getByRole("group", { name: "Scale degrees" }));
  expect(display("Intervals")).toBeChecked();
  expect(degrees.getByRole("checkbox", { name: "Degree 3: 3" })).toBeChecked();
  expect(new Set(labels())).toEqual(new Set(["1", "2", "3", "4", "5", "6", "7"]));
  await user.click(display("Notes"));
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

  expect(degrees.getByRole("checkbox", { name: "Degree 3: C" })).toBeChecked();
  await user.click(display("Intervals"));
  expect(new Set(labels())).toEqual(new Set(["1", "2", "b3", "4", "5", "6", "b7"]));
  expect(labels().filter(label => label === "b3")).toHaveLength(12);
  await user.click(degrees.getByRole("checkbox", { name: "Degree 3: b3" }));
  expect(labels()).not.toContain("b3");
  expect(labels()).toHaveLength(parentNotes.length - 12);
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(labels()).toHaveLength(0);
  await user.click(screen.getByRole("button", { name: "Show all" }));
  expect(labels()).toHaveLength(parentNotes.length);
  await user.click(display("Notes"));
  await user.click(display("Markers"));
  expect(degrees.getByRole("checkbox", { name: "Degree 3: C" })).toBeChecked();
  expect(labels()).toHaveLength(0);
  expect(board.querySelectorAll(".member, .root")).toHaveLength(parentNotes.length);
  await user.click(display("Notes"));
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
  await user.click(filters());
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
  await openSettings(user);
  await user.selectOptions(screen.getByRole("combobox", { name: "Instrument" }), "bass-4-standard");
  await user.selectOptions(screen.getByRole("combobox", { name: "Tuning" }), "Drop D");
  await done(user);
  expect(screen.getByRole("button", { name: "String 1, fret 0, D1" })).toHaveClass("root");
  expect(screen.getByRole("button", { name: "String 1, fret 24, D3" })).toHaveClass("root");
});

it("uses the type and count for tuning defaults and keeps manual pitch edits", async () => {
  const user = userEvent.setup();
  render(<App />);
  await openSettings(user);
  await user.click(screen.getByRole("button", { name: "Custom instrument" }));
  const editor = within(screen.getByRole("dialog", { name: "Create custom instrument" }));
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
  await openSettings(user);
  const tuning = screen.getByRole("combobox", { name: "Tuning" });
  expect(tuning).toHaveDisplayValue("Saved tuning");
  await user.selectOptions(screen.getByLabelText("Fretboard"), "beige");
  await user.selectOptions(tuning, "Standard");
  expect(screen.getByRole("button", { name: "String 1, fret 0, E1" })).toBeVisible();
  await user.selectOptions(tuning, "Drop D");
  expect(screen.getByLabelText("Instrument")).toHaveDisplayValue(bass.name);
  expect(screen.getByLabelText("Fretboard")).toHaveValue("beige");
  await done(user);
  expect(screen.getByRole("button", { name: "String 1, fret 21, B2" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "String 1, fret 0, D1" }));
  await user.type(screen.getByLabelText("Diagram name"), "Drop D example");
  await user.click(screen.getByText("Save diagram"));
  await restartApp();
  await openSettings(user);
  const restored = screen.getByRole("combobox", { name: "Tuning" });
  expect(restored).toHaveDisplayValue("Drop D");
  await user.selectOptions(restored, "Saved tuning");
  expect(useAppStore.getState().selectedInstrument).toEqual(bass);
  await done(user);
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Drop D example");
  await user.click(screen.getByText("Load"));
  expect(screen.getByRole("button", { name: /My 21-fret bass.*Drop D/ })).toBeVisible();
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
  await setting(user, "Tuning", "Drop D");
  await user.click(screen.getByRole("button", { name: "String 1, fret 0, D1" }));
  await user.type(screen.getByLabelText("Diagram name"), "Drop D exercise");
  await user.click(screen.getByText("Save diagram"));
  await openSettings(user);
  const remove = screen.getByRole("button", { name: "Delete instrument" });
  await user.click(remove);
  const dialog = within(screen.getByRole("dialog", { name: "Delete “Studio bass”?" }));
  expect(dialog.getAllByRole("listitem").map(item => item.textContent)).toEqual(["Standard exercise", "Drop D exercise"]);
  await user.click(dialog.getByText("Cancel"));
  expect(useAppStore.getState().diagrams).toHaveLength(3);
  expect(useAppStore.getState().customInstruments).toHaveLength(2);
  await user.click(remove);
  await user.click(screen.getByText("Delete instrument and diagrams"));
  await done(user);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("combobox", { name: "Saved diagrams" })).toHaveValue("");
  expect(screen.getByText("Delete")).toBeDisabled();
  await restartApp();
  expect(useAppStore.getState().customInstruments).toEqual([other]);
  expect(useAppStore.getState().diagrams.map(item => item.name)).toEqual(["Keep this"]);
  expect(useAppStore.getState().selectedPosition).toBeNull();
  await openSettings(user);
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
  await openSettings(user);
  await user.click(screen.getByRole("button", { name: "Delete instrument" }));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
    throw new DOMException("Storage full", "QuotaExceededError");
  });
  await user.click(screen.getByText("Delete instrument and diagrams"));
  expect(screen.getByRole("alert")).toHaveTextContent("Could not delete the instrument");
  expect(useAppStore.getState()).toEqual(before);
  await restartApp();
  expect(screen.getByRole("button", { name: /Legacy/ })).toBeVisible();
  expect(screen.getByRole("option", { name: "Practice" })).toBeInTheDocument();
});

it("deletes a custom instrument without diagrams and falls back to a preset", async () => {
  const user = userEvent.setup();
  const guitar = createCustomInstrument("Seven", ["B1", "E2", "A2", "D3", "G3", "B3", "E4"], 24, "black", "guitar");
  const store = useAppStore.getState();
  store.saveCustomInstrument(guitar);
  store.selectInstrument(guitar);
  render(<App />);
  await openSettings(user);
  await user.click(screen.getByRole("button", { name: "Delete instrument" }));
  const dialog = within(screen.getByRole("dialog", { name: /Delete .*Seven/ }));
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
  await openSettings(user);
  const tuning = screen.getByRole("combobox", { name: "Tuning" });
  expect(tuning).toHaveDisplayValue("Saved tuning");
  await user.selectOptions(tuning, "Drop D 4-String Bass");
  expect(useAppStore.getState().selectedInstrument.strings[0].openPitchName).toBe("D1");
  await user.selectOptions(tuning, "Saved tuning");
  expect(useAppStore.getState().selectedInstrument).toEqual(original);
});

it("keeps a previous markers-only choice separate from the new global interval default", async () => {
  const user = userEvent.setup();
  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  const scale = { enabled: true, parent: "G", familyId: "major", modeIndex: 1, display: "markers", hiddenDegrees: [3] };
  localStorage.setItem(key, JSON.stringify({ state: { scale }, version: 0 }));
  await useAppStore.persist.rehydrate();
  render(<App />);
  expect((await openSettings(user)).getByLabelText("Player level")).toHaveDisplayValue("Advanced");
  await done(user);
  expect(display("Markers")).toBeChecked();
  expect(useAppStore.getState().degreeDisplay).toBe("intervals");
  await user.click(filters());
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
  const settings = await openSettings(user);
  expect(settings.getByLabelText("Player level")).toHaveDisplayValue("Beginner");
  await done(user);
  const family = screen.getByLabelText("Scale family");
  expect(within(family).queryByRole("option", { name: "Minor blues" })).not.toBeInTheDocument();
  expect(screen.queryByRole("radio", { name: "Markers" })).not.toBeInTheDocument();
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
  await user.click(tab("Chords"));
  expect(within(screen.getByLabelText("Chord quality")).getAllByRole("option")).toHaveLength(2);
  expect(screen.queryByLabelText("Build from")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Inversion")).not.toBeInTheDocument();
  expect(screen.queryByRole("combobox", { name: "Arpeggio" })).not.toBeInTheDocument();
  expect(screen.queryByRole("list", { name: "Arpeggio" })).not.toBeInTheDocument();
  await user.click(tab("Arpeggios"));
  expect(screen.getByRole("list", { name: "Arpeggio" })).toBeVisible();
  expect(screen.queryByLabelText("Horizontal direction")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Chord shape")).not.toBeInTheDocument();
  expect(screen.queryByLabelText("Inversion")).not.toBeInTheDocument();
  expect(within(screen.getByLabelText("Arpeggio quality")).getAllByRole("option")).toHaveLength(2);
  expect(useAppStore.getState().arpeggio.direction).toBe("mediant");
  await user.selectOptions(screen.getByLabelText("Arpeggio quality"), "m");
  expect(useAppStore.getState().arpeggio.direction).toBe("bridge");
});

it("auditions open strings and navigation independently, and applies the chord register to the voicing only", async () => {
  vi.stubGlobal("AudioContext", class {});
  const play = vi.fn();
  const start = vi.spyOn(AudioEngine.prototype, "start").mockImplementation((_sound, _pitches, ready) => {
    ready({ now: () => 0, play, click: vi.fn() });
    return vi.fn();
  });
  const store = useAppStore.getState();
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  const user = userEvent.setup();
  render(<App />);
  const lowE = screen.getByRole("button", { name: "String 1, fret 0, E1" });
  await user.click(lowE);
  expect(start.mock.lastCall?.slice(0, 2)).toEqual(["finger", [28]]);
  await user.keyboard("{ArrowRight}");
  expect(start.mock.lastCall?.[1]).toEqual([29]);
  expect(lowE).toHaveAttribute("aria-pressed", "true");
  const settings = await openSettings(user);
  await user.selectOptions(settings.getByLabelText("Instrument sound"), "piano");
  await user.click(settings.getByLabelText("Play notes on arrow navigation"));
  await done(user);
  await user.click(tab("Chords"));
  await user.click(screen.getByRole("button", { name: "Play chord" }));
  const raised = start.mock.lastCall?.[1];
  expect(raised).toEqual([60, 64, 67]);
  expect(play.mock.calls.slice(-3).map(([event]) => event.offset)).toEqual([0, 0, 0]);
  await setting(user, "Chord register", "0");
  await restartApp();
  await user.click(screen.getByRole("button", { name: "Strum" }));
  expect(start.mock.lastCall?.slice(0, 2)).toEqual(["piano", [36, 40, 43]]);
  expect(play.mock.calls.slice(-3).map(([event]) => event.offset)).toEqual([0, 0.045, 0.09]);
  const open = screen.getByRole("button", { name: "String 1, fret 0, E1" });
  await user.click(open);
  await user.keyboard("{ArrowRight}");
  expect(start.mock.lastCall?.[1]).toEqual([28]);
  await user.keyboard("{Enter}");
  expect(start.mock.lastCall?.[1]).toEqual([29]);
});

it("previews earlier highlights, persists the released timing and resets to zero", async () => {
  const user = userEvent.setup();
  render(<App />);
  const settings = await openSettings(user);
  const slider = settings.getByRole("slider", { name: "Highlight timing" });
  expect(slider).toHaveValue("0");
  fireEvent.input(slider, { target: { value: "-200" } });
  expect(slider).toHaveAttribute("aria-valuetext", "-200 ms · Earlier");
  expect(useAppStore.getState().audio.highlightOffsetMs).toBe(0);
  fireEvent.change(slider);
  await done(user);
  await restartApp();
  const restored = await openSettings(user);
  expect(restored.getByLabelText("Highlight timing")).toHaveValue("-200");
  await user.click(restored.getByRole("button", { name: "Reset highlight timing" }));
  expect(restored.getByLabelText("Highlight timing")).toHaveValue("0");
  expect(useAppStore.getState().audio.highlightOffsetMs).toBe(0);
});

it("keeps visual practice available on an audio failure, with live gain and one volume commit", () => {
  vi.useFakeTimers();
  vi.stubGlobal("AudioContext", class {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(AudioEngine.prototype, "start").mockImplementation((_sound, _pitches, _ready, fail) => {
    fail(new Error("Sample not found"));
    return vi.fn();
  });
  const gain = vi.spyOn(AudioEngine.prototype, "setVolume");
  useAppStore.getState().setView("arpeggios");
  render(<App />);
  const slider = screen.getByRole("slider", { name: "Instrument volume" });
  const writes = vi.spyOn(Storage.prototype, "setItem");
  fireEvent.input(slider, { target: { value: "65" } });
  expect(gain).toHaveBeenLastCalledWith(65);
  expect(writes).not.toHaveBeenCalled();
  fireEvent.change(slider);
  expect(writes).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  expect(screen.getByText(/Audio unavailable/)).toBeVisible();
  act(() => vi.advanceTimersByTime(1000));
  expect(screen.getByText("2 / 3")).toBeVisible();
  expect(writes).toHaveBeenCalledOnce();
});

it("keeps the last BPM across restart and only applies the separate default when reset", async () => {
  const user = userEvent.setup();
  render(<App />);
  fireEvent.change(screen.getByLabelText("Tempo"), { target: { value: "112" } });
  const settings = await openSettings(user);
  fireEvent.change(settings.getByLabelText("Default tempo"), { target: { value: "85" } });
  fireEvent.change(settings.getByLabelText("Metronome volume"), { target: { value: "44" } });
  await user.click(settings.getByLabelText("Accent first beat"));
  await done(user);
  expect(screen.getByLabelText("Tempo")).toHaveValue("112");
  await restartApp();
  expect(useAppStore.getState().practice).toMatchObject({ defaultBpm: 85, bpm: 112, clickVolume: 44, accent: false });
  await user.click(screen.getByRole("button", { name: /Reset to default tempo/ }));
  expect(screen.getByLabelText("Tempo")).toHaveValue("85");
  expect(screen.getByText("85 BPM")).toBeVisible();
});

it("counts in on Play and Restart without an ongoing click, but resumes without a count-in", () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setView("arpeggios");
  store.setAudio({ muted: true });
  const { container } = render(<App />);
  fireEvent.change(screen.getByLabelText("Time signature"), { target: { value: "6/8" } });
  fireEvent.change(screen.getByLabelText("Count-in"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Note value"), { target: { value: "eighth" } });
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const writes = vi.spyOn(Storage.prototype, "setItem");
  press("Play");
  expect(screen.getByText("Count-in · 2")).toBeVisible();
  tick(1000);
  expect(screen.getByText("Count-in · 1")).toBeVisible();
  expect(container.querySelector("circle[aria-current]")).toBeNull();
  tick(1000);
  expect(screen.getByText("1 / 3")).toBeVisible();
  expect(container.querySelector(".pulse [aria-current]")).toBeNull();
  tick(334);
  expect(screen.getByText("2 / 3")).toBeVisible();
  press("Pause");
  press("Resume");
  expect(screen.getByText("2 / 3")).toBeVisible();
  tick(334);
  expect(screen.getByText("3 / 3")).toBeVisible();
  press("Restart");
  expect(screen.getByText("Count-in · 2")).toBeVisible();
  press("Stop");
  tick(3000);
  expect(screen.getByText("0 / 3")).toBeVisible();
  expect(writes).not.toHaveBeenCalled();
});

it("runs the standalone metronome without a fingering and stops it on opening Settings", () => {
  vi.useFakeTimers();
  const { container } = render(<App />);
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
  press("Metronome only");
  const pulse = () => container.querySelector(".pulse [aria-current]");
  expect(pulse()).toHaveTextContent("1");
  act(() => vi.advanceTimersByTime(2000));
  expect(pulse()).toHaveTextContent("3");
  expect(container.querySelector("circle[aria-current]")).toBeNull();
  press("Settings");
  press("Done");
  expect(pulse()).toBeNull();
  expect(screen.getByRole("button", { name: "Metronome only" })).toBeEnabled();
});

it("requires a pattern, then plays the filtered scale at tempo without persisting beats or overwriting manual selection", () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G", hiddenDegrees: [2] });
  const { container } = render(<App />);
  const bar = within(screen.getByRole("region", { name: "Practice" }));
  const press = (name: string) => fireEvent.click(bar.getByRole("button", { name }));
  const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const active = () => container.querySelector('[aria-current="step"]')?.getAttribute("aria-label");
  expect(bar.getByRole("button", { name: "Play" })).toBeDisabled();
  expect(bar.getByRole("combobox", { name: "Playback" })).toHaveDisplayValue("Loop");
  fireEvent.change(screen.getByLabelText("Horizontal direction"), { target: { value: "mediant" } });
  fireEvent.click(screen.getByRole("button", { name: "String 1, fret 3, G1" }));
  const saved = useAppStore.getState().selectedPosition;
  const writes = vi.spyOn(Storage.prototype, "setItem");
  press("Play");
  expect(active()).toBe("String 1, fret 3, G1");
  tick(999);
  expect(active()).toBe("String 1, fret 3, G1");
  tick(1);
  expect(active()).toBe("String 2, fret 2, B1");
  expect(screen.getByRole("complementary")).toHaveTextContent("B1");
  press("Pause");
  tick(3000);
  expect(active()).toBe("String 2, fret 2, B1");
  press("Next note");
  expect(active()).toBe("String 2, fret 3, C2");
  press("Resume");
  tick(900);
  press("Restart");
  tick(100);
  expect(active()).toBe("String 1, fret 3, G1");
  tick(900);
  expect(active()).toBe("String 2, fret 2, B1");
  const tempo = bar.getByRole("slider", { name: "Tempo" });
  fireEvent.input(tempo, { target: { value: "90" } });
  expect(tempo).toHaveAttribute("aria-valuetext", "90 BPM");
  expect(writes).not.toHaveBeenCalled();
  fireEvent.change(tempo, { target: { value: "120" } });
  expect(writes).toHaveBeenCalledTimes(1);
  tick(499);
  expect(active()).toBe("String 2, fret 2, B1");
  tick(1);
  expect(active()).toBe("String 2, fret 3, C2");
  tick(2500);
  expect(active()).toBe("String 1, fret 3, G1");
  press("Stop");
  tick(1000);
  expect(active()).toBeUndefined();
  expect(useAppStore.getState().selectedPosition).toBe(saved);
  expect(screen.getByRole("button", { name: "String 1, fret 3, G1" })).toHaveClass("selected");
});

it("steps through repeated group notes by occurrence, and saves the exercise but not its cursor", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G" });
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "mediant");
  await user.selectOptions(screen.getByLabelText("Exercise"), "groups");
  const next = screen.getByRole("button", { name: "Next note" });
  const notes = [];
  for (let i = 0; i < 5; i++) {
    await user.click(next);
    notes.push(container.querySelector(".exercise-notes [aria-current]")?.textContent);
  }
  expect(notes).toEqual(["G", "A", "B", "A", "B"]);
  expect(screen.getByText("5 / 18")).toBeVisible();
  expect(useAppStore.getState().selectedPosition).toBeNull();
  await user.selectOptions(screen.getByLabelText("Group size"), "4");
  expect(screen.getByText("0 / 20")).toBeVisible();
  await restartApp();
  expect(screen.getByLabelText("Group size")).toHaveValue("4");
  expect(screen.getByText("0 / 20")).toBeVisible();
  await setting(user, "Player level", "beginner");
  expect(screen.queryByLabelText("Exercise")).not.toBeInTheDocument();
});

it.each([false, true])("follows the actual hand during single-string playback (left-handed: %s)", mirrored => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setLeftHanded(mirrored);
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: true, path: { direction: "mediant", extension: "auto" },
  } });
  const { container } = render(<App />);
  fireEvent.click(screen.getByText("Strings", { selector: "summary" }));
  fireEvent.click(screen.getByLabelText("String 4: G2"));
  fireEvent.click(screen.getByLabelText("String 2: A1"));
  expect(screen.getByRole("alert")).toHaveTextContent("two adjacent strings");
  expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
  fireEvent.click(screen.getByLabelText("String 3: D2"));
  expect(screen.queryByLabelText("Extension")).not.toBeInTheDocument();
  const x = () => parseFloat(container.querySelectorAll(".fretboard-svg polygon")[1].getAttribute("points")!);
  const initial = x();
  const writes = vi.spyOn(Storage.prototype, "setItem");
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(2000));
  const left = 82 + 6 * 844 / 24;
  expect(x()).toBeCloseTo(mirrored ? 1000 - left : left);
  expect(screen.getByRole("button", { name: "String 1, fret 7, B1" })).toHaveAttribute("aria-current", "step");
  expect(container.querySelector(".fingering-info")).toHaveTextContent("Shift to frets: 7–10");
  fireEvent.click(screen.getByRole("button", { name: "Previous note" }));
  expect(x()).toBe(initial);
  expect(container.querySelector(".fingering-info")).toHaveTextContent("Shift to frets: 3–6");
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(writes).not.toHaveBeenCalled();
});

it("restores horizontal practice and resumes a saved scale lock when adding a third string", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: false, path: { direction: "mediant", extension: "auto" },
  } });
  store.setPractice({ scaleCycle: true, scaleHand: 2 });
  render(<App />);
  await user.click(screen.getByText("Strings", { selector: "summary" }));
  await user.click(screen.getByLabelText("String 4: G2"));
  await user.click(screen.getByLabelText("String 3: D2"));
  const lock = screen.getByLabelText("Lock neck region");
  expect(lock).toBeDisabled();
  expect(lock).not.toBeChecked();
  expect(lock).toHaveAccessibleDescription("Select at least three strings.");
  await user.click(screen.getByLabelText("Mode cycle"));
  expect(lock).toHaveAccessibleDescription("Select at least three strings. Turn on Mode cycle to lock the region.");
  await user.click(screen.getByLabelText("Mode cycle"));
  await user.click(screen.getByLabelText("Complete scale · full strings"));
  await user.selectOptions(screen.getByLabelText("Vertical direction"), "alternate");
  await restartApp();
  expect(screen.getByLabelText("Complete scale · full strings")).toBeChecked();
  expect(screen.getByLabelText("Vertical direction")).toHaveValue("alternate");
  await user.click(screen.getByText(/^Strings/, { selector: "summary" }));
  await user.click(screen.getByLabelText("String 3: D2"));
  expect(screen.getByLabelText("Locked region")).toHaveValue("2");
  expect(screen.getByLabelText("Lock neck region")).toBeEnabled();
  expect(screen.getByLabelText("Lock neck region")).not.toHaveAccessibleDescription();
});

it("restores mode cycling only for a saved horizontal octave that needs the wrap", async () => {
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.saveCustomInstrument(createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass"));
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: true,
    path: { direction: "mediant", extension: "auto", excludedStrings: [1, 2, 3] },
  } });
  store.setPractice({ scaleCycle: true });
  store.saveDiagram("Continuous G");
  store.setScale({ modeIndex: 4 });
  store.saveDiagram("Wrapped D");
  store.setPractice({ scaleCycle: false, bpm: 95 });
  await restartApp();
  act(() => store.loadDiagram("Continuous G"));
  expect(screen.getByLabelText("Mode cycle")).not.toBeChecked();
  act(() => store.loadDiagram("Wrapped D"));
  expect(screen.getByLabelText("Mode cycle")).toBeChecked();
  expect(screen.getByText(/D Mixolydian.*Octave wrap/)).toBeVisible();
  expect(screen.getByText("95 BPM")).toBeVisible();
  expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
});

it("shows the shared controls above the neck and starts alternating triads upwards", () => {
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: false, path: { direction: "mediant", extension: "auto" },
  } });
  const { container } = render(<App />);
  for (const view of ["Scales", "Arpeggios"]) {
    fireEvent.click(tab(view));
    const panel = within(screen.getByRole("tabpanel", { name: view }));
    expect(panel.getByLabelText("Vertical direction")).toBeVisible();
    expect(panel.getByText("Strings", { selector: "summary" })).toBeVisible();
  }
  act(() => store.setArpeggio({ source: "scale", size: 3, descending: true }));
  fireEvent.change(screen.getByLabelText("Exercise"), { target: { value: "diatonic" } });
  fireEvent.change(screen.getByLabelText("Vertical direction"), { target: { value: "alternate" } });
  const notes = () => within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button").map(b => b.textContent);
  const preview = notes();
  const next = screen.getByRole("button", { name: "Next note" });
  fireEvent.click(next);
  expect(notes()).toEqual(preview);
  expect(container.querySelector(".practice-stage")).toHaveTextContent("G ↑");
  for (let i = 0; i < 3; i++) fireEvent.click(next);
  expect(container.querySelector(".practice-stage")).toHaveTextContent("Am ↓");
  expect(useAppStore.getState().arpeggio.descending).toBe(true);
});

it("cues a repeated finger and reports actual hand transitions on backwards steps", () => {
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.setScale({ parent: "G" });
  store.setScale({ fingering: {
    system: "position", index: 0, showFingers: true,
    path: { direction: "head", extension: "auto", anchor: { stringIndex: 3, fret: 12, hand: 9 } },
  } });
  const { container } = render(<App />);
  const next = screen.getByRole("button", { name: "Next note" });
  for (let i = 0; i < 4; i++) fireEvent.click(next);
  const info = container.querySelector(".fingering-info");
  expect(info).toHaveTextContent("Move finger 4");
  expect(info).toHaveTextContent("Shift to frets: 10–13");
  fireEvent.click(screen.getByRole("button", { name: "Previous note" }));
  expect(info).toHaveTextContent("Shift to frets: 9–12");
  expect(info).toHaveTextContent("Move finger 4");
});

it("moves the region, modal spelling and inspector together without storing playback changes", () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: false, path: { direction: "mediant", extension: "auto" },
  } });
  const { container } = render(<App />);
  fireEvent.click(screen.getByLabelText("Mode cycle"));
  fireEvent.change(screen.getByLabelText("Vertical direction"), { target: { value: "alternate" } });
  const writes = vi.spyOn(Storage.prototype, "setItem");
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  const region = () => container.querySelectorAll(".fretboard-svg polygon")[1].getAttribute("points");
  const initial = region();
  act(() => vi.advanceTimersByTime(8000));
  expect(container.querySelector(".practice-stage")).toHaveTextContent("A Dorian ↓");
  expect(region()).not.toBe(initial);
  expect(screen.getByRole("complementary")).toHaveTextContent("Root · Interval 1");
  expect(screen.getByRole("complementary")).toHaveTextContent("A2");
  expect(useAppStore.getState().scale.modeIndex).toBe(0);
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(region()).toBe(initial);
  expect(writes).not.toHaveBeenCalled();
});

it("cycles diatonic arpeggios and rotates the same chord without changing the configured degree", () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G" });
  store.setView("arpeggios");
  store.setArpeggio({ source: "scale", size: 3 });
  const { container } = render(<App />);
  const exercise = screen.getByLabelText("Exercise");
  const run = (value: string) => {
    fireEvent.change(exercise, { target: { value } });
    fireEvent.click(screen.getByRole("button", { name: "Restart" }));
    act(() => vi.advanceTimersByTime(3000));
    return within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button").map(b => b.textContent);
  };
  expect(run("diatonic")).toEqual(["A1", "C2", "E2"]);
  expect(container.querySelector(".practice-stage")).toHaveTextContent("Am");
  expect(run("rotations")).toEqual(["B1", "D2", "G2"]);
  expect(container.querySelector(".practice-stage")).toHaveTextContent("G/B");
  expect(useAppStore.getState().arpeggio).toMatchObject({ inversion: 0, scaleDegree: 1 });
});

it("locks the region, announces the temporary octave shift, and returns home without rewriting the anchor", () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G" });
  store.setView("arpeggios");
  store.setArpeggio({ source: "scale", size: 3 });
  store.setPractice({ arpeggioExercise: "diatonic" });
  const { container } = render(<App />);
  const lock = screen.getByLabelText("Lock neck region");
  fireEvent.click(lock);
  expect(screen.getByLabelText("Locked region")).toHaveDisplayValue("Frets 2–5");
  expect(screen.getByLabelText("Inversion strategy")).toHaveValue("adaptive");
  const polygon = () => container.querySelector(".region-grip polygon")?.getAttribute("points");
  const home = polygon();
  expect(home).toBeTruthy();
  const writes = vi.spyOn(Storage.prototype, "setItem");
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(18000));
  expect(container.querySelector(".practice-stage")).toHaveTextContent("F#dim");
  expect(polygon()).toBe(home);
  act(() => vi.advanceTimersByTime(3000));
  expect(container.querySelector(".practice-stage")).toHaveTextContent("Shift for octave");
  expect(polygon()).not.toBe(home);
  act(() => vi.advanceTimersByTime(3000));
  expect(polygon()).toBe(home);
  expect(writes).not.toHaveBeenCalled();
  const grip = screen.getByRole("button", { name: /Frets 2–5.*locked region/ });
  fireEvent.keyDown(grip, { key: "ArrowRight" });
  expect(screen.getByLabelText("Locked region")).toHaveValue("3");
  expect(screen.getByRole("button", { name: "Stop" })).toBeDisabled();
  fireEvent.click(lock);
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue("Automatic");
  expect(useAppStore.getState().arpeggio.anchor).toBeUndefined();
});

it("drags a locked modal exercise one fret at a time on a mirrored neck, committing only on release", () => {
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.setLeftHanded(true);
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G", fingering: {
    system: "position", index: 0, showFingers: false, path: { direction: "mediant", extension: "auto" },
  } });
  store.setPractice({ scaleCycle: true, scaleHand: 2 });
  const { container } = render(<App />);
  const grip = screen.getByRole("button", { name: /Frets 2–5.*locked region/ });
  const svg = container.querySelector(".fretboard-svg")!;
  vi.spyOn(svg, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 800, 180));
  Object.assign(grip, { setPointerCapture: vi.fn() });
  const pointer = { pointerId: 1, isPrimary: true, button: 0 };
  const drag = () => {
    fireEvent.pointerDown(grip, { ...pointer, clientX: 500 });
    fireEvent.pointerMove(grip, { ...pointer, clientX: 416 });
  };
  drag();
  expect(grip).toHaveAccessibleName(/^Frets 5–8/);
  expect(useAppStore.getState().practice.scaleHand).toBe(2);
  fireEvent.pointerCancel(grip, pointer);
  expect(grip).toHaveAccessibleName(/^Frets 2–5/);
  drag();
  fireEvent.pointerUp(grip, pointer);
  expect(screen.getByLabelText("Locked region")).toHaveDisplayValue("Frets 5–8");
  expect(useAppStore.getState().practice.scaleHand).toBe(5);
  fireEvent.click(screen.getByLabelText("Mode cycle"));
  expect(screen.getByLabelText("Lock neck region")).toBeDisabled();
  expect(screen.getByText("Turn on Mode cycle to lock the region.")).toBeVisible();
  expect(screen.getByLabelText("Horizontal direction")).toHaveValue("mediant");
});

it("shows the substituted bass only during adaptive playback and remembers the lock after restart", async () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G" });
  store.setView("arpeggios");
  store.setArpeggio({ source: "scale", size: 4 });
  store.setPractice({ arpeggioExercise: "diatonic", arpeggioHand: 2 });
  const { container } = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Play" }));
  act(() => vi.advanceTimersByTime(20000));
  expect(container.querySelector(".practice-stage")).toHaveTextContent(/Em7\/D.*Adaptive/);
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
  fireEvent.change(screen.getByLabelText("Inversion strategy"), { target: { value: "strict" } });
  fireEvent.click(screen.getByText(/Turn at · D7/));
  expect(screen.getByText(/Em7 does not fit/)).toBeVisible();
  await restartApp();
  expect(screen.getByLabelText("Locked region")).toHaveValue("2");
  expect(screen.getByLabelText("Inversion strategy")).toHaveValue("strict");
  expect(screen.getByRole("button", { name: "Stop" })).toBeDisabled();
});

it("bounces through descending arpeggio positions without repeating endpoints and holds the last note in Once", async () => {
  vi.useFakeTimers();
  const store = useAppStore.getState();
  store.setView("arpeggios");
  store.setArpeggio({ descending: true, closeOctave: true });
  render(<App />);
  const bar = within(screen.getByRole("region", { name: "Practice" }));
  const mode = bar.getByRole("combobox", { name: "Playback" });
  fireEvent.change(mode, { target: { value: "bounce" } });
  fireEvent.change(bar.getByRole("slider", { name: "Tempo" }), { target: { value: "120" } });
  fireEvent.click(bar.getByRole("button", { name: "Play" }));
  const line = within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button");
  const order = [];
  for (let beat = 0; beat < 8; beat++) {
    order.push(line.findIndex(note => note.getAttribute("aria-pressed") === "true"));
    act(() => vi.advanceTimersByTime(500));
  }
  expect(order).toEqual([0, 1, 2, 3, 2, 1, 0, 1]);
  fireEvent.change(mode, { target: { value: "once" } });
  fireEvent.click(bar.getByRole("button", { name: "Restart" }));
  act(() => vi.advanceTimersByTime(4000));
  expect(line[3]).toHaveAttribute("aria-pressed", "true");
  expect(bar.getByRole("button", { name: "Play" })).toBeEnabled();
  fireEvent.click(bar.getByRole("button", { name: "Play" }));
  expect(line[0]).toHaveAttribute("aria-pressed", "true");
  await restartApp();
  expect(screen.getByRole("slider", { name: "Tempo" })).toHaveAttribute("aria-valuetext", "120 BPM");
  expect(screen.getByLabelText("Playback")).toHaveDisplayValue("Once");
  expect(screen.getByRole("button", { name: "Stop" })).toBeDisabled();
});

it("pauses on dialogs and visibility loss, and discards playback on a sequence or view change", () => {
  vi.useFakeTimers();
  useAppStore.getState().setView("arpeggios");
  const { container } = render(<App />);
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  press("Play");
  press("Settings");
  press("Done");
  press("Resume");
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  hidden.mockRestore();
  press("Resume");
  fireEvent.click(display("Fingers"));
  expect(screen.getByRole("button", { name: "Pause" })).toBeVisible();
  fireEvent.change(screen.getByLabelText("Vertical direction"), { target: { value: "down" } });
  expect(container.querySelector('[aria-current="step"]')).toBeNull();
  press("Play");
  fireEvent.click(tab("Chords"));
  expect(screen.queryByRole("region", { name: "Practice" })).not.toBeInTheDocument();
  act(() => vi.advanceTimersByTime(5000));
  expect(container.querySelector('[aria-current="step"]')).toBeNull();
});

it("guides beginners through one octave on the mirrored neck without changing the degree setting", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  const system = screen.getByRole("combobox", { name: "Fingering" });
  expect(system).toHaveValue("full");
  expect(screen.queryByLabelText("Horizontal direction")).not.toBeInTheDocument();
  expect(within(system).getAllByRole("option").map(item => item.textContent)).toEqual(["Full neck", "Guided position"]);
  await user.selectOptions(system, "position");
  expect(container.querySelectorAll(".marker-note")).toHaveLength(8);
  expect(screen.getByText("Next: string 2, fret 3, finger 2.")).toBeVisible();
  const first = screen.getByRole("button", { name: "String 2, fret 3, C3" });
  expect(first).toHaveClass("root");
  expect(first).toHaveAttribute("aria-description", expect.stringContaining("Finger 2"));
  const x = Number(first.getAttribute("cx"));
  await setting(user, "Handedness", "left");
  expect(Number(first.getAttribute("cx"))).toBeCloseTo(1000 - x);
  await user.click(display("Fingers"));
  const label = container.querySelector(`.marker-note[x="${first.getAttribute("cx")}"][y="${Number(first.getAttribute("cy")) + 4}"]`);
  expect(label).toHaveTextContent("2");
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(first).toHaveClass("selected");
  expect(screen.getByText("Next: string 2, fret 5, finger 4.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Previous note" }));
  expect(screen.getByText(/Octave reached/)).toBeVisible();
  await user.selectOptions(system, "full");
  expect(display("Intervals")).toBeChecked();
  expect(container.querySelectorAll(".marker-note").length).toBeGreaterThan(8);
});

it("switches from Full neck to A Dorian at E5 and shows both extensions without moving the region", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.saveCustomInstrument(createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass"));
  store.setScale({ parent: "G" });
  store.setScale({ modeIndex: 1 });
  const { container } = render(<App />);
  const system = screen.getByLabelText("Fingering");
  const direction = screen.getByLabelText("Horizontal direction");
  expect(system).toHaveValue("full");
  await user.selectOptions(direction, "bridge");
  expect(system).toHaveValue("position");
  const start = screen.getByLabelText(/Start & region/);
  await user.selectOptions(start, "String 1 · E1 · Fret 5 · Frets 5–8");
  const region = () => container.querySelectorAll(".fretboard-svg polygon")[1].getAttribute("points");
  const reference = region();
  expect(reference).toBeTruthy();
  const reach = screen.getByLabelText("Extension");
  await user.selectOptions(reach, "head");
  const fifth = screen.getByRole("button", { name: "String 2, fret 7, E2" });
  await user.click(fifth);
  expect(screen.getByText(/Finger 4 · Compression/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(screen.getByRole("button", { name: "String 3, fret 4, F#2" })).toHaveClass("selected");
  expect(screen.getByText(/Extension: To head · Shift to frets: 4–7/)).toBeVisible();
  await user.selectOptions(reach, "bridge");
  await user.click(fifth);
  expect(screen.getByText(/Finger 3 · Index at fret 5/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(screen.getByRole("button", { name: "String 2, fret 9, F#2" })).toHaveClass("selected");
  expect(region()).toBe(reference);
  await user.selectOptions(direction, "mediant");
  expect(start).toHaveDisplayValue("String 1 · E1 · Fret 5 · Frets 4–7");
  await user.selectOptions(system, "bass");
  expect(direction).toHaveValue("auto");
  expect(screen.queryByLabelText(/Start & region/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Pattern")).toBeVisible();
});

it("shades the actual G Ionian four-fret span for To bridge, including ring changes and restart", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.saveCustomInstrument(createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass"));
  store.setScale({ parent: "G" });
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "bridge");
  await user.selectOptions(screen.getByLabelText("Extension"), "head");
  const region = () => screen.getByRole("button", { name: /Drag the region/ });
  expect(region()).toHaveAccessibleName(/^Frets 2–5/);
  expect(screen.getByRole("button", { name: "String 2, fret 2, B1" })).toHaveClass("in-region");
  expect(screen.getByRole("button", { name: "String 1, fret 6, A#1" })).not.toHaveClass("in-region");
  await user.click(screen.getByLabelText("Complete scale"));
  expect(region()).toHaveAccessibleName(/^Frets 2–5/);
  await user.click(screen.getByRole("button", { name: "String 2, fret 10, G2" }));
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue(/Fret 10 · Frets 9–12/);
  await restartApp();
  expect(region()).toHaveAccessibleName(/^Frets 9–12/);
  expect(screen.getByRole("button", { name: "String 2, fret 10, G2" })).toHaveAttribute("aria-description", expect.stringContaining("Finger 2"));
});

it.each([false, true])("keeps the Mediant starting finger when selecting another G ring (complete: %s)", async complete => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.saveCustomInstrument(createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass"));
  store.setScale({ parent: "G" });
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "mediant");
  if (complete) await user.click(screen.getByLabelText("Complete scale"));
  const low = screen.getByRole("button", { name: "String 1, fret 3, G1" });
  const high = screen.getByRole("button", { name: "String 2, fret 10, G2" });
  const start = screen.getByLabelText(/Start & region/);
  expect(low).toHaveAttribute("aria-description", expect.stringContaining("Finger 2"));
  await user.click(high);
  expect(start).toHaveDisplayValue("String 2 · A1 · Fret 10 · Frets 9–12");
  expect(screen.getByRole("button", { name: /Drag the region/ })).toHaveAccessibleName(/^Frets 9–12/);
  expect(high).toHaveAttribute("aria-description", expect.stringContaining("Finger 2"));
  await user.selectOptions(start, "String 2 · A1 · Fret 10 · Frets 8–11");
  await user.click(low);
  expect(start).toHaveDisplayValue(/Frets 1–4/);
  expect(low).toHaveAttribute("aria-description", expect.stringContaining("Finger 3"));
});

it("moves a complete scale between playable starts, filters its steps and restores the diagram", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setScale({ parent: "G" });
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "mediant");
  const complete = screen.getByLabelText("Complete scale");
  await user.click(complete);
  expect(container.querySelectorAll(".marker-note")).toHaveLength(12);
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(screen.getByRole("button", { name: "String 1, fret 2, F#1" })).toHaveClass("selected");
  await user.click(filters());
  await user.click(screen.getByRole("checkbox", { name: "Degree 7: 7" }));
  expect(container.querySelectorAll(".marker-note")).toHaveLength(10);
  await user.click(screen.getByRole("button", { name: /Next note/ }));
  expect(screen.getByRole("button", { name: "String 1, fret 3, G1" })).toHaveClass("selected");
  const other = screen.getByRole("button", { name: "String 2, fret 10, G2" });
  expect(other).toHaveClass("alternate-start");
  await user.click(other);
  const start = screen.getByLabelText(/Start & region/);
  expect(start).toHaveDisplayValue("String 2 · A1 · Fret 10 · Frets 9–12");
  expect(other).toHaveClass("selected", "root");
  const grip = screen.getByRole("button", { name: /Drag the region/ });
  grip.focus();
  await user.keyboard("{ArrowLeft}");
  expect(start).toHaveDisplayValue(/Frets 8–11/);
  await setting(user, "Handedness", "left");
  grip.focus();
  await user.keyboard("{ArrowLeft}");
  expect(start).toHaveDisplayValue(/Frets 9–12/);
  await user.type(screen.getByLabelText("Diagram name"), "Regional G");
  await user.click(screen.getByText("Save diagram"));
  await user.click(complete);
  await restartApp();
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Regional G");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Complete scale")).toBeChecked();
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue(/Frets 9–12/);
});

it("uses the low inversion tone to move descending arpeggios without changing harmony", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("advanced");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setView("arpeggios");
  store.setArpeggio({ inversion: 1, descending: true });
  render(<App />);
  expect(screen.queryByLabelText("Complete scale")).not.toBeInTheDocument();
  const start = screen.getByRole("button", { name: "String 2, fret 7, E2" });
  await user.click(start);
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue("String 2 · A1 · Fret 7 · Frets 6–9");
  expect(within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button").map(b => b.textContent))
    .toEqual(["C3", "G2", "E2"]);
  await user.click(screen.getByRole("button", { name: "String 1, fret 8, C2" }));
  expect(useAppStore.getState().arpeggio).toMatchObject({
    anchor: { stringIndex: 1, fret: 7, hand: 6 }, inversion: 1, descending: true, direction: "mediant",
  });
});

it("remembers a scale direction and saves its physical start independently of arpeggio choices", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("advanced");
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "head");
  await user.click(display("Fingers"));
  await user.type(screen.getByLabelText("Diagram name"), "Headward C");
  await user.click(screen.getByText("Save diagram"));
  await user.click(tab("Arpeggios"));
  expect(screen.getByLabelText("Horizontal direction")).toHaveValue("mediant");
  await setting(user, "Player level", "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Intermediate");
  await restartApp();
  await setting(user, "Player level", "advanced");
  await user.click(tab("Scales"));
  expect(screen.getByLabelText("Horizontal direction")).toHaveValue("head");
  await user.selectOptions(screen.getByLabelText("Fingering"), "caged");
  await user.selectOptions(screen.getByLabelText("Saved diagrams", { selector: "select" }), "Headward C");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue(/String 1 · E2 · Fret 8 · Frets 5–8/);
  expect(display("Fingers")).toBeChecked();
  await user.selectOptions(screen.getByLabelText("Tonality"), "A");
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue("Automatic");
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "auto");
  expect(screen.getByLabelText("Pattern")).toBeVisible();
});

it("adapts Intermediate patterns to the tuning and scale, and steps only through visible notes", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await setting(user, "Player level", "intermediate");
  const system = screen.getByRole("combobox", { name: "Fingering" });
  await user.selectOptions(system, "caged");
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^C · Frets 0–3/);
  await setting(user, "Tuning", "Drop D");
  expect(system).toHaveValue("full");
  expect(within(system).queryByText("CAGED")).not.toBeInTheDocument();
  await setting(user, "Instrument", "bass-4-standard");
  await user.selectOptions(system, "three");
  expect(container.querySelectorAll(".marker-note")).toHaveLength(12);
  await user.click(filters());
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
  await user.click(display("Fingers"));
  expect(container.querySelectorAll(".marker-note")).toHaveLength(7);
  expect(Array.from(container.querySelectorAll(".marker-note"), el => el.textContent)).not.toContain("3");
  await user.click(tab("Chords"));
  expect(system).not.toBeInTheDocument();
});

it("restores a saved shape and its level after restarting, without exposing CAGED to beginners", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "intermediate");
  await user.selectOptions(screen.getByLabelText("Fingering", { selector: "select" }), "caged");
  await user.selectOptions(screen.getByLabelText("Pattern"), "3");
  await user.click(display("Fingers"));
  await user.type(screen.getByLabelText("Diagram name"), "E shape");
  await user.click(screen.getByText("Save diagram"));
  await setting(user, "Player level", "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Intermediate");
  await restartApp();
  await setting(user, "Player level", "intermediate");
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^E · Frets 7–10/);
  await setting(user, "Instrument", "bass-5-standard");
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "E shape");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Pattern")).toHaveDisplayValue(/^E · Frets 7–10/);
  expect(display("Fingers")).toBeChecked();
  await setting(user, "Language", "fr");
  expect(screen.getByRole("combobox", { name: "Doigté" })).toHaveValue("caged");
});

it("limits intermediate choices and restores advanced work after switching levels and restarting", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "harmonic minor");
  await user.selectOptions(screen.getByLabelText("Mode"), "4");
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Chord quality"), "dim7");
  await user.selectOptions(screen.getByLabelText("Inversion"), "3");
  await user.click(display("Markers"));
  await setting(user, "Player level", "intermediate");
  const quality = screen.getByLabelText("Chord quality");
  expect(quality).toHaveValue("dim");
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
  expect(display("Markers")).not.toBeChecked();
  expect(within(quality).queryByRole("option", { name: /dim7/ })).not.toBeInTheDocument();
  await user.selectOptions(quality, "m7b5");
  expect(screen.getByText("Cm7b5 · Half-diminished")).toBeVisible();
  await user.click(tab("Scales"));
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("C Ionian");
  const family = screen.getByLabelText("Scale family");
  expect(within(family).queryByRole("option", { name: "Harmonic minor" })).not.toBeInTheDocument();
  await user.selectOptions(family, "minor blues");
  await setting(user, "Player level", "beginner");
  await restartApp();
  expect(useAppStore.getState().playerLevel).toBe("beginner");
  await setting(user, "Player level", "advanced");
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("G Phrygian dominant");
  await user.click(tab("Chords"));
  expect(screen.getByLabelText("Chord quality")).toHaveValue("dim7");
  expect(screen.getByLabelText("Inversion")).toHaveValue("3");
  expect(display("Markers")).toBeChecked();
});

it("keeps the scale chord but adapts the remembered direct quality for Intermediate", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "advanced");
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Chord quality"), "dim7");
  const source = screen.getByLabelText("Build from");
  await user.selectOptions(source, "scale");
  await user.selectOptions(screen.getByLabelText("Degree"), "2");
  await setting(user, "Player level", "intermediate");
  expect(screen.getByLabelText("Degree")).toHaveValue("2");
  await user.selectOptions(source, "direct");
  expect(screen.getByLabelText("Chord quality")).toHaveValue("dim");
  expect(screen.getByText("Cdim · Diminished")).toBeVisible();
});

it("keeps the sounding root when simplifying a returning player's scale-derived seventh", async () => {
  const user = userEvent.setup();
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
  expect(useAppStore.getState().playerLevel).toBe("advanced");
  expect(screen.getByLabelText("Degree")).toHaveDisplayValue("3 · E#m7");
  await setting(user, "Player level", "beginner");
  expect(screen.getByLabelText("Root")).toHaveValue("F");
  expect(screen.getByLabelText("Chord quality")).toHaveValue("m");
  expect(screen.queryByLabelText("Inversion")).not.toBeInTheDocument();
  await setting(user, "Player level", "advanced");
  expect(screen.getByLabelText("Degree")).toHaveDisplayValue("3 · E#m7");
  expect(screen.getByLabelText("Inversion")).toHaveValue("2");
});

it("keeps incompatible diagrams intact and explains how to open them", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "melodic minor");
  await user.type(screen.getByLabelText("Diagram name"), "Jazz");
  await user.click(screen.getByText("Save diagram"));
  await setting(user, "Player level", "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Advanced");
  expect(() => useAppStore.getState().loadDiagram("Jazz")).toThrow(/higher player level/);
  await setting(user, "Player level", "advanced");
  await user.selectOptions(screen.getByLabelText("Scale family"), "major");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Scale family")).toHaveValue("melodic minor");
  expect(useAppStore.getState().playerLevel).toBe("advanced");
});

it("restores language, handedness and degree notation without changing a custom instrument", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("advanced");
  const custom = createCustomInstrument("My Jazz Bass", ["E1", "A1", "D2", "G2"], 20, "black");
  useAppStore.getState().saveCustomInstrument(custom);
  useAppStore.getState().selectInstrument(custom);
  render(<App />);
  await setting(user, "Handedness", "left");
  await user.click(display("Notes"));
  await userEvent.selectOptions(screen.getByLabelText("Scale family"), "harmonic minor");
  await userEvent.selectOptions(screen.getByLabelText("Mode"), "4");
  await user.click(filters());
  await userEvent.click(screen.getByRole("checkbox", { name: /^Degree 2:/ }));
  await setting(user, "Language", "fr");
  await restartApp();
  await openSettings(user);
  expect(screen.getByLabelText("Langue")).toHaveValue("fr");
  expect(screen.getByLabelText("Main dominante")).toHaveDisplayValue("Gaucher");
  await done(user);
  expect(display("Notes")).toBeChecked();
  await user.click(screen.getByRole("button", { name: /^Filtres/ }));
  expect(screen.getByLabelText("Mode")).toHaveDisplayValue("G Phrygien dominant");
  expect(screen.getByRole("checkbox", { name: "Degré 2: Ab" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Corde 4, case 0, G2" })).toHaveClass("root");
  expect(useAppStore.getState().customInstruments).toEqual([custom]);
  expect(screen.getByRole("button", { name: /My Jazz Bass/ })).toBeVisible();
  expect(screen.getByRole("group", { name: /Manche interactif : My Jazz Bass/ })).toBeVisible();
});

it("keeps the harmonic root while inverting and filtering a simultaneous chord", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setPlayerLevel("intermediate");
  const { container } = render(<App />);
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Chord quality"), "maj7");
  const inversion = screen.getByLabelText("Inversion");
  await user.selectOptions(inversion, "1");
  expect(screen.getByText(/Bass: E · E2 – G2 – B2 – C3/)).toBeVisible();
  expect(screen.getByRole("button", { name: "String 1, fret 0, E2" })).toHaveClass("bass");
  expect(screen.getByRole("button", { name: "String 2, fret 3, C3" })).toHaveClass("root");
  await user.click(filters());
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 5: 5" }));
  expect(screen.getByText(/Bass: E · E2 – B2 – C3/)).toBeVisible();
  expect(screen.getByRole("button", { name: "String 1, fret 3, G2" })).toHaveClass("muted");
  await user.click(screen.getByRole("button", { name: "String 3, fret 2, E3" }));
  expect(container.querySelectorAll(".unison")).toHaveLength(3);
  expect(within(screen.getByRole("complementary")).getByText("E3")).toBeVisible();
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 3: 3" }));
  expect(inversion).toHaveValue("0");
  await user.selectOptions(screen.getByLabelText("Chord quality"), "m");
  expect(within(inversion).getAllByRole("option")).toHaveLength(3);
  expect(screen.getByText(/Bass: C · C3 – Eb3 – G3/)).toBeVisible();
});

it("shows beginner triad grips and targets only their exact strings without melodic controls", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await user.click(tab("Chords"));
  expect(screen.queryByLabelText("Voicing")).not.toBeInTheDocument();
  expect(screen.queryByText("Octave shifts")).not.toBeInTheDocument();
  const shape = screen.getByLabelText("Chord shape");
  expect(shape).toHaveDisplayValue("Full neck");
  await user.selectOptions(shape, "0");
  expect(shape).toHaveDisplayValue(/× 3 2 0 × ×/);
  expect(display("Fingers")).toBeChecked();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(3);
  expect(screen.queryByRole("list", { name: "Arpeggio" })).not.toBeInTheDocument();
  expect(screen.getByText(/Bass: C · C3 – E3 – G3/)).toBeVisible();
  const root = screen.getByRole("button", { name: "String 2, fret 3, C3" });
  const x = Number(root.getAttribute("cx"));
  await setting(user, "Handedness", "left");
  expect(Number(root.getAttribute("cx"))).toBeCloseTo(1000 - x);
  await user.click(root);
  expect(root).toHaveClass("selected", "root");
  expect(screen.getByRole("button", { name: "String 1, fret 8, C3" })).toHaveClass("muted");
  await user.click(screen.getByRole("button", { name: "String 4, fret 0, G3" }));
  expect(screen.getByRole("button", { name: "String 4, fret 0, G3" })).toHaveClass("selected");
  expect(within(screen.getByRole("complementary")).getByText("Finger")).toBeVisible();
  await user.selectOptions(shape, "-1");
  expect(container.querySelectorAll(".marker-note").length).toBeGreaterThan(3);
});

it("selects low G from the ring, shades open D through fret 3 and restores the nut region", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.saveCustomInstrument(createCustomInstrument("Jazz", ["E1", "A1", "D2", "G2"], 21, "natural", "bass"));
  store.setScale({ parent: "G" });
  store.setView("arpeggios");
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  const direction = screen.getByLabelText("Horizontal direction");
  await user.selectOptions(direction, "head");
  const lowG = screen.getByRole("button", { name: "String 1, fret 3, G1" });
  expect(lowG).toHaveClass("alternate-start");
  await user.click(lowG);
  const start = screen.getByLabelText(/Start & region/);
  expect(start).toHaveDisplayValue("String 1 · E1 · Fret 3 · Frets 0–3");
  expect(screen.getByRole("button", { name: /Frets 0–3.*Drag/ })).toBeVisible();
  expect(lowG).toHaveClass("in-region", "root");
  expect(screen.getByRole("button", { name: "String 3, fret 0, D2" })).toHaveClass("in-region", "member");
  expect(screen.queryByText(/Index at fret 0/)).not.toBeInTheDocument();
  await user.selectOptions(direction, "mediant");
  await user.selectOptions(direction, "head");
  expect(start).toHaveDisplayValue(/Frets 0–3/);
  await restartApp();
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue(/Frets 0–3/);
});

it("plays a physical Cmaj7 line independently of the simultaneous chord and restores its exact region", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await setting(user, "Player level", "intermediate");
  await setting(user, "Instrument", "bass-4-standard");
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Chord quality"), "maj7");
  await user.selectOptions(screen.getByLabelText("Chord shape"), "0");
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/8 7 9 0/);
  await user.click(tab("Arpeggios"));
  expect(screen.queryByLabelText("Voicing")).not.toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText("Arpeggio quality"), "maj7");
  await user.selectOptions(screen.getByLabelText("Horizontal direction"), "head");
  await user.selectOptions(screen.getByLabelText(/Start & region/), "String 1 · E1 · Fret 8 · Frets 5–8");
  const sequence = () => within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button").map(b => b.textContent);
  expect(sequence()).toEqual(["C2", "E2", "G2", "B2"]);
  expect(container.querySelectorAll(".marker-note")).toHaveLength(4);
  const open = screen.getByRole("button", { name: "String 4, fret 0, G2" });
  expect(open).toHaveClass("muted");
  await user.click(screen.getByRole("button", { name: "G2" }));
  expect(screen.getByRole("button", { name: "String 3, fret 5, G2" })).toHaveClass("selected");
  await user.click(screen.getByRole("button", { name: "Next note" }));
  expect(screen.getByRole("button", { name: "String 3, fret 9, B2" })).toHaveClass("selected");
  expect(screen.getByText(/Extension: To bridge/)).toBeVisible();
  await user.click(screen.getByLabelText("Closing octave"));
  await user.selectOptions(screen.getByLabelText("Vertical direction"), "down");
  expect(sequence()).toEqual(["C3", "B2", "G2", "E2", "C2"]);
  await user.click(screen.getByText("Strings", { selector: "summary" }));
  await user.click(screen.getByLabelText("String 2: A1"));
  expect(screen.getByRole("alert")).toHaveTextContent("No continuous path");
  expect(screen.getByText("Save diagram")).toBeDisabled();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(0);
  await user.click(screen.getByLabelText("String 2: A1"));
  await user.click(screen.getByRole("button", { name: "Previous note" }));
  expect(screen.getByRole("button", { name: "String 1, fret 8, C2" })).toHaveClass("selected");
  await user.type(screen.getByLabelText("Diagram name"), "Descending bass");
  await user.click(screen.getByText("Save diagram"));
  await user.click(tab("Chords"));
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/8 7 9 0/);
  await setting(user, "Player level", "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Intermediate");
  await restartApp();
  await setting(user, "Player level", "intermediate");
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Descending bass");
  await user.click(screen.getByText("Load"));
  expect(tab("Arpeggios")).toHaveAttribute("aria-selected", "true");
  expect(screen.getByLabelText(/Start & region/)).toHaveDisplayValue("String 1 · E1 · Fret 8 · Frets 5–8");
  expect(sequence()).toEqual(["C3", "B2", "G2", "E2", "C2"]);
});

it("spells scale-derived arpeggios by degree and resets the start when filtering the inversion", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "intermediate");
  await user.selectOptions(screen.getByLabelText("Tonality"), "C#");
  await user.click(tab("Arpeggios"));
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  await user.selectOptions(screen.getByLabelText("Structure"), "4");
  await user.selectOptions(screen.getByLabelText("Degree"), "3");
  await user.selectOptions(screen.getByLabelText("Inversion"), "1");
  expect(screen.getByText("E#m7 · Minor seventh")).toBeVisible();
  const sequence = () => within(screen.getByRole("list", { name: "Arpeggio" })).getAllByRole("button")
    .map(b => b.textContent?.replace(/-?\d+$/, ""));
  expect(sequence()).toEqual(["G#", "B#", "D#", "E#"]);
  await user.click(filters());
  await user.click(screen.getByLabelText("Arpeggio tone 3: b3"));
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
  expect(sequence()).toEqual(["E#", "B#", "D#"]);
  await user.click(tab("Scales"));
  await user.selectOptions(screen.getByLabelText("Scale family"), "major pentatonic");
  await user.click(tab("Arpeggios"));
  expect(screen.getByLabelText("Build from")).toHaveValue("direct");
  expect(screen.getByRole("option", { name: /Current scale/ })).toBeDisabled();
});

it("offers rooted, rootless and full C13 in Chords only and restores a saved rootless grip", async () => {
  const user = userEvent.setup();
  const store = useAppStore.getState();
  store.setPlayerLevel("intermediate");
  store.selectInstrument(INSTRUMENT_PRESETS[2]);
  store.setView("chords");
  render(<App />);
  await user.selectOptions(screen.getByLabelText("Chord quality"), "13");
  expect(screen.getByLabelText("Voicing")).toHaveValue("rooted");
  expect(screen.getByText(/G \(5\), D \(9\), F \(11\)/)).toBeVisible();
  expect(screen.getByText(/Only five-fret stretches/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Chord shape"), "0");
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/8 12 8 9.*Five-fret stretch/);
  expect(screen.getByRole("button", { name: "String 1, fret 3, G1" })).toHaveClass("muted");
  await user.click(screen.getByRole("button", { name: "Try rootless" }));
  expect(screen.getByLabelText("Inversion")).toHaveValue("1");
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/0 1 0 2/);
  expect(screen.getByText("Bass: E · E1 – Bb1 – D2 – A2")).toBeVisible();
  expect(screen.getByRole("button", { name: "String 1, fret 0, E1" })).toHaveClass("bass");
  await user.type(screen.getByLabelText("Diagram name"), "Rootless");
  await user.click(screen.getByText("Save diagram"));
  expect(useAppStore.getState().diagrams[0].chord.shape?.frets).toEqual([0, 1, 0, 2]);
  await user.selectOptions(screen.getByLabelText("Voicing"), "full");
  expect(screen.getByText(/7 tones need separate strings/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Inversion"), "6");
  expect(screen.getByText(/C13\/A · Dominant thirteenth/)).toBeVisible();
  await user.click(filters());
  await user.click(screen.getByLabelText("Chord tone 13: 13"));
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  expect(within(screen.getByLabelText("Structure")).getAllByRole("option")).toHaveLength(2);
  await user.click(tab("Arpeggios"));
  expect(within(screen.getByLabelText("Arpeggio quality")).getAllByRole("option")).toHaveLength(12);
  await setting(user, "Player level", "beginner");
  expect(screen.getByText("Load")).toBeDisabled();
  await restartApp();
  await setting(user, "Player level", "intermediate");
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Rootless");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Voicing")).toHaveValue("rootless");
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/0 1 0 2/);
  await user.selectOptions(screen.getByLabelText("Chord quality"), "sus4");
  expect(screen.getByLabelText("Voicing")).toHaveValue("close");
  expect(screen.getByLabelText("Inversion")).toHaveValue("0");
});

it("moves a bass Drop 2 grip through inversions, updating the barre and five-fret region", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);
  await setting(user, "Player level", "intermediate");
  await setting(user, "Instrument", "bass-4-standard");
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Chord quality"), "maj7");
  const voicing = screen.getByLabelText("Voicing");
  expect(within(voicing).getAllByRole("option").map(o => o.textContent)).toEqual(["Close", "Drop 2"]);
  expect(screen.queryByText("Octave shifts")).not.toBeInTheDocument();
  await user.selectOptions(voicing, "drop2");
  await user.selectOptions(screen.getByLabelText("Chord shape"), "0");
  expect(screen.getByText(/Bass: C · C2 – G2 – B2 – E3/)).toBeVisible();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(4);
  expect(screen.getByText("Barré · Finger 2 · Fret 9 · Strings 3–4")).toBeVisible();
  const grip = screen.getByRole("button", { name: /Frets 8–11.*Drag the grip/ });
  grip.focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByLabelText("Inversion")).toHaveValue("1");
  expect(screen.getByText("Cmaj7/E · Major seventh")).toBeVisible();
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/12 14 10 12.*Five-fret stretch/);
  expect(grip).toHaveAccessibleName(/Frets 10–14/);
  expect(container.querySelector(".barre")).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "String 1, fret 3, G1" }));
  expect(screen.getByLabelText("Inversion")).toHaveValue("2");
  expect(screen.getByLabelText("Chord shape")).toBeEnabled();
  expect(screen.getByText("Cmaj7/G · Major seventh")).toBeVisible();
  expect(container.querySelectorAll(".position-marker.bass")).toHaveLength(1);
  expect(voicing).toHaveValue("drop2");
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/3 3 2 4/);
  await user.selectOptions(voicing, "close");
  expect(screen.getByLabelText("Chord shape")).toBeDisabled();
  expect(screen.getByText(/No shape fits/)).toBeVisible();
  expect(container.querySelector(".region-grip")).not.toBeInTheDocument();
});

it("mirrors the full F barre and restores the exact doubled grip after restarting", async () => {
  const user = userEvent.setup();
  useAppStore.getState().setView("chords");
  const { container } = render(<App />);
  await user.selectOptions(screen.getByLabelText("Root"), "F");
  const shape = screen.getByLabelText("Chord shape");
  await user.selectOptions(shape, within(shape).getByRole("option", { name: /· 1 3 3 2 1 1 ·/ }));
  expect(screen.getByText("Barré · Finger 1 · Fret 1 · Strings 1–6")).toBeVisible();
  expect(container.querySelectorAll(".marker-note")).toHaveLength(6);
  const line = container.querySelector(".barre")!;
  const right = Number(line.getAttribute("x1"));
  await setting(user, "Handedness", "left");
  expect(Number(line.getAttribute("x1"))).toBeCloseTo(1000 - right);
  await user.type(screen.getByLabelText("Diagram name"), "Full F");
  await user.click(screen.getByText("Save diagram"));
  await user.selectOptions(shape, "-1");
  await restartApp();
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "Full F");
  await user.click(screen.getByText("Load"));
  expect(screen.getByLabelText("Chord shape")).toHaveDisplayValue(/· 1 3 3 2 1 1 ·/);
  expect(screen.getByText(/Bass: F · F2 – C3 – F3 – A3 – C4 – F4/)).toBeVisible();
});

it("restores Advanced drop shapes and octave shifts and guards saved diagrams on downgrade", async () => {
  const user = userEvent.setup();
  render(<App />);
  await setting(user, "Player level", "advanced");
  await user.click(tab("Chords"));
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
  await setting(user, "Player level", "intermediate");
  expect(voicing).toHaveValue("close");
  expect(screen.getByRole("status")).toHaveTextContent("Advanced");
  expect(screen.getByText("Load")).toBeDisabled();
  await setting(user, "Player level", "advanced");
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
  await user.selectOptions(screen.getByLabelText("Mode"), "D Dorian");
  await user.click(filters());
  await user.click(screen.getByRole("button", { name: "Clear" }));
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Build from"), "scale");
  await user.selectOptions(screen.getByLabelText("Structure"), "4");
  expect(screen.getByText("Dm7 · Minor seventh")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Degree"), "4");
  expect(screen.getByText("G7 · Dominant seventh")).toBeVisible();
  await user.click(tab("Scales"));
  await user.click(filters());
  expect(screen.getByRole("button", { name: "Clear" })).toBeDisabled();
  await user.selectOptions(screen.getByLabelText("Scale family"), "major pentatonic");
  await user.click(tab("Chords"));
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
  await user.click(tab("Chords"));
  await user.selectOptions(screen.getByLabelText("Root"), "D");
  await user.selectOptions(screen.getByLabelText("Inversion"), "1");
  await user.click(filters());
  await user.click(screen.getByRole("checkbox", { name: "Chord tone 5: 5" }));
  await user.click(screen.getByRole("button", { name: "String 1, fret 4, F#1" }));
  await user.type(screen.getByLabelText("Diagram name"), "D without fifth");
  await user.click(screen.getByText("Save diagram"));
  await user.click(tab("Scales"));
  await setting(user, "Instrument", "guitar-standard");
  await setting(user, "Handedness", "left");
  await user.click(display("Notes"));
  await restartApp();
  await user.selectOptions(screen.getByRole("combobox", { name: "Saved diagrams" }), "D without fifth");
  await user.click(screen.getByText("Load"));
  expect(screen.getByText("D/F# · Major")).toBeVisible();
  await user.click(filters());
  expect(screen.getByRole("checkbox", { name: "Chord tone 5: A" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "String 1, fret 4, F#1" })).toHaveClass("selected");
  expect(useAppStore.getState().leftHanded).toBe(true);
  expect(screen.getByRole("button", { name: /My bass/ })).toBeVisible();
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
