import { sampleRoot, type NoteEvent, type Sound } from "./domain/audio";
import type { HandStep } from "./domain/handPaths";
import { practiceTimeline, rhythmDefaults, rhythmGrid, type Cursor, type PracticeSettings, type Pulse } from "./domain/practice";

const trims: Record<Sound, number> = { finger: 0.79, pick: 1, guitar: 0.86, piano: 0.98 };
// Reserve headroom for a full-volume downbeat over a peak instrument sample.
const notePeak = 0.58;
const clickPeak = 0.3;
const accentPeak = 0.4;

export interface AudioOutput {
  now: () => number;
  play: (event: NoteEvent, time: number) => void;
  click: (time: number, accent: boolean, volume: number) => void;
}

interface RunOptions {
  continuing?: boolean;
  highlightOffsetMs?: number;
  onPulse?: (pulse: Pulse) => void;
}

// Both cursors share a beat grid. Keep the audio lookahead independent of
// display refresh and of the player's visual calibration.
export function schedulePractice(
  output: AudioOutput, steps: readonly HandStep[], start: Cursor | null, settings: PracticeSettings,
  loopStart: number, show: (cursor: Cursor) => void, fail: (error: unknown) => void,
  { continuing = false, highlightOffsetMs = 0, onPulse }: RunOptions = {},
) {
  const { duration } = rhythmGrid(settings);
  const { accent, clickVolume } = { ...rhythmDefaults, ...settings };
  const offset = highlightOffsetMs / 1000;
  const events = practiceTimeline(settings, start, steps.length, loopStart, continuing);
  const frames = practiceTimeline(settings, start, steps.length, loopStart, continuing);
  let next = events.next().value;
  let visual = frames.next().value;
  // Give an early first highlight room before the first audible attack.
  const origin = output.now() + (continuing ? 0 : 0.015) - Math.min(0, offset);
  let frame: number;
  let lastFrame: number | undefined;

  function stop() {
    clearInterval(timer);
    cancelAnimationFrame(frame);
  }

  function draw(timestamp: number) {
    const now = output.now();
    // Use the closest display frame, without extrapolating a long stall.
    const halfFrame = lastFrame === undefined ? 0 : Math.min((timestamp - lastFrame) / 2000, 1 / 60);
    lastFrame = timestamp;
    let due: Cursor | undefined;
    let pulse: Pulse | undefined;
    // A slow frame should show the latest occurrence, not replay stale flashes.
    while (visual && origin + visual.at + offset <= now + halfFrame && visual.cursor?.status !== "finished") {
      due = visual.cursor ?? due;
      pulse = visual.pulse ?? pulse;
      visual = frames.next().value;
    }
    // An advanced visual cursor must not cut off the last note in Once.
    if (visual && visual.cursor?.status === "finished" && now >= origin + visual.at + Math.max(0, offset)) {
      stop();
      show(visual.cursor);
      return;
    }
    frame = requestAnimationFrame(draw);
    if (pulse) onPulse?.(pulse);
    if (due) show(due);
  }

  const tick = () => {
    const now = output.now();
    // At 240 BPM in 6/8 there can be 24 attacks per second. Queue enough
    // to cover a slow fretboard redraw without changing the visual clock.
    while (next && origin + next.at <= now + 0.3 && next.cursor?.status !== "finished") {
      const time = origin + next.at;
      if (next.pulse && time >= now - 0.03 && clickVolume > 0) {
        output.click(Math.max(now, time), accent && next.pulse.beat === 1, clickVolume);
      }
      const remaining = time + duration * 0.95 - Math.max(now, time);
      if (next.cursor && remaining > 0) {
        const step = steps[next.cursor.index];
        output.play({ midi: step.pitch.midi, offset: 0, duration: remaining, gain: 1 }, Math.max(now, time));
      }
      next = events.next().value;
    }
  };
  function pump() {
    try {
      tick();
    } catch (error) {
      stop();
      fail(error);
    }
  }
  const timer = window.setInterval(pump, 20);
  frame = requestAnimationFrame(draw);
  pump();
  return stop;
}

// Silent practice uses the same timeline without creating an audio device.
export function scheduleSilent(
  settings: PracticeSettings, start: Cursor | null, length: number, loopStart: number,
  show: (cursor: Cursor) => void, onPulse: (pulse: Pulse) => void, continuing: boolean,
) {
  const events = practiceTimeline(settings, start, length, loopStart, continuing);
  const origin = performance.now();
  let timer: number;
  function advance() {
    const event = events.next().value;
    if (!event) return;
    const display = () => {
      if (event.pulse) onPulse(event.pulse);
      if (event.cursor) show(event.cursor);
    };
    if (event.at === 0) {
      display();
      advance();
      return;
    }
    timer = window.setTimeout(() => {
      display();
      advance();
    }, Math.max(0, Math.round(origin + event.at * 1000 - performance.now())));
  }
  advance();
  return () => clearTimeout(timer);
}

export class AudioEngine {
  private context?: AudioContext;
  private instrumentGain?: GainNode;
  private volume = 0;
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sessions: Partial<Record<"notes" | "clicks", () => void>> = {};

  setVolume(percent: number) {
    this.volume = percent / 100;
    if (this.instrumentGain) this.instrumentGain.gain.setTargetAtTime(this.volume, this.instrumentGain.context.currentTime, 0.008);
  }

  private load(context: AudioContext, sound: Sound, root: number) {
    const url = `/audio/${sound}/${root}.wav`;
    const cached = this.buffers.get(url);
    if (cached) return cached;
    const decoded = fetch(url).then(async response => {
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    }).catch(error => {
      this.buffers.delete(url);
      throw error;
    });
    this.buffers.set(url, decoded);
    return decoded;
  }

  start(
    sound: Sound, notes: readonly number[], ready: (output: AudioOutput) => void | (() => void),
    onError: (error: unknown) => void,
  ) {
    // Standalone clicks can run alongside fret previews and chord auditions.
    const channel = notes.length ? "notes" : "clicks";
    this.sessions[channel]?.();
    const voices = new Set<AudioScheduledSourceNode>();
    let cleanup: void | (() => void);
    let bus: GainNode | undefined;
    const timeout = window.setTimeout(() => {
      cancel();
      onError(new Error("Audio device or sample loading timed out"));
    }, 10000);
    const cancel = () => {
      if (this.sessions[channel] !== cancel) return;
      delete this.sessions[channel];
      if (channel === "notes") this.instrumentGain = undefined;
      clearTimeout(timeout);
      cleanup?.();
      if (!bus) return;
      const now = bus.context.currentTime;
      bus.gain.setTargetAtTime(0, now, 0.004);
      for (const voice of voices) voice.stop(now + 0.025);
    };
    this.sessions[channel] = cancel;
    const prepare = async () => {
      const context = this.context ??= new AudioContext();
      const roots = [...new Set(notes.map(note => sampleRoot(sound, note)))];
      const [, buffers] = await Promise.all([
        context.resume(), Promise.all(roots.map(root => this.load(context, sound, root))),
      ]);
      if (this.sessions[channel] !== cancel) return;
      clearTimeout(timeout);
      const output = context.createGain();
      bus = output;
      output.connect(context.destination);
      // Clicks share cancellation with the exercise, not the instrument slider.
      const instrument = context.createGain();
      instrument.gain.value = this.volume;
      instrument.connect(output);
      if (channel === "notes") this.instrumentGain = instrument;
      cleanup = ready({
        now: () => context.currentTime,
        click: (time, accent, volume) => {
          if (!volume) return;
          const oscillator = context.createOscillator();
          const envelope = context.createGain();
          const peak = (accent ? accentPeak : clickPeak) * volume / 100;
          oscillator.frequency.value = accent ? 1500 : 1000;
          envelope.gain.setValueAtTime(0, time);
          envelope.gain.linearRampToValueAtTime(peak, time + 0.001);
          envelope.gain.setValueAtTime(peak, time + 0.008);
          envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.06);
          oscillator.connect(envelope).connect(output);
          voices.add(oscillator);
          oscillator.onended = () => voices.delete(oscillator);
          oscillator.start(time);
          oscillator.stop(time + 0.065);
        },
        play: (note, time) => {
          const root = sampleRoot(sound, note.midi);
          const buffer = buffers[roots.indexOf(root)];
          const source = context.createBufferSource();
          const envelope = context.createGain();
          const rate = 2 ** ((note.midi - root) / 12);
          const start = time + note.offset;
          const duration = Math.min(note.duration, buffer.duration / rate);
          const end = start + duration;
          const peak = notePeak * trims[sound] * note.gain;
          source.buffer = buffer;
          source.playbackRate.value = rate;
          envelope.gain.setValueAtTime(0, start);
          envelope.gain.linearRampToValueAtTime(peak, start + Math.min(0.002, duration / 4));
          envelope.gain.setValueAtTime(peak, end - Math.min(0.085, duration / 3));
          envelope.gain.linearRampToValueAtTime(0, end);
          source.connect(envelope).connect(instrument);
          voices.add(source);
          source.onended = () => voices.delete(source);
          source.start(start);
          source.stop(end);
        },
      });
    };
    void prepare().catch(error => {
      if (this.sessions[channel] !== cancel) return;
      cancel();
      onError(error);
    });
    return cancel;
  }

  stop() {
    this.sessions.notes?.();
    this.sessions.clicks?.();
  }

  dispose() {
    this.stop();
    this.buffers.clear();
    void this.context?.close().catch(error => console.error("Closing audio failed", error));
    this.context = undefined;
    this.instrumentGain = undefined;
  }
}
