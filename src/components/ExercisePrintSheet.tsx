import React from "react";
import type { Exercise } from "@/types";
import { hasPicture } from "../lib/exercisePictures";
import { getPhaseItems } from "../lib/gamePhases";
import { playersLabel } from "../lib/playerCount";
import { ExercisePicture } from "./ExercisePicture";
import { PrintPortrait } from "./PrintPortrait";

const joined = (value?: string | string[]) => (Array.isArray(value) ? value : [value]).filter(Boolean).join(", ");

/** Druckblatt einer Übung im Hochformat. Am Bildschirm unsichtbar, überall gleich. */
export function ExercisePrintSheet({ exercise, trainerName }: { exercise: Exercise; trainerName?: string }) {
  const frames = exercise.frames || [];
  const phases = getPhaseItems(exercise.gamePhase)
    .map((item) => (item.subPhases.length > 0 ? `${item.phase} (${item.subPhases.join(", ")})` : item.phase))
    .join(", ");
  const facts = [
    ["Trainingsziel", joined(exercise.goal)],
    ["Prinzip", joined(exercise.principle)],
    ["Spielphase", phases || exercise.gamePhase],
    ["Trainingsphase", exercise.phase],
  ].filter(([, value]) => value);
  const texts = [
    ["Organisation", exercise.organization],
    ["Ablauf", exercise.procedure],
    ["Variationen", exercise.variations],
    ["Coachingpunkte", exercise.coaching],
  ].filter(([, value]) => value);

  return (
    <article className="exercise-print-sheet hidden print:block text-slate-900">
      <PrintPortrait />
      <header className="border-b-2 border-emerald-700 pb-2">
        <div className="flex items-center justify-between text-2xs text-slate-600">
          <span className="font-bold">CoachCanvas</span>
          <span className="tabular-nums">Gedruckt am {new Date().toLocaleDateString("de-DE")}</span>
        </div>
        <h1 className="mt-1 text-xl font-bold leading-tight">{exercise.name}</h1>
        <p className="mt-0.5 text-xs text-slate-700">
          {[exercise.type, playersLabel(exercise), trainerName && `Trainer: ${trainerName}`].filter(Boolean).join(" · ")}
        </p>
      </header>

      {frames.length > 1 ? (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {frames.map((frame, i) => (
            <figure key={i} className="break-inside-avoid">
              <ExercisePicture of={frame} alt={`${exercise.name}, Bild ${i + 1}`} className="max-h-[205px] w-full object-contain" />
              <figcaption className="mt-0.5 text-center text-2xs text-slate-600">Bild {i + 1}</figcaption>
            </figure>
          ))}
        </div>
      ) : hasPicture(exercise) ? (
        <ExercisePicture of={exercise} alt={exercise.name} className="mx-auto mt-3 max-h-[340px] max-w-full object-contain" />
      ) : null}

      {facts.length > 0 && (
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 border-y border-slate-300 py-2 text-xs">
          {facts.map(([label, value]) => (
            <div key={label} className="break-inside-avoid">
              <dt className="text-2xs text-slate-600">{label}</dt>
              <dd className="font-semibold leading-snug">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {texts.map(([label, value]) => (
        <section key={label} className="mt-3">
          <h2 className="break-after-avoid text-sm font-bold text-emerald-800">{label}</h2>
          <p className="mt-0.5 whitespace-pre-wrap text-xs leading-normal [orphans:3] [widows:3]">{value}</p>
        </section>
      ))}
    </article>
  );
}
