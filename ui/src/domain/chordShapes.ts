import { positionsForMidi, type ChordVoicing } from "./chords";
import type { FingeredPosition, FretPosition, InstrumentConfiguration } from "./models";
import { spellPitch } from "./pitch";

export interface ChordShape {
  voicing: ChordVoicing;
  positions: FingeredPosition[];
  frets: (number | null)[];
}

function assignFingers(positions: FretPosition[]): FingeredPosition[] {
  const fretted = positions.filter(p => p.fret > 0).sort((a, b) => a.fret - b.fret || a.stringIndex - b.stringIndex);
  const fingers = [1, 2, 3, 4] as const;
  const assigned = new Map<number, FingeredPosition["finger"]>();
  let next = 0;
  for (const [index, position] of fretted.entries()) {
    // Use a separate finger per fretted string, leaving enough fingers for ties.
    const ideal = position.fret - fretted[0].fret;
    const finger = Math.min(Math.max(next, ideal), fingers.length - fretted.length + index);
    assigned.set(position.stringIndex, fingers[finger]);
    next = finger + 1;
  }
  return positions.map(position => ({ ...position, finger: assigned.get(position.stringIndex) ?? 0 }));
}

export function chordShapes(instrument: InstrumentConfiguration, voicing: ChordVoicing): ChordShape[] {
  const { strings, fretCount } = instrument;
  const { pitches } = voicing;
  if (pitches.length < 2 || pitches.length > strings.length) return [];
  const lowest = Math.min(...strings.map(string => string.openMidi));
  const highest = Math.min(127, Math.max(...strings.map(string => string.openMidi + fretCount)));
  const shapes: (ChordShape & { score: number })[] = [];
  const positions: FretPosition[] = [];
  const frets: (number | null)[] = strings.map(() => null);

  function place(options: FretPosition[][], minFret: number, maxFret: number) {
    if (positions.length === options.length) {
      const indices = positions.map(position => position.stringIndex);
      const skipped = Math.max(...indices) - Math.min(...indices) + 1 - indices.length;
      const span = maxFret ? maxFret - minFret : 0;
      const score = skipped * 6 + span * (instrument.kind === "bass" ? 3 : 2) + maxFret;
      shapes.push({
        score,
        positions: assignFingers(positions),
        frets: [...frets],
        voicing: { ...voicing, pitches: positions.map((p, i) => spellPitch(p.pitch, pitches[i].pitchClass)) },
      });
      return;
    }
    for (const position of options[positions.length]) {
      const { stringIndex, fret } = position;
      if (frets[stringIndex] !== null) continue;
      const low = fret ? Math.min(minFret, fret) : minFret;
      const high = Math.max(maxFret, fret);
      if (high - low > 3) continue;
      positions.push(position);
      frets[stringIndex] = fret;
      place(options, low, high);
      positions.pop();
      frets[stringIndex] = null;
    }
  }

  // Move all voices together: choosing another register must not undo the drop or inversion.
  const firstShift = Math.ceil((lowest - pitches[0].midi) / 12) * 12;
  for (let shift = firstShift; pitches[pitches.length - 1].midi + shift <= highest; shift += 12) {
    const options = pitches.map(pitch => positionsForMidi(instrument, pitch.midi + shift));
    if (options.every(group => group.length)) place(options, Infinity, 0);
  }
  return shapes.sort((a, b) => a.score - b.score || a.voicing.pitches[0].midi - b.voicing.pitches[0].midi);
}
