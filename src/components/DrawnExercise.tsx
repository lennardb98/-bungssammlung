import React, { useCallback, useEffect, useRef } from "react";
import { RotateCcw } from "lucide-react";
import { drawBall, drawField, drawGoal, drawLine, drawPlayer } from "@/lib/canvasUtils";
import type { WelcomeDrawing } from "../lib/welcomeSession";

const SIZE = { width: 800, height: 600 }; // Zeichenfläche der App
const DRAW: Record<string, (ctx: CanvasRenderingContext2D, el: any, selected: boolean) => void> = { goal: drawGoal, player: drawPlayer, ball: drawBall, line: drawLine };
const isArrow = (el: any) => el.type === "line" && !el.shapeType;
const PLAYER_MS = 110;
const ARROW_MS = 480;

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Erst Feld und Tore, dann nacheinander Spieler und Ball, zuletzt die Pfeile. Liefert, ob alles fertig ist. */
function drawAt(ctx: CanvasRenderingContext2D, { fieldType, elements }: WelcomeDrawing, ms: number): boolean {
  drawField(ctx, fieldType, false, SIZE);
  const people = elements.filter((el) => el.type === "player" || el.type === "ball");
  const arrows = elements.filter(isArrow);
  elements.filter((el) => !people.includes(el) && !arrows.includes(el)).forEach((el) => DRAW[el.type](ctx, el, false));

  const arrowStart = people.length * PLAYER_MS + 200;
  arrows.forEach((el, i) => {
    const t = Math.min(1, (ms - arrowStart - i * ARROW_MS) / ARROW_MS);
    if (t <= 0) return;
    // Der ganze Pfeil ist gezeichnet, sichtbar ist er nur bis zur „Stiftspitze“
    const [a, b] = el.points;
    ctx.save();
    ctx.translate(a.x, a.y);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(-20, -20, 20 + (Math.hypot(b.x - a.x, b.y - a.y) + 6) * t, 40);
    ctx.rotate(-angle);
    ctx.translate(-a.x, -a.y);
    ctx.clip();
    drawLine(ctx, el, false);
    ctx.restore();
  });
  people.forEach((el, i) => {
    const t = Math.min(1, (ms - i * PLAYER_MS) / 180);
    if (t > 0) DRAW[el.type](ctx, { ...el, scale: 0.4 + 0.6 * t }, false);
  });
  return ms >= arrowStart + arrows.length * ARROW_MS;
}

/** Übung, die sich beim Hinscrollen einmal selbst zeichnet, mit den Zeichenfunktionen der App */
export function DrawnExercise({ drawing, alt }: { drawing: WelcomeDrawing; alt: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const shown = useRef(0); // bis wohin gezeichnet ist, für das Neuzeichnen bei anderer Breite

  const paint = useCallback((ms: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !canvas.clientWidth) return true;
    // Ausschnitt 480 × 360 Punkte für kleine Felder, sonst fast die ganze Breite
    const crop = drawing.fieldType === "empty" ? { x: 160, y: 120, w: 480 } : { x: 80, y: 36, w: 640 };
    const scale = (canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)) / crop.w;
    const width = Math.round(crop.w * scale);
    if (canvas.width !== width) { canvas.width = width; canvas.height = Math.round(width * 0.75); }
    ctx.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
    shown.current = ms;
    return drawAt(ctx, drawing, ms);
  }, [drawing]);

  const play = useCallback(() => {
    cancelAnimationFrame(frame.current);
    if (prefersReducedMotion()) { paint(Infinity); return; }
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      if (!paint(now - start)) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [paint]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    paint(prefersReducedMotion() ? Infinity : 0);
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { seen.disconnect(); play(); }
    }, { threshold: 0.4 });
    seen.observe(canvas);
    const resized = new ResizeObserver(() => paint(shown.current));
    resized.observe(canvas);
    return () => { cancelAnimationFrame(frame.current); seen.disconnect(); resized.disconnect(); };
  }, [paint, play]);

  return (
    <div className="relative">
      <canvas ref={canvasRef} role="img" aria-label={alt} className="block aspect-[4/3] w-full bg-[#16a34a]" />
      <button type="button" onClick={play} aria-label="Nochmal zeichnen" className="absolute bottom-0 right-0 inline-flex size-9 cursor-pointer items-center justify-center gap-1.5 bg-white/95 sm:w-auto sm:px-3 text-sm font-semibold text-slate-900 hover:bg-white motion-reduce:hidden">
        <RotateCcw aria-hidden="true" className="size-4" /><span className="hidden sm:inline">Nochmal</span>
      </button>
    </div>
  );
}
