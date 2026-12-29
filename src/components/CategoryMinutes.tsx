import React from "react";
import type { CategoryDurations } from "@/types";
import { CONTENT_CATEGORIES, TRAINING_CONTENT, type ContentCategory } from "../lib/trainingContent";

/** Farbpunkt eines Trainingsinhalts */
export function CategoryDot({ category }: { category: ContentCategory }) {
  return <i aria-hidden="true" className={`w-2.5 h-2.5 shrink-0 rounded-full ${TRAINING_CONTENT[category].color}`} />;
}

/** Minuten je Trainingsinhalt als vier Kästen */
export function CategoryMinutes({ durations }: { durations: CategoryDurations }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
      {CONTENT_CATEGORIES.map((category) => (
        <div key={category} className="bg-slate-50/70 border border-slate-200/70 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-x-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700"><CategoryDot category={category} />{TRAINING_CONTENT[category].label}</span>
          <span className="font-bold text-slate-900 tabular-nums">{durations[category] || 0} Min.</span>
        </div>
      ))}
    </div>
  );
}
