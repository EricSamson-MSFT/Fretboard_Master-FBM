import { invoke, isTauri } from "@tauri-apps/api/core";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { INSTRUMENTS_STORAGE_KEY, isStoredInstrument, parseInstruments } from "../domain/persistence";
import { isPlayerLevel } from "../domain/playerLevels";
import { scaleFamilies, tonalities } from "../domain/scales";
import { sevenths, triads } from "../domain/chords";

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validScale(value: unknown) {
  return record(value) && tonalities.some(note => note === value.parent) &&
    scaleFamilies.some(family => family.id === value.familyId && family.modes.some((_, i) => i === value.modeIndex)) &&
    Array.isArray(value.hiddenDegrees);
}

function validChord(value: unknown) {
  return record(value) && (value.source === "direct" || value.source === "scale") &&
    tonalities.some(note => note === value.root) && [...triads, ...sevenths].some(quality => quality === value.quality) &&
    Array.isArray(value.hiddenDegrees) && Number.isInteger(value.inversion);
}

function validateProfile(state: unknown) {
  if (!record(state) || !isStoredInstrument(state.selectedInstrument) ||
      state.selectedInstrument.id !== state.instrumentId) {
    throw new Error("Invalid active instrument in the saved profile");
  }
  const custom = parseInstruments(state.customInstruments);
  const instruments = [...INSTRUMENT_PRESETS, ...custom];
  const ids = new Set(instruments.map(item => item.id));
  if (ids.size !== instruments.length || !ids.has(state.instrumentId)) {
    throw new Error("Duplicate or missing instrument in the saved profile");
  }
  if ("diagrams" in state && (!Array.isArray(state.diagrams) || !state.diagrams.every(item =>
    record(item) && typeof item.name === "string" && typeof item.instrumentId === "string" &&
    ids.has(item.instrumentId) && validScale(item.scale) && validChord(item.chord)))) {
    throw new Error("Invalid saved diagram library");
  }
  if (("scale" in state && !validScale(state.scale)) || ("chord" in state && !validChord(state.chord)) ||
      ("playerLevel" in state && !isPlayerLevel(state.playerLevel)) ||
      ("levelViews" in state && (!record(state.levelViews) || !Object.values(state.levelViews).every(view =>
        record(view) && validScale(view.scale) && validChord(view.chord))))) {
    throw new Error("Invalid musical workspace in the saved profile");
  }
  return state;
}

function legacyProfile(name: string): StorageValue<unknown> | null {
  const raw = localStorage.getItem(name);
  if (raw === null) {
    const instruments = localStorage.getItem(INSTRUMENTS_STORAGE_KEY);
    return instruments === null ? null : { state: { customInstruments: parseInstruments(JSON.parse(instruments)) } };
  }
  const saved: unknown = JSON.parse(raw);
  if (!record(saved) || (saved.version !== undefined && saved.version !== 0)) {
    throw new Error("Unsupported FBM profile version");
  }
  return { state: validateProfile(saved.state) };
}

class DesktopStorage implements PersistStorage<unknown> {
  private revision = 0;
  private pending = Promise.resolve();
  private ready = false;
  private onFailure?: (error: unknown) => void;

  async getItem(name: string) {
    const saved = await invoke<[number, unknown] | null>("load_profile");
    if (saved === null) return legacyProfile(name);
    const [revision, state] = saved;
    if (!Number.isSafeInteger(revision) || revision <= 0) throw new Error("Invalid SQLite profile revision");
    this.revision = revision;
    return { state: validateProfile(state) };
  }

  async start(state: unknown, onFailure: (error: unknown) => void) {
    // Import the fully hydrated profile, including defaults for fields added since v0.1.
    if (this.revision === 0) await this.save(state);
    this.onFailure = onFailure;
    this.ready = true;
  }

  private async save(state: unknown) {
    if (!record(state)) throw new Error("Expected an FBM profile");
    const data = Object.fromEntries(Object.entries(state).filter(([, value]) => typeof value !== "function"));
    const revision = await invoke<number>("save_profile", { state: data, revision: this.revision });
    if (revision !== this.revision + 1) throw new Error("SQLite did not confirm the expected revision");
    this.revision = revision;
  }

  setItem(_name: string, { state }: StorageValue<unknown>) {
    if (!this.ready) throw new Error("The SQLite profile is not ready");
    // Keep saves ordered. A failed transaction blocks all later snapshots until a reload.
    this.pending = this.pending.then(() => this.save(state));
    void this.pending.catch(error => {
      if (this.ready) {
        this.ready = false;
        this.onFailure?.(error);
      }
    });
  }

  async flush() {
    let current;
    do {
      current = this.pending;
      await current;
    } while (current !== this.pending);
  }

  removeItem(): never {
    throw new Error("Clearing the desktop profile is not supported");
  }
}

export const desktopStorage = isTauri() ? new DesktopStorage() : undefined;
