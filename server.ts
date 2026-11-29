import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "10mb" }));

  const getGeminiClient = () =>
    new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

  // Hilfsfunktionen für CoachCanvas KI-Übersetzung
  const PLAYER_PALETTE = ["#ef4444", "#3b82f6", "#facc15", "#22c55e", "#a855f7", "#f97316", "#ffffff", "#000000"];
  const CONE_PALETTE = ["#f97316", "#ef4444", "#facc15", "#3b82f6", "#ffffff"];
  const LINE_PALETTE = ["#000000", "#ffffff", "#ef4444", "#3b82f6", "#eab308", "#22c55e", "#a855f7", "#f97316", "#06b6d4"];

  const COLOR_KEYWORD_MAP: Record<string, string> = {
    red: "#ef4444",
    rot: "#ef4444",
    crimson: "#ef4444",
    blue: "#3b82f6",
    blau: "#3b82f6",
    navy: "#3b82f6",
    yellow: "#facc15",
    gelb: "#facc15",
    gold: "#eab308",
    green: "#22c55e",
    grün: "#22c55e",
    gruen: "#22c55e",
    purple: "#a855f7",
    lila: "#a855f7",
    violett: "#a855f7",
    orange: "#f97316",
    white: "#ffffff",
    weiß: "#ffffff",
    weiss: "#ffffff",
    black: "#000000",
    schwarz: "#000000",
    cyan: "#06b6d4",
    türkis: "#06b6d4",
    tuerkis: "#06b6d4",
    teal: "#06b6d4",
  };

  const hexToRgb = (hex: string): [number, number, number] | null => {
    const clean = hex.trim().replace(/^#/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };

  const normalizePaletteColor = (rawColor: unknown, palette: string[], fallback: string): string => {
    if (typeof rawColor !== "string" || !rawColor.trim()) return fallback;
    const lower = rawColor.trim().toLowerCase();
    const mapped = COLOR_KEYWORD_MAP[lower] || lower;
    if (palette.includes(mapped)) return mapped;
    // Handle yellow hex mismatch between player (#facc15) and line (#eab308)
    if (mapped === "#facc15" && palette.includes("#eab308")) return "#eab308";
    if (mapped === "#eab308" && palette.includes("#facc15")) return "#facc15";

    const rgb = hexToRgb(mapped);
    if (!rgb) return fallback;
    let best = fallback;
    let bestDist = Infinity;
    for (const candidate of palette) {
      const cRgb = hexToRgb(candidate);
      if (!cRgb) continue;
      const dist = (rgb[0] - cRgb[0]) ** 2 + (rgb[1] - cRgb[1]) ** 2 + (rgb[2] - cRgb[2]) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }
    return best;
  };

  const clampNum = (val: unknown, min: number, max: number, fallback: number): number => {
    const n = typeof val === "number" ? val : Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  // CoachCanvas pitch target boxes in 800x500 space (matching lib/canvasUtils.ts drawField)
  const getTargetPitchRect = (fieldType: string) => {
    if (fieldType === "full") {
      return { left: 32.5, top: 12, right: 767.5, bottom: 488 };
    }
    if (fieldType === "half-bottom") {
      return { left: 94, top: 8, right: 706, bottom: 461 };
    }
    if (fieldType === "half-top") {
      return { left: 94, top: 39, right: 706, bottom: 492 };
    }
    return { left: 24, top: 24, right: 776, bottom: 476 };
  };

  const buildCoordMapper = (
    fieldType: string,
    rawPitchBounds?: { left?: unknown; top?: unknown; right?: unknown; bottom?: unknown } | null
  ) => {
    const target = getTargetPitchRect(fieldType);
    const bLeft = clampNum(rawPitchBounds?.left, 0, 1000, 0);
    const bTop = clampNum(rawPitchBounds?.top, 0, 1000, 0);
    const bRight = clampNum(rawPitchBounds?.right, 0, 1000, 1000);
    const bBottom = clampNum(rawPitchBounds?.bottom, 0, 1000, 1000);

    const useBounds =
      fieldType !== "empty" &&
      bRight - bLeft >= 350 &&
      bBottom - bTop >= 300;

    const srcLeft = useBounds ? bLeft : 0;
    const srcTop = useBounds ? bTop : 0;
    const srcW = useBounds ? bRight - bLeft : 1000;
    const srcH = useBounds ? bBottom - bTop : 1000;

    const mapX = (normX: unknown): number => {
      const nx = clampNum(normX, 0, 1000, 500);
      const px = target.left + ((nx - srcLeft) / srcW) * (target.right - target.left);
      return Math.max(16, Math.min(784, Math.round(px)));
    };

    const mapY = (normY: unknown): number => {
      const ny = clampNum(normY, 0, 1000, 500);
      const py = target.top + ((ny - srcTop) / srcH) * (target.bottom - target.top);
      return Math.max(16, Math.min(484, Math.round(py)));
    };

    return { mapX, mapY };
  };

  // KI-Funktion: Taktik-Screenshot oder abfotografierte Handskizze in CoachCanvas-Elemente übersetzen (2-Pass Pipeline)
  app.post("/api/ai/translate-canvas", async (req, res) => {
    const { imageDataUrl, sourceType = "auto", hint = "" } = req.body || {};

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key ist auf dem Server nicht konfiguriert." });
    }

    if (typeof imageDataUrl !== "string" || !imageDataUrl.trim()) {
      return res.status(400).json({ error: "Bitte stelle ein Bild oder einen Screenshot bereit." });
    }

    const dataUrlMatch = imageDataUrl
      .trim()
      .match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);

    if (!dataUrlMatch) {
      return res.status(400).json({
        error: "Ungültiges Bildformat. Unterstützt werden JPG, PNG und WebP als Bilddatei oder Screenshot.",
      });
    }

    const mimeType = dataUrlMatch[1].toLowerCase() === "image/jpg" ? "image/jpeg" : dataUrlMatch[1].toLowerCase();
    const base64Data = dataUrlMatch[2];
    const approxBytes = Math.floor((base64Data.length * 3) / 4);
    if (approxBytes > 8 * 1024 * 1024) {
      return res.status(413).json({ error: "Das Bild ist zu groß (maximal 8 MB nach Komprimierung)." });
    }

    const sourceHintText =
      sourceType === "digital"
        ? "Hinweis zur Vorlage: Es handelt sich um eine digitale Taktikgrafik / einen Screenshot."
        : sourceType === "sketch"
          ? "Hinweis zur Vorlage: Es handelt sich um eine abfotografierte Handskizze, Flipchart- oder Whiteboard-Zeichnung. Ignoriere Papierfalten, Schatten, Tischkanten oder perspektivische Verzerrungen und übertrage die gemeinte Spielfeldgeometrie sauber."
          : "Die Vorlage kann entweder eine digitale Taktikgrafik oder eine abfotografierte Handskizze/Whiteboard-Zeichnung sein.";

    const userHintLine = typeof hint === "string" && hint.trim()
      ? `Zusätzlicher Trainer-Hinweis: ${hint.trim().slice(0, 400)}`
      : "";

    const imagePart = {
      inlineData: {
        mimeType,
        data: base64Data,
      },
    };

    try {
      const ai = getGeminiClient();

      // =========================================================================
      // PASS 1: Spielfeld-Layout, pitchBounds & punktuelle Anker-Objekte
      // =========================================================================
      const pass1Prompt = `Du bist ein präziser Fußball-Taktik-Assistent für "CoachCanvas".
SCHRITT 1 (Basis-Objekte & Spielfeld-Kalibrierung):
Analysiere das Bild und erfasse zuerst das Spielfeld-Layout sowie alle punktuellen Objekte (Spieler, Hütchen, Bälle, Tore, Beschriftungen). Pfeile und Linien folgen im nächsten Schritt.

${sourceHintText}
${userHintLine}

KOORDINATENSYSTEM:
- Alle Koordinaten sind normalisiert von 0 bis 1000 bezogen auf das Gesamtbild:
  - x = 0 ganz links, x = 1000 ganz rechts.
  - y = 0 ganz oben, y = 1000 ganz unten.

1. "fieldType":
   - "full": Ganzfeld quer dargestellt (zwei Strafräume links und rechts, Mittellinie vertikal).
   - "half-bottom": Halbfeld mit Tor/Strafraum UNTEN und Mittellinie OBEN.
   - "half-top": Halbfeld mit Tor/Strafraum OBEN und Mittellinie UNTEN.
   - "empty": Freie Rasenfläche ohne klassische Spielfeldmarkierungen (z. B. Rondo, Passquadrat, isoliertes Hütchenfeld oder Skizze ohne echte Feldlinien).
2. "pitchBounds":
   - Falls fieldType != "empty": Die Koordinaten (left, top, right, bottom in 0..1000) der sichtbaren äußeren Spielfeld-Begrenzungslinien im Bild. Falls das Feld das gesamte Bild ausfüllt, z. B. left=20, top=20, right=980, bottom=980. Falls fieldType === "empty", setze 0, 0, 1000, 1000.
3. "players":
   - Alle Spieler-Symbole (farbige Kreise, Trikots, X/O, "TW"/"GK").
   - Farben (Hex): #ef4444 (Rot), #3b82f6 (Blau), #facc15 (Gelb), #22c55e (Grün), #a855f7 (Lila), #f97316 (Orange), #ffffff (Weiß), #000000 (Schwarz).
   - "label": Kurze Nummer/Kürzel im oder direkt am Spieler (max. 4 Zeichen), sonst "".
4. "cones":
   - Alle Hütchen, Pylonen, Tellerchen, Markierungsdreiecke.
   - Farben: #f97316 (Orange), #ef4444 (Rot), #facc15 (Gelb), #3b82f6 (Blau), #ffffff (Weiß).
5. "balls":
   - Position jedes sichtbaren Fußballs.
6. "goals":
   - Tore und Stangentore: variant = "7m" | "5m" | "mini" | "flag".
   - rotation in Grad (Ausrichtung der Toröffnung): 0 = Öffnung nach UNTEN, 180 = Öffnung nach OBEN, 90 = Öffnung nach LINKS, 270 = Öffnung nach RECHTS.
7. "texts":
   - Kurze taktische Textlabels im Spielfeld (KEINE App-Menüs/Wasserzeichen).`;

      const pass1Result = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts: [imagePart, { text: pass1Prompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fieldType: { type: Type.STRING },
              pitchBounds: {
                type: Type.OBJECT,
                properties: {
                  left: { type: Type.NUMBER },
                  top: { type: Type.NUMBER },
                  right: { type: Type.NUMBER },
                  bottom: { type: Type.NUMBER },
                },
                required: ["left", "top", "right", "bottom"],
              },
              summary: { type: Type.STRING },
              players: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ["x", "y", "color"],
                },
              },
              cones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                  },
                  required: ["x", "y", "color"],
                },
              },
              balls: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                  },
                  required: ["x", "y"],
                },
              },
              goals: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    variant: { type: Type.STRING },
                    rotation: { type: Type.NUMBER },
                  },
                  required: ["x", "y", "variant", "rotation"],
                },
              },
              texts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    text: { type: Type.STRING },
                    color: { type: Type.STRING },
                  },
                  required: ["x", "y", "text"],
                },
              },
            },
            required: ["fieldType", "pitchBounds", "summary", "players", "cones", "goals"],
          },
        },
      });

      if (!pass1Result.text) {
        throw new Error("Keine Antwort von Gemini in Schritt 1 erhalten.");
      }

      const raw1 = JSON.parse(pass1Result.text.trim());
      const validFieldTypes = ["full", "half-bottom", "half-top", "empty"] as const;
      const normalizedFieldType = validFieldTypes.includes(raw1.fieldType) ? raw1.fieldType : "empty";
      const { mapX, mapY } = buildCoordMapper(normalizedFieldType, raw1.pitchBounds);

      // Build normalized anchors for Pass 2 context + Canvas objects
      type AnchorItem = {
        id: string;
        normX: number;
        normY: number;
        canvasX: number;
        canvasY: number;
        desc: string;
      };
      const anchorList: AnchorItem[] = [];
      const anchorById = new Map<string, AnchorItem>();

      const playerElements: any[] = [];
      if (Array.isArray(raw1.players)) {
        raw1.players.slice(0, 40).forEach((p: any) => {
          if (!p || typeof p !== "object") return;
          const normX = clampNum(p.x, 0, 1000, 500);
          const normY = clampNum(p.y, 0, 1000, 500);
          const canvasX = mapX(normX);
          const canvasY = mapY(normY);
          const color = normalizePaletteColor(p.color, PLAYER_PALETTE, "#ef4444");
          const label = typeof p.label === "string" ? p.label.trim().slice(0, 5) : "";
          const id = `P${playerElements.length + 1}`;
          const anchor: AnchorItem = {
            id,
            normX: Math.round(normX),
            normY: Math.round(normY),
            canvasX,
            canvasY,
            desc: `${id} (Spieler ${color}${label ? `, "${label}"` : ""})`,
          };
          anchorList.push(anchor);
          anchorById.set(id, anchor);
          playerElements.push({
            type: "player",
            x: canvasX,
            y: canvasY,
            color,
            label,
            scale: 1,
          });
        });
      }

      const coneElements: any[] = [];
      if (Array.isArray(raw1.cones)) {
        raw1.cones.slice(0, 40).forEach((c: any) => {
          if (!c || typeof c !== "object") return;
          const normX = clampNum(c.x, 0, 1000, 500);
          const normY = clampNum(c.y, 0, 1000, 500);
          const canvasX = mapX(normX);
          const canvasY = mapY(normY);
          const color = normalizePaletteColor(c.color, CONE_PALETTE, "#f97316");
          const id = `H${coneElements.length + 1}`;
          const anchor: AnchorItem = {
            id,
            normX: Math.round(normX),
            normY: Math.round(normY),
            canvasX,
            canvasY,
            desc: `${id} (Hütchen ${color})`,
          };
          anchorList.push(anchor);
          anchorById.set(id, anchor);
          coneElements.push({
            type: "cone",
            x: canvasX,
            y: canvasY,
            color,
            scale: 1,
          });
        });
      }

      const goalElements: any[] = [];
      if (Array.isArray(raw1.goals)) {
        const allowedVariants = ["7m", "5m", "mini", "flag"];
        for (const g of raw1.goals.slice(0, 16)) {
          if (!g || typeof g !== "object") continue;
          const normX = clampNum(g.x, 0, 1000, 500);
          const normY = clampNum(g.y, 0, 1000, 500);
          const canvasX = mapX(normX);
          const canvasY = mapY(normY);
          const variant = allowedVariants.includes(g.variant) ? g.variant : "mini";
          const rawRot = typeof g.rotation === "number" && Number.isFinite(g.rotation) ? g.rotation : 0;
          const rotation = ((Math.round(rawRot / 15) * 15) % 360 + 360) % 360;
          const id = `T${goalElements.length + 1}`;
          const anchor: AnchorItem = {
            id,
            normX: Math.round(normX),
            normY: Math.round(normY),
            canvasX,
            canvasY,
            desc: `${id} (Tor ${variant})`,
          };
          anchorList.push(anchor);
          anchorById.set(id, anchor);
          goalElements.push({
            type: "goal",
            x: canvasX,
            y: canvasY,
            variant,
            rotation,
            scale: 1,
          });
        }
      }

      const ballElements: any[] = [];
      if (Array.isArray(raw1.balls)) {
        for (const b of raw1.balls.slice(0, 20)) {
          if (!b || typeof b !== "object") continue;
          ballElements.push({
            type: "ball",
            x: mapX(b.x),
            y: mapY(b.y),
            scale: 1,
          });
        }
      }

      const textElements: any[] = [];
      if (Array.isArray(raw1.texts)) {
        for (const t of raw1.texts.slice(0, 20)) {
          if (!t || typeof t !== "object" || typeof t.text !== "string") continue;
          const cleaned = t.text.trim().slice(0, 40);
          if (!cleaned) continue;
          textElements.push({
            type: "text",
            x: mapX(t.x),
            y: mapY(t.y),
            text: cleaned,
            color: normalizePaletteColor(t.color, LINE_PALETTE, "#ffffff"),
            scale: 1,
          });
        }
      }

      // =========================================================================
      // PASS 2: Dedizierte Nachprüfung für Pass-/Laufwege, Feldlinien & Zonen
      // =========================================================================
      const anchorSummaryText =
        anchorList.length > 0
          ? anchorList.map((a) => `- ${a.desc}: x=${a.normX}, y=${a.normY}`).join("\n")
          : "(Keine Spieler/Hütchen-Anker im Bild)";

      const pass2Prompt = `Du bist ein hochpräziser Spezialist für taktische Linien, Pfeile und Spielfeldmarkierungen im Fußball-Zeichenwerkzeug "CoachCanvas".
SCHRITT 2 (Dedizierte Linien- & Pfeil-Nachprüfung):
Im ersten Schritt wurden bereits das Layout ("${normalizedFieldType}") und folgende Anker-Objekte im Bild erkannt (0..1000 Koordinaten):
${anchorSummaryText}

DEINE EINZIGE AUFGABE JETZT:
Untersuche das Originalbild extrem genau und erfasse **JEDE** sichtbare taktische Linie, **JEDEN** Pfeil und **JEDE** gezeichnete Feld-/Zonen-Begrenzung. Übersieh KEINE weißen, schwarzen, gelben, blauen, roten oder dünn gestrichelten Linien!

${sourceHintText}
${userHintLine}

UNTERSCHEIDE IN DREI KATEGORIEN (alle Koordinaten in 0..1000 bezogen auf das Gesamtbild):

1. "arrows" (ALLE Passwege, Laufwege & Dribblings mit Pfeilspitze):
   - "kind":
     - "pass": durchgezogene Linie mit Pfeilspitze (Ballpass)
     - "run": gestrichelte oder punktierte Linie mit Pfeilspitze (Laufweg / Sprint ohne Ball)
     - "dribble": gewellte / gezackte Linie mit Pfeilspitze (Dribbling)
   - Zerlege geknickte oder mehrstufige Sequenzen (z. B. Pass A->B, dann Lauf B->C) in einzelne Segmente!
   - "fromAnchor" / "toAnchor": Falls Start oder Ende direkt bei einem der oben genannten Anker (z. B. "P1", "H2", "T1") liegt, gib dessen ID an, sonst "".
   - "x1, y1": exakter Startpunkt (0..1000). "x2, y2": exakte Pfeilspitze (0..1000).
   - "isCurved": Setze NUR true, wenn der Pfeil sichtbar einen Bogen macht; falls gerade, setze unbedingt false!
   - "curveX, curveY": Nur sinnvoll füllen, wenn isCurved === true (Punkt auf der gebogenen Mitte).
   - "color": #000000, #ffffff, #ef4444, #3b82f6, #eab308, #22c55e, #a855f7, #f97316, #06b6d4.

2. "fieldLines" (ALLE zusätzlichen Feldlinien, Übungsbegrenzungen, Hütchen-Verbindungen, Mittellinien oder Raster):
   - Bei "fieldType = ${normalizedFieldType}" sind die Standard-Spielfeldlinien bereits im Hintergrund.
   - Zeichne HIER aber JEDE zusätzlich im Bild gezogene Linie nach: z. B. Übungsfeld-Rechteck/Viereck (4 Einzellinien oder als Zone), Abseits-/Pressinglinie, Seitenkorridor-Linie, Verbindungslinien zwischen Hütchen ("H1" zu "H2"), diagonale Trennlinien oder Linien auf einem leeren Feld.
   - "x1, y1, x2, y2", "color", "dashed" (true bei gestrichelter Linie, sonst false).

3. "zones" (geschlossene, meist leicht gefüllte oder markierte geometrische Flächen):
   - "shapeType": "rect" | "circle" | "hexagon" | "octagon"
   - "x1, y1" (oben-links in 0..1000), "x2, y2" (unten-rechts in 0..1000), "color", "dashed".
   - Hinweis: Nutze "zones" für klar umrandete/farblich hinterlegte Felder oder Kreise, und "fieldLines" für einzelne Trenn- und Begrenzungslinien.

Gib in "lineSummary" einen kurzen deutschen Satz darüber zurück, welche Feldlinien, Pass- und Laufwege erkannt wurden.`;

      const pass2Result = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts: [imagePart, { text: pass2Prompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              lineSummary: { type: Type.STRING },
              arrows: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    kind: { type: Type.STRING },
                    fromAnchor: { type: Type.STRING },
                    toAnchor: { type: Type.STRING },
                    x1: { type: Type.NUMBER },
                    y1: { type: Type.NUMBER },
                    x2: { type: Type.NUMBER },
                    y2: { type: Type.NUMBER },
                    isCurved: { type: Type.BOOLEAN },
                    curveX: { type: Type.NUMBER },
                    curveY: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                  },
                  required: ["kind", "x1", "y1", "x2", "y2", "isCurved", "color"],
                },
              },
              fieldLines: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x1: { type: Type.NUMBER },
                    y1: { type: Type.NUMBER },
                    x2: { type: Type.NUMBER },
                    y2: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                    dashed: { type: Type.BOOLEAN },
                  },
                  required: ["x1", "y1", "x2", "y2", "color", "dashed"],
                },
              },
              zones: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    shapeType: { type: Type.STRING },
                    x1: { type: Type.NUMBER },
                    y1: { type: Type.NUMBER },
                    x2: { type: Type.NUMBER },
                    y2: { type: Type.NUMBER },
                    color: { type: Type.STRING },
                    dashed: { type: Type.BOOLEAN },
                  },
                  required: ["shapeType", "x1", "y1", "x2", "y2", "color", "dashed"],
                },
              },
            },
            required: ["arrows", "fieldLines", "zones"],
          },
        },
      });

      const raw2 = pass2Result.text ? JSON.parse(pass2Result.text.trim()) : {};

      const zoneElements: any[] = [];
      const fieldLineElements: any[] = [];
      const arrowElements: any[] = [];

      // Helper: snap close endpoints cleanly to named Pass-1 anchors when valid
      const resolvePoint = (rawX: unknown, rawY: unknown, anchorId?: unknown) => {
        const nx = clampNum(rawX, 0, 1000, 500);
        const ny = clampNum(rawY, 0, 1000, 500);
        if (typeof anchorId === "string" && anchorId.trim()) {
          const anchor = anchorById.get(anchorId.trim().toUpperCase());
          if (anchor && Math.hypot(nx - anchor.normX, ny - anchor.normY) <= 110) {
            return { x: anchor.canvasX, y: anchor.canvasY };
          }
        }
        return { x: mapX(nx), y: mapY(ny) };
      };

      if (Array.isArray(raw2.zones)) {
        const allowedShapes = ["rect", "circle", "hexagon", "octagon"];
        for (const z of raw2.zones.slice(0, 25)) {
          if (!z || typeof z !== "object") continue;
          const x1 = mapX(z.x1);
          const y1 = mapY(z.y1);
          const x2 = mapX(z.x2);
          const y2 = mapY(z.y2);
          if (Math.abs(x2 - x1) < 10 || Math.abs(y2 - y1) < 10) continue;
          const shapeType = allowedShapes.includes(z.shapeType) ? z.shapeType : "rect";
          zoneElements.push({
            type: "line",
            points: [
              { x: Math.min(x1, x2), y: Math.min(y1, y2) },
              { x: Math.max(x1, x2), y: Math.max(y1, y2) },
            ],
            color: normalizePaletteColor(z.color, LINE_PALETTE, "#ffffff"),
            dashed: Boolean(z.dashed),
            hasArrow: false,
            shapeType,
          });
        }
      }

      if (Array.isArray(raw2.fieldLines)) {
        for (const fl of raw2.fieldLines.slice(0, 50)) {
          if (!fl || typeof fl !== "object") continue;
          const x1 = mapX(fl.x1);
          const y1 = mapY(fl.y1);
          const x2 = mapX(fl.x2);
          const y2 = mapY(fl.y2);
          if (Math.hypot(x2 - x1, y2 - y1) < 8) continue;
          fieldLineElements.push({
            type: "line",
            points: [
              { x: x1, y: y1 },
              { x: x2, y: y2 },
            ],
            color: normalizePaletteColor(fl.color, LINE_PALETTE, "#ffffff"),
            dashed: Boolean(fl.dashed),
            hasArrow: false,
            shapeType: "line",
          });
        }
      }

      if (Array.isArray(raw2.arrows)) {
        for (const a of raw2.arrows.slice(0, 60)) {
          if (!a || typeof a !== "object") continue;
          const p1 = resolvePoint(a.x1, a.y1, a.fromAnchor);
          const p2 = resolvePoint(a.x2, a.y2, a.toAnchor);
          if (Math.hypot(p2.x - p1.x, p2.y - p1.y) < 10) continue;

          const kind = typeof a.kind === "string" ? a.kind.toLowerCase() : "pass";
          const isDribble = kind === "dribble";
          const isRun = kind === "run";
          const defaultColor = isRun ? "#eab308" : isDribble ? "#3b82f6" : "#ffffff";
          const color = normalizePaletteColor(a.color, LINE_PALETTE, defaultColor);

          const arrowObj: any = {
            type: "line",
            points: [p1, p2],
            color,
            dashed: isRun,
            hasArrow: true,
            shapeType: "line",
          };

          if (isDribble) {
            arrowObj.variant = "dribble";
          } else if (
            a.isCurved === true &&
            typeof a.curveX === "number" &&
            typeof a.curveY === "number" &&
            Number.isFinite(a.curveX) &&
            Number.isFinite(a.curveY) &&
            !(a.curveX === 0 && a.curveY === 0)
          ) {
            const cx = mapX(a.curveX);
            const cy = mapY(a.curveY);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
            const dev = Math.hypot(cx - midX, cy - midY);
            // Ignore nonsensical extreme curves (> 0.65 * line length) or tiny noise (< 10px)
            if (dev >= 10 && dev <= Math.max(45, len * 0.65)) {
              arrowObj.curvePoint = { x: cx, y: cy };
            }
          }

          arrowElements.push(arrowObj);
        }
      }

      // Layering order: zones -> fieldLines -> arrows -> goals -> cones -> players -> balls -> texts
      const elements = [
        ...zoneElements,
        ...fieldLineElements,
        ...arrowElements,
        ...goalElements,
        ...coneElements,
        ...playerElements,
        ...ballElements,
        ...textElements,
      ];

      const summaryParts: string[] = [];
      if (typeof raw1.summary === "string" && raw1.summary.trim()) {
        summaryParts.push(raw1.summary.trim());
      }
      if (arrowElements.length > 0 || fieldLineElements.length > 0 || zoneElements.length > 0) {
        summaryParts.push(
          `${arrowElements.length} Pass-/Laufwege & ${fieldLineElements.length + zoneElements.length} Feldlinien/Zonen erkannt.`
        );
      }
      const summary = summaryParts.join(" ").trim() || `${elements.length} Taktik-Elemente erkannt.`;

      res.json({
        fieldType: normalizedFieldType,
        elements,
        summary,
      });
    } catch (error) {
      console.error("Gemini API Error in translate-canvas (2-pass):", error);
      res.status(500).json({ error: "Fehler bei der KI-Übersetzung der Grafik. Bitte erneut versuchen." });
    }
  });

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
      const ai = getGeminiClient();

      const result = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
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

  // KI-Funktion: Rechtschreibung & Lesbarkeit einzelner Textfelder prüfen
  app.post("/api/ai/check-quality", async (req, res) => {
    const { text, context } = req.body;

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Bitte gib zuerst einen Text zur Prüfung ein." });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API Key ist auf dem Server nicht konfiguriert." });
    }

    const prompt = `Prüfe den folgenden Text für eine Fußball-Übung im Bereich "${context || "Übungsbeschreibung"}".
Korrigiere Rechtschreib-, Grammatik- und Zeichensetzungsfehler und verbessere die Lesbarkeit, sodass die Anweisungen für Fußballtrainer klar und präzise sind.
Behalte den fachlichen Inhalt unverändert bei und erfinde keine neuen Übungsschritte.
Gib NUR den korrigierten Text zurück, ohne Einleitung oder Kommentare.

Text:
${text}`;

    try {
      const ai = getGeminiClient();
      const result = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [{ role: "user", parts: [{ text: prompt }] }]
      });
      const correctedText = result.text?.trim();
      if (!correctedText) {
        throw new Error("Keine Antwort von Gemini erhalten.");
      }
      res.json({ text: correctedText });
    } catch (error) {
      console.error("Gemini API Error in check-quality:", error);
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
