import React, { useMemo } from "react";
import { Calendar, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Exercise, PeriodizationPlan, TrainingSession } from "@/types";
import { addDaysIso, formatDateGerman, getGermanWeekdayName } from "../lib/dateUtils";
import { buildWeekStrip, findNextSession, getSessionParts, pickHeroPart, type ContentCategory } from "../lib/nextTraining";
import { EmptyState, LoadingState } from "./EmptyState";

// Farben der Trainingsinhalte wie überall in der App (siehe src/index.css)
const CATEGORY: Record<ContentCategory, { label: string; color: string }> = {
  aufwaermen: { label: "Aufwärmen", color: "bg-amber-500" },
  ueben: { label: "Üben", color: "bg-blue-600" },
  spielen: { label: "Spielen", color: "bg-purple-600" },
  athletik: { label: "Athletik", color: "bg-teal-600" },
};

const WEEKDAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

interface NextTrainingProps {
  team: string;
  sessions: TrainingSession[];
  exercises: Exercise[];
  plan: PeriodizationPlan | null;
  todayIso: string;
  loading: boolean;
  onOpen: (session: TrainingSession) => void;
  onPlan: (date?: string) => void;
}

/** Oben auf der Startseite: das nächste Training der Mannschaft mit Zeichnung, Ablauf und Woche. */
export function NextTraining({ team, sessions, exercises, plan, todayIso, loading, onOpen, onPlan }: NextTrainingProps) {
  const next = useMemo(() => findNextSession(sessions, team, todayIso), [sessions, team, todayIso]);
  const parts = useMemo(() => (next ? getSessionParts(next, exercises) : []), [next, exercises]);
  const strip = useMemo(() => buildWeekStrip(next?.date || todayIso, team, sessions, plan), [next, todayIso, team, sessions, plan]);
  const hero = pickHeroPart(parts);

  const when = !next
    ? ""
    : next.date === todayIso
    ? "heute"
    : next.date === addDaysIso(todayIso, 1)
    ? "morgen"
    : `${getGermanWeekdayName(next.date)}, ${formatDateGerman(next.date)}`;

  const exerciseMinutes = parts.reduce((sum, p) => sum + p.minutes, 0);
  const minutes = exerciseMinutes || Number(next?.durationMinutes) || 0;
  const facts = next
    ? [
        minutes ? `${minutes} Minuten` : "",
        next.pitch?.trim() || "",
        next.playerCount ? (/^\d+$/.test(String(next.playerCount).trim()) ? `${next.playerCount} Spieler` : `Spieler: ${next.playerCount}`) : "",
      ].filter(Boolean)
    : [];
  const heading = next ? next.title?.trim() || next.learningGoal?.trim() || next.weeklyGoal?.trim() || `Training ${team}` : "";
  const goal = next?.learningGoal?.trim();

  return (
    <section aria-label={`Nächstes Training ${team}`} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
      {next ? (
        <div className={hero ? "lg:grid lg:grid-cols-[1.1fr_1fr]" : ""}>
          {hero && (
            <button
              type="button"
              onClick={() => onOpen(next)}
              aria-label="Einheit öffnen"
              className="relative block w-full h-52 sm:h-72 lg:h-auto lg:min-h-80 bg-[#16a34a] cursor-pointer focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-slate-900"
            >
              <img src={hero.image} alt={`Zeichnung: ${hero.title}`} className="absolute inset-0 w-full h-full object-contain" referrerPolicy="no-referrer" />
            </button>
          )}
          <div className="p-4 sm:p-6 flex flex-col gap-4 min-w-0">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                {next.type === "match" ? "Nächstes Spiel" : "Nächstes Training"}: {when}
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-slate-900 text-balance break-words">{heading}</h2>
              {goal && goal !== heading && <p className="mt-1.5 text-base text-slate-700 break-words">{goal}</p>}
              {facts.length > 0 && <p className="mt-1.5 text-sm text-slate-600">{facts.join(", ")}</p>}
            </div>

            {parts.length > 0 && (
              <div>
                {exerciseMinutes > 0 && (
                  <div aria-hidden="true" className="flex gap-1 h-2 mb-2">
                    {parts.filter((p) => p.minutes > 0).map((p) => (
                      <i key={p.id} style={{ flexGrow: p.minutes }} className={`basis-0 rounded-full ${p.category ? CATEGORY[p.category].color : "bg-slate-400"}`} />
                    ))}
                  </div>
                )}
                <ul className="divide-y divide-slate-100">
                  {parts.map((p, i) => (
                    <li key={`${p.id}-${i}`} className="flex items-center gap-3 py-2">
                      {p.image ? (
                        <img src={p.image} alt="" loading="lazy" className="w-16 h-11 shrink-0 rounded-lg object-contain bg-[#16a34a]" referrerPolicy="no-referrer" />
                      ) : (
                        <span className="w-16 h-11 shrink-0 rounded-lg bg-slate-100" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 line-clamp-2">{p.title}</p>
                        {(p.category || p.minutes > 0) && (
                          <p className="flex items-center gap-1.5 text-2xs text-slate-600">
                            {p.category && <i aria-hidden="true" className={`w-2 h-2 rounded-full ${CATEGORY[p.category].color}`} />}
                            {[p.category && CATEGORY[p.category].label, p.minutes > 0 && `${p.minutes} Min.`].filter(Boolean).join(", ")}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Button onClick={() => onOpen(next)} className="mt-auto w-full h-12 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-base font-semibold cursor-pointer">
              Einheit öffnen
            </Button>
          </div>
        </div>
      ) : loading ? (
        <LoadingState label="Nächstes Training wird geladen …" />
      ) : (
        <EmptyState
          icon={<Calendar className="w-6 h-6" />}
          title={team ? `Für ${team} ist noch kein Training geplant` : "Noch kein Training geplant"}
          description="Sobald eine Einheit im Kalender steht, siehst du sie hier mit Zeichnung und Ablauf."
          actions={
            <Button onClick={() => onPlan()} className="h-11 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" />
              Neue Einheit
            </Button>
          }
        />
      )}

      <ol className="grid grid-cols-7 gap-1 border-t border-slate-200 p-2 sm:px-6 sm:py-3">
        {strip.map((d, i) => {
          const isToday = d.date === todayIso;
          const isNext = d.date === next?.date;
          const what = d.isMatch ? "Spiel" : d.sessions.length ? "Training" : "frei";
          return (
            <li key={d.date}>
              <button
                type="button"
                onClick={() => (d.sessions[0] ? onOpen(d.sessions[0]) : onPlan(d.date))}
                aria-label={`${getGermanWeekdayName(d.date)}, ${formatDateGerman(d.date)}: ${what}. ${d.sessions[0] ? "Öffnen" : "Einheit planen"}`}
                aria-current={isToday ? "date" : undefined}
                className={`w-full min-h-16 flex flex-col items-center justify-center rounded-lg cursor-pointer transition-colors ${
                  isNext ? "bg-emerald-50 hover:bg-emerald-100" : "hover:bg-slate-100"
                }`}
              >
                <span className={`text-2xs ${isToday ? "font-bold text-emerald-700" : "text-slate-600"}`}>{isToday ? "Heute" : WEEKDAYS_SHORT[i]}</span>
                <span className="text-base font-bold tabular-nums text-slate-900">{Number(d.date.slice(8, 10))}</span>
                <i
                  aria-hidden="true"
                  className={`mt-0.5 w-2 h-2 ${d.isMatch ? "bg-slate-900" : d.sessions.length ? "rounded-full bg-emerald-700" : ""}`}
                />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="px-4 pb-3 sm:px-6 flex flex-wrap gap-x-4 text-2xs text-slate-600">
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="w-2 h-2 rounded-full bg-emerald-700" />Training</span>
        <span className="inline-flex items-center gap-1.5"><i aria-hidden="true" className="w-2 h-2 bg-slate-900" />Spiel</span>
      </p>
    </section>
  );
}
