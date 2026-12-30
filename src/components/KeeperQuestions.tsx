import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { updateExercise } from "@/lib/db";
import type { Exercise } from "@/types";
import { keeperQuestion, playersText } from "../lib/playerCount";
import { ExercisePicture } from "./ExercisePicture";

interface KeeperQuestionsProps {
  /** Übungen, die dieser Nutzer bearbeiten darf */
  exercises: Exercise[];
  trainerName: (ex: Exercise) => string;
}

/** Ältere Übungen mit „12+2“: Trainer klären mit einem Tipp, ob das Plus Torhüter meint. */
export function KeeperQuestions({ exercises, trainerName }: KeeperQuestionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  /** Stand beim Öffnen, damit beantwortete Übungen in der Liste bleiben und sich ändern lassen */
  const [list, setList] = useState<Exercise[]>([]);
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState("");

  const open = exercises.filter((ex) => keeperQuestion(ex));
  if (open.length === 0 && !isOpen) return null;

  const save = async (id: string, players: string) => {
    setBusy(id);
    setFailed("");
    try {
      await updateExercise(id, { players });
    } catch (error) {
      console.error("Spielerzahl nicht gespeichert:", error);
      setFailed(id);
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-700">
        <span>{open.length === 1 ? "Bei 1 Übung" : `Bei ${open.length} Übungen`} ist offen, ob mit dem Plus Torhüter gemeint sind.</span>
        <Button type="button" variant="outline" size="sm" onClick={() => { setList(open); setIsOpen(true); }}>Klären</Button>
      </div>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-xl max-h-[85dvh] flex flex-col gap-0 p-0 sm:p-0 overflow-hidden bg-white">
          <DialogHeader className="border-b border-slate-100 px-5 py-4 pr-12 text-left">
            <DialogTitle className="text-lg font-bold text-slate-900">Sind mit dem Plus Torhüter gemeint?</DialogTitle>
            <DialogDescription className="text-sm text-slate-600">Was du nicht weißt, lässt du einfach offen. Dann zählt weiter die Gesamtzahl.</DialogDescription>
          </DialogHeader>
          <ul className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {list.map((before) => {
              const question = keeperQuestion(before)!;
              const now = exercises.find((ex) => ex.id === before.id) || before;
              const answered = !keeperQuestion(now);
              return (
                <li key={before.id} className="flex gap-3 px-5 py-3">
                  <ExercisePicture of={before} lazy alt="" className="h-20 w-28 shrink-0 rounded-lg border border-slate-200 bg-slate-50 object-contain" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{before.name}</p>
                      <p className="text-xs text-slate-600">{trainerName(before)} · Spieler: <b className="text-slate-900">{playersText(now)}</b></p>
                    </div>
                    {answered ? (
                      <Button type="button" variant="outline" size="sm" disabled={busy === before.id} onClick={() => save(before.id, before.players)}>Rückgängig</Button>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" className="bg-emerald-700 text-white hover:bg-emerald-800" disabled={busy === before.id} onClick={() => save(before.id, question.yes)}>Ja, {question.keepers} Torhüter</Button>
                        <Button type="button" variant="outline" size="sm" disabled={busy === before.id} onClick={() => save(before.id, question.no)}>Nein, ohne Torhüter</Button>
                      </div>
                    )}
                    {failed === before.id && <p role="alert" className="text-xs font-medium text-rose-700">Speichern hat nicht geklappt. Bitte noch einmal versuchen.</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
