import type { Exercise, ExerciseFrame } from "../../types";
import { hasDrawing, parseDrawing } from "./exercisePictures";

// Alte fertige Bilder aus den Übungen entfernen. Die App zeichnet sie aus den
// Zeichnungsdaten. Hochgeladene Bilder haben keine und bleiben unverändert.

export type StoredExercise = Record<string, any> & { id: string };
export type PictureFields = Pick<Exercise, "image" | "imageCropped" | "canvasState"> & { frames?: ExerciseFrame[] };

export const BACKUP_KIND = "coachcanvas-uebungen-sicherung";

export interface Backup {
  kind: typeof BACKUP_KIND;
  createdAt: string;
  exercises: StoredExercise[];
}

/** Netlify-Testseite: Sie nutzt die echte Datenbank, die Live-Seite kann noch älter sein. */
export const isPreviewSite = () => typeof location !== "undefined" && location.hostname.startsWith("deploy-preview-");

const withoutImage = ({ image, imageCropped, ...rest }: ExerciseFrame): ExerciseFrame => rest;

/** Neue Bildfelder ohne fertige Bilder. null, wenn es nichts zu entfernen gibt. */
export function stripPictures(exercise: StoredExercise): Partial<PictureFields> | null {
  const changes: Partial<PictureFields> = {};
  const frames: ExerciseFrame[] = Array.isArray(exercise.frames) ? exercise.frames : [];
  if (frames.some((f) => (f.image || f.imageCropped) && parseDrawing(f.canvasState))) {
    changes.frames = frames.map((f) => (parseDrawing(f.canvasState) ? withoutImage(f) : f));
  }
  if ((exercise.image || exercise.imageCropped) && hasDrawing(exercise as Partial<Exercise>)) {
    changes.image = "";
    changes.imageCropped = "";
  }
  return Object.keys(changes).length > 0 ? changes : null;
}

const pictures = (e: StoredExercise): any[] => [e, ...(Array.isArray(e.frames) ? e.frames : [])];
const signature = (e: StoredExercise, keys: string[]) => JSON.stringify(pictures(e).map((p) => keys.map((k) => p[k] || "")));

/** Bilder und Zeichnungen sind noch genau so wie in der Sicherung. */
export const samePictures = (a: StoredExercise, b: StoredExercise) =>
  signature(a, ["image", "imageCropped", "canvasState"]) === signature(b, ["image", "imageCropped", "canvasState"]);

/** Bildfelder zum Wiederherstellen. null, wenn nichts fehlt oder die Zeichnung inzwischen geändert wurde. */
export function restorePictures(current: StoredExercise, saved: StoredExercise): Partial<PictureFields> | null {
  if (samePictures(current, saved) || signature(current, ["canvasState"]) !== signature(saved, ["canvasState"])) return null;
  return {
    image: saved.image || "",
    imageCropped: saved.imageCropped || "",
    ...(Array.isArray(saved.frames) ? { frames: saved.frames } : {}),
  };
}

export const createBackup = (exercises: StoredExercise[]): Backup => ({
  kind: BACKUP_KIND,
  createdAt: new Date().toISOString(),
  exercises,
});

/** Sicherungsdatei lesen. Wirft einen verständlichen Fehler, wenn sie nicht passt. */
export function parseBackup(text: string): Backup {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Die Datei ist unvollständig oder keine Sicherung.");
  }
  if (data?.kind !== BACKUP_KIND || !Array.isArray(data.exercises) || data.exercises.some((e: any) => typeof e?.id !== "string")) {
    throw new Error("Das ist keine Übungs-Sicherung aus CoachCanvas.");
  }
  return data;
}

/** Größe in MB, so wie die Daten beim Laden übertragen werden (ungefähr). */
export const sizeInMb = (items: unknown[]) => JSON.stringify(items).length / 1_000_000;
