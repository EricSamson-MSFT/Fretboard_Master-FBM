export const repeatModes = ["loop", "once", "bounce"] as const;
export const minTempo = 30;
export const maxTempo = 240;
export const patterns = ["run", "groups", "thirds", "fourths", "fifths", "sixths"] as const;
export const groupSizes = [2, 3, 4, 5, 6] as const;
export const scaleOrders = ["up", "down", "alternate"] as const;
export const arpeggioExercises = ["single", "diatonic", "rotations"] as const;

export interface PracticeSettings {
  bpm: number;
  mode: typeof repeatModes[number];
  pattern?: typeof patterns[number];
  groupSize?: number;
  scaleCycle?: boolean;
  scaleOrder?: typeof scaleOrders[number];
  arpeggioExercise?: typeof arpeggioExercises[number];
  alternateArpeggios?: boolean;
  scaleHand?: number;
  arpeggioHand?: number;
  adaptiveInversion?: boolean;
}

export interface Cursor {
  index: number;
  direction: 1 | -1;
  status: "playing" | "paused" | "finished";
}

export function nextBeat(cursor: Cursor, length: number, mode: PracticeSettings["mode"], loopStart = 0): Cursor {
  if (cursor.status !== "playing") return cursor;
  const last = length - 1;
  if (mode === "once" && cursor.index === last) return { ...cursor, status: "finished" };
  if (length === 1) return cursor;
  if (mode === "bounce" && !loopStart) {
    const direction = cursor.index === last ? -1 : cursor.index === 0 ? 1 : cursor.direction;
    return { ...cursor, index: cursor.index + direction, direction };
  }
  return { ...cursor, index: cursor.index === last ? loopStart : cursor.index + 1, direction: 1 };
}
