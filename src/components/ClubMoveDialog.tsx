import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { loadClubData, moveToClub, saveClub } from "@/lib/db";
import type { Club, UserProfile } from "@/types";
import { planClubMove, teamsOfTrainer, type StoredData } from "../lib/clubs";
import { isPreviewSite } from "../lib/pictureCleanup";
import { ClubSelect, NEW_CLUB, newClubFrom } from "./ClubSelect";

const norm = (name: unknown) => String(name || "").trim().toLowerCase();

/** Trainer in einen anderen oder neuen Verein umstellen und wählen, was mitgeht. */
export function ClubMoveDialog({ trainer, clubs, onClose }: { trainer: UserProfile; clubs: Club[]; onClose: () => void }) {
  const [data, setData] = useState<StoredData | null>(null);
  const [target, setTarget] = useState("");
  const [newName, setNewName] = useState("");
  const [exercises, setExercises] = useState(true);
  const [choice, setChoice] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState("Daten werden geladen …");
  const [error, setError] = useState("");

  useEffect(() => {
    let open = true;
    loadClubData()
      .then((d) => open && setData(d))
      .catch((e) => { console.error(e); if (open) setError("Die Daten konnten nicht geladen werden. Bitte öffne das Fenster noch einmal."); })
      .finally(() => open && setBusy(""));
    return () => { open = false; };
  }, []);

  const name = trainer.displayName || trainer.email;
  const oldClub = clubs.find((c) => c.id === trainer.clubId)?.name || trainer.clubId;
  const created = target === NEW_CLUB ? newClubFrom(newName, clubs) : null;
  const club = target === NEW_CLUB ? created?.club : clubs.find((c) => c.id === target);

  const teamsIn = (d: StoredData) => teamsOfTrainer(d, trainer.uid).map(({ team, others }) => {
    const taken = !!club && d.teams.some((t) => t.clubId === club.id && norm(t.name) === norm(team.name));
    return { id: team.id, name: String(team.name), others, taken, checked: !taken && (choice[team.id] ?? others.length === 0) };
  });
  const planFor = (d: StoredData) => planClubMove(d, trainer.uid, club!.id, { exercises, teamIds: teamsIn(d).filter((t) => t.checked).map((t) => t.id) });
  const teams = data ? teamsIn(data) : [];
  const plan = data && club ? planFor(data) : null;
  const ownExercises = data ? data.exercises.filter((e) => (e.trainerId || e.createdBy) === trainer.uid && e.clubId === trainer.clubId).length : 0;

  const move = async () => {
    if (!club || !data) return;
    setError("");
    setBusy("Verein wird gewechselt …");
    try {
      if (created) await saveClub(club);
      await moveToClub(trainer.uid, planFor(data), club.name, (done, total) => setBusy(`Verein wird gewechselt … ${done} von ${total}`));
      onClose();
    } catch (e) {
      console.error(e);
      setError("Das hat nicht geklappt. Versuche es bitte noch einmal, Erledigtes bleibt erledigt.");
      setBusy("");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy.startsWith("Verein")) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Verein wechseln: {name}</DialogTitle>
          <DialogDescription>Bisher: {oldClub}. Wähle den neuen Verein und was mitgeht.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5 text-sm text-slate-700">
          {isPreviewSite() && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">Das ist die Testseite, sie nutzt aber die echten Daten. Ein Wechsel hier gilt auch in der richtigen App.</p>}
          <div className="space-y-1.5">
            <p className="font-semibold text-slate-900">Neuer Verein</p>
            <ClubSelect label="Neuer Verein" clubs={clubs.filter((c) => c.id !== trainer.clubId)} value={target} onChange={setTarget} name={newName} onName={setNewName} disabled={!!busy} />
            {created?.error && <p className="text-rose-700">{created.error}</p>}
          </div>
          {data && (
            <fieldset disabled={!!busy} className="space-y-3">
              <legend className="mb-1.5 font-semibold text-slate-900">Das geht mit</legend>
              <label className="flex items-start gap-2.5">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-700" checked={exercises} onChange={(e) => setExercises(e.target.checked)} />
                <span>Eigene Übungen ({ownExercises})<span className="block text-slate-600">In Einheiten des alten Vereins fehlen sie danach, außer {name} teilt sie mit allen Trainern.</span></span>
              </label>
              {teams.map((t) => (
                <label key={t.id} className="flex items-start gap-2.5">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-700" checked={t.checked} disabled={t.taken} onChange={(e) => setChoice((c) => ({ ...c, [t.id]: e.target.checked }))} />
                  <span>
                    Mannschaft {t.name} mit Einheiten, Wochenplan und Kader
                    {t.taken ? <span className="block text-slate-600">Geht nicht mit, denn im neuen Verein gibt es schon eine {t.name}.</span>
                      : t.others.length > 0 && <span className="block text-amber-800">Auch eingetragen: {t.others.join(", ")}. Wer hier steht, sieht die Mannschaft danach nicht mehr.</span>}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          {plan && (
            <p className="rounded-lg bg-slate-50 px-3 py-2">
              Es wechseln: Übungen ({plan.exercises.length}), Mannschaften ({plan.teams.length}), Einheiten ({plan.sessions.length}), Wochenpläne ({plan.periodization_plans.length}), Spieltagspläne ({plan.matchday_plans.length}). Alles andere bleibt in {oldClub}. Freigaben für den alten Verein werden entfernt.
            </p>
          )}
          {busy && <p role="status" className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {busy}</p>}
          {error && <p role="alert" className="font-medium text-rose-700">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy.startsWith("Verein")}>Abbrechen</Button>
          <Button className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={move} disabled={!!busy || !plan}>Verein wechseln</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
