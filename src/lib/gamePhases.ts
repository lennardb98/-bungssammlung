export interface GamePhaseConfig {
  shortLabel: string;
  color: {
    badge: string;
    border: string;
    text: string;
    bg: string;
    activeBg: string;
    badgePill: string;
  };
  icon: string;
  subPhases: string[];
}

export const GAME_PHASES_DATA: Record<string, GamePhaseConfig> = {
  "Mit Ball": {
    shortLabel: "Mit Ball",
    color: {
      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
      border: "border-emerald-300",
      text: "text-emerald-700",
      bg: "bg-emerald-500",
      activeBg: "bg-emerald-50",
      badgePill: "bg-emerald-100 text-emerald-900 border-emerald-300",
    },
    icon: "⚽",
    subPhases: [
      "Spieleröffnung",
      "Aufbau",
      "Übergangsspiel",
      "Spiel im letzten Drittel",
      "Red Zone",
      "Torabschluss"
    ]
  },
  "Gegen den Ball": {
    shortLabel: "Gegen den Ball",
    color: {
      badge: "bg-rose-50 text-rose-800 border-rose-200",
      border: "border-rose-300",
      text: "text-rose-700",
      bg: "bg-rose-500",
      activeBg: "bg-rose-50",
      badgePill: "bg-rose-100 text-rose-900 border-rose-300",
    },
    icon: "🛡️",
    subPhases: [
      "Abwehrpressing",
      "Mittelfeldpressing",
      "Angriffspressing",
      "Pressing vorbereiten",
      "Pressing starten",
      "Pressing halten",
      "Pressing auflösen",
      "Strafraumverteidigung"
    ]
  },
  "Umschalten nach Ballgewinn": {
    shortLabel: "Umschalten (+)",
    color: {
      badge: "bg-amber-50 text-amber-900 border-amber-200",
      border: "border-amber-300",
      text: "text-amber-700",
      bg: "bg-amber-500",
      activeBg: "bg-amber-50",
      badgePill: "bg-amber-100 text-amber-950 border-amber-300",
    },
    icon: "⚡",
    subPhases: [
      "Gegenpressing überspielen",
      "Dynamik entwickeln",
      "Letzte Linie überspielen",
      "Abschluss ausspielen"
    ]
  },
  "Umschalten nach Ballverlust": {
    shortLabel: "Umschalten (-)",
    color: {
      badge: "bg-orange-50 text-orange-900 border-orange-200",
      border: "border-orange-300",
      text: "text-orange-700",
      bg: "bg-orange-500",
      activeBg: "bg-orange-50",
      badgePill: "bg-orange-100 text-orange-950 border-orange-300",
    },
    icon: "🔄",
    subPhases: [
      "Balldruck aufbauen und Tor sichern",
      "Tempo herausnehmen",
      "Zentrum verdichten",
      "Tor verteidigen"
    ]
  },
  "Standardsituationen": {
    shortLabel: "Standards",
    color: {
      badge: "bg-purple-50 text-purple-900 border-purple-200",
      border: "border-purple-300",
      text: "text-purple-700",
      bg: "bg-purple-500",
      activeBg: "bg-purple-50",
      badgePill: "bg-purple-100 text-purple-900 border-purple-300",
    },
    icon: "🎯",
    subPhases: [
      "Eckball offensiv",
      "Freistoß offensiv – direkter Abschluss auf das Tor",
      "Freistoß offensiv – Hereingabe",
      "Einwurf offensiv",
      "Eckball defensiv",
      "Freistoß defensiv – direkter Abschluss auf das Tor",
      "Freistoß defensiv – Hereingabe",
      "Einwurf defensiv"
    ]
  }
};

export const MAIN_GAME_PHASES = Object.keys(GAME_PHASES_DATA);

export const OPEN_PLAY_PHASES = [
  "Mit Ball",
  "Gegen den Ball",
  "Umschalten nach Ballgewinn",
  "Umschalten nach Ballverlust"
];

export const STANDARDS_PHASE = "Standardsituationen";

export interface ParsedGamePhase {
  mainPhase: string;            // e.g. "Mit Ball", or "Standardsituationen" if only standards
  subPhases: string[];          // subphases of mainPhase
  includeStandards: boolean;    // true if Standardsituationen is selected
  standardSubPhases: string[];  // subphases of Standardsituationen
  hasOpenPlay: boolean;         // true if an open play phase is active
  openPlayPhase: string;        // open play phase name (if any)
  openPlaySubPhases: string[];  // subphases of open play phase
}

function normalizePhaseName(raw: string): string {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  for (const main of MAIN_GAME_PHASES) {
    if (main.toLowerCase() === lower) return main;
  }
  if (lower.includes("standard")) return STANDARDS_PHASE;
  if (lower.includes("ballbesitz") || lower.includes("aufbau") || (lower.includes("ball") && !lower.includes("verlust") && !lower.includes("gewinn") && !lower.includes("gegen"))) {
    return "Mit Ball";
  }
  if (lower.includes("verteidig") || lower.includes("pressing") || lower.includes("gegen den ball")) {
    return "Gegen den Ball";
  }
  if (lower.includes("ballgewinn") || lower.includes("umschalten (+)") || lower.includes("umschalten nach ballgewinn") || lower.includes("konter")) {
    return "Umschalten nach Ballgewinn";
  }
  if (lower.includes("ballverlust") || lower.includes("umschalten (-)") || lower.includes("umschalten nach ballverlust") || lower.includes("gegenpressing")) {
    return "Umschalten nach Ballverlust";
  }
  return trimmed;
}

/**
 * Parses any string into a structured representation of open-play phase and standards phase.
 * Supports multiple selection combining open play phases and standards (e.g. "Mit Ball: Aufbau + Standardsituationen: Eckball offensiv").
 */
export function parseGamePhase(value: string | undefined | null): ParsedGamePhase {
  const result: ParsedGamePhase = {
    mainPhase: "",
    subPhases: [],
    includeStandards: false,
    standardSubPhases: [],
    hasOpenPlay: false,
    openPlayPhase: "",
    openPlaySubPhases: []
  };

  if (!value || typeof value !== "string" || !value.trim()) {
    return result;
  }

  const rawStr = value.trim();

  // Split on delimiters like " + ", " | ", "; ", " & "
  const rawParts = rawStr.split(/\s*(?:\+|\band\b|;|&|\|)\s*(?=(?:Mit Ball|Gegen den Ball|Umschalten|Standardsituationen|Standard|1\.|2\.|3\.|4\.|5\.))/i);
  const parts = rawParts.length > 1 ? rawParts : [rawStr];

  for (const part of parts) {
    const trimmedPart = part.trim();
    if (!trimmedPart) continue;

    let partMain = "";
    let partSubs: string[] = [];

    const colonIdx = trimmedPart.indexOf(":");
    if (colonIdx !== -1) {
      const rawHeader = trimmedPart.slice(0, colonIdx).trim();
      partSubs = trimmedPart.slice(colonIdx + 1).split(",").map(s => s.trim()).filter(Boolean);
      partMain = normalizePhaseName(rawHeader);
    } else {
      // Check if the part directly matches a subphase
      let matchedAsSub = false;
      for (const [m, cfg] of Object.entries(GAME_PHASES_DATA)) {
        for (const sub of cfg.subPhases) {
          if (sub.toLowerCase() === trimmedPart.toLowerCase()) {
            partMain = m;
            partSubs = [sub];
            matchedAsSub = true;
            break;
          }
        }
        if (matchedAsSub) break;
      }

      if (!matchedAsSub) {
        partMain = normalizePhaseName(trimmedPart);
      }
    }

    if (partMain === STANDARDS_PHASE || partMain.toLowerCase().includes("standard")) {
      result.includeStandards = true;
      result.standardSubPhases = Array.from(new Set([...result.standardSubPhases, ...partSubs]));
    } else if (partMain) {
      result.hasOpenPlay = true;
      result.openPlayPhase = partMain;
      result.openPlaySubPhases = Array.from(new Set([...result.openPlaySubPhases, ...partSubs]));
    }
  }

  // Set top-level backwards-compatible mainPhase and subPhases
  if (result.hasOpenPlay) {
    result.mainPhase = result.openPlayPhase;
    result.subPhases = result.openPlaySubPhases;
  } else if (result.includeStandards) {
    result.mainPhase = STANDARDS_PHASE;
    result.subPhases = result.standardSubPhases;
  }

  return result;
}

/**
 * Formats open-play phase, subphases, and standards selection into a clean string.
 */
export function formatGamePhase(
  mainPhaseOrOpenPlay: string,
  subPhases: string[] = [],
  includeStandards: boolean = false,
  standardSubPhases: string[] = []
): string {
  const parts: string[] = [];

  const isOpenPlay = OPEN_PLAY_PHASES.includes(mainPhaseOrOpenPlay);

  if (isOpenPlay) {
    const cleanedSubs = (subPhases || []).map(s => s.trim()).filter(Boolean);
    if (cleanedSubs.length > 0) {
      parts.push(`${mainPhaseOrOpenPlay.trim()}: ${cleanedSubs.join(", ")}`);
    } else {
      parts.push(mainPhaseOrOpenPlay.trim());
    }
  } else if (mainPhaseOrOpenPlay && mainPhaseOrOpenPlay !== STANDARDS_PHASE) {
    const cleanedSubs = (subPhases || []).map(s => s.trim()).filter(Boolean);
    if (cleanedSubs.length > 0) {
      parts.push(`${mainPhaseOrOpenPlay.trim()}: ${cleanedSubs.join(", ")}`);
    } else {
      parts.push(mainPhaseOrOpenPlay.trim());
    }
  }

  if (includeStandards || mainPhaseOrOpenPlay === STANDARDS_PHASE) {
    const cleanedStdSubs = (standardSubPhases || []).map(s => s.trim()).filter(Boolean);
    if (cleanedStdSubs.length > 0) {
      parts.push(`Standardsituationen: ${cleanedStdSubs.join(", ")}`);
    } else {
      parts.push("Standardsituationen");
    }
  }

  return parts.join(" + ");
}

/**
 * Returns a list of structured phase items for rendering badges (e.g. open play phase and/or standards).
 */
export interface ParsedPhaseItem {
  phase: string;
  config?: GamePhaseConfig;
  subPhases: string[];
  isStandard: boolean;
}

export function getPhaseItems(value: string | undefined | null): ParsedPhaseItem[] {
  const p = parseGamePhase(value);
  const items: ParsedPhaseItem[] = [];

  if (p.hasOpenPlay && p.openPlayPhase) {
    items.push({
      phase: p.openPlayPhase,
      config: GAME_PHASES_DATA[p.openPlayPhase],
      subPhases: p.openPlaySubPhases,
      isStandard: false
    });
  }

  if (p.includeStandards) {
    items.push({
      phase: STANDARDS_PHASE,
      config: GAME_PHASES_DATA[STANDARDS_PHASE],
      subPhases: p.standardSubPhases,
      isStandard: true
    });
  }

  if (items.length === 0 && p.mainPhase) {
    items.push({
      phase: p.mainPhase,
      config: GAME_PHASES_DATA[p.mainPhase],
      subPhases: p.subPhases,
      isStandard: p.mainPhase === STANDARDS_PHASE
    });
  }

  return items;
}

/**
 * Returns all possible game phase strings (flat list for search / autocomplete).
 */
export function getAllGamePhaseOptions(): string[] {
  const list: string[] = [];
  for (const [main, cfg] of Object.entries(GAME_PHASES_DATA)) {
    list.push(main);
    for (const sub of cfg.subPhases) {
      list.push(`${main}: ${sub}`);
    }
  }
  return list;
}
