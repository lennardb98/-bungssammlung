import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function checkTextQuality(text: string, context: string): Promise<string> {
  if (!text.trim()) return "";

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Prüfe den folgenden Text für eine Handball-Übung im Bereich "${context}". 
      Korrigiere Rechtschreibfehler und verbessere die Lesbarkeit, sodass die Anweisungen klar und präzise für Trainer sind. 
      Gib NUR den korrigierten Text zurück, ohne Einleitung oder Kommentare.
      
      Text:
      ${text}`,
    });

    return response.text?.trim() || "";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Fehler bei der KI-Prüfung. Bitte versuche es später erneut.");
  }
}
