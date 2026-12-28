import type { Exercise, ExerciseFrame } from "../../types";
import { parseDrawing } from "./exercisePictures";

/** Ein Bild im Editor. `uploaded` ist ein hochgeladenes Bild ohne Zeichnungsdaten. */
export interface DesignerFrame {
  id: string;
  elements: any[];
  uploaded?: { image: string; imageCropped?: string };
}

type DrawImages = (elements: any[], fieldType: string) => { dataUrl: string; croppedDataUrl: string };

/** Übung für den Editor öffnen (Bearbeiten und Kopieren). */
export function loadDesignerFrames(exercise: Exercise): { frames: DesignerFrame[]; fieldType: string | null } {
  const pictures: Partial<ExerciseFrame>[] = exercise.frames?.length ? exercise.frames : [exercise];
  const drawings = pictures.map((p) => parseDrawing(p.canvasState));
  return {
    frames: pictures.map((p, i) => {
      const drawing = drawings[i];
      if (drawing) return { id: `frame-${i}`, elements: drawing.elements };
      return {
        id: `frame-${i}`,
        elements: [],
        ...(p.image ? { uploaded: { image: p.image, ...(p.imageCropped ? { imageCropped: p.imageCropped } : {}) } } : {}),
      };
    }),
    fieldType: drawings.find((d) => d)?.fieldType ?? null,
  };
}

/** Das hochgeladene Bild gilt, solange darüber nichts eingezeichnet ist. */
export function showsUploadedImage(frame: DesignerFrame | undefined): boolean {
  return !!frame?.uploaded && frame.elements.length === 0;
}

/**
 * Bildfelder zum Speichern. Bei Zeichnungen genügen die Zeichnungsdaten, das Bild
 * entsteht beim Anzeigen. `draw` speichert das fertige Bild zusätzlich mit, für
 * die Testseite: Die Live-Seite kann noch eine ältere Version sein, die es braucht.
 */
export function buildPictureFields(
  frames: DesignerFrame[],
  fieldType: string,
  draw: DrawImages | null,
  hadFrames: boolean,
): Pick<Exercise, "image" | "imageCropped" | "canvasState" | "frames"> | null {
  const saved = frames.map((f): ExerciseFrame => {
    if (showsUploadedImage(f)) return { ...f.uploaded! };
    const canvasState = JSON.stringify({ elements: f.elements, fieldType });
    if (!draw) return { canvasState };
    const { dataUrl, croppedDataUrl } = draw(f.elements, fieldType);
    return { image: dataUrl, imageCropped: croppedDataUrl, canvasState };
  });
  const first = saved[0];
  if (!first || (draw && !first.image)) return null;
  // Ein einzelnes hochgeladenes Bild nicht doppelt ablegen (Dokumente dürfen höchstens 1 MB groß sein)
  const singleUpload = saved.length === 1 && showsUploadedImage(frames[0]) && !hadFrames;
  return {
    image: first.image || "",
    imageCropped: first.imageCropped || "",
    canvasState: first.canvasState || "",
    ...(singleUpload ? {} : { frames: saved }),
  };
}
