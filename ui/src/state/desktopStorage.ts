import { invoke, isTauri } from "@tauri-apps/api/core";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { INSTRUMENT_PRESETS } from "../domain/instruments";
import { INSTRUMENTS_STORAGE_KEY, isStoredInstrument, parseInstruments } from "../domain/persistence";
import { isPlayerLevel, musicalViews } from "../domain/playerLevels";
import { directions, extensions } from "../domain/handPaths";
import { scaleFamilies, tonalities } from "../domain/scales";
import { directQualities, sevenths, triads } from "../domain/chords";
import { maxHighlightOffsetMs, registers, sounds } from "../domain/audio";
import { arpeggioExercises, countIns, groupSizes, maxTempo, meters, minTempo, noteValues, patterns, repeatModes, scaleOrders } from "../domain/practice";

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function validScale(value: unknown) {
  if (!record(value)) return false;
  if (record(value.fingering) && "path" in value.fingering) {
    const path = value.fingering.path;
    if (value.fingering.system !== "position" || !record(path) || !validPath(path) ||
        ("complete" in path && typeof path.complete !== "boolean") ||
        ("excludedStrings" in path && !validExcludedStrings(path.excludedStrings))) return false;
  }
  return tonalities.some(note => note === value.parent) &&
    scaleFamilies.some(family => family.id === value.familyId && family.modes.some((_, i) => i === value.modeIndex)) &&
    Array.isArray(value.hiddenDegrees);
}

function validChord(value: unknown, melodic = false) {
  if (!record(value)) return false;
  if (record(value.shape) && "frets" in value.shape) {
    const frets = value.shape.frets;
    if (!Array.isArray(frets) || frets.length < 4 || frets.length > 8 ||
        !frets.every(fret => fret === null || (Number.isInteger(fret) && fret >= 0 && fret <= 36))) return false;
  }
  return (value.source === "direct" || value.source === "scale") &&
    tonalities.some(note => note === value.root) &&
    ([...triads, ...sevenths].some(quality => quality === value.quality) ||
      (!melodic && directQualities.some(quality => quality === value.quality))) &&
    Array.isArray(value.hiddenDegrees) && Number.isInteger(value.inversion);
}

function validPath(value: unknown) {
  if (!record(value) || !directions.some(d => d === value.direction) ||
      !extensions.some(e => e === value.extension)) return false;
  const anchor = value.anchor;
  return anchor === undefined || (record(anchor) && Number.isInteger(anchor.stringIndex) &&
    Number.isInteger(anchor.hand) && Number.isInteger(anchor.fret));
}

function validExcludedStrings(value: unknown) {
  return Array.isArray(value) && value.every(i => Number.isInteger(i) && i >= 0 && i < 8);
}

function validView(settings: Record<string, unknown>) {
  if ("view" in settings && !musicalViews.some(view => view === settings.view)) return false;
  if (!("arpeggio" in settings)) return settings.view !== "arpeggios";
  const line = settings.arpeggio;
  return record(line) && validChord(line, true) && validPath(line) && validExcludedStrings(line.excludedStrings) &&
    typeof line.descending === "boolean" && typeof line.closeOctave === "boolean" &&
    typeof line.showFingers === "boolean";
}

function validateProfile(state: unknown) {
  if (!record(state) || !isStoredInstrument(state.selectedInstrument) ||
      state.selectedInstrument.id !== state.instrumentId) {
    throw new Error("Invalid active instrument in the saved profile");
  }
  if (state.backgroundColor != null &&
      (typeof state.backgroundColor !== "string" || !/^#[0-9a-f]{6}$/i.test(state.backgroundColor))) {
    throw new Error("Invalid app background color in the saved profile");
  }
  const audio = state.audio;
  if (audio !== undefined && (!record(audio) ||
      (audio.sound !== "auto" && !sounds.some(sound => sound === audio.sound)) ||
      !registers.some(register => register === audio.register) ||
      ("highlightOffsetMs" in audio && (typeof audio.highlightOffsetMs !== "number" ||
        !Number.isInteger(audio.highlightOffsetMs) || Math.abs(audio.highlightOffsetMs) > maxHighlightOffsetMs)) ||
      typeof audio.volume !== "number" || !Number.isInteger(audio.volume) || audio.volume < 0 || audio.volume > 100 ||
      typeof audio.muted !== "boolean" || typeof audio.preview !== "boolean" || typeof audio.arrows !== "boolean")) {
    throw new Error("Invalid audio settings in the saved profile");
  }
  const practice = state.practice;
  if (practice !== undefined && (!record(practice) || !repeatModes.some(mode => mode === practice.mode) ||
      ("defaultBpm" in practice && !validTempo(practice.defaultBpm)) ||
      ("meter" in practice && !meters.some(meter => meter === practice.meter)) ||
      ("noteValue" in practice && !noteValues.some(value => value === practice.noteValue)) ||
      ("countIn" in practice && !countIns.some(count => count === practice.countIn)) ||
      ("metronome" in practice && typeof practice.metronome !== "boolean") ||
      ("accent" in practice && typeof practice.accent !== "boolean") ||
      ("clickVolume" in practice && (typeof practice.clickVolume !== "number" || !Number.isInteger(practice.clickVolume) ||
        practice.clickVolume < 0 || practice.clickVolume > 100)) ||
      ("pattern" in practice && !patterns.some(value => value === practice.pattern)) ||
      ("groupSize" in practice && !groupSizes.some(value => value === practice.groupSize)) ||
      ("scaleOrder" in practice && !scaleOrders.some(value => value === practice.scaleOrder)) ||
      ("scaleCycle" in practice && typeof practice.scaleCycle !== "boolean") ||
      ("arpeggioExercise" in practice && !arpeggioExercises.some(value => value === practice.arpeggioExercise)) ||
      ("alternateArpeggios" in practice && typeof practice.alternateArpeggios !== "boolean") ||
      ("adaptiveInversion" in practice && typeof practice.adaptiveInversion !== "boolean") ||
      ("arpeggioHand" in practice && !validRegion(practice.arpeggioHand, 0)) ||
      ("scaleHand" in practice && !validRegion(practice.scaleHand, 1)) ||
      !validTempo(practice.bpm))) {
    throw new Error("Invalid practice settings in the saved profile");
  }
  const custom = parseInstruments(state.customInstruments);
  const instruments = [...INSTRUMENT_PRESETS, ...custom];
  const ids = new Set(instruments.map(item => item.id));
  if (ids.size !== instruments.length || !ids.has(state.instrumentId)) {
    throw new Error("Duplicate or missing instrument in the saved profile");
  }
  if ("diagrams" in state && (!Array.isArray(state.diagrams) || !state.diagrams.every(item =>
    record(item) && typeof item.name === "string" && typeof item.instrumentId === "string" &&
    ids.has(item.instrumentId) && validScale(item.scale) && validChord(item.chord) && validView(item)))) {
    throw new Error("Invalid saved diagram library");
  }
  if (!validView(state) || ("scale" in state && !validScale(state.scale)) || ("chord" in state && !validChord(state.chord)) ||
      ("playerLevel" in state && !isPlayerLevel(state.playerLevel)) ||
      ("levelViews" in state && (!record(state.levelViews) || !Object.values(state.levelViews).every(view =>
        record(view) && validScale(view.scale) && validChord(view.chord) && validView(view))))) {
    throw new Error("Invalid musical workspace in the saved profile");
  }
  return state;
}

function validTempo(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= minTempo && value <= maxTempo;
}

function validRegion(hand: unknown, min: number) {
  return typeof hand === "number" && Number.isInteger(hand) && hand >= min && hand <= 33;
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
