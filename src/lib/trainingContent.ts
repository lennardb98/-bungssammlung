/** Trainingsinhalte: Namen und Farben an einer Stelle (Bedeutung siehe src/index.css). */
export type ContentCategory = "aufwaermen" | "ueben" | "spielen" | "athletik";

/** `color` für Flächen, `onColor` für gut lesbare Schrift darauf */
export const TRAINING_CONTENT: Record<ContentCategory, { label: string; color: string; onColor: string }> = {
  aufwaermen: { label: "Aufwärmen", color: "bg-amber-500", onColor: "text-slate-950" },
  ueben: { label: "Üben", color: "bg-blue-600", onColor: "text-white" },
  spielen: { label: "Spielen", color: "bg-purple-600", onColor: "text-white" },
  athletik: { label: "Athletik", color: "bg-teal-600", onColor: "text-slate-950" },
};
