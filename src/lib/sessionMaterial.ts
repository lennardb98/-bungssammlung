import type { Exercise, TrainingSession } from "../../types";
import { parseDrawing } from "./exercisePictures";
import { parseFreetextExercise } from "./sessionUtils";

/**
 * Materialliste einer Einheit, gezählt aus den Zeichnungen.
 * Material wandert von Übung zu Übung, deshalb zählt der höchste Bedarf und nicht die Summe.
 */
export const MATERIALS = {
  goal7: { one: "Großtor", many: "Großtore" },
  goal5: { one: "Jugendtor", many: "Jugendtore" },
  mini: { one: "Minitor", many: "Minitore" },
  flag: { one: "Stangentor", many: "Stangentore" },
  cone: { one: "Hütchen", many: "Hütchen" },
  ball: { one: "Ball", many: "Bälle" },
} as const;

export type MaterialKind = keyof typeof MATERIALS;
export type MaterialCount = Partial<Record<MaterialKind, number>>;

const KINDS = Object.keys(MATERIALS) as MaterialKind[];

/** Farben aus der Auswahl für Hütchen im Zeichenprogramm */
const CONE_COLORS: Record<string, string> = {
  "#f97316": "orange",
  "#ef4444": "rot",
  "#facc15": "gelb",
  "#3b82f6": "blau",
  "#ffffff": "weiß",
};
const DEFAULT_CONE = "#f97316";

function kindOf(el: any): MaterialKind | null {
  if (el?.type === "cone") return "cone";
  if (el?.type === "ball") return "ball";
  if (el?.type !== "goal") return null;
  if (el.variant === "5m") return "goal5";
  if (el.variant === "mini" || el.variant === "flag") return el.variant;
  return "goal7"; // wie beim Zeichnen: ohne Angabe ein Großtor
}

function combine(counts: MaterialCount[], pick: (a: number, b: number) => number): MaterialCount {
  const result: MaterialCount = {};
  counts.forEach((count) => KINDS.forEach((kind) => {
    const n = pick(result[kind] || 0, count[kind] || 0);
    if (n > 0) result[kind] = n;
  }));
  return result;
}
const highest = (counts: MaterialCount[]) => combine(counts, Math.max);
const sum = (counts: MaterialCount[]) => combine(counts, (a, b) => a + b);

function countElements(elements: any[]): MaterialCount {
  return sum(elements.map((el) => {
    const kind = kindOf(el);
    return kind ? { [kind]: 1 } : {};
  }));
}

/** „4 orange, 4 blau“, wenn in einem Bild mehrere Hütchenfarben stehen. Sonst leer. */
function coneColors(elements: any[]): string {
  const colors = new Map<string, number>();
  elements.filter((el) => el?.type === "cone").forEach((el) => {
    const name = CONE_COLORS[String(el.color || DEFAULT_CONE).toLowerCase()] || "andere Farbe";
    colors.set(name, (colors.get(name) || 0) + 1);
  });
  return colors.size > 1 ? [...colors].map(([name, n]) => `${n} ${name}`).join(", ") : "";
}

export interface ExerciseMaterial {
  /** Nummer in der Einheit, ab 1 */
  number: number;
  /** Nur bei gleichzeitigen Gruppen, ab 1 */
  group?: number;
  title: string;
  count: MaterialCount;
  coneColors: string;
  /** Mindestens ein Bild lässt sich nicht auszählen, oder es gibt keine Zeichnung */
  incomplete: boolean;
}

export interface SessionMaterial {
  /** So viel wird höchstens gleichzeitig gebraucht */
  needed: MaterialCount;
  /** So viel wird gebraucht, wenn alle Übungen vorher aufgebaut werden */
  allAtOnce: MaterialCount;
  exercises: ExerciseMaterial[];
}

/** Was die Einheit zeigt: die abgewandelte Skizze oder die ausgewählten Bilder der Übung */
function shownDrawings(session: TrainingSession, id: string, exercise?: Exercise) {
  if (session.exerciseSketches?.[id]) return [parseDrawing(session.exerciseCanvasStates?.[id])];
  if (!exercise) return [];
  if (!exercise.frames?.length) return [parseDrawing(exercise.canvasState)];
  const selected = session.exerciseSelectedFrames?.[id];
  const frames = typeof selected === "number" ? exercise.frames.filter((_, i) => i === selected) : exercise.frames;
  return frames.map((frame) => parseDrawing(frame.canvasState));
}

export function buildSessionMaterial(session: TrainingSession, exercises: Exercise[]): SessionMaterial {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const stations: MaterialCount[] = [];
  const rows = (session.exerciseIds || []).flatMap((item, index) => {
    const isGroup = Array.isArray(item);
    const ids = (Array.isArray(item) ? item : [item]).filter((id): id is string => typeof id === "string" && !!id);
    if (!ids.length) return [];
    const parts = ids.map((id, i): ExerciseMaterial => {
      const exercise = byId.get(id);
      const freetext = parseFreetextExercise(id);
      const shown = shownDrawings(session, id, exercise);
      const drawings = shown.flatMap((d) => (d?.elements.length ? [d.elements] : []));
      const counts = drawings.map(countElements);
      const count = highest(counts);
      const mostCones = drawings.find((_, n) => (counts[n].cone || 0) === (count.cone || 0));
      return {
        number: index + 1,
        ...(isGroup ? { group: i + 1 } : {}),
        title: exercise?.name || (freetext.isFreetext && freetext.title) || "Übung nicht verfügbar",
        // Mehrere Bilder zeigen dieselbe Übung, deshalb auch hier der höchste Bedarf
        count,
        coneColors: mostCones ? coneColors(mostCones) : "",
        incomplete: drawings.length === 0 || drawings.length < shown.length,
      };
    });
    // Gruppen trainieren gleichzeitig und brauchen ihr Material zusammen
    stations.push(sum(parts.map((p) => p.count)));
    return parts;
  });
  return { needed: highest(stations), allAtOnce: sum(stations), exercises: rows };
}

/** „2 Großtore, 12 Hütchen, 1 Ball“, leer ohne Material. Zahl und Name bleiben beim Umbruch zusammen. */
export function materialText(count: MaterialCount, cones = ""): string {
  return KINDS.filter((kind) => count[kind])
    .map((kind) => {
      const n = count[kind]!;
      return `${n}\u00a0${n === 1 ? MATERIALS[kind].one : MATERIALS[kind].many}${kind === "cone" && cones ? ` (${cones})` : ""}`;
    })
    .join(", ");
}

/** „3. Rondo“ oder „3. Rondo (Gruppe 2)“ */
export const materialTitle = (row: ExerciseMaterial): string =>
  `${row.number}. ${row.title}${row.group ? ` (Gruppe ${row.group})` : ""}`;
