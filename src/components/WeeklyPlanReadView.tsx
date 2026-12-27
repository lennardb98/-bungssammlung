import React from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MesoWeek, TrainingSession, WeeklyTrainingDay } from "@/types";
import { formatDateGerman, getTodayIsoDate } from "../lib/dateUtils";

export type WeeklyPlanTab = "matchday" | "goal" | "individual" | "specialists" | "dramaturgy" | "transfer" | "evaluation";

interface WeeklyPlanReadViewProps {
  week: MesoWeek;
  days: WeeklyTrainingDay[];
  /** Tage entsprechen noch unverändert der Vorgabe-Woche */
  isUntouchedTemplate: boolean;
  getDaySessions: (day: WeeklyTrainingDay) => TrainingSession[];
  isDiverging: (day: WeeklyTrainingDay, sessions: TrainingSession[]) => boolean;
  getDayDate: (day: WeeklyTrainingDay) => string;
  onOpenSession: (session: TrainingSession) => void;
  onEdit: (tab: WeeklyPlanTab) => void;
}

const LOAD: Record<string, { label: string; color: string }> = {
  High: { label: "Belastung hoch", color: "bg-rose-600" },
  Medium: { label: "Belastung mittel", color: "bg-amber-500" },
  Low: { label: "Belastung gering", color: "bg-emerald-600" },
  Recovery: { label: "Regenerativ", color: "bg-blue-600" },
};

/** Leere Angaben („-“, „–“, Leerzeichen) zählen als nicht ausgefüllt. */
const text = (value: unknown): string => {
  const s = value === undefined || value === null ? "" : String(value).trim();
  return /^[-–]*$/.test(s) ? "" : s;
};

/** Gespeicherte Mehrfachauswahl („main:Mit Ball, sub:Aufbau“) lesbar machen. */
const list = (value?: string): string =>
  text(value)
    .split(",")
    .map((s) => s.replace(/^\s*(sub|main):/, "").trim())
    .filter((s) => s && s !== "all")
    .join(", ");

type Entry = [label: string, value: string];
const filled = (entries: Entry[]) => entries.filter(([, value]) => value);

function Entries({ entries, className = "" }: { entries: Entry[]; className?: string }) {
  if (entries.length === 0) return null;
  return (
    <dl className={`grid gap-x-8 gap-y-3 ${className}`}>
      {entries.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-2xs text-slate-600">{label}</dt>
          <dd className="text-sm text-slate-900 whitespace-pre-line break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, onEdit, children }: { title: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-200 pt-5">
      <div className="flex items-center justify-between gap-3 mb-3">
        <h3 className="text-lg font-bold tracking-tight text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${title} bearbeiten`}
          className="shrink-0 inline-flex items-center justify-center w-10 h-10 -my-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </div>
      {children}
    </section>
  );
}

/**
 * Leseansicht des Wochenplans: nur Ausgefülltes, als Text. Nichts ist änderbar,
 * leere Abschnitte fallen weg. Bearbeitet wird in den Reitern unter „Bearbeiten“.
 */
export function WeeklyPlanReadView({
  week,
  days,
  isUntouchedTemplate,
  getDaySessions,
  isDiverging,
  getDayDate,
  onOpenSession,
  onEdit,
}: WeeklyPlanReadViewProps) {
  const today = getTodayIsoDate();
  const goal = week.weeklyGoalDetails;
  const goalText = text(goal?.goalDescription) || text(week.learningGoal) || text(week.tacticalFocus);
  const goalFacts = filled([
    ["Spielphase", list(goal?.gamePhase || week.gamePhase)],
    ["Unterphase", list(goal?.subPhase)],
    ["Prinzipien", list(week.principle || goal?.principles?.join(", "))],
    ["Warum dieses Ziel", [...(goal?.reasons || []), text(goal?.customReason)].filter(Boolean).join(", ")],
  ]);

  const review = week.matchdayReview;
  const reviewEntries = filled([
    ["Spiel", text(review?.lastMatch)],
    ["Was hat sich bestätigt?", text(review?.teamConfirmed)],
    ["Entwicklungsbedarf", text(review?.teamNeedsImprovement)],
    ["Was greifen wir auf?", text(review?.teamActions)],
  ]);
  const insights = (review?.individualInsights || [])
    .map((i) => ({
      id: i.id,
      name: text(i.playerOrGroup),
      entries: filled([["Beobachtung", text(i.observation)], ["Bedarf", text(i.need)], ["Konsequenz", text(i.consequence)]]),
    }))
    .filter((i) => i.name || i.entries.length);

  const individuals = (week.individualDevelopment || [])
    .map((i) => ({
      id: i.id,
      name: text(i.playerOrGroup),
      entries: filled([["Ziel", text(i.target)], ["Maßnahme", text(i.measure)], ["Verantwortlich", text(i.responsible)], ["Wann", text(i.timing)]]),
    }))
    .filter((i) => i.name || text(week.individualDevelopment?.find((x) => x.id === i.id)?.target));

  const specialists = (week.specialistCoaches || [])
    .map((s) => ({
      id: s.id,
      name: text(s.role),
      entries: filled([["Wochenziel", text(s.weeklyGoal)], ["Bezug zum Mannschaftsziel", text(s.teamGoalReference)]]),
    }))
    .filter((s) => s.entries.length);

  const transfer = week.nextMatchdayTransfer;
  const transferEntries = filled([
    ["Spiel", text(transfer?.nextMatch)],
    ["Das wollen wir wiedererkennen", text(transfer?.transferGoal)],
    ["Anforderungen des Gegners", text(transfer?.opponentDemands)],
  ]);

  const evaluation = week.matchdayEvaluation;
  const evaluationEntries = filled([
    ["Was haben wir entwickelt?", text(evaluation?.developedSuccesses)],
    ["Was konnten wir wiedererkennen?", text(evaluation?.matchdayRecognition)],
    ["Was bleibt offen?", text(evaluation?.openTopics)],
  ]);

  const people = (items: { id: string; name: string; entries: Entry[] }[]) => (
    <ul className="divide-y divide-slate-100">
      {items.map((item) => (
        <li key={item.id} className="py-3 first:pt-0 last:pb-0">
          {item.name && <p className="text-sm font-semibold text-slate-900 mb-1.5">{item.name}</p>}
          <Entries entries={item.entries} className="sm:grid-cols-2 lg:grid-cols-4" />
        </li>
      ))}
    </ul>
  );

  return (
    <article aria-label="Wochenplan lesen" className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 md:p-8 space-y-6 text-slate-900 print:hidden">
      <section>
        <p className="text-sm font-semibold text-emerald-700">Wochenziel</p>
        {goalText ? (
          <p className="mt-1 max-w-3xl text-xl sm:text-2xl font-bold tracking-tight leading-snug whitespace-pre-line break-words">{goalText}</p>
        ) : (
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <p className="text-base text-slate-600">Für diese Woche ist noch kein Ziel eingetragen.</p>
            <Button onClick={() => onEdit("goal")} className="h-10 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer">
              Wochenziel eintragen
            </Button>
          </div>
        )}
        <Entries entries={goalFacts} className="mt-4 sm:grid-cols-2 lg:grid-cols-4" />
      </section>

      <Section title="Trainingstage" onEdit={() => onEdit("dramaturgy")}>
        {isUntouchedTemplate && (
          <p className="mb-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
            Das sind die Vorgaben der Standardwoche. An den Tagen wurde noch nichts angepasst.
          </p>
        )}
        <ol className="divide-y divide-slate-200">
          {days.map((day) => {
            const sessions = getDaySessions(day);
            const date = getDayDate(day);
            const isToday = date === today;
            const isRest = day.type === "rest" && sessions.length === 0;
            const purpose = text(day.dayFunction);
            const main = text(day.learningGoal) || text(day.dailyGoal) || text(day.focus);
            const details = filled([
              ["Spielphase", list(day.gamePhase)],
              ["Prinzip", list(day.principle)],
              ["Methodik", text(day.methodology)],
              ["Kognitive Belastung", text(day.cognitiveLoad)],
              ["Individualisierung", text(day.individualization)],
              ["Video", text(day.videoInput)],
              ["Trainerteam", text(day.coachTeam)],
              ["Athletik", text(day.athletics)],
              ["Torwart", text(day.goalkeeper)],
              ["Spezialtrainer", text(day.specialistInput)],
              ["Spieler", text(day.playerCount)],
              ["Platz", text(day.pitch)],
              ["Dauer", !isRest && text(day.durationMinutes) ? `${text(day.durationMinutes)} Minuten` : ""],
              ["Notizen", text(day.notes)],
            ]);
            const load = day.type !== "rest" || main ? LOAD[day.intensity] : undefined;
            return (
              <li key={day.id} className={`grid md:grid-cols-[9rem_1fr] gap-x-6 gap-y-2 py-4 ${isToday ? "bg-emerald-50 -mx-4 px-4 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8" : ""}`}>
                <div className="flex md:block items-baseline gap-2">
                  <p className="text-base font-bold">{day.dayName}</p>
                  <p className="text-sm text-slate-600 tabular-nums">
                    {date ? formatDateGerman(date).slice(0, 6) : ""}
                    {isToday && <span className="ml-1.5 font-semibold text-emerald-800">Heute</span>}
                  </p>
                </div>
                <div className="min-w-0 space-y-2.5">
                  {!main && !purpose && details.length === 0 && sessions.length === 0 ? (
                    <p className="text-sm text-slate-600">{day.type === "rest" ? "Frei" : day.type === "match" ? "Spieltag" : "Noch nichts eingetragen"}</p>
                  ) : (
                    <>
                      <div>
                        {(purpose || load) && (
                          <p className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-slate-600">
                            {purpose && <span>{purpose}</span>}
                            {load && (
                              <span className="inline-flex items-center gap-1.5">
                                <i aria-hidden="true" className={`w-2 h-2 rounded-full ${load.color}`} />
                                {load.label}
                              </span>
                            )}
                          </p>
                        )}
                        {main && <p className="text-base font-semibold break-words whitespace-pre-line">{main}</p>}
                      </div>
                      <Entries entries={details} className="sm:grid-cols-2 xl:grid-cols-4" />
                      {sessions.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {sessions.map((s) => (
                            <Button
                              key={s.id}
                              variant="outline"
                              onClick={() => onOpenSession(s)}
                              className="h-10 max-w-full px-3 rounded-lg border-slate-300 bg-white text-emerald-800 font-semibold cursor-pointer"
                            >
                              <span className="truncate">{sessions.length > 1 && s.title ? s.title : "Einheit öffnen"}</span>
                            </Button>
                          ))}
                          {isDiverging(day, sessions) && <span className="text-sm text-amber-800">Weicht vom Kalender ab</span>}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      {(reviewEntries.length > 0 || insights.length > 0) && (
        <Section title="Erkenntnisse aus dem letzten Spiel" onEdit={() => onEdit("matchday")}>
          <Entries entries={reviewEntries} className="sm:grid-cols-2 lg:grid-cols-4" />
          {insights.length > 0 && <div className={reviewEntries.length ? "mt-4" : ""}>{people(insights)}</div>}
        </Section>
      )}
      {individuals.length > 0 && (
        <Section title="Individuelle Förderung" onEdit={() => onEdit("individual")}>{people(individuals)}</Section>
      )}
      {specialists.length > 0 && (
        <Section title="Beitrag der Spezialtrainer" onEdit={() => onEdit("specialists")}>{people(specialists)}</Section>
      )}
      {transferEntries.length > 0 && (
        <Section title="Nächstes Spiel" onEdit={() => onEdit("transfer")}>
          <Entries entries={transferEntries} className="sm:grid-cols-2 lg:grid-cols-3" />
        </Section>
      )}
      {evaluationEntries.length > 0 && (
        <Section title="Auswertung nach dem Spiel" onEdit={() => onEdit("evaluation")}>
          <Entries entries={evaluationEntries} className="sm:grid-cols-3" />
        </Section>
      )}
    </article>
  );
}
