export const repeatModes = ["loop", "once", "bounce"] as const;
export const minTempo = 30;
export const maxTempo = 240;
export const meters = ["2/4", "3/4", "4/4", "5/4", "7/4", "6/8", "9/8", "12/8"] as const;
export const noteValues = ["beat", "half", "quarter", "eighth", "triplet", "sixteenth"] as const;
export const countIns = [0, 1, 2] as const;

export interface RhythmSettings {
  defaultBpm: number;
  meter: typeof meters[number];
  noteValue: typeof noteValues[number];
  countIn: typeof countIns[number];
  metronome: boolean;
  accent: boolean;
  clickVolume: number;
}

export const rhythmDefaults: RhythmSettings = {
  defaultBpm: 60, meter: "4/4", noteValue: "beat", countIn: 0,
  metronome: false, accent: true, clickVolume: 60,
};
export const patterns = ["run", "groups", "thirds", "fourths", "fifths", "sixths"] as const;
export const groupSizes = [2, 3, 4, 5, 6] as const;
export const scaleOrders = ["up", "down", "alternate"] as const;
export const arpeggioExercises = ["single", "diatonic", "rotations"] as const;

export interface PracticeSettings extends Partial<RhythmSettings> {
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
  barTick?: number;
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

export interface Pulse {
  beat: number;
  remaining: number;
}

interface Moment {
  at: number;
  cursor?: Cursor;
  pulse?: Pulse;
}

// 36 ticks per click keeps literal note values integral in both quarter
// and dotted-quarter meters, including eighth-note triplets.
const ticksPerClick = 36;
const quarterTicks = { half: 72, quarter: 36, eighth: 18, triplet: 12, sixteenth: 9 };

export function rhythmGrid(settings: PracticeSettings) {
  const { meter, noteValue, countIn } = { ...rhythmDefaults, ...settings };
  const compound = meter.endsWith("/8");
  const beatsPerBar = parseInt(meter, 10) / (compound ? 3 : 1);
  const noteTicks = noteValue === "beat" ? ticksPerClick : quarterTicks[noteValue] * (compound ? 2 / 3 : 1);
  const tick = 60 / settings.bpm / ticksPerClick;
  return { noteTicks, tick, duration: noteTicks * tick, beatsPerBar, lead: countIn * beatsPerBar };
}

// A null cursor is a standalone metronome. Looping notes never reset the bar.
export function* practiceTimeline(
  settings: PracticeSettings, start: Cursor | null, length: number, loopStart: number, continuing = false,
): Generator<Moment, void> {
  const { beatsPerBar, tick, lead, noteTicks } = rhythmGrid(settings);
  const firstNote = start && !continuing ? lead * ticksPerClick : 0;
  // The exercise index can wrap independently of the meter. Preserve the
  // current note's phase when resuming or changing the tempo between clicks.
  const phase = firstNote ? 0 : start?.barTick ?? 0;
  let cursor = start && continuing ? nextBeat(start, length, settings.mode, loopStart) : start;
  let noteAt = !cursor ? Infinity : continuing ? noteTicks : firstNote;
  let clickAt = ticksPerClick - phase % ticksPerClick;
  if (!continuing && clickAt === ticksPerClick) clickAt = 0;
  while (true) {
    const ticks = Math.min(clickAt, noteAt);
    const moment: Moment = { at: ticks * tick };
    if (cursor && ticks === noteAt) {
      moment.cursor = { ...cursor, barTick: (phase + ticks) % (beatsPerBar * ticksPerClick) };
      if (cursor.status === "finished") {
        yield moment;
        return;
      }
      cursor = nextBeat(cursor, length, settings.mode, loopStart);
      noteAt += noteTicks;
    }
    if (ticks === clickAt) {
      if (!start || settings.metronome || ticks < firstNote) {
        moment.pulse = {
          beat: (phase + ticks) / ticksPerClick % beatsPerBar + 1,
          remaining: Math.max(0, (firstNote - ticks) / ticksPerClick),
        };
        clickAt += ticksPerClick;
      } else {
        clickAt = Infinity;
      }
    }
    if (moment.pulse || moment.cursor) yield moment;
  }
}
