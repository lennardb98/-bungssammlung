/**
 * Trainingsinhalte: Namen und Farben an einer Stelle (Bedeutung siehe src/index.css).
 * Grün wird vom Aufwärmen zum Spielen kräftiger. So sind die Teile auch bei Farbschwäche an der Helligkeit zu erkennen.
 */
export type ContentCategory = "aufwaermen" | "ueben" | "spielen" | "athletik";

/** `color` für Flächen, `onColor` für gut lesbare Schrift darauf, `hex` für Seiten ohne Tailwind */
export const TRAINING_CONTENT: Record<ContentCategory, { label: string; color: string; onColor: string; hex: string }> = {
  aufwaermen: { label: "Aufwärmen", color: "bg-emerald-300", onColor: "text-slate-950", hex: "#5ee9b5" },
  ueben: { label: "Üben", color: "bg-emerald-600", onColor: "text-slate-950", hex: "#009966" },
  spielen: { label: "Spielen", color: "bg-emerald-900", onColor: "text-white", hex: "#004f3b" },
  athletik: { label: "Athletik", color: "bg-amber-400", onColor: "text-slate-950", hex: "#ffb900" },
};

export const CONTENT_CATEGORIES = Object.keys(TRAINING_CONTENT) as ContentCategory[];
