import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getDrawingBounds } from "@/lib/canvasUtils";
import { drawingSteps, paintStep } from "../lib/drawingSteps";
import { parseDrawing, type Drawing } from "../lib/exercisePictures";

/** Übung mit einem oder mehreren Bildern, oder nur Zeichnungsdaten (abgewandelte Skizze) */
interface PlayableExercise {
  canvasState?: unknown;
  frames?: { canvasState?: unknown }[];
}

const PAUSE_MS = 1000; // so lange bleibt ein fertiger Schritt stehen, bevor der nächste beginnt

/** `frame`: nur dieses Bild abspielen, z. B. wenn für die Einheit eins ausgewählt ist */
function drawingsOf(exercise: PlayableExercise, frame?: number): (Drawing | null)[] {
  const pictures = exercise.frames?.length ? exercise.frames : [exercise];
  return pictures.map((p, i) => (frame === undefined || frame === i ? parseDrawing(p.canvasState) : null));
}

/** Knopf unter dem Übungsbild. Fehlt bei hochgeladenen Bildern und wenn es nur einen Schritt gäbe. */
export function PlayExerciseButton({ exercise, name, frame, className = "" }: {
  exercise: PlayableExercise;
  name: string;
  frame?: number;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const playRef = useRef<HTMLButtonElement>(null);
  const drawings = drawingsOf(exercise, frame);
  if (drawingSteps(drawings).length < 2) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 print:hidden ${className}`}
      >
        <Play aria-hidden="true" className="size-4 fill-emerald-700 text-emerald-700" /> Übung abspielen
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          initialFocus={playRef}
          className="inset-0 z-[80] block h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden rounded-none border-0 p-0 sm:w-screen sm:p-0"
        >
          <ExercisePlayer drawings={drawings} name={name} playRef={playRef} onClose={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function ExercisePlayer({ drawings: initial, name, playRef, onClose }: {
  drawings: (Drawing | null)[];
  name: string;
  playRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  // Beim Öffnen festhalten: Lädt die Seite dahinter neu, läuft das Abspielen ungestört weiter
  const [{ drawings, steps, bounds, pictureCount }] = useState(() => ({
    drawings: initial,
    steps: drawingSteps(initial),
    // Gleicher Ausschnitt für alle Bilder, damit das Feld beim Wechsel nicht springt
    // Mit weniger Rand als im Übungsbild, damit auch hinten in der Gruppe alle etwas erkennen.
    bounds: getDrawingBounds(initial.flatMap((d) => d?.elements ?? []), 55),
    pictureCount: initial.filter(Boolean).length,
  }));
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0); // zählt jeden Start eines Schritts, auch Wiederholungen
  const [drawn, setDrawn] = useState(false);
  const [playing, setPlaying] = useState(true);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progress = useRef(0);

  const step = steps[index];
  const isLast = index === steps.length - 1;
  const finished = isLast && drawn;

  const goTo = useCallback((next: number) => {
    progress.current = 0;
    setDrawn(false);
    setIndex(next);
    setRun((r) => r + 1);
  }, []);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !canvas.clientWidth) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * density);
    const height = Math.round(canvas.clientHeight * density);
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    const scale = Math.min(width / bounds.width, height / bounds.height);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(scale, 0, 0, scale, width / 2 - (bounds.x + bounds.width / 2) * scale, height / 2 - (bounds.y + bounds.height / 2) * scale);
    paintStep(ctx, drawings, steps, index, progress.current);
  }, [bounds, drawings, steps, index]);

  // Den aktuellen Schritt zeichnen
  useEffect(() => {
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : steps[index].duration;
    let start = 0;
    let request = requestAnimationFrame(function tick(now) {
      start ||= now;
      progress.current = duration ? Math.min(1, (now - start) / duration) : 1;
      paint();
      if (progress.current < 1) request = requestAnimationFrame(tick);
      else setDrawn(true);
    });
    return () => cancelAnimationFrame(request);
  }, [index, run, paint, steps]);

  useEffect(() => {
    if (!playing || !drawn) return;
    if (isLast) { setPlaying(false); return; }
    const timer = setTimeout(() => goTo(index + 1), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [playing, drawn, isLast, index, goTo]);

  useEffect(() => {
    const observer = new ResizeObserver(paint);
    observer.observe(canvasRef.current!);
    return () => observer.disconnect();
  }, [paint]);

  // Vor und zurück heißt: Der Trainer gibt das Tempo selbst vor
  const back = () => { if (index > 0) { setPlaying(false); goTo(index - 1); } };
  const forward = () => { if (!isLast) { setPlaying(false); goTo(index + 1); } };
  const togglePlay = () => {
    if (playing) { setPlaying(false); return; }
    setPlaying(true);
    if (finished) goTo(0);
    else if (drawn) goTo(index + 1);
  };

  const sideButton = "inline-flex size-14 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 aria-disabled:cursor-default aria-disabled:opacity-40";
  const PlayIcon = playing ? Pause : finished ? RotateCcw : Play;

  return (
    <div
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "ArrowLeft") back();
        if (e.key === "ArrowRight") forward();
      }}
      className="flex h-full flex-col [@media(max-height:500px)]:flex-row"
    >
      <div className="relative min-h-0 min-w-0 flex-1 bg-[#16a34a]">
        <canvas ref={canvasRef} role="img" aria-label={`Zeichnung: ${name}`} className="absolute inset-0 size-full" />
      </div>
      <div className="flex shrink-0 flex-col items-center gap-3 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] [@media(max-height:500px)]:w-60 [@media(max-height:500px)]:justify-center [@media(max-height:500px)]:border-t-0 [@media(max-height:500px)]:border-l">
        <DialogTitle className="max-w-full truncate text-xs font-medium tracking-normal text-slate-600">{name}</DialogTitle>
        <div className="text-center">
          <p aria-live="polite" className="text-xl font-bold text-slate-900">{step.label}</p>
          <p className="mt-0.5 text-sm tabular-nums text-slate-600">
            {pictureCount > 1 && `Bild ${step.frame + 1} · `}Schritt {index + 1} von {steps.length}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={back} aria-disabled={index === 0} aria-label="Schritt zurück" className={sideButton}>
            <ChevronLeft aria-hidden="true" className="size-6" />
          </button>
          <button ref={playRef} type="button" onClick={togglePlay} aria-label={playing ? "Anhalten" : finished ? "Nochmal abspielen" : "Abspielen"} className="inline-flex size-16 cursor-pointer items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
            <PlayIcon aria-hidden="true" className="size-7" />
          </button>
          <button type="button" onClick={forward} aria-disabled={isLast} aria-label="Nächster Schritt" className={sideButton}>
            <ChevronRight aria-hidden="true" className="size-6" />
          </button>
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label="Schließen" className="absolute top-3 right-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 shadow-sm hover:bg-slate-50">
        <X aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
