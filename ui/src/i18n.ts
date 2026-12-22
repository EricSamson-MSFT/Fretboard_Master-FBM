import { defaultValidationMessages } from "./domain/instruments";
import type { InstrumentConfiguration } from "./domain/models";

export const languageNames = {
  en: "English",
  fr: "Français",
  es: "Español",
  de: "Deutsch",
  it: "Italiano",
};

export type Language = keyof typeof languageNames;

function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && Object.hasOwn(languageNames, value);
}

export function resolveLanguage(value: unknown): Language {
  if (isLanguage(value)) return value;
  console.warn("Unsupported language preference; using English.", value);
  return "en";
}

const en = {
  workspace: "Instrument workspace",
  update: {
    title: "Update available",
    description: (current: string, next: string) =>
      `Update from ${current} to ${next}? Fretboard Master will download and verify the update, then restart to install it.`,
    later: "Later", install: "Install update",
    installing: "Downloading and verifying the update…",
    failed: "The update could not be installed. Try again or choose Later to keep using this version.",
  },
  settings: "Settings", language: "Language", theme: "Theme",
  handedness: "Handedness", rightHanded: "Right-handed", leftHanded: "Left-handed",
  themes: { system: "System", light: "Light", dark: "Dark" },
  controls: "Instrument controls", instrument: "Instrument", details: "Instrument details",
  guitars: "Guitars", basses: "Basses", custom: "Custom",
  presets: {
    "guitar-standard": "Standard Guitar",
    "guitar-drop-d": "Drop D Guitar",
    "bass-4-standard": "Standard 4-String Bass",
    "bass-5-standard": "Standard 5-String Bass",
    "bass-6-standard": "Standard 6-String Bass",
  },
  fretboard: "Fretboard", showNotes: "Show note names",
  finishes: { black: "Black", "dark-brown": "Dark brown", natural: "Natural wood", beige: "Beige" },
  selectedPosition: "Selected position", pitch: "Pitch", string: "String", fret: "Fret",
  selectPosition: "Select a fret position to inspect its pitch.",
  strings: "Strings", frets: "Frets", tuning: "Tuning",
  boardTitle: (name: string) => `${name} interactive fretboard`,
  boardDescription: (strings: number, frets: number) =>
    `${strings} strings and ${frets} frets. Activate a position to inspect it.`,
  position: (string: number, fret: number, pitch: string) => `String ${string}, fret ${fret}, ${pitch}`,
  customInstrument: "Custom instrument", defaultName: "Custom Instrument",
  setup: "Instrument setup", create: "Create custom instrument", close: "Close editor",
  name: "Name", appearance: "Appearance", openPitches: "Open-string pitches",
  cancel: "Cancel", save: "Save instrument",
  validation: defaultValidationMessages,
  saveError: "Could not save the instrument on this device.",
};

export type Messages = typeof en;

export const messages: Record<Language, Messages> = {
  en,
  fr: {
    workspace: "Espace de travail",
    update: {
      title: "Mise à jour disponible",
      description: (current, next) =>
        `Passer de la version ${current} à la version ${next} ? Fretboard Master téléchargera et vérifiera la mise à jour, puis redémarrera pour l’installer.`,
      later: "Plus tard", install: "Installer la mise à jour",
      installing: "Téléchargement et vérification de la mise à jour…",
      failed: "Impossible d’installer la mise à jour. Réessayez ou choisissez « Plus tard » pour continuer avec cette version.",
    },
    settings: "Paramètres", language: "Langue", theme: "Thème",
    handedness: "Main dominante", rightHanded: "Droitier", leftHanded: "Gaucher",
    themes: { system: "Système", light: "Clair", dark: "Sombre" },
    controls: "Réglages de l’instrument", instrument: "Instrument", details: "Détails de l’instrument",
    guitars: "Guitares", basses: "Basses", custom: "Instruments personnalisés",
    presets: {
      "guitar-standard": "Guitare standard",
      "guitar-drop-d": "Guitare en Drop D",
      "bass-4-standard": "Basse standard à 4 cordes",
      "bass-5-standard": "Basse standard à 5 cordes",
      "bass-6-standard": "Basse standard à 6 cordes",
    },
    fretboard: "Touche", showNotes: "Afficher le nom des notes",
    finishes: { black: "Noir", "dark-brown": "Brun foncé", natural: "Bois naturel", beige: "Beige" },
    selectedPosition: "Position sélectionnée", pitch: "Note", string: "Corde", fret: "Case",
    selectPosition: "Sélectionnez une position sur le manche pour voir la note correspondante.",
    strings: "Cordes", frets: "Frettes", tuning: "Accordage",
    boardTitle: (name) => `Manche interactif : ${name}`,
    boardDescription: (strings, frets) =>
      `${strings} cordes et ${frets} frettes. Activez une position pour voir la note correspondante.`,
    position: (string, fret, pitch) => `Corde ${string}, case ${fret}, ${pitch}`,
    customInstrument: "Instrument personnalisé", defaultName: "Instrument personnalisé",
    setup: "Configuration de l’instrument", create: "Créer un instrument personnalisé", close: "Fermer l’éditeur",
    name: "Nom", appearance: "Aspect", openPitches: "Notes des cordes à vide",
    cancel: "Annuler", save: "Enregistrer l’instrument",
    validation: {
      name: "Le nom de l’instrument est obligatoire.",
      strings: "Le nombre de cordes doit être compris entre 4 et 8.",
      frets: "Le nombre de frettes doit être compris entre 12 et 36.",
      pitch: (number) => `La note à vide de la corde ${number} n’est pas valide.`,
    },
    saveError: "Impossible d’enregistrer l’instrument sur cet appareil.",
  },
  es: {
    workspace: "Espacio de trabajo",
    update: {
      title: "Actualización disponible",
      description: (current, next) =>
        `¿Actualizar de la versión ${current} a la ${next}? Fretboard Master descargará y verificará la actualización y se reiniciará para instalarla.`,
      later: "Más tarde", install: "Instalar actualización",
      installing: "Descargando y verificando la actualización…",
      failed: "No se pudo instalar la actualización. Vuelve a intentarlo o elige «Más tarde» para seguir usando esta versión.",
    },
    settings: "Ajustes", language: "Idioma", theme: "Tema",
    handedness: "Mano dominante", rightHanded: "Diestro", leftHanded: "Zurdo",
    themes: { system: "Sistema", light: "Claro", dark: "Oscuro" },
    controls: "Controles del instrumento", instrument: "Instrumento", details: "Detalles del instrumento",
    guitars: "Guitarras", basses: "Bajos", custom: "Personalizados",
    presets: {
      "guitar-standard": "Guitarra estándar",
      "guitar-drop-d": "Guitarra en Drop D",
      "bass-4-standard": "Bajo estándar de 4 cuerdas",
      "bass-5-standard": "Bajo estándar de 5 cuerdas",
      "bass-6-standard": "Bajo estándar de 6 cuerdas",
    },
    fretboard: "Diapasón", showNotes: "Mostrar nombres de las notas",
    finishes: { black: "Negro", "dark-brown": "Marrón oscuro", natural: "Madera natural", beige: "Beige" },
    selectedPosition: "Posición seleccionada", pitch: "Nota", string: "Cuerda", fret: "Traste",
    selectPosition: "Selecciona una posición en el diapasón para ver la nota.",
    strings: "Cuerdas", frets: "Trastes", tuning: "Afinación",
    boardTitle: (name) => `Diapasón interactivo: ${name}`,
    boardDescription: (strings, frets) =>
      `${strings} cuerdas y ${frets} trastes. Activa una posición para ver la nota.`,
    position: (string, fret, pitch) => `Cuerda ${string}, traste ${fret}, ${pitch}`,
    customInstrument: "Instrumento personalizado", defaultName: "Instrumento personalizado",
    setup: "Configuración del instrumento", create: "Crear instrumento personalizado", close: "Cerrar editor",
    name: "Nombre", appearance: "Aspecto", openPitches: "Notas de las cuerdas al aire",
    cancel: "Cancelar", save: "Guardar instrumento",
    validation: {
      name: "El nombre del instrumento es obligatorio.",
      strings: "El número de cuerdas debe estar entre 4 y 8.",
      frets: "El número de trastes debe estar entre 12 y 36.",
      pitch: (number) => `La nota al aire de la cuerda ${number} no es válida.`,
    },
    saveError: "No se pudo guardar el instrumento en este dispositivo.",
  },
  de: {
    workspace: "Instrumentenansicht",
    update: {
      title: "Update verfügbar",
      description: (current, next) =>
        `Von Version ${current} auf ${next} aktualisieren? Fretboard Master lädt das Update herunter, prüft es und startet zur Installation neu.`,
      later: "Später", install: "Update installieren",
      installing: "Das Update wird heruntergeladen und geprüft…",
      failed: "Das Update konnte nicht installiert werden. Versuche es erneut oder wähle „Später“, um diese Version weiter zu verwenden.",
    },
    settings: "Einstellungen", language: "Sprache", theme: "Design",
    handedness: "Spielhand", rightHanded: "Rechtshändig", leftHanded: "Linkshändig",
    themes: { system: "System", light: "Hell", dark: "Dunkel" },
    controls: "Instrumenteneinstellungen", instrument: "Instrument", details: "Instrumentendetails",
    guitars: "Gitarren", basses: "Bässe", custom: "Eigene Instrumente",
    presets: {
      "guitar-standard": "Gitarre in Standardstimmung",
      "guitar-drop-d": "Gitarre in Drop-D-Stimmung",
      "bass-4-standard": "4-Saiter-Bass in Standardstimmung",
      "bass-5-standard": "5-Saiter-Bass in Standardstimmung",
      "bass-6-standard": "6-Saiter-Bass in Standardstimmung",
    },
    fretboard: "Griffbrett", showNotes: "Notennamen anzeigen",
    finishes: { black: "Schwarz", "dark-brown": "Dunkelbraun", natural: "Naturholz", beige: "Beige" },
    selectedPosition: "Gewählte Position", pitch: "Ton", string: "Saite", fret: "Bund",
    selectPosition: "Wähle eine Position auf dem Griffbrett, um den Ton anzuzeigen.",
    strings: "Saiten", frets: "Bünde", tuning: "Stimmung",
    boardTitle: (name) => `Interaktives Griffbrett: ${name}`,
    boardDescription: (strings, frets) =>
      `${strings} Saiten und ${frets} Bünde. Aktiviere eine Position, um den Ton anzuzeigen.`,
    position: (string, fret, pitch) => `Saite ${string}, Bund ${fret}, ${pitch}`,
    customInstrument: "Eigenes Instrument", defaultName: "Eigenes Instrument",
    setup: "Instrument einrichten", create: "Eigenes Instrument erstellen", close: "Editor schließen",
    name: "Name", appearance: "Aussehen", openPitches: "Töne der leeren Saiten",
    cancel: "Abbrechen", save: "Instrument speichern",
    validation: {
      name: "Gib einen Namen für das Instrument ein.",
      strings: "Die Saitenzahl muss zwischen 4 und 8 liegen.",
      frets: "Die Anzahl der Bünde muss zwischen 12 und 36 liegen.",
      pitch: (number) => `Der Ton der leeren Saite ${number} ist ungültig.`,
    },
    saveError: "Das Instrument konnte auf diesem Gerät nicht gespeichert werden.",
  },
  it: {
    workspace: "Area di lavoro",
    update: {
      title: "Aggiornamento disponibile",
      description: (current, next) =>
        `Passare dalla versione ${current} alla ${next}? Fretboard Master scaricherà e verificherà l’aggiornamento, poi si riavvierà per installarlo.`,
      later: "Più tardi", install: "Installa aggiornamento",
      installing: "Download e verifica dell’aggiornamento in corso…",
      failed: "Impossibile installare l’aggiornamento. Riprova o scegli «Più tardi» per continuare a usare questa versione.",
    },
    settings: "Impostazioni", language: "Lingua", theme: "Tema",
    handedness: "Mano dominante", rightHanded: "Destro", leftHanded: "Mancino",
    themes: { system: "Sistema", light: "Chiaro", dark: "Scuro" },
    controls: "Controlli dello strumento", instrument: "Strumento", details: "Dettagli dello strumento",
    guitars: "Chitarre", basses: "Bassi", custom: "Personalizzati",
    presets: {
      "guitar-standard": "Chitarra standard",
      "guitar-drop-d": "Chitarra in Drop D",
      "bass-4-standard": "Basso standard a 4 corde",
      "bass-5-standard": "Basso standard a 5 corde",
      "bass-6-standard": "Basso standard a 6 corde",
    },
    fretboard: "Tastiera", showNotes: "Mostra i nomi delle note",
    finishes: { black: "Nero", "dark-brown": "Marrone scuro", natural: "Legno naturale", beige: "Beige" },
    selectedPosition: "Posizione selezionata", pitch: "Nota", string: "Corda", fret: "Tasto",
    selectPosition: "Seleziona una posizione sulla tastiera per visualizzare la nota.",
    strings: "Corde", frets: "Tasti", tuning: "Accordatura",
    boardTitle: (name) => `Tastiera interattiva: ${name}`,
    boardDescription: (strings, frets) =>
      `${strings} corde e ${frets} tasti. Attiva una posizione per visualizzare la nota.`,
    position: (string, fret, pitch) => `Corda ${string}, tasto ${fret}, ${pitch}`,
    customInstrument: "Strumento personalizzato", defaultName: "Strumento personalizzato",
    setup: "Configurazione dello strumento", create: "Crea uno strumento personalizzato", close: "Chiudi editor",
    name: "Nome", appearance: "Aspetto", openPitches: "Note delle corde a vuoto",
    cancel: "Annulla", save: "Salva strumento",
    validation: {
      name: "Il nome dello strumento è obbligatorio.",
      strings: "Il numero di corde deve essere compreso tra 4 e 8.",
      frets: "Il numero di tasti deve essere compreso tra 12 e 36.",
      pitch: (number) => `La nota a vuoto della corda ${number} non è valida.`,
    },
    saveError: "Impossibile salvare lo strumento su questo dispositivo.",
  },
};

export function instrumentName(instrument: InstrumentConfiguration, t: Messages): string {
  const presets: Record<string, string> = t.presets;
  return instrument.isPreset ? presets[instrument.id] ?? instrument.name : instrument.name;
}
