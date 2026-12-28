import { generateCroppedImage } from "../../lib/canvasUtils";
import type { Exercise, ExerciseFrame } from "../../types";

// Übungsbilder werden aus den Zeichnungsdaten (canvasState) gezeichnet. Das
// gespeicherte Bild (image/imageCropped) ist nur noch der Ersatz, wenn es keine
// Zeichnungsdaten gibt, also bei hochgeladenen Bildern.

export type PictureSource = Partial<Pick<Exercise, "image" | "imageCropped" | "canvasState" | "frames">> | Partial<ExerciseFrame>;

export interface Drawing {
  elements: any[];
  fieldType: string;
}

/** Zeichnungsdaten lesen. null, wenn es keine gibt oder sie beschädigt sind. */
export function parseDrawing(canvasState: unknown): Drawing | null {
  if (!canvasState) return null;
  try {
    const parsed = typeof canvasState === "string" ? JSON.parse(canvasState) : canvasState;
    const elements = Array.isArray(parsed) ? parsed : parsed?.elements;
    if (!Array.isArray(elements)) return null;
    return { elements, fieldType: (!Array.isArray(parsed) && parsed.fieldType) || "full" };
  } catch {
    return null;
  }
}

/** Bei Übungen mit mehreren Bildern zählt das erste. */
function firstPicture(source: PictureSource): Partial<ExerciseFrame> {
  const frames = "frames" in source ? source.frames : undefined;
  return frames?.[0] ?? (source as Partial<ExerciseFrame>);
}

export function hasDrawing(source: PictureSource | null | undefined): boolean {
  return !!source && parseDrawing(firstPicture(source).canvasState) !== null;
}

export function hasPicture(source: PictureSource | null | undefined): boolean {
  if (!source) return false;
  const picture = firstPicture(source);
  return !!(picture.imageCropped || picture.image) || hasDrawing(source);
}

// Gezeichnete Bilder merken, damit beim Zurückblättern nicht neu gezeichnet wird
const MAX_CACHED = 80;
const cache = new Map<string, string>();

/** Adresse des Bildes für <img src>. Zeichnet das Bild beim ersten Aufruf. */
export function pictureSrc(source: PictureSource | null | undefined): string | undefined {
  if (!source) return undefined;
  const picture = firstPicture(source);
  const stored = picture.imageCropped || picture.image || undefined;
  const drawing = parseDrawing(picture.canvasState);
  if (!drawing) return stored;

  const key = typeof picture.canvasState === "string" ? picture.canvasState : JSON.stringify(picture.canvasState);
  let src = cache.get(key);
  if (src) {
    cache.delete(key); // wieder ans Ende: zuletzt benutzt
  } else {
    try {
      src = generateCroppedImage(drawing.elements, drawing.fieldType);
    } catch (error) {
      console.error("Übungsbild konnte nicht gezeichnet werden:", error);
    }
    if (!src) return stored;
    if (cache.size >= MAX_CACHED) cache.delete(cache.keys().next().value!);
  }
  cache.set(key, src);
  return src;
}
