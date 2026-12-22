import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import App from "./App";
import { createCustomInstrument } from "./domain/instruments";
import { useAppStore } from "./state/appStore";

afterEach(() => {
  cleanup();
  useAppStore.setState(useAppStore.getInitialState(), true);
  useAppStore.persist.clearStorage();
  document.documentElement.lang = "en";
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

it("restores the saved language and handedness without changing a custom instrument", async () => {
  const custom = createCustomInstrument("My Jazz Bass", ["E1", "A1", "D2", "G2"], 20, "black");
  useAppStore.getState().saveCustomInstrument(custom);
  useAppStore.getState().selectInstrument(custom);
  render(<App />);
  await userEvent.selectOptions(screen.getByLabelText("Handedness"), "left");
  await userEvent.selectOptions(screen.getByLabelText("Language"), "fr");
  cleanup();

  const key = useAppStore.persist.getOptions().name;
  if (!key) throw new Error("Missing preferences storage key");
  const saved = localStorage.getItem(key);
  if (!saved) throw new Error("Preferences were not saved");
  useAppStore.setState(useAppStore.getInitialState(), true);
  localStorage.setItem(key, saved);
  await useAppStore.persist.rehydrate();
  render(<App />);
  expect(screen.getByLabelText("Langue")).toHaveValue("fr");
  expect(screen.getByLabelText("Main dominante")).toHaveDisplayValue("Gaucher");
  expect(useAppStore.getState().customInstruments).toEqual([custom]);
  expect(screen.getByRole("heading", { name: "My Jazz Bass" })).toBeVisible();
  expect(screen.getByRole("img")).toHaveAccessibleName(/Manche interactif : My Jazz Bass/);
});
