export interface OptimizedDescription {
  organization?: string;
  procedure: string;
  variations: string;
  coaching: string;
}

export async function checkTextQuality(text: string, context: string): Promise<string> {
  if (!text.trim()) return "";

  try {
    const response = await fetch("/api/ai/check-quality", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text, context }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Fehler bei der KI-Prüfung.");
    }

    const data = await response.json();
    return data.text || "";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Fehler bei der KI-Prüfung. Bitte versuche es später erneut.");
  }
}

export async function optimizeExerciseDescription(
  procedure: string,
  variations: string,
  coaching: string,
  organization: string = ""
): Promise<OptimizedDescription> {
  try {
    const response = await fetch("/api/ai/optimize-description", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ procedure, variations, coaching, organization }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Fehler bei der KI-Optimierung.");
    }

    const data = await response.json();
    return {
      organization: data.organization || "",
      procedure: data.procedure || "",
      variations: data.variations || "",
      coaching: data.coaching || "",
    };
  } catch (error) {
    console.error("Gemini API Error in service:", error);
    throw new Error("Fehler bei der KI-Optimierung. Bitte versuche es später erneut.");
  }
}

export type CanvasFieldType = "full" | "half-bottom" | "half-top" | "empty";

export interface TranslateCanvasResult {
  fieldType: CanvasFieldType;
  elements: any[];
  summary: string;
}

const blobOrUrlToDataUrl = (source: File | Blob | string): Promise<string> => {
  if (typeof source === "string") {
    return Promise.resolve(source);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Bild konnte nicht eingelesen werden."));
    };
    reader.onerror = () => reject(new Error("Bilddatei konnte nicht gelesen werden."));
    reader.readAsDataURL(source);
  });
};

export async function prepareImageForAiCanvas(source: File | Blob | string): Promise<string> {
  let rawSrc: string;
  if (typeof source === "string" && /^https?:\/\//i.test(source)) {
    try {
      const resp = await fetch(source);
      if (!resp.ok) throw new Error("Bild konnte nicht geladen werden.");
      const blob = await resp.blob();
      rawSrc = await blobOrUrlToDataUrl(blob);
    } catch {
      rawSrc = source;
    }
  } else {
    rawSrc = await blobOrUrlToDataUrl(source);
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(rawSrc)) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      const maxDim = 1600;
      let width = img.naturalWidth || img.width || 1;
      let height = img.naturalHeight || img.height || 1;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.max(1, Math.round(width * ratio));
        height = Math.max(1, Math.round(height * ratio));
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        if (rawSrc.startsWith("data:image/")) {
          resolve(rawSrc);
        } else {
          reject(new Error("Canvas-Kontext nicht verfügbar."));
        }
        return;
      }

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      try {
        const qualities = [0.88, 0.78, 0.68];
        let output = canvas.toDataURL("image/jpeg", qualities[0]);
        for (let i = 1; i < qualities.length; i++) {
          if (output.length <= 1.8 * 1024 * 1024) break;
          output = canvas.toDataURL("image/jpeg", qualities[i]);
        }
        resolve(output);
      } catch {
        if (rawSrc.startsWith("data:image/")) {
          resolve(rawSrc);
        } else {
          reject(new Error("Dieses Bild kann aufgrund fehlender Zugriffsrechte nicht verarbeitet werden."));
        }
      }
    };
    img.onerror = () => reject(new Error("Das ausgewählte Bild konnte nicht geladen werden."));
    img.src = rawSrc;
  });
}

export async function translateScreenshotToCanvas(params: {
  imageDataUrl: string;
  sourceType?: "auto" | "digital" | "sketch";
  hint?: string;
}): Promise<TranslateCanvasResult> {
  const response = await fetch("/api/ai/translate-canvas", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Fehler bei der KI-Übersetzung der Grafik.");
  }

  return {
    fieldType: data.fieldType || "empty",
    elements: Array.isArray(data.elements) ? data.elements : [],
    summary: typeof data.summary === "string" ? data.summary : "",
  };
}
