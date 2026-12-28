import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { setExerciseLevels, subscribeToExercises } from "@/lib/db";
import type { Exercise, ExerciseLevel, UserProfile } from "@/types";
import { exerciseOwner } from "../lib/clubs";
import { LEVEL_LABELS } from "../lib/plans";
import { useAuth } from "./AuthProvider";
import { ExercisePicture } from "./ExercisePicture";

type Level = keyof typeof LEVEL_LABELS;
const LEVELS: Level[] = ["intern", "plus", "basis"];
const levelOf = (ex: Exercise): Level => ex.level || "intern";

/** Übungen des eigenen Vereins für die Pakete der Abo-Kunden freigeben */
export function ExerciseReleaseCard({ users }: { users: UserProfile[] }) {
  const { user, profile } = useAuth();
  const [exercises, setExercises] = useState<Exercise[] | null>(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<Level | "alle">("alle");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => subscribeToExercises(setExercises), []);

  const own = (exercises || []).filter((e) => (e.clubId || null) === (profile?.clubId || null));
  const trainerName = (ex: Exercise) => users.find((u) => u.uid === exerciseOwner(ex))?.displayName || ex.trainer || "Unbekannt";
  const text = search.trim().toLowerCase();
  const list = own.filter((e) => (show === "alle" || levelOf(e) === show) && (!text || `${e.name} ${trainerName(e)}`.toLowerCase().includes(text)));
  const picked = selected.filter((id) => list.some((e) => e.id === id));
  const allPicked = list.length > 0 && picked.length === list.length;
  const count = (level: Level) => own.filter((e) => levelOf(e) === level).length;

  const release = async (ids: string[], level: Level) => {
    setBusy(true);
    setError(false);
    try {
      await setExerciseLevels(ids, level === "intern" ? null : (level as ExerciseLevel));
      setSelected((s) => s.filter((id) => !ids.includes(id)));
    } catch (e) {
      console.error("Freigabe nicht gespeichert:", e);
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (!exercises) return <p role="status" className="py-10 text-center text-sm text-slate-600">Übungen werden geladen …</p>;
  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-sm shadow-2xs sm:px-5">
        <p className="text-slate-700">
          Kunden mit Basis sehen die Basis-Übungen, Kunden mit Plus oder Komplett sehen beide Pakete. „Nur intern“ bleibt im Verein. Bei Übungen anderer Trainer frag bitte vorher, ob die Freigabe in Ordnung ist.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label="Übung oder Trainer suchen" placeholder="Übung oder Trainer suchen" className="min-w-[200px] flex-1" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select aria-label="Paket filtern" className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-slate-900" value={show} onChange={(e) => setShow(e.target.value as Level | "alle")}>
            <option value="alle">Alle ({own.length})</option>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABELS[l]} ({count(l)})</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 font-medium text-slate-900">
            <input type="checkbox" className="h-5 w-5 accent-emerald-700" checked={allPicked} onChange={() => setSelected(allPicked ? [] : list.map((e) => e.id!))} />
            Alle angezeigten
          </label>
          {picked.length > 0 && (
            <>
              <span className="text-slate-600">{picked.length} ausgewählt, setzen auf:</span>
              {LEVELS.map((l) => <Button key={l} variant="outline" size="sm" className="h-9" disabled={busy} onClick={() => release(picked, l)}>{LEVEL_LABELS[l]}</Button>)}
            </>
          )}
        </div>
        {error && <p role="alert" className="font-medium text-rose-700">Die Freigabe wurde nicht gespeichert. Bitte versuche es noch einmal.</p>}
      </div>
      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        {list.map((ex) => (
          <li key={ex.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <input type="checkbox" aria-label={`${ex.name} auswählen`} className="h-5 w-5 accent-emerald-700" checked={selected.includes(ex.id!)}
              onChange={() => setSelected((s) => (s.includes(ex.id!) ? s.filter((id) => id !== ex.id) : [...s, ex.id!]))} />
            <ExercisePicture of={ex} lazy alt="" className="h-14 w-20 rounded-lg bg-slate-100 object-contain" />
            <div className="min-w-[160px] flex-1">
              <p className="text-sm font-semibold text-slate-900">{ex.name}</p>
              <p className="text-xs text-slate-600">{exerciseOwner(ex) === user?.uid ? "Deine Übung" : `Von ${trainerName(ex)}`}</p>
              {ex.scope === "global" && <p className="text-xs text-amber-800">Mit allen geteilt: Jeder Kunde sieht sie, egal in welchem Paket.</p>}
            </div>
            <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label={`Paket für ${ex.name}`}>
              {LEVELS.map((l) => {
                const on = levelOf(ex) === l;
                return (
                  <button key={l} type="button" aria-pressed={on} disabled={busy} onClick={() => !on && release([ex.id!], l)}
                    className={`cursor-pointer rounded-md px-3 py-1.5 text-sm font-semibold ${on ? (l === "intern" ? "bg-white text-slate-900 shadow" : "bg-emerald-700 text-white") : "text-slate-600 hover:text-slate-900"}`}>
                    {LEVEL_LABELS[l]}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-600">Keine Übung gefunden.</li>}
      </ul>
    </div>
  );
}
