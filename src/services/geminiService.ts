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

