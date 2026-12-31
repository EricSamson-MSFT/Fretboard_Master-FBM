import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AudioEngine, schedulePractice, scheduleSilent } from "../audioEngine";
import { chordEvents, instrumentSound, type NoteEvent } from "../domain/audio";
import type { Exercise } from "../domain/exercises";
import type { FretPosition, Pitch } from "../domain/models";
import type { Cursor, Pulse } from "../domain/practice";
import { useAppStore } from "./appStore";

export function usePractice(exercise: Exercise, dialogOpen: boolean, scripted: boolean, movingHand = false) {
  const { steps, phrases, loopStart } = exercise;
  const { practice, audio, view, playerLevel, selectedInstrument, selectedPosition, setSelectedPosition } = useAppStore();
  const [engine] = useState(() => new AudioEngine());
  const sound = instrumentSound(audio.sound, selectedInstrument.kind);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const unavailable = typeof AudioContext === "undefined";
  const started = useRef(false);
  const countIn = useRef(false);
  const [solo, setSolo] = useState(false);
  const [pulse, setPulse] = useState<Pulse>();
  const waiting = loading || !!pulse?.remaining;
  const [cursor, setCursor] = useState<(Cursor & { previous?: number }) | null>(null);
  const [manualFrom, setManualFrom] = useState<number>();
  const [restartCount, setRestartCount] = useState(0);
  // Presentation changes can rebuild the route without changing the exercise.
  const sequence = useMemo(() => steps.map(s => `${s.stringIndex}:${s.fret}:${s.degree}:${s.hand}:${s.finger}`).join(","),
    [steps]);
  const playing = cursor?.status === "playing";
  const active = cursor && steps[cursor.index] ? cursor : null;
  const index = active?.index ?? (scripted ? -1 : steps.findIndex(step =>
    step.stringIndex === selectedPosition?.stringIndex && step.fret === selectedPosition.fret));
  const phrase = active && !waiting ? phrases.find(p => index >= p.offset && index < p.offset + p.steps.length) : undefined;

  useLayoutEffect(() => {
    setCursor(null);
  }, [sequence, scripted, view, playerLevel, selectedInstrument, selectedPosition]);

  useLayoutEffect(() => {
    setManualFrom(undefined);
  }, [sequence, view, playerLevel, selectedInstrument]);

  useEffect(() => () => engine.dispose(), [engine]);
  useLayoutEffect(() => {
    engine.setVolume(audio.muted ? 0 : audio.volume);
    if (audio.muted) engine.stop();
  }, [engine, audio.volume, audio.muted]);

  useLayoutEffect(() => {
    engine.stop();
    setSolo(false);
    setFailed(false);
  }, [engine, view, playerLevel, selectedInstrument, sound]);

  function pause() {
    engine.stop();
    setSolo(false);
    setLoading(false);
    setCursor(c => c?.status === "playing" ? { ...c, status: "paused" } : c);
  }

  useLayoutEffect(() => {
    if (dialogOpen || document.hidden) pause();
    const onVisibility = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [dialogOpen, engine]);

  function audioFailed(error: unknown) {
    console.error("FBM audio playback failed", error);
    setLoading(false);
    setFailed(true);
  }

  useLayoutEffect(() => {
    setLoading(false);
    setPulse(undefined);
    const start = solo ? null : active;
    if ((!solo && (!playing || !start)) || dialogOpen || document.hidden) {
      started.current = false;
      return;
    }
    // Capture the starting occurrence once per run, not on every React render.
    const continuing = started.current && !waiting && !solo;
    started.current = true;
    const settings = countIn.current && !solo ? practice : { ...practice, countIn: 0 as const };
    const show = (next: Cursor) => {
      countIn.current = false;
      setLoading(false);
      if (!settings.metronome) setPulse(undefined);
      setCursor(c => c && { ...next, previous: next.index === c.index ? c.previous : c.index });
    };
    const onPulse = (next: Pulse) => {
      setLoading(false);
      setPulse(next);
    };
    if (!audio.muted && !unavailable && !failed) {
      setLoading(!continuing && !solo);
      return engine.start(sound, solo ? [] : steps.map(step => step.pitch.midi), output => {
        return schedulePractice(output, steps, start, settings, loopStart, next => flushSync(() => show(next)),
          audioFailed, { continuing, highlightOffsetMs: audio.highlightOffsetMs, onPulse });
      }, audioFailed);
    }
    return scheduleSilent(settings, start, steps.length, loopStart, show, onPulse, continuing);
  }, [playing, solo, dialogOpen, solo ? "" : sequence, solo ? 0 : loopStart, practice.bpm, solo ? null : practice.mode,
    practice.meter, !solo && practice.metronome, solo ? null : practice.noteValue,
    practice.accent, practice.clickVolume, solo ? 0 : practice.countIn,
    restartCount, engine, sound, audio.muted, audio.highlightOffsetMs, failed, unavailable]);

  function audition(events: NoteEvent[]) {
    if (audio.muted || unavailable || dialogOpen || document.hidden) return;
    if (playing) pause();
    setFailed(false);
    engine.start(sound, events.map(event => event.midi), output => {
      const start = output.now() + 0.01;
      for (const event of events) output.play(event, start);
    }, audioFailed);
  }

  function preview(midi: number, arrow = false) {
    if (arrow ? audio.arrows : audio.preview) audition([{ midi, offset: 0, duration: 1.5, gain: 1 }]);
  }

  function stop() {
    engine.stop();
    setSolo(false);
    setCursor(null);
  }

  function toggleSolo() {
    engine.stop();
    started.current = false;
    setFailed(false);
    setCursor(null);
    setSolo(!solo);
  }

  function restart() {
    engine.stop();
    setSolo(false);
    countIn.current = true;
    started.current = false;
    setFailed(false);
    setRestartCount(count => count + 1);
    setCursor({ index: 0, direction: 1, status: "playing" });
  }

  function toggle() {
    if (playing) return pause();
    if (cursor?.status === "finished") return restart();
    engine.stop();
    setSolo(false);
    started.current = false;
    countIn.current = cursor?.status !== "paused";
    setFailed(false);
    setCursor({ ...cursor, index: Math.max(0, index), direction: cursor?.direction ?? 1, status: "playing" });
  }

  function select(position: FretPosition, occurrence?: number) {
    preview(position.pitch.midi);
    if (active && scripted) {
      if (phrase && occurrence !== undefined) {
        setCursor({ ...active, previous: index, index: phrase.offset + occurrence, status: "paused" });
        return;
      }
      const notes = phrase?.steps ?? steps;
      const offset = phrase?.offset ?? 0;
      const matches = (step: FretPosition) => step.stringIndex === position.stringIndex && step.fret === position.fret;
      const next = notes.findIndex((step, i) => i + offset >= index && matches(step));
      const target = next < 0 ? notes.findIndex(matches) : next;
      if (target >= 0) {
        setCursor({ ...active, previous: index, index: offset + target, status: "paused" });
        return;
      }
    }
    setCursor(null);
    setManualFrom(index);
    const { stringIndex, fret, pitch } = position;
    setSelectedPosition({ stringIndex, fret, pitch });
  }

  function move(delta: 1 | -1) {
    const target = index < 0 ? (delta === 1 ? 0 : steps.length - 1)
      : (index + delta + steps.length) % steps.length;
    if (cursor || scripted || movingHand) {
      preview(steps[target].pitch.midi);
      setCursor({ index: target, previous: index, direction: 1, status: "paused" });
    } else select(steps[target]);
  }

  return {
    previous: active ? steps[active.previous ?? -1] : steps[manualFrom ?? -1],
    index, playing, phrase, status: active?.status, position: waiting ? null : active ? steps[index] : selectedPosition,
    toggle, restart, stop, select, move, preview, loading: waiting, solo, toggleSolo, pulse,
    audioError: !audio.muted && (failed || unavailable),
    previewVolume: (volume: number) => engine.setVolume(audio.muted ? 0 : volume),
    auditionChord: (pitches: Pitch[], strum: boolean) => audition(chordEvents(pitches, audio.register, strum)),
  };
}
