import React, { useState } from "react";
import { Loader2, Undo2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { changeExerciseOwners, loadClubData } from "@/lib/db";
import type { UserProfile } from "@/types";
import { SHARE_LABELS, type StoredData } from "../lib/clubs";
import { movedExercises, oldAccountsOf, otherDataOf, planMove, planUndo } from "../lib/ownExercises";
import { isPreviewSite } from "../lib/pictureCleanup";
import { useAuth } from "./AuthProvider";

const day = (time?: number) => (time ? new Date(time).toLocaleDateString("de-DE") : "unbekannt");
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Nur für Superuser mit zwei Profilen zur selben E-Mail: Übungen des alten Kontos übernehmen. */
export function OldAccountCard({ users }: { users: UserProfile[] }) {
  const { user, profile } = useAuth();
  const [data, setData] = useState<StoredData | null>(null);
  const [followProfile, setFollowProfile] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const oldAccounts = oldAccountsOf(users, user);
  if (!user || !profile || oldAccounts.length === 0) return null;

  const from = oldAccounts.map((u) => u.uid);
  const me = { uid: user.uid, shareExercises: profile.shareExercises };
  const level = profile.shareExercises || "none";
  const plan = data ? planMove(data.exercises, from, me, followProfile) : [];
  const other = data && otherDataOf(data, from, user.uid);
  const moved = data ? movedExercises(data.exercises, user.uid).length : 0;
  const names = data ? data.exercises.filter((e) => plan.some((c) => c.id === e.id)).map((e) => String(e.name || "Ohne Namen")).sort((a, b) => a.localeCompare(b, "de")) : [];
  const rest = other ? [
    other.sessions && count(other.sessions, "Einheit", "Einheiten"),
    other.plans && count(other.plans, "Wochenplan", "Wochenpläne"),
    other.matchdays && count(other.matchdays, "Spieltagsplan", "Spieltagspläne"),
    other.teams.length && `Kader-Freigabe für ${other.teams.join(", ")}`,
  ].filter(Boolean) : [];

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setMessage({ ok: false, text: "Das hat nicht geklappt. Bitte versuche es noch einmal." });
    } finally {
      setBusy("");
    }
  };

  const load = () => run("Übungen werden geprüft …", async () => setData(await loadClubData()));

  const move = () => run("Übungen werden übertragen …", async () => {
    // Frisch laden, falls inzwischen jemand etwas geändert hat
    const changes = planMove((await loadClubData()).exercises, from, me, followProfile);
    await changeExerciseOwners(changes);
    setData(await loadClubData());
    setMessage({ ok: true, text: `Fertig, ${count(changes.length, "Übung gehört", "Übungen gehören")} jetzt zu deinem aktuellen Konto.` });
  });

  const undo = () => run("Übertragung wird zurückgenommen …", async () => {
    const changes = planUndo((await loadClubData()).exercises, me);
    await changeExerciseOwners(changes);
    setData(await loadClubData());
    setMessage({ ok: true, text: `Die Übertragung ist bei ${count(changes.length, "Übung", "Übungen")} zurückgenommen.` });
  });

  const account = (label: string, u: UserProfile) => (
    <li key={u.uid} className="rounded-lg border border-slate-200 px-3 py-2">
      <span className="font-semibold text-slate-900">{label}: {u.displayName || u.email}</span>
      <span className="block text-slate-600">Angelegt am {day(u.createdAt)}, zuletzt angemeldet: {day(u.lastLogin)}</span>
    </li>
  );

  return (
    <Card className="border-slate-200/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><UserCheck className="h-5 w-5 text-emerald-700" /> Übungen vom alten Konto übernehmen</CardTitle>
        <p className="text-sm text-slate-600">Zu deiner E-Mail-Adresse gibt es mehrere Konten. Hier übernimmst du die Übungen des alten Kontos.</p>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-slate-700">
        <ul className="grid gap-2 sm:grid-cols-2">
          {account("Aktuelles Konto", { ...profile, uid: user.uid })}
          {oldAccounts.map((u) => account("Altes Konto", u))}
        </ul>

        {!data && <Button onClick={load} disabled={!!busy}>Prüfen, was am alten Konto hängt</Button>}

        {data && plan.length > 0 && (
          <section className="space-y-3">
            <details>
              <summary className="cursor-pointer font-semibold text-slate-900">{count(plan.length, "Übung gehört", "Übungen gehören")} noch zum alten Konto</summary>
              <ul className="mt-2 max-h-60 list-disc space-y-0.5 overflow-y-auto pl-5">{names.map((name, i) => <li key={i}>{name}</li>)}</ul>
            </details>
            <p>Verein und Inhalt der Übungen bleiben, wie sie sind.{level === "none" || followProfile ? "" : " Geteilt werden sie weiter wie bisher, außer du setzt hier den Haken:"}</p>
            {level !== "none" && (
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-700" checked={followProfile} disabled={!!busy} onChange={(e) => setFollowProfile(e.target.checked)} />
                <span>Ab jetzt auch so teilen wie in deinem Profil eingestellt: {SHARE_LABELS[level]}</span>
              </label>
            )}
            {isPreviewSite()
              ? <p className="font-medium">Auf der Testseite siehst du nur die Vorschau. Übertragen geht auf der Live-Seite.</p>
              : <Button onClick={move} disabled={!!busy}>{count(plan.length, "Übung", "Übungen")} übernehmen</Button>}
          </section>
        )}
        {data && plan.length === 0 && <p>Am alten Konto hängen keine Übungen mehr.</p>}

        {other && other.viewers.length > 0 && (
          <p>Diese Trainer sehen die Übungen bisher über eine Freigabe für dein altes Konto: {other.viewers.join(", ")}. Gib ihnen oben in der Nutzerliste auch dein aktuelles Konto frei, sonst sehen sie die übernommenen Übungen nicht mehr.</p>
        )}
        {rest.length > 0 && <p className="text-slate-600">Außerdem hängt am alten Konto, bleibt aber unverändert: {rest.join(", ")}.</p>}

        {moved > 0 && !isPreviewSite() && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <p>{count(moved, "Übung wurde", "Übungen wurden")} übernommen. Etwas stimmt nicht?</p>
            <HoldToDeleteButton variant="outline" onHoldComplete={undo} disabled={!!busy}><Undo2 size={16} /> Übertragung zurücknehmen</HoldToDeleteButton>
          </div>
        )}
        {busy && <p role="status" className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {busy}</p>}
        {message && <p role="status" className={message.ok ? "font-medium text-emerald-800" : "font-medium text-rose-700"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
