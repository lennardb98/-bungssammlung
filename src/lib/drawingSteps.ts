import { DRAWING_SIZE, drawElement, drawField } from "../../lib/canvasUtils";
import type { Drawing } from "./exercisePictures";

// „Übung abspielen“: teilt eine Zeichnung in Schritte auf (Aufbau, Mannschaften,
// dann jeder Pfeil einzeln) und zeichnet den Stand zu einem Zeitpunkt.

export interface DrawingStep {
  /** Nummer des Bildes, bei Übungen mit mehreren Bildern */
  frame: number;
  label: string;
  /** Stellen der Elemente in der Zeichnung, die in diesem Schritt dazukommen */
  items: number[];
  /** Dauer der Bewegung in Millisekunden */
  duration: number;
  /** Spieler und Bälle erscheinen nacheinander statt gemeinsam */
  oneByOne?: boolean;
}

const COLOR_NAMES: Record<string, string> = {
  "#ef4444": "Rot",
  "#3b82f6": "Blau",
  "#facc15": "Gelb",
  "#22c55e": "Grün",
  "#a855f7": "Lila",
  "#f97316": "Orange",
  "#ffffff": "Weiß",
  white: "Weiß",
  "#000000": "Schwarz",
  black: "Schwarz",
};

const POP_MS = 200;
const SETUP_MS = 500;

const arrowLength = ({ points: [a, b] }: any) => Math.hypot(b.x - a.x, b.y - a.y);

/** Pfeile sind Pass, Laufweg und Dribbling. Versehentliche Punkte (Klick ohne Ziehen) zählen nicht. */
const isArrow = (el: any) =>
  el.type === "line" && !!el.hasArrow && (!el.shapeType || el.shapeType === "line") && el.points?.length >= 2 && arrowLength(el) > 5;

const arrowLabel = (el: any) => (el.variant === "dribble" ? "Dribbling" : el.dashed ? "Laufweg" : "Pass oder Schuss");

function stepsOfDrawing({ elements }: Drawing, frame: number, isFirst: boolean): DrawingStep[] {
  const setup: number[] = [];
  const balls: number[] = [];
  const arrows: number[] = [];
  const teams = new Map<string, number[]>();
  elements.forEach((el, i) => {
    if (isArrow(el)) arrows.push(i);
    else if (el.type === "ball") balls.push(i);
    else if (el.type === "player") {
      const name = COLOR_NAMES[String(el.color).toLowerCase()] ?? "Weitere";
      teams.set(name, [...(teams.get(name) ?? []), i]);
    } else setup.push(i);
  });

  const steps: DrawingStep[] = [];
  if (!isFirst) {
    // Ab dem zweiten Bild steht der Aufbau schon, nur die Wege sind neu
    const all = elements.map((_, i) => i).filter((i) => !arrows.includes(i));
    steps.push({ frame, label: "Neue Aufstellung", items: all, duration: SETUP_MS });
  } else {
    if (teams.size === 0) setup.push(...balls);
    if (setup.length) steps.push({ frame, label: "Aufbau", items: setup, duration: SETUP_MS });
    [...teams].forEach(([name, players], i) => {
      const withBalls = i === teams.size - 1 ? balls : [];
      const items = [...players, ...withBalls];
      const ballText = withBalls.length === 0 ? "" : withBalls.length === 1 ? " und Ball" : " und Bälle";
      steps.push({ frame, label: `${name}: ${players.length} Spieler${ballText}`, items, duration: POP_MS + Math.min(110 * items.length, 1000), oneByOne: true });
    });
  }
  // In der Reihenfolge, in der die Pfeile eingezeichnet wurden
  arrows.forEach((i) => steps.push({
    frame, label: arrowLabel(elements[i]), items: [i], duration: Math.min(1200, 500 + arrowLength(elements[i]) * 2),
  }));
  return steps;
}

/** null steht für ein hochgeladenes Bild ohne Zeichnungsdaten, es wird übersprungen. */
export function drawingSteps(drawings: (Drawing | null)[]): DrawingStep[] {
  const first = drawings.findIndex((d) => d);
  return drawings.flatMap((d, frame) => (d ? stepsOfDrawing(d, frame, frame === first) : []));
}

/** Punkt auf dem Weg des Pfeils, t von 0 bis 1. Gebogene Pfeile wie in `drawLine`. */
export function pointOnArrow(el: any, t: number): { x: number; y: number } {
  const [a, b] = el.points;
  if (!el.curvePoint || el.variant === "dribble") return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  const at = (k: "x" | "y") => {
    const control = 2 * el.curvePoint[k] - 0.5 * a[k] - 0.5 * b[k];
    return (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * control + t ** 2 * b[k];
  };
  return { x: at("x"), y: at("y") };
}

/** Der ganze Pfeil ist gezeichnet, sichtbar ist er nur bis zur „Stiftspitze“. */
function drawArrowUntil(ctx: CanvasRenderingContext2D, el: any, t: number) {
  const reach = 14; // etwas breiter als Pfeilspitze und Dribbel-Welle
  const samples = Math.max(2, Math.ceil((arrowLength(el) * 1.5 * t) / 4));
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i <= samples; i++) {
    const { x, y } = pointOnArrow(el, (t * i) / samples);
    ctx.moveTo(x + reach, y);
    ctx.arc(x, y, reach, 0, Math.PI * 2);
  }
  ctx.clip();
  drawElement(ctx, el);
  ctx.restore();
}

/** Zeichnet den Stand in Schritt `current` bei `progress` (0 bis 1). Am Ende gleicht das Bild dem normalen Übungsbild. */
export function paintStep(ctx: CanvasRenderingContext2D, drawings: (Drawing | null)[], steps: DrawingStep[], current: number, progress: number) {
  const step = steps[current];
  const drawing = drawings[step.frame];
  if (!drawing) return;
  drawField(ctx, drawing.fieldType, false, DRAWING_SIZE);

  const done = new Set(steps.slice(0, current).filter((s) => s.frame === step.frame).flatMap((s) => s.items));
  drawing.elements.forEach((el, i) => {
    const place = step.items.indexOf(i);
    if (done.has(i) || (place >= 0 && progress >= 1)) return drawElement(ctx, el);
    if (place < 0) return;
    if (isArrow(el)) {
      if (progress > 0) drawArrowUntil(ctx, el, progress);
    } else if (step.oneByOne) {
      const start = step.items.length > 1 ? (place / (step.items.length - 1)) * (1 - POP_MS / step.duration) : 0;
      const t = Math.min(1, ((progress - start) * step.duration) / POP_MS);
      if (t > 0) drawElement(ctx, { ...el, scale: (el.scale || 1) * (0.4 + 0.6 * t) });
    } else {
      ctx.save();
      ctx.globalAlpha = progress;
      drawElement(ctx, el);
      ctx.restore();
    }
  });
}
