export type Accidentals = "" | "#" | "b" | "##" | "bb" | "bbb";

export interface PitchClass {
  name: string;
  chroma: number;
}

export interface Pitch {
  letter: string;
  accidental: Accidentals;
  octave: number;
  midi: number;
  pitchClass: PitchClass;
}

export interface Interval {
  diatonicName: string;
  chromaticDistance: number;
  displayLabel: string;
}

export interface InstrumentString {
  id: string;
  label: string;
  openPitchName: string;
  openMidi: number;
}

export type FretboardAppearance = "black" | "dark-brown" | "natural" | "beige";

export interface InstrumentConfiguration {
  id: string;
  name: string;
  kind: "guitar" | "bass" | "custom";
  strings: InstrumentString[];
  fretCount: number;
  appearance: FretboardAppearance;
  isPreset: boolean;
}

export interface FretPosition {
  stringIndex: number;
  fret: number;
  pitch: Pitch;
}

export interface FingeredPosition extends FretPosition {
  finger: 0 | 1 | 2 | 3 | 4;
}
