import { Exercise, TrainingSession, CategoryDurations } from "@/types";

export function calculateCategoryDurationsFromExercises(
  exerciseIds: (string | string[])[] = [],
  exerciseDurations: Record<string, number> = {},
  exercises: Exercise[] = [],
  exerciseCategories: Record<string, string> = {}
): CategoryDurations {
  const result: CategoryDurations = { aufwaermen: 0, athletik: 0, spielen: 0, ueben: 0 };

  exerciseIds.forEach(item => {
    let targetEx: Exercise | undefined;
    let dur = 0;
    let customCat: string | undefined;

    if (Array.isArray(item)) {
      let maxDur = 0;
      let targetSubId = "";
      item.forEach(subId => {
        const d = Number(exerciseDurations[subId] || 0);
        if (d >= maxDur) {
          maxDur = d;
          targetSubId = subId;
          targetEx = exercises.find(e => e.id === subId);
        }
      });
      dur = maxDur;
      customCat = exerciseCategories[targetSubId];
    } else {
      dur = Number(exerciseDurations[item] || 0);
      targetEx = exercises.find(e => e.id === item);
      customCat = exerciseCategories[item];
    }

    if (dur <= 0) return;

    if (customCat === "aufwaermen") {
      result.aufwaermen = (result.aufwaermen || 0) + dur;
      return;
    } else if (customCat === "athletik") {
      result.athletik = (result.athletik || 0) + dur;
      return;
    } else if (customCat === "spielen") {
      result.spielen = (result.spielen || 0) + dur;
      return;
    } else if (customCat === "ueben") {
      result.ueben = (result.ueben || 0) + dur;
      return;
    }

    if (!targetEx) {
      result.ueben = (result.ueben || 0) + dur;
      return;
    }

    const phase = (targetEx.phase || "").toLowerCase();
    const type = (targetEx.type || "").toLowerCase();
    const name = (targetEx.name || "").toLowerCase();
    const goalStr = Array.isArray(targetEx.goal) ? targetEx.goal.join(" ").toLowerCase() : (targetEx.goal || "").toLowerCase();

    if (phase === "aufwärmen" || phase.includes("aufwärm") || type.includes("aufwärm") || name.includes("aufwärm") || goalStr.includes("aufwärm")) {
      result.aufwaermen = (result.aufwaermen || 0) + dur;
    } else if (
      type.includes("athletik") || name.includes("athletik") || goalStr.includes("athletik") ||
      type.includes("fitness") || type.includes("kondition") || goalStr.includes("kondition") ||
      type.includes("stabil") || type.includes("schnelligkeit") || goalStr.includes("schnelligkeit") ||
      goalStr.includes("ausdauer") || goalStr.includes("kraft")
    ) {
      result.athletik = (result.athletik || 0) + dur;
    } else if (
      type.includes("spiel") || name.includes("spiel") || goalStr.includes("spielform") || goalStr.includes("wettkampf")
    ) {
      result.spielen = (result.spielen || 0) + dur;
    } else {
      result.ueben = (result.ueben || 0) + dur;
    }
  });

  return result;
}

export function getCategoryDurations(
  session: Partial<TrainingSession>,
  exercises: Exercise[] = []
): CategoryDurations {
  if (session.categoryDurations) {
    const cd = session.categoryDurations;
    if (cd.aufwaermen !== undefined || cd.athletik !== undefined || cd.spielen !== undefined || cd.ueben !== undefined) {
      return {
        aufwaermen: Number(cd.aufwaermen || 0),
        athletik: Number(cd.athletik || 0),
        spielen: Number(cd.spielen || 0),
        ueben: Number(cd.ueben || 0)
      };
    }
  }
  return calculateCategoryDurationsFromExercises(session.exerciseIds, session.exerciseDurations, exercises, session.exerciseCategories);
}

export function getCategoryLabel(cat?: string): string {
  switch (cat) {
    case "aufwaermen": return "🔥 Aufwärmen";
    case "athletik": return "🏃 Athletik";
    case "spielen": return "⚽ Spielen";
    case "ueben": return "🎯 Üben";
    default: return "";
  }
}

/**
 * Checks whether an exercise item ID represents a freetext exercise.
 */
export function isFreetextExercise(id: unknown): id is string {
  return typeof id === "string" && id.startsWith("text:");
}

/**
 * Creates a unique identifier for a new freetext exercise so multiple freetext
 * entries in a single training session will NEVER collide or share sketches.
 */
export function createNewFreetextId(title: string = ""): string {
  const uid = `ft_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  return `text:${uid}:${title}`;
}

/**
 * Parses a freetext exercise ID to extract its display title and instance identity.
 * Supports both modern isolated format (`text:ft_<uid>:<title>`) and legacy format (`text:<title>`).
 */
export function parseFreetextExercise(id: string): {
  isFreetext: boolean;
  uniqueKey: string;
  title: string;
  isLegacy: boolean;
} {
  if (typeof id !== "string" || !id.startsWith("text:")) {
    return { isFreetext: false, uniqueKey: id, title: "", isLegacy: false };
  }

  const match = id.match(/^text:(ft_[^:]+):(.*)$/);
  if (match) {
    return {
      isFreetext: true,
      uniqueKey: id,
      title: match[2],
      isLegacy: false,
    };
  }

  // Legacy format: text:<title>
  return {
    isFreetext: true,
    uniqueKey: id,
    title: id.substring(5),
    isLegacy: true,
  };
}

/**
 * Updates the title of a freetext exercise without breaking its unique instance identity.
 */
export function updateFreetextTitle(id: string, newTitle: string): string {
  if (typeof id !== "string" || !id.startsWith("text:")) {
    return id;
  }
  const match = id.match(/^text:(ft_[^:]+):(.*)$/);
  if (match) {
    return `text:${match[1]}:${newTitle}`;
  }
  // Legacy format remains legacy as requested ("Bestehende unverändert lassen")
  return `text:${newTitle}`;
}

/**
 * Checks if a given sketch/document string is a PDF data URL or PDF file URL.
 */
export function isPdfDocument(url?: string | null): boolean {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase();
  return lower.startsWith("data:application/pdf") || /\.pdf($|\?|#)/i.test(lower) || lower.includes(".pdf");
}

export type FreetextAttachmentKind = "pdf" | "sketch" | "image";

/**
 * Classifies a freetext attachment stored in `exerciseSketches`.
 * - 'pdf': PDF data URL or PDF file URL
 * - 'sketch': Taktiktafel drawing with serialized canvas state
 * - 'image': Uploaded/pasted image or screenshot without Taktiktafel canvas state
 */
export function getFreetextAttachmentKind(
  url?: string | null,
  canvasState?: string | null
): FreetextAttachmentKind | null {
  if (!url || typeof url !== "string") return null;
  if (isPdfDocument(url)) return "pdf";
  if (canvasState && canvasState.trim().length > 0) return "sketch";
  return "image";
}

/**
 * Checks if a File object is a supported PDF document.
 */
export function isPdfFile(file: File): boolean {
  const lowerName = (file.name || "").toLowerCase();
  return file.type === "application/pdf" || lowerName.endsWith(".pdf");
}

/**
 * Checks if a File object is a supported image/screenshot format (JPG, PNG, WebP).
 */
export function isSupportedImageFile(file: File): boolean {
  const lowerType = (file.type || "").toLowerCase();
  const lowerName = (file.name || "").toLowerCase();
  return (
    lowerType === "image/jpeg" ||
    lowerType === "image/jpg" ||
    lowerType === "image/png" ||
    lowerType === "image/webp" ||
    lowerType.startsWith("image/") && /\.(jpe?g|png|webp)$/i.test(lowerName) ||
    lowerType.startsWith("image/") && !lowerName // e.g. clipboard screenshot blob without extension
  ) || /\.(jpe?g|png|webp)$/i.test(lowerName);
}

/**
 * Compresses an uploaded or clipboard-pasted image/screenshot onto a white-backdrop
 * canvas so transparent PNGs never turn black and payload stays safely within Firestore limits.
 */
export function compressAttachmentImage(
  file: File | Blob,
  maxDimension = 1600,
  maxTargetBytes = 280 * 1024
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const resultStr = e.target?.result as string;
      if (!resultStr) {
        reject(new Error("Bild konnte nicht eingelesen werden."));
        return;
      }
      const img = new Image();
      img.onload = () => {
        let width = img.width || 1;
        let height = img.height || 1;

        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(resultStr);
          return;
        }

        // Fill crisp white background first so transparent screenshots don't render black in JPEG
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const qualities = [0.85, 0.75, 0.65, 0.55];
        let outputUrl = canvas.toDataURL("image/jpeg", qualities[0]);
        for (let i = 1; i < qualities.length; i++) {
          if (outputUrl.length <= maxTargetBytes * 1.37) break;
          outputUrl = canvas.toDataURL("image/jpeg", qualities[i]);
        }
        resolve(outputUrl);
      };
      img.onerror = () => reject(new Error("Bild konnte nicht verarbeitet werden."));
      img.src = resultStr;
    };
    reader.onerror = () => reject(new Error("Datei konnte nicht gelesen werden."));
    reader.readAsDataURL(file);
  });
}

