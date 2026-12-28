import React, { useState } from "react";
import { Building2, Loader2, Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { Input } from "@/components/ui/input";
import { assignClubs, loadClubData, removeClubs, saveClub } from "@/lib/db";
import type { Club, UserProfile } from "@/types";
import { HOME_CLUB_ID, clubIdFromName, planClubAssignment, suggestTeamClub, type StoredData } from "../lib/clubs";
import { isPreviewSite } from "../lib/pictureCleanup";

const selectClass = "h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-800 sm:w-64";

/** Vorbelegung für die erste Zuordnung, alles änderbar */
const FIRST_CLUBS: Club[] = [
  { id: HOME_CLUB_ID, name: "SV Meppen / NLZ Emsland" },
  { id: "fsv-ochtrup", name: "FSV Ochtrup" },
];

const countAll = (plan: ReturnType<typeof planClubAssignment>) => Object.values(plan).reduce((sum, rows) => sum + rows.length, 0);

/** Nur für Superuser: Vereine anlegen und die vorhandenen Daten einmalig zuordnen. */
export function ClubsCard({ users, clubs }: { users: UserProfile[]; clubs: Club[] }) {
  const assigned = users.some((u) => u.clubId);
  const [drafts, setDrafts] = useState<Club[]>([]);
  const [newName, setNewName] = useState("");
  const [userClubs, setUserClubs] = useState<Record<string, string>>({});
  const [teamClubs, setTeamClubs] = useState<Record<string, string>>({});
  const [data, setData] = useState<StoredData | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  // Vor der ersten Zuordnung: Entwurf. Danach zählt, was in der Datenbank steht.
  const list = [...(clubs.length > 0 ? clubs : FIRST_CLUBS), ...drafts].map((c) => drafts.findLast((d) => d.id === c.id) || c)
    .filter((c, i, all) => all.findIndex((x) => x.id === c.id) === i);
  const trainers = users.filter((u) => u.role !== "neuanmeldung");

  const suggestUserClub = (u: UserProfile) => {
    const own = clubIdFromName(u.verein || "");
    return (own && list.find((c) => c.id !== HOME_CLUB_ID && clubIdFromName(c.name).includes(own))?.id) || HOME_CLUB_ID;
  };
  const usersChoice = Object.fromEntries(trainers.map((u) => [u.uid, u.clubId || userClubs[u.uid] || suggestUserClub(u)]));
  const teamsChoice = Object.fromEntries((data?.teams || []).map((t) => [t.id, t.clubId || teamClubs[t.id] || suggestTeamClub(t, data!, usersChoice)]));
  const plan = data && planClubAssignment(data, { users: usersChoice, teams: teamsChoice });
  const open = plan ? countAll(plan) : 0;

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setMessage({ ok: false, text: "Das hat nicht geklappt. Du kannst es einfach noch einmal versuchen, Erledigtes bleibt erledigt." });
    } finally {
      setBusy("");
    }
  };

  const rename = (club: Club, name: string) => setDrafts((d) => [...d.filter((x) => x.id !== club.id), { id: club.id, name }]);
  const saveClubs = () => Promise.all(list.filter((c) => c.name.trim()).map(saveClub));

  const addClub = () => {
    const club = { id: clubIdFromName(newName), name: newName.trim() };
    if (!club.id) return;
    if (list.some((c) => c.id === club.id || clubIdFromName(c.name) === club.id)) {
      setMessage({ ok: false, text: "Diesen Verein gibt es schon." });
      return;
    }
    setNewName("");
    if (!assigned) return setDrafts((d) => [...d, club]);
    run("Verein wird gespeichert …", () => saveClub(club));
  };

  const load = () => run("Daten werden geprüft …", async () => setData(await loadClubData()));

  const assign = () => run("Vereine werden zugeordnet …", async () => {
    await saveClubs();
    // Frisch laden, falls inzwischen etwas dazugekommen ist
    const fresh = await loadClubData();
    const count = await assignClubs(planClubAssignment(fresh, { users: usersChoice, teams: teamsChoice }), (done, total) => setBusy(`Vereine werden zugeordnet … ${done} von ${total}`));
    setData(await loadClubData());
    setDrafts([]);
    setMessage({ ok: true, text: `Fertig, ${count} Einträge sind zugeordnet. Alle Trainer sollten die App jetzt einmal neu laden.` });
  });

  const undo = () => run("Zuordnung wird zurückgenommen …", async () => {
    const count = await removeClubs(await loadClubData(), (done, total) => setBusy(`Zuordnung wird zurückgenommen … ${done} von ${total}`));
    setData(null);
    setMessage({ ok: true, text: `Die Zuordnung ist bei ${count} Einträgen zurückgenommen. Die App läuft wieder wie vorher.` });
  });

  const clubSelect = (label: string, value: string, onChange: (clubId: string) => void) => (
    <select aria-label={label} className={selectClass} value={value} disabled={!!busy} onChange={(e) => onChange(e.target.value)}>
      {list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );
  const row = "flex flex-col gap-1.5 py-2 sm:flex-row sm:items-center sm:justify-between";

  return (
    <Card className="border-slate-200/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Building2 className="h-5 w-5 text-emerald-700" /> Vereine</CardTitle>
        <p className="text-sm text-slate-600">
          Jeder Trainer sieht nur Mannschaften, Einheiten, Wochenpläne und Übungen des eigenen Vereins, dazu die Übungen, die andere Trainer teilen.
        </p>
      </CardHeader>
      <CardContent className="space-y-5 text-sm text-slate-700">
        {isPreviewSite() ? (
          <p>Zuordnen geht nur auf der Live-Seite, wenn dort die neue Version veröffentlicht ist und die neuen Regeln in Firebase stehen.</p>
        ) : (
          <>
            <section className="space-y-2">
              <h3 className="font-semibold text-slate-900">{assigned ? "Vereine" : "1. Vereine"}</h3>
              {list.map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <Input aria-label="Name des Vereins" className="max-w-sm" value={c.name} disabled={!!busy} onChange={(e) => rename(c, e.target.value)} />
                  {assigned && <span className="shrink-0 text-xs text-slate-600">{users.filter((u) => u.clubId === c.id).length} Trainer</span>}
                </div>
              ))}
              <div className="flex max-w-sm items-center gap-2">
                <Input aria-label="Neuer Verein" placeholder="Weiterer Verein" value={newName} disabled={!!busy} onChange={(e) => setNewName(e.target.value)} />
                <Button variant="outline" onClick={addClub} disabled={!!busy || !clubIdFromName(newName)}><Plus size={16} /> Hinzufügen</Button>
              </div>
              {assigned && drafts.length > 0 && (
                <Button onClick={() => run("Namen werden gespeichert …", async () => { await saveClubs(); setDrafts([]); })} disabled={!!busy || list.some((c) => !c.name.trim())}>Namen speichern</Button>
              )}
            </section>

            {!data ? (
              <Button variant={assigned ? "outline" : "default"} onClick={load} disabled={!!busy}>
                {assigned ? "Prüfen, ob etwas ohne Verein ist" : "Weiter: Trainer und Mannschaften zuordnen"}
              </Button>
            ) : open > 0 ? (
              <>
                {trainers.some((u) => !u.clubId) && (
                  <section>
                    <h3 className="font-semibold text-slate-900">{assigned ? "Trainer ohne Verein" : "2. Trainer"}</h3>
                    <div className="divide-y divide-slate-100">
                      {trainers.filter((u) => !u.clubId).map((u) => (
                        <div key={u.uid} className={row}>
                          <span>{u.displayName || u.email}{u.team ? <span className="text-slate-500"> · {u.team}</span> : null}</span>
                          {clubSelect(`Verein von ${u.displayName || u.email}`, usersChoice[u.uid], (clubId) => setUserClubs((x) => ({ ...x, [u.uid]: clubId })))}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {data.teams.some((t) => !t.clubId) && (
                  <section>
                    <h3 className="font-semibold text-slate-900">{assigned ? "Mannschaften ohne Verein" : "3. Mannschaften"}</h3>
                    <p className="text-slate-600">Einheiten und Wochenpläne gehen mit ihrer Mannschaft mit, Übungen mit ihrem Trainer. Bitte prüfe die Vorschläge.</p>
                    <div className="divide-y divide-slate-100">
                      {data.teams.filter((t) => !t.clubId).map((t) => (
                        <div key={t.id} className={row}>
                          <span>{t.name}</span>
                          {clubSelect(`Verein der Mannschaft ${t.name}`, teamsChoice[t.id], (clubId) => setTeamClubs((x) => ({ ...x, [t.id]: clubId })))}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                <section className="space-y-2">
                  <p>
                    Zugeordnet werden {plan!.users.length} Trainer, {plan!.teams.length} Mannschaften, {plan!.exercises.length} Übungen, {plan!.sessions.length} Einheiten, {plan!.periodization_plans.length} Wochenpläne und {plan!.matchday_plans.length} Spieltagspläne.
                    {" "}Davon nicht zu {list.find((c) => c.id === HOME_CLUB_ID)?.name}: {Object.values(plan!).flat().filter((c) => c.clubId !== HOME_CLUB_ID).length}.
                  </p>
                  <p className="text-slate-600">Es wird nur der Verein eingetragen, sonst ändert sich nichts. Vorher müssen die neuen Regeln in Firebase stehen.</p>
                  <Button onClick={assign} disabled={!!busy || list.some((c) => !c.name.trim())}>Vereine zuordnen</Button>
                </section>
              </>
            ) : (
              <p>Alles hat einen Verein.</p>
            )}

            {assigned && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <p>Etwas stimmt nicht? Dann nimm die Zuordnung zurück. Die Daten selbst bleiben, wie sie sind.</p>
                <HoldToDeleteButton variant="outline" onHoldComplete={undo} disabled={!!busy}><Undo2 size={16} /> Zuordnung zurücknehmen</HoldToDeleteButton>
              </div>
            )}
          </>
        )}
        {busy && <p role="status" className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {busy}</p>}
        {message && <p role="status" className={message.ok ? "font-medium text-emerald-800" : "font-medium text-rose-700"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
