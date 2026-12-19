export interface PrincipleItem {
  name: string;
  subCategory?: string;
  description?: string;
  fullText: string;
}

export interface GamePhasePrincipleGroup {
  phase: string;
  shortPhase: string;
  icon: string;
  badgeColor: string;
  bgColor: string;
  textColor: string;
  borderColor: string;
  principles: PrincipleItem[];
}

export const TACTICAL_PRINCIPLES_DATA: GamePhasePrincipleGroup[] = [
  {
    phase: "Mit dem Ball",
    shortPhase: "Mit Ball",
    icon: "⚽",
    badgeColor: "bg-blue-100 text-blue-800 border-blue-200",
    bgColor: "bg-blue-50/50",
    textColor: "text-blue-900",
    borderColor: "border-blue-200",
    principles: [
      {
        name: "Rest",
        description: "zum Ball verschieben, Gegner Markieren, Tiefe sichern",
        fullText: "Rest – zum Ball verschieben, Gegner Markieren, Tiefe sichern"
      },
      {
        name: "Anhänger",
        description: "diagonal hinter dem Ball",
        fullText: "Anhänger - diagonal hinter dem Ball"
      },
      {
        name: "Locken, Zocken",
        description: "freie Räume nutzen und Dynamik auslösen",
        fullText: "Locken, Zocken – freie Räume nutzen und Dynamik auslösen"
      },
      {
        name: "Position anpassen",
        description: "ballfern reagiert auf ballnah",
        fullText: "Position anpassen – ballfern reagiert auf ballnah"
      },
      {
        name: "Anschlussaktion",
        description: "Spielen und aktiv bleiben",
        fullText: "Anschlussaktion – Spielen und aktiv bleiben"
      },
      {
        name: "offener Fuß",
        description: "finde die beste Option",
        fullText: "offener Fuß – finde die beste Option"
      },
      {
        name: "Linie Brechen",
        description: "in die Tiefe bei freiem Fuß",
        fullText: "Linie Brechen – in die Tiefe bei freiem Fuß"
      },
      {
        name: "2vs1",
        description: "finden und nutzen",
        fullText: "2vs1 – finden und nutzen"
      },
      {
        name: "Schwimmen",
        description: "im raum nicht greifbar für den Gegenspieler sein",
        fullText: "Schwimmen – im raum nicht greifbar für den Gegenspieler sein"
      },
      {
        name: "Bewegung",
        description: "Räume Freiziehen oder anspielbar werden",
        fullText: "Bewegung – Räume Freiziehen oder anspielbar werden"
      },
      {
        name: "Über Bande",
        description: "Spiel über den Dritten",
        fullText: "Über Bande - Spiel über den Dritten"
      }
    ]
  },
  {
    phase: "Gegen den Ball",
    shortPhase: "Gegen Ball",
    icon: "🛡️",
    badgeColor: "bg-rose-100 text-rose-800 border-rose-200",
    bgColor: "bg-rose-50/50",
    textColor: "text-rose-900",
    borderColor: "border-rose-200",
    principles: [
      {
        name: "Gierig",
        subCategory: "Immer und überall",
        description: "mit Hüfte und Schulter kompromisslos zwischen Gegner und Ball",
        fullText: "Immer und überall: Gierig - mit Hüfte und Schulter kompromisslos zwischen Gegner und Ball"
      },
      {
        name: "Innen",
        subCategory: "Immer und überall",
        description: "Aus der inneren Bahn verteidigen & den direkten Weg zum Tor schließen",
        fullText: "Immer und überall: Innen - Aus der inneren Bahn verteidigen & den direkten Weg zum Tor schließen"
      },
      {
        name: "Kompakt",
        subCategory: "Immer und überall",
        description: "ballnaher Block mit kurzen Abständen zueinander",
        fullText: "Immer und überall: Kompakt - ballnaher Block mit kurzen Abständen zueinander"
      },
      {
        name: "Lenken",
        subCategory: "Pressing vorbereiten",
        description: "Räume bewusst anbieten & Aktion des Gegners provozieren",
        fullText: "Pressing vorbereiten: Lenken - Räume bewusst anbieten & Aktion des Gegners provozieren"
      },
      {
        name: "Auf Sprung",
        subCategory: "Pressing vorbereiten",
        description: "zum Ball durchschieben für die Schlagdistanz",
        fullText: "Pressing vorbereiten: Auf Sprung - zum Ball durchschieben für die Schlagdistanz"
      },
      {
        name: "Durchschieben",
        subCategory: "Pressing vorbereiten",
        description: "Ball- und Mitspielerorientiert durchschieben",
        fullText: "Pressing vorbereiten: Durchschieben - Ball- und Mitspielerorientiert durchschieben"
      },
      {
        name: "Isolieren",
        subCategory: "Pressing starten",
        description: "Passwege mit dem Deckungsschatten abschneiden",
        fullText: "Pressing starten: Isolieren - Passwege mit dem Deckungsschatten abschneiden"
      },
      {
        name: "Zünden",
        subCategory: "Pressing starten",
        description: "Pressingauslöser erkennen & gemeinsam Pressing starten",
        fullText: "Pressing starten: Zünden - Pressingauslöser erkennen & gemeinsam Pressing starten"
      },
      {
        name: "Druck halten",
        subCategory: "Pressing halten",
        description: "Optionen schließen & durch Balldruck Fehler erzwingen",
        fullText: "Pressing halten: Druck halten - Optionen schließen & durch Balldruck Fehler erzwingen"
      },
      {
        name: "Kurze Wege",
        subCategory: "Pressing auflösen",
        description: "komm auf kürzestem Weg zurück in die Ordnung",
        fullText: "Pressing auflösen: Kurze Wege - komm auf kürzestem Weg zurück in die Ordnung"
      },
      {
        name: "Verzögern",
        subCategory: "Pressing auflösen",
        description: "Umwege provozieren, Angriff unterbinden",
        fullText: "Pressing auflösen: Verzögern - Umwege provozieren, Angriff unterbinden"
      },
      {
        name: "Am Mann",
        subCategory: "Strafraumverteidigung",
        description: "Spüren und Rücken zur Linie",
        fullText: "Strafraumverteidigung: Am Mann - Spüren und Rücken zur Linie"
      },
      {
        name: "Löschen",
        subCategory: "Strafraumverteidigung",
        description: "klar vor schön mit dem 1. Kontakt klären",
        fullText: "Strafraumverteidigung: Löschen - klar vor schön mit dem 1. Kontakt klären"
      },
      {
        name: "Blocken",
        subCategory: "Strafraumverteidigung",
        description: "Dichte vor Fläche, Distanz verkürzen",
        fullText: "Strafraumverteidigung: Blocken - Dichte vor Fläche, Distanz verkürzen"
      },
      {
        name: "Plus Eins",
        subCategory: "Strafraumverteidigung",
        description: "Golden Zone plus Eins, 1. und 2. Bälle einsammeln",
        fullText: "Strafraumverteidigung: Plus Eins - Golden Zone plus Eins, 1. und 2. Bälle einsammeln"
      }
    ]
  },
  {
    phase: "Umschalten nach Ballgewinn",
    shortPhase: "Umschalten +",
    icon: "⚡",
    badgeColor: "bg-emerald-100 text-emerald-800 border-emerald-200",
    bgColor: "bg-emerald-50/50",
    textColor: "text-emerald-900",
    borderColor: "border-emerald-200",
    principles: [
      {
        name: "Raus aus Druck",
        description: "den schnellsten Weg zum Tor finden",
        fullText: "Raus aus Druck - den schnellsten Weg zum Tor finden"
      },
      {
        name: "Eigene Bahn tief",
        description: "Laufwege attackieren die Tiefe",
        fullText: "Eigene Bahn tief – Laufwege attackieren die Tiefe"
      }
    ]
  },
  {
    phase: "Umschalten nach Ballverlust",
    shortPhase: "Umschalten -",
    icon: "🔄",
    badgeColor: "bg-amber-100 text-amber-800 border-amber-200",
    bgColor: "bg-amber-50/50",
    textColor: "text-amber-900",
    borderColor: "border-amber-200",
    principles: [
      {
        name: "Balldruck",
        description: "Stürzen erlaubt",
        fullText: "Balldruck - Stürzen erlaubt"
      },
      {
        name: "Verzögern",
        description: "Umwege Provozieren",
        fullText: "Verzögern - Umwege Provozieren"
      }
    ]
  }
];

// Flat list of all principle strings for autocompletion & lists
export const ALL_PRINCIPLES_FLAT: string[] = TACTICAL_PRINCIPLES_DATA.flatMap((group) =>
  group.principles.map((p) => p.fullText)
);

// Helper to find the group for a principle
export function getPrincipleGroup(principleText: string): GamePhasePrincipleGroup | undefined {
  if (!principleText) return undefined;
  const lower = principleText.toLowerCase();
  return TACTICAL_PRINCIPLES_DATA.find((g) =>
    g.principles.some(
      (p) =>
        p.fullText.toLowerCase() === lower ||
        p.name.toLowerCase() === lower ||
        lower.includes(p.name.toLowerCase())
    )
  );
}

// Helper to match an exercise against selected principle filter(s)
export function matchesExercisePrinciple(
  exercisePrinciple: string | string[] | undefined,
  filterValue: string | string[] | undefined
): boolean {
  if (!filterValue) return true;
  if (Array.isArray(filterValue)) {
    const activeFilters = filterValue.map(v => (v || "").trim()).filter(v => v && v !== "all");
    if (activeFilters.length === 0) return true;
    if (!exercisePrinciple) return false;
    // An exercise matches if it satisfies ANY of the selected principles
    return activeFilters.some(f => matchSinglePrinciple(exercisePrinciple, f));
  }
  if (filterValue === "all" || !filterValue.trim()) return true;
  return matchSinglePrinciple(exercisePrinciple, filterValue);
}

function matchSinglePrinciple(
  exercisePrinciple: string | string[] | undefined,
  targetValue: string
): boolean {
  if (!targetValue || targetValue === "all") return true;
  if (!exercisePrinciple) return false;

  const targetLower = targetValue.trim().toLowerCase();
  const rawList: string[] = Array.isArray(exercisePrinciple)
    ? exercisePrinciple
    : (exercisePrinciple.includes(",") ? exercisePrinciple.split(",").map(s => s.trim()) : [exercisePrinciple]);

  const candidateStrings = rawList
    .map(p => (p || "").trim().toLowerCase())
    .filter(Boolean);

  // Exact or contains match on the string
  if (candidateStrings.some(str => str === targetLower || str.includes(targetLower) || targetLower.includes(str))) {
    return true;
  }

  // Also check against principle names/subcategories if targetValue is a fullText
  for (const group of TACTICAL_PRINCIPLES_DATA) {
    for (const p of group.principles) {
      const fullTextLower = p.fullText.toLowerCase();
      const nameLower = p.name.toLowerCase();
      const isTargetThisPrinciple = targetLower === fullTextLower || targetLower === nameLower;
      
      if (isTargetThisPrinciple) {
        // Does the exercise match this principle by name or description?
        const matchesThis = candidateStrings.some(
          c => c === fullTextLower || c === nameLower || c.includes(nameLower)
        );
        if (matchesThis) return true;
      }
    }
  }

  return false;
}

