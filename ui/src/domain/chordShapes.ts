import { positionsForMidi, voiceChord, type ChordDefinition, type ChordPreferences, type ChordVoicing } from "./chords";
import type { Anchor } from "./handPaths";
import type { FingeredPosition, FretPosition, InstrumentConfiguration } from "./models";
import { midiToPitch, spellPitch } from "./pitch";

export interface Barre {
  finger: FingeredPosition["finger"];
  fret: number;
  first: number;
  last: number;
}

export interface ChordShape {
  voicing: ChordVoicing;
  positions: FingeredPosition[];
  frets: (number | null)[];
  barres: Barre[];
  difficulty: "easy" | "moderate" | "demanding" | "stretch";
  anchor: Anchor;
  legacyIndex?: number;
}

function assignFingers(positions: FretPosition[], frets: (number | null)[], hand: number) {
  const stops = positions.filter(p => p.fret > 0).sort((a, b) => a.fret - b.fret || a.stringIndex - b.stringIndex);
  const groups: { fret: number; first: number; last: number }[] = [];
  for (const { fret, stringIndex } of stops) {
    const previous = groups.at(-1);
    // A higher finger can play over a barre. An open, muted or lower string breaks it.
    if (previous?.fret === fret && frets.slice(previous.last + 1, stringIndex).every(f => f !== null && f >= fret)) {
      previous.last = stringIndex;
    } else {
      groups.push({ fret, first: stringIndex, last: stringIndex });
    }
  }
  if (groups.length > 4) return;
  // Keep separate fingers for short pairs when a larger barre already frees enough fingers.
  const presses = [...groups];
  if (groups.some(g => g.last - g.first >= 2)) {
    for (const group of groups) {
      if (presses.length === 4) break;
      if (group.last === group.first + 1) {
        presses.splice(presses.indexOf(group), 1, { ...group, last: group.first }, { ...group, first: group.last });
      }
    }
  }
  const fingers = [1, 2, 3, 4] as const;
  const assigned: FingeredPosition["finger"][] = frets.map(() => 0);
  const barres: Barre[] = [];
  let next = 0;
  for (const [index, group] of presses.entries()) {
    const { fret, first, last } = group;
    const ideal = fret - hand;
    const slot = Math.min(Math.max(next, ideal), fingers.length - presses.length + index);
    const finger = fingers[slot];
    if (last > first) barres.push({ ...group, finger });
    for (let string = first; string <= last; string++) {
      if (frets[string] === fret) assigned[string] = finger;
    }
    next = slot + 1;
  }
  return {
    barres, fingerCount: presses.length,
    positions: positions.map(p => ({ ...p, finger: assigned[p.stringIndex] })),
  };
}

export function chordShapes(instrument: InstrumentConfiguration, voicing: ChordVoicing): ChordShape[] {
  const { strings, fretCount } = instrument;
  const { pitches } = voicing;
  const flexible = voicing.omitted.length > 0;
  if (pitches.length < 2 || pitches.length > strings.length) return [];
  const lowest = Math.min(...strings.map(string => string.openMidi));
  const highest = Math.min(127, Math.max(...strings.map(string => string.openMidi + fretCount)));
  const shapes: (ChordShape & { score: number; oldScore: number })[] = [];
  const positions: FretPosition[] = [];
  const frets: (number | null)[] = strings.map(() => null);

  function addShape(sounding: FretPosition[], minFret: number, maxFret: number, displacement: number) {
    const span = maxFret ? maxFret - minFret : 0;
    const hand = maxFret ? Math.min(minFret, fretCount - 3) : 0;
    const assignment = assignFingers(sounding, frets, hand);
    if (!assignment) return;
    const { barres, fingerCount } = assignment;
    const indices = sounding.map(p => p.stringIndex);
    const skipped = Math.max(...indices) - Math.min(...indices) + 1 - indices.length;
    const oldScore = skipped * 6 + span * (instrument.kind === "bass" ? 3 : 2) + maxFret + displacement;
    const effort = fingerCount + span + skipped * 2 + barres.reduce((sum, b) => sum + 1 + b.last - b.first, 0);
    const difficulty = span === 4 ? "stretch" : effort <= 4 ? "easy" : effort <= 7 ? "moderate" : "demanding";
    const score = oldScore + effort * 2 + (sounding.length - pitches.length) * 2;
    const bass = sounding[0];
    shapes.push({
      score, oldScore, difficulty, barres, positions: assignment.positions, frets: [...frets],
      anchor: { stringIndex: bass.stringIndex, fret: bass.fret, hand },
      voicing: { ...voicing, pitches: sounding.map(p => p.pitch) },
    });
  }

  function place(options: FretPosition[][], minFret: number, maxFret: number) {
    if (positions.length === options.length) {
      const shift = positions[0].pitch.midi - pitches[0].midi;
      const displacement = positions.reduce((sum, p, i) => sum + Math.abs(p.pitch.midi - pitches[i].midi - shift), 0);
      const sounding = positions.map((p, i) => ({ ...p, pitch: spellPitch(p.pitch, pitches[i].pitchClass) }))
        .sort((a, b) => a.pitch.midi - b.pitch.midi);
      addShape(sounding, minFret, maxFret, displacement);
      return;
    }
    for (const position of options[positions.length]) {
      const { stringIndex, fret } = position;
      if (frets[stringIndex] !== null) continue;
      const low = fret ? Math.min(minFret, fret) : minFret;
      const high = Math.max(maxFret, fret);
      if (high - low > 4) continue;
      positions.push(position);
      frets[stringIndex] = fret;
      place(options, low, high);
      positions.pop();
      frets[stringIndex] = null;
    }
  }

  // Only practical reductions may redistribute upper tones. Drops and manual
  // shifts must retain their exact spacing when moving to another register.
  const firstShift = Math.ceil((lowest - pitches[0].midi) / 12) * 12;
  const limit = highest - (flexible ? pitches[0] : pitches[pitches.length - 1]).midi;
  for (let shift = firstShift; shift <= limit; shift += 12) {
    const bass = pitches[0].midi + shift;
    const options = pitches.map((pitch, i) => {
      if (!flexible || i === 0) return positionsForMidi(instrument, pitch.midi + shift);
      const first = bass + (pitch.midi - pitches[0].midi) % 12;
      const positions: FretPosition[] = [];
      for (let midi = first; midi <= highest; midi += 12) positions.push(...positionsForMidi(instrument, midi));
      return positions;
    });
    if (options.every(group => group.length)) place(options, Infinity, 0);
  }
  // Older diagrams stored a rank, before stretches, doubling and barre-based grips existed.
  const byBass = (a: ChordShape, b: ChordShape) => a.voicing.pitches[0].midi - b.voicing.pitches[0].midi;
  shapes.filter(shape => shape.difficulty !== "stretch" && shape.positions.filter(p => p.fret).length <= 4)
    .sort((a, b) => a.oldScore - b.oldScore || byBass(a, b))
    .forEach((shape, index) => { shape.legacyIndex = index; });

  if (voicing.allowDoubling) {
    // Strummed triads may repeat tones on consecutive strings above the chosen bass.
    const choices = strings.map(({ openMidi }, stringIndex) => pitches.flatMap(({ pitchClass }) => {
      const stops: FretPosition[] = [];
      for (let fret = (pitchClass.chroma - openMidi % 12 + 12) % 12; fret <= fretCount && openMidi + fret <= 127; fret += 12) {
        stops.push({ stringIndex, fret, pitch: spellPitch(midiToPitch(openMidi + fret), pitchClass) });
      }
      return stops;
    }));
    function strum(string: number, low: number, high: number) {
      if (positions.length >= 4 && new Set(positions.map(p => p.pitch.pitchClass.chroma)).size === 3) {
        addShape(positions, low, high, 0);
      }
      if (string === strings.length) return;
      const last = positions.at(-1);
      for (const stop of choices[string]) {
        if (last ? stop.pitch.midi <= last.pitch.midi : stop.pitch.pitchClass.chroma !== voicing.bass.note.chroma) continue;
        const min = stop.fret ? Math.min(low, stop.fret) : low;
        const max = Math.max(high, stop.fret);
        if (max - min > 4) continue;
        positions.push(stop);
        frets[string] = stop.fret;
        strum(string + 1, min, max);
        frets[string] = null;
        positions.pop();
      }
    }
    for (let start = 0; start <= strings.length - 4; start++) strum(start, Infinity, 0);
  }
  const rank = { easy: 0, moderate: 1, demanding: 2, stretch: 3 };
  return shapes.sort((a, b) => rank[a.difficulty] - rank[b.difficulty] || a.score - b.score || byBass(a, b));
}

export function selectedShape(shapes: ChordShape[], choice: ChordPreferences["shape"]) {
  if (!choice) return;
  const { frets } = choice;
  if (frets) return shapes.find(s => s.frets.length === frets.length && s.frets.every((f, i) => f === frets[i])) ?? shapes[0];
  if (choice.index !== undefined) return shapes.find(s => s.legacyIndex === choice.index) ?? shapes[0];
  return shapes[0];
}

export interface ChordRegion {
  shape: ChordShape;
  inversion: number;
}

export function chordRegions(
  instrument: InstrumentConfiguration, chord: ChordDefinition, settings: ChordPreferences,
  shapes: ChordShape[], allowInversions: boolean,
): ChordRegion[] {
  const regions = shapes.map(shape => ({ shape, inversion: settings.inversion }));
  if (!shapes.length || !allowInversions || Object.values(settings.octaves ?? {}).some(Boolean)) return regions;
  const lowest = Math.min(...instrument.strings.map(s => s.openMidi));
  for (const [inversion, tone] of chord.degrees.entries()) {
    if (inversion === settings.inversion || settings.hiddenDegrees.includes(tone.number) ||
        shapes[0].voicing.omitted.some(omitted => omitted.number === tone.number)) continue;
    const other = voiceChord(chord, inversion, settings.hiddenDegrees, lowest, settings.voicing);
    for (const shape of chordShapes(instrument, other)) regions.push({ shape, inversion });
  }
  return regions;
}
