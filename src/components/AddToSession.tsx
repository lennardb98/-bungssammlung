import React, { useEffect, useState } from "react";
import { CalendarPlus, Check, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { setExerciseInSession, subscribeToSessions } from "@/lib/db";
import type { Exercise, TrainingSession } from "@/types";
import { formatDateGerman, getGermanWeekdayName, getTodayIsoDate } from "../lib/dateUtils";
import { hasExercise, readDraft, setExerciseInDraft, type SessionDraft } from "../lib/sessionDraft";

interface AddToSessionProps {
  exercise: Exercise;
  /** Neue Einheit mit dieser Übung beginnen */
  onNewSession: (exerciseId: string) => void;
}

const DRAFT_ROW = "draft";

const dayLabel = (date?: string, team?: string) =>
  [date && `${getGermanWeekdayName(date).slice(0, 2)} ${formatDateGerman(date).slice(0, 6)}`, team?.trim()].filter(Boolean).join(", ");

const countLabel = (ids: TrainingSession["exerciseIds"] | undefined) => {
  const n = (ids || []).length;
  return n === 0 ? "noch keine Übung" : n === 1 ? "1 Übung" : `${n} Übungen`;
};

/** Knopf „In Einheit“ im Übungsfenster: legt die Übung in eine der nächsten Einheiten. */
export function AddToSession({ exercise, onNewSession }: AddToSessionProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer" />}>
        <CalendarPlus className="w-3.5 h-3.5" /> In Einheit
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[80dvh] flex flex-col gap-0 p-0 sm:p-0 overflow-hidden z-[80]">
        {open && <SessionPicker exercise={exercise} onNewSession={onNewSession} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function SessionPicker({ exercise, onNewSession, onDone }: AddToSessionProps & { onDone: () => void }) {
  const [sessions, setSessions] = useState<TrainingSession[] | null>(null);
  const [draft, setDraft] = useState<SessionDraft | null>(readDraft);
  /** In diesem Fenster hinzugefügt, lässt sich hier wieder zurücknehmen */
  const [added, setAdded] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState("");

  useEffect(() => subscribeToSessions(setSessions), []);

  const today = getTodayIsoDate();
  const upcoming = (sessions || [])
    .filter((s) => s.date >= today && s.type !== "match" && s.type !== "rest" && s.id !== draft?.editId)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.team || "").localeCompare(b.team || ""));

  const toggle = async (rowId: string, add: boolean) => {
    setBusy(rowId);
    setFailed("");
    try {
      if (rowId === DRAFT_ROW) {
        setExerciseInDraft(exercise.id, add);
        setDraft(readDraft());
      } else {
        await setExerciseInSession(rowId, exercise.id, add);
      }
      setAdded((prev) => (add ? [...prev, rowId] : prev.filter((x) => x !== rowId)));
    } catch (error) {
      console.error("Übung nicht in die Einheit gelegt:", error);
      setFailed(rowId);
    } finally {
      setBusy("");
    }
  };

  const row = (rowId: string, title: string, detail: string, ids: TrainingSession["exerciseIds"] | undefined) => {
    const inside = hasExercise(ids, exercise.id);
    const canUndo = added.includes(rowId);
    return (
      <li key={rowId} className="px-5 py-2.5">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
            <p className="text-xs text-slate-600">{detail}</p>
          </div>
          {inside ? (
            <span className="flex shrink-0 items-center gap-2 text-xs font-semibold text-emerald-800">
              <Check className="h-4 w-4" /> {canUndo ? "Liegt drin" : "Schon drin"}
              {canUndo && (
                <button type="button" disabled={!!busy} onClick={() => toggle(rowId, false)} className="min-h-10 px-1 font-medium text-slate-600 underline underline-offset-2 cursor-pointer">
                  Zurücknehmen
                </button>
              )}
            </span>
          ) : (
            <Button variant="outline" disabled={!!busy} onClick={() => toggle(rowId, true)} aria-label={`Hinzufügen: ${title}`} className="h-10 shrink-0 rounded-lg px-3 text-xs font-semibold cursor-pointer">
              {busy === rowId ? "Speichert …" : "Hinzufügen"}
            </Button>
          )}
        </div>
        {failed === rowId && <p role="alert" className="mt-1 text-xs font-medium text-rose-700">Hat nicht geklappt. Prüfe die Verbindung und versuche es noch einmal.</p>}
      </li>
    );
  };

  return (
    <>
      <DialogHeader className="shrink-0 border-b border-slate-100 px-5 py-4 pr-12 text-left">
        <DialogTitle className="text-lg font-bold text-slate-900">In welche Einheit?</DialogTitle>
        <p className="truncate text-xs text-slate-600">{exercise.name}</p>
      </DialogHeader>
      <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
        {draft && row(DRAFT_ROW, "Angefangene Einheit", [dayLabel(draft.date, draft.team), "noch nicht gespeichert"].filter(Boolean).join(", "), draft.selectedExerciseIds)}
        {sessions === null ? (
          <li className="px-5 py-4 text-sm text-slate-600">Einheiten werden geladen …</li>
        ) : (
          upcoming.map((s) => row(s.id, dayLabel(s.date, s.team) || "Einheit", [s.learningGoal, countLabel(s.exerciseIds)].filter(Boolean).join(", "), s.exerciseIds))
        )}
        {sessions !== null && upcoming.length === 0 && !draft && <li className="px-5 py-4 text-sm text-slate-600">Es ist noch keine kommende Einheit geplant.</li>}
      </ul>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
        {/* Eine neue Einheit würde die angefangene überschreiben */}
        {draft ? <span /> : (
          <Button variant="outline" onClick={() => onNewSession(exercise.id)} className="h-10 rounded-lg gap-1.5 px-3 text-xs font-semibold cursor-pointer">
            <Plus className="h-4 w-4" /> Neue Einheit
          </Button>
        )}
        <Button onClick={onDone} className="h-10 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer">Fertig</Button>
      </div>
    </>
  );
}
