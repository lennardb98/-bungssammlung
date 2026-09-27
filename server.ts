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
    const { procedure, variations, coaching } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key ist auf dem Server nicht konfiguriert." });
    }

    const prompt = `Du bist ein erfahrener Fußballtrainer und Experte für klare, verständliche Übungsbeschreibungen.
Deine Aufgabe ist es, die drei bereitgestellten Textabschnitte einer Fußball-Übung (Ablauf, Variationsmöglichkeiten, Coachingpunkte) auf logische Kohärenz, einheitliche Fußball-Fachsprache und eine saubere, einheitliche Formatierung zu prüfen und zu optimieren.

WICHTIGE VORGABEN:
- Halte die Optimierung EINFACH und KURZ. Ergänze KEINE neuen Übungsschritte, zusätzliche Regeln oder unaufgeforderte Details. Behalte den ursprünglichen Inhalt bei!
- Verwende verständliche Fußball-Fachbegriffe (z.B. "Dribbling", "Passspiel", "Hütchentor", "Stürmer", "Verteidiger", "Torhüter").
- Korrigiere Rechtschreibung, Grammatik und Zeichensetzung.
- Bringe die Texte in eine einheitliche, sachliche Form:
  - "procedure" (Ablauf): Flüssig lesbarer Text oder kurze, logisch nummerierte Schritte.
  - "variations" (Variationsmöglichkeiten): Kurze Liste mit Spiegelstrichen ("- ").
  - "coaching" (Coachingpunkte): Kurze Liste mit Spiegelstrichen ("- ").

Eingabe-Texte:
---
Ablauf:
${procedure || "Keine Angabe"}

Variationsmöglichkeiten:
${variations || "Keine Angabe"}

Coachingpunkte:
${coaching || "Keine Angabe"}
---

Liefere die optimierten Texte im JSON-Format strukturiert mit den Feldern 'procedure', 'variations' und 'coaching' zurück.`;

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

  // KI-Funktion: Wochenziele und Trainingsziele formulieren nach verbindlicher NLZ-Schablone
  app.post("/api/ai/formulate-goal", async (req, res) => {
    const { type, roughIdea, gamePhase, principle, ageGroup, context } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key ist auf dem Server nicht konfiguriert." });
    }

    const goalTypeLabel = type === "weekly" 
      ? "Wochenziel (übergeordnetes Schwerpunktziel der gesamten Trainingswoche für Mannschaft und Spieler)" 
      : "Trainingsziel / Lernziel (konkreter Schwerpunkt einer einzelnen Trainingseinheit)";

    const prompt = `Du bist ein hochqualifizierter Fußballlehrer und Ausbildungsleiter in einem deutschen Nachwuchsleistungszentrum (NLZ).
Deine Aufgabe ist es, für Fußballtrainer präzise, handlungsorientierte und am Platz überprüfbare ${type === "weekly" ? "Wochenziele" : "Trainings- bzw. Lernziele"} zu formulieren.

VERBINDLICHE FORMULIERUNGSSCHABLONE:
„Die Spieler [zeigen konkrete Handlung], indem sie [beobachtbares Verhalten] in [konkreter Spielsituation] umsetzen.“

BEISPIELE AUS DER NLZ-PRAXIS:
- Spielaufbau: „Die Spieler schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen, wenn der Ballführende unter Gegnerdruck gerät.“
- Gegenpressing: „Die Spieler erzeugen sofortigen Balldruck, indem sie den Ballführenden im Sprint direkt anlaufen, wenn sie den Ball in der gegnerischen Hälfte verlieren.“
- Tiefe bespielen: „Die Spieler bespielen die Tiefe, indem sie hinter die gegnerische Abwehrkette starten, wenn der Ballführende mit offener Stellung nach vorne blicken kann.“
- Zentrumskompaktheit: „Die Spieler verhindern gegnerische Pässe ins Zentrum, indem sie die Schnittstellen zustellen und ballorientiert verschieben, wenn der Gegner den Ball in der eigenen Hälfte zirkulieren lässt.“

ANGABEN DES TRAINERS:
- Ziel-Art: ${goalTypeLabel}
- Spielphase: ${gamePhase || "Nicht näher angegeben"}
- Spielprinzip / Schwerpunkt: ${principle || "Nicht näher angegeben"}
- Zielgruppe / Altersbereich: ${ageGroup || "U14-U19 NLZ / Leistungsbereich"}
- Stichworte / Gedanke / Entwurf des Trainers: "${roughIdea || "Keine Stichworte - erstelle passende, coachingwirksame Ziele"}"
${context ? `- Zusätzlicher Kontext: "${context}"` : ""}

AUFGABEN:
1. Formuliere genau 3 verschiedene, praxistaugliche Varianten:
   - Variante 1: Standard & fokussiert (Kernkompetenz der Spielphase)
   - Variante 2: Dynamisch & handlungsschnell (Fokus auf Tempo, Druck oder Umschalten)
   - Variante 3: Taktisch-detailliert (Fokus auf Raumorientierung, Passwinkel oder Schnittstellen)
2. Jeder einzelne Vorschlag MUSS zwingend und wörtlich dem Bauplan folgen:
   „Die Spieler [konkrete Handlung], indem sie [beobachtbares Verhalten] in [konkreter Spielsituation] umsetzen.“
3. Zerlege jeden Vorschlag in seine 3 Teilkomponenten ("action", "behavior", "situation").
4. Ergänze zu jedem Vorschlag 2 konkrete Beobachtungskriterien / Coachingpunkte ("coachingPoints"), woran der Trainer am Platz unmittelbar erkennt, ob das Ziel greift.
5. Verfasse ein kurzes, prägnantes "coachTip" (1-2 Sätze) mit einem methodischen Ratschlag für den Trainer.`;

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
        model: "gemini-3.8-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: "Kurztitel der Variante (z. B. 'Standard: Passoptionen', 'Dynamisch: Tiefe attackieren')" },
                    fullGoal: { type: Type.STRING, description: "Der vollständige Zielsatz nach der Schablone." },
                    action: { type: Type.STRING, description: "Die Handlung ([Handlung])" },
                    behavior: { type: Type.STRING, description: "Das Verhalten (indem sie [...])" },
                    situation: { type: Type.STRING, description: "Die Spielsituation (in / wenn [...])" },
                    coachingPoints: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "2 konkrete Beobachtungspunkte am Platz"
                    }
                  },
                  required: ["title", "fullGoal", "action", "behavior", "situation", "coachingPoints"]
                }
              },
              coachTip: {
                type: Type.STRING,
                description: "Ein didaktischer Tipp zur Umsetzung im Training."
              }
            },
            required: ["suggestions", "coachTip"]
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
      console.error("Gemini API Error in formulate-goal:", error);
      res.status(500).json({ error: "Fehler bei der KI-Formulierung des Ziels." });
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
