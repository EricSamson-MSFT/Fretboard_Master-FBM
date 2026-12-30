import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import type { Exercise } from "../domain/exercises";
import type { FretPosition } from "../domain/models";
import { nextBeat, type Cursor } from "../domain/practice";
import { useAppStore } from "./appStore";

export function usePractice(exercise: Exercise, dialogOpen: boolean, scripted: boolean, movingHand = false) {
  const { steps, phrases, loopStart } = exercise;
  const { practice, view, playerLevel, selectedInstrument, selectedPosition, setSelectedPosition } = useAppStore();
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
  const phrase = active && phrases.find(p => index >= p.offset && index < p.offset + p.steps.length);

  useLayoutEffect(() => {
    setCursor(null);
  }, [sequence, scripted, view, playerLevel, selectedInstrument, selectedPosition]);

  useLayoutEffect(() => {
    setManualFrom(undefined);
  }, [sequence, view, playerLevel, selectedInstrument]);

  useEffect(() => {
    if (!playing) return;
    const pause = () => setCursor(c => c && { ...c, status: "paused" });
    if (dialogOpen || document.hidden) {
      pause();
      return;
    }
    const onVisibility = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", onVisibility);
    const timer = window.setInterval(() => {
      setCursor(c => {
        if (!c) return null;
        const next = nextBeat(c, steps.length, practice.mode, loopStart);
        return { ...next, previous: next.index === c.index ? c.previous : c.index };
      });
    }, 60_000 / practice.bpm);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [playing, dialogOpen, steps.length, loopStart, practice.bpm, practice.mode, restartCount]);

  function restart() {
    setRestartCount(count => count + 1);
    setCursor({ index: 0, direction: 1, status: "playing" });
  }

  function toggle() {
    if (cursor?.status === "finished") return restart();
    setCursor({ ...cursor, index: Math.max(0, index), direction: cursor?.direction ?? 1, status: playing ? "paused" : "playing" });
  }

  function select(position: FretPosition, occurrence?: number) {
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
    if (cursor || scripted || movingHand) setCursor({ index: target, previous: index, direction: 1, status: "paused" });
    else select(steps[target]);
  }

  return {
    previous: active ? steps[active.previous ?? -1] : steps[manualFrom ?? -1],
    index, playing, phrase, status: active?.status, position: active ? steps[index] : selectedPosition,
    toggle, restart, stop: () => setCursor(null), select, move,
  };
}
