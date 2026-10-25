import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // KI-Funktion: Ablauf, Variationsmöglichkeiten und Coachingpunkte auf Kohärenz prüfen und optimieren
  app.post("/api/ai/optimize-description", async (req, res) => {
    const { procedure, variations, coaching, organization } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key ist auf dem Server nicht konfiguriert." });
    }

    const prompt = `Du bist ein erfahrener Fußballtrainer und Experte für klare, verständliche Übungsbeschreibungen.
Deine Aufgabe ist es, die bereitgestellten Textabschnitte einer Fußball-Übung (Organisation, Ablauf, Variationsmöglichkeiten, Coachingpunkte) auf logische Kohärenz, einheitliche Fußball-Fachsprache und eine saubere, einheitliche Formatierung zu prüfen und zu optimieren.

WICHTIGE VORGABEN:
- Halte die Optimierung EINFACH und KURZ. Ergänze KEINE neuen Übungsschritte, zusätzliche Regeln oder unaufgeforderte Details. Behalte den ursprünglichen Inhalt bei!
- Verwende verständliche Fußball-Fachbegriffe (z.B. "Dribbling", "Passspiel", "Hütchentor", "Stürmer", "Verteidiger", "Torhüter").
- Korrigiere Rechtschreibung, Grammatik und Zeichensetzung.
- Bringe die Texte in eine einheitliche, sachliche Form:
  - "organization" (Organisation): Spielfeldgröße, Material, Aufbau, Zonen.
  - "procedure" (Ablauf): Flüssig lesbarer Text oder kurze, logisch nummerierte Schritte.
  - "variations" (Variationsmöglichkeiten): Kurze Liste mit Spiegelstrichen ("- ").
  - "coaching" (Coachingpunkte): Kurze Liste mit Spiegelstrichen ("- ").

Eingabe-Texte:
---
Organisation:
${organization || "Keine Angabe"}

Ablauf:
${procedure || "Keine Angabe"}

Variationsmöglichkeiten:
${variations || "Keine Angabe"}

Coachingpunkte:
${coaching || "Keine Angabe"}
---

Liefere die optimierten Texte im JSON-Format strukturiert mit den Feldern 'organization', 'procedure', 'variations' und 'coaching' zurück.`;

    try {
      const ai = new GoogleGenAI({ 
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
      
      const result = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              organization: {
                type: Type.STRING,
                description: "Die korrigierte und optimierte Organisation (Aufbau, Material, Zonen)."
              },
              procedure: {
                type: Type.STRING,
                description: "Der korrigierte und optimierte Ablauf."
              },
              variations: {
                type: Type.STRING,
                description: "Die korrigierten und optimierten Variationsmöglichkeiten (als Liste)."
              },
              coaching: {
                type: Type.STRING,
                description: "Die korrigierten und optimierten Coachingpunkte (als Liste)."
              }
            },
            required: ["procedure", "variations", "coaching"]
          }
        }
      });

      const responseText = result.text;
      if (!responseText) {
        throw new Error("Keine Antwort von Gemini erhalten.");
      }

      const parsed = JSON.parse(responseText.trim());
      res.json(parsed);
    } catch (error) {
      console.error("Gemini API Error in optimize-description:", error);
      res.status(500).json({ error: "Fehler bei der KI-Optimierung der Beschreibung." });
    }
  });

  // Gemini API Route
    app.post("/api/ai/check-quality", async (req, res) => {
    const { text, context } = req.body;
    
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key is not configured on the server." });
    }

    const prompt = `Prüfe den folgenden Text für eine Handball-Übung im Bereich "${context}". 
    Korrigiere Rechtschreibfehler und verbessere die Lesbarkeit, sodass die Anweisungen klar und präzise für Trainer sind. 
    Gib NUR den korrigierten Text zurück, ohne Einleitung oder Kommentare.
    
    Text:
    ${text}`;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      // Using the pattern from the original geminiService which was working
      const result = await (ai as any).models.generateContent({
        model: "gemini-2.0-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      });
      res.json({ text: result.text.trim() });
    } catch (error) {
      console.error("Gemini API Error:", error);
      res.status(500).json({ error: "Fehler bei der KI-Prüfung." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
