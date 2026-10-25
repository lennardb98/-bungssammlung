/**
 * Presets and standard templates for Matchday pre-match meetings (Kabinenbesprechung)
 * Tailored for elite NLZ youth football and performance coaching.
 */

export interface PhasePreset {
  goals: string[];
  methods: string[];
  defaultDuration: number;
}

export const MEETING_PRESETS: {
  introduction: PhasePreset;
  mainPart: PhasePreset;
  conclusion: PhasePreset;
} = {
  introduction: {
    defaultDuration: 3,
    goals: [
      "Fokus bündeln & Anspannung positiv regulieren",
      "Aufmerksamkeit schärfen & Kopf frei bekommen",
      "Gemeinsame Ausrichtung & Ernsthaftigkeit herstellen",
      "Rückbezug auf die intensive Trainingswoche schaffen",
      "Körperhaltung & Wachheit von Sekunde 1 fordern"
    ],
    methods: [
      "Impulsfrage an die Gruppe (Wachmacher)",
      "Kurze Video-Sequenz / Schlüsselszene (max. 60 Sek.)",
      "30 Sekunden bewusste Stille & Konzentrationsatmung",
      "Prägnante Traineransprache (Klare Haltung)",
      "Bild- oder Zitatimpuls an der Kabinenwand"
    ]
  },
  mainPart: {
    defaultDuration: 7,
    goals: [
      "Taktische Handlungssicherheit & Pressing-Auslöser verankern",
      "Transfer des Wochenthemas (vom Training direkt aufs Spiel)",
      "Gegnerspezifische Räume erkennen & gezielt attackieren",
      "Rollenklarheit bei gegnerischem Aufbau & Umschaltmomenten",
      "Maximale Zweikampfhärte in zentralen Zonen einfordern",
      "Standardsituationen: Zuteilung & defensive Wachheit"
    ],
    methods: [
      "Taktiktafel: 2-3 Kernprinzipien visualisieren",
      "Leitfragen-Dialog ('Was tun wir, wenn der Gegner...')",
      "Positionspaar-Absprache (z. B. IV & 6er, Flügel & AV)",
      "3 goldene Leitbotschaften (Minimalismus statt Reiz-Overload)",
      "Magnettafel: Zonen, Kompaktheit & Anlaufwinkel"
    ]
  },
  conclusion: {
    defaultDuration: 2,
    goals: [
      "Höchste Entschlossenheit & gegenseitiges Commitment",
      "Geschlossenes Auftreten & Teamgeist von Beginn an",
      "Mutiges Handeln ohne Angst vor Fehlern einfordern",
      "Maximale Energie & Bereitschaft zur Leidensfähigkeit",
      "Vertrauen in die eigene Stärke und Vorbereitung stärken"
    ],
    methods: [
      "Enger Mannschaftskreis & emotionaler Schwur",
      "Prägnanter Ankersatz / Spieltagsmotto",
      "Wort des Kapitäns / Führungsspielers",
      "Individueller Handschlag mit jedem Spieler beim Verlassen",
      "Kompakter Schlachtruf vor dem Gang zum Warm-Up"
    ]
  }
};

export const DEFAULT_TIMELINE_PRESET = [
  { id: "tl-1", time: "12:30", title: "Treffpunkt Kabine", location: "Kabine", notes: "Ankommen, Trikotausgabe, Tape/Physio" },
  { id: "tl-2", time: "12:45", title: "Kabinenbesprechung", location: "Kabine", notes: "Einleitung (3') · Hauptteil (7') · Schluss (2')" },
  { id: "tl-3", time: "13:00", title: "Individuelle Vorbereitung & Schiri", location: "Kabine/Flur", notes: "Passkontrolle, Schuhe, Trinken" },
  { id: "tl-4", time: "13:15", title: "Warm-Up Phase 1: Aktivierung", location: "Spielfeld", notes: "Dynamisches Dehnen, Rumpfstabilität, Koordination" },
  { id: "tl-5", time: "13:25", title: "Warm-Up Phase 2: Ballzirkulation", location: "Spielfeld", notes: "Rondo / Passformate mit hoher Schärfe" },
  { id: "tl-6", time: "13:40", title: "Warm-Up Phase 3: Schnelligkeit", location: "Spielfeld", notes: "Torschuss / Flanken & 3-4 maximale Antritte" },
  { id: "tl-7", time: "13:50", title: "Letzter Kabinengang", location: "Kabine", notes: "Schienbeinschoner, Trikot, Trinkpause, Kreis" },
  { id: "tl-8", time: "14:00", title: "Anpfiff", location: "Hauptplatz", notes: "Maximale Intensität ab Sekunde 1" },
];
