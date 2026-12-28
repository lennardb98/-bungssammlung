import React, { useState } from "react";
import { Loader2, Trash2, Undo2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { deleteUserProfile, loadAccountData, transferAccount, undoTransfer } from "@/lib/db";
import type { UserProfile } from "@/types";
import { SHARE_LABELS } from "../lib/clubs";
import { describeTransfer, oldAccountsOf, planTransfer, planUndo, type AccountData, type TransferEntry } from "../lib/oldAccount";
import { isPreviewSite } from "../lib/pictureCleanup";
import { useAuth } from "./AuthProvider";

const day = (time?: number) => (time ? new Date(time).toLocaleDateString("de-DE") : "unbekannt");
/** Seitdem speichern Spielzeit-Tracker und Changing Teams je Konto. Das kann nur das Konto selbst lesen. */
const PRIVATE_DATA_SINCE = new Date(2026, 11, 18).getTime();

/** Nur für Superuser mit zwei Profilen zur selben E-Mail: alles vom alten Konto übernehmen, danach löschen. */
export function OldAccountCard({ users }: { users: UserProfile[] }) {
  const { user, profile } = useAuth();
  const [data, setData] = useState<AccountData | null>(null);
  const [followProfile, setFollowProfile] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const old = oldAccountsOf(users, user)[0];
  if (!user || !profile || (!old && !message)) return null;

  const me = { uid: user.uid, shareExercises: profile.shareExercises };
  const level = profile.shareExercises || "none";
  const logIn = (d: AccountData): TransferEntry[] => d.users.find((u) => u.id === old?.uid)?.transferLog || [];
  const open = data && old ? planTransfer(data, old.uid, me, followProfile) : [];
  const log = data ? logIn(data) : [];
  const names = (name: "exercises" | "sessions" | "periodization_plans" | "matchday_plans", label: (row: any) => string) =>
    data ? open.filter((e) => e.name === name).map((e) => label(data[name].find((r) => r.id === e.id))) : [];
  const details: [string, string[]][] = [
    ["Übungen", names("exercises", (r) => r.name || "Ohne Namen")],
    ["Einheiten", names("sessions", (r) => [r.date, r.team, r.title].filter(Boolean).join(" · "))],
    ["Wochenpläne", names("periodization_plans", (r) => [r.team, r.title].filter(Boolean).join(" · "))],
    ["Spieltagspläne", names("matchday_plans", (r) => [r.matchDate, r.team, r.opponent].filter(Boolean).join(" · "))],
  ];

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

  const load = () => run("Daten werden geprüft …", async () => setData(await loadAccountData()));

  const transfer = () => run("Alles wird übertragen …", async () => {
    // Frisch laden, falls inzwischen jemand etwas geändert hat
    const fresh = await loadAccountData();
    const entries = planTransfer(fresh, old.uid, me, followProfile);
    await transferAccount(old.uid, entries, logIn(fresh));
    setData(await loadAccountData());
    setMessage({ ok: true, text: `Fertig. Zu deinem aktuellen Konto gehören jetzt auch: ${describeTransfer(entries).join(", ")}.` });
  });

  const undo = () => run("Übertragung wird zurückgenommen …", async () => {
    const fresh = await loadAccountData();
    await undoTransfer(old.uid, planUndo(fresh, logIn(fresh), old.uid, user.uid));
    setData(await loadAccountData());
    setMessage({ ok: true, text: "Die Übertragung ist zurückgenommen." });
  });

  const remove = () => run("Altes Konto wird gelöscht …", async () => {
    const fresh = await loadAccountData();
    if (planTransfer(fresh, old.uid, me, false).length > 0) {
      setData(fresh);
      setMessage({ ok: false, text: "Am alten Konto hängt wieder etwas. Bitte zuerst übernehmen, gelöscht wurde nichts." });
      return;
    }
    await deleteUserProfile(old.uid);
    setData(null);
    setMessage({ ok: true, text: "Das alte Konto ist gelöscht. Alles Übernommene gehört zu deinem aktuellen Konto." });
  });

  const account = (label: string, u: UserProfile) => (
    <li className="rounded-lg border border-slate-200 px-3 py-2">
      <span className="font-semibold text-slate-900">{label}: {u.displayName || u.email}</span>
      <span className="block text-slate-600">Angelegt am {day(u.createdAt)}, zuletzt angemeldet: {day(u.lastLogin)}</span>
      <span className="block break-all text-xs text-slate-500">Kennung: {u.uid}</span>
    </li>
  );

  return (
    <Card className="border-slate-200/80">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><UserCheck className="h-5 w-5 text-emerald-700" /> Altes Konto übernehmen</CardTitle>
        {old && <p className="text-sm text-slate-600">Zu deiner E-Mail-Adresse gibt es zwei Konten. Hier überträgst du alles auf dein aktuelles Konto und löschst danach das alte.</p>}
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-slate-700">
        {old && (
          <>
            <ul className="grid gap-2 sm:grid-cols-2">
              {account("Aktuelles Konto", { ...profile, uid: user.uid })}
              {account("Altes Konto", old)}
            </ul>

            {(old.createdAt || 0) > (profile.createdAt || 0) && (
              <p role="alert" className="font-medium text-rose-700">Achtung: Das andere Konto wurde später angelegt. Bist du gerade mit dem richtigen Konto angemeldet? Übernimm und lösche hier nur, wenn du künftig das Konto „Aktuelles Konto“ nutzen willst.</p>
            )}

            {!data && <Button onClick={load} disabled={!!busy}>Prüfen, was am alten Konto hängt</Button>}

            {open.length > 0 && (
              <section className="space-y-3">
                <h3 className="font-semibold text-slate-900">1. Übernehmen</h3>
                <ul className="list-disc space-y-0.5 pl-5">{describeTransfer(open).map((line) => <li key={line}>{line}</li>)}</ul>
                <details>
                  <summary className="cursor-pointer font-medium text-slate-900">Im Einzelnen ansehen</summary>
                  <div className="mt-2 max-h-72 space-y-3 overflow-y-auto">
                    {details.filter(([, rows]) => rows.length > 0).map(([title, rows]) => (
                      <div key={title}>
                        <p className="font-medium">{title}</p>
                        <ul className="list-disc pl-5">{rows.sort((a, b) => a.localeCompare(b, "de")).map((name, i) => <li key={i}>{name}</li>)}</ul>
                      </div>
                    ))}
                  </div>
                </details>
                <p>Verein und Inhalt bleiben, wie sie sind. Wer für dein altes Konto freigegeben war, ist es danach für dein aktuelles.{level !== "none" && " Übungen werden weiter wie bisher geteilt, außer du setzt hier den Haken:"}</p>
                {level !== "none" && (
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-700" checked={followProfile} disabled={!!busy} onChange={(e) => setFollowProfile(e.target.checked)} />
                    <span>Übungen ab jetzt so teilen wie in deinem Profil eingestellt: {SHARE_LABELS[level]}</span>
                  </label>
                )}
                {isPreviewSite()
                  ? <p className="font-medium">Auf der Testseite siehst du nur die Vorschau. Übernehmen und Löschen geht auf der Live-Seite.</p>
                  : <Button onClick={transfer} disabled={!!busy}>Alles übernehmen</Button>}
              </section>
            )}

            {data && log.length > 0 && !isPreviewSite() && (
              <section className="space-y-2">
                <p>Übernommen: {describeTransfer(log).join(", ")}. Etwas stimmt nicht?</p>
                <HoldToDeleteButton variant="outline" onHoldComplete={undo} disabled={!!busy}><Undo2 size={16} /> Übertragung zurücknehmen</HoldToDeleteButton>
              </section>
            )}

            {data && open.length === 0 && (
              <section className="space-y-2 border-t border-slate-100 pt-4">
                <h3 className="font-semibold text-slate-900">2. Altes Konto löschen</h3>
                <p>Am alten Konto hängt nichts mehr. Schau zuerst in der App nach, ob alles da ist. Nach dem Löschen lässt sich die Übertragung nicht mehr zurücknehmen und das alte Konto nicht wiederherstellen. Deine aktuelle Anmeldung bleibt unberührt.</p>
                {(old.lastLogin || 0) >= PRIVATE_DATA_SINCE && (
                  <p className="font-medium text-rose-700">Mit dem alten Konto warst du nach dem 18.12.2026 noch angemeldet. Dort gespeicherte Spiele aus Spielzeit-Tracker und Changing Teams lassen sich hier nicht übertragen.</p>
                )}
                {!isPreviewSite() && <HoldToDeleteButton variant="destructive" onHoldComplete={remove} disabled={!!busy}><Trash2 size={16} /> Altes Konto löschen</HoldToDeleteButton>}
              </section>
            )}
          </>
        )}
        {busy && <p role="status" className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {busy}</p>}
        {message && <p role="status" className={message.ok ? "font-medium text-emerald-800" : "font-medium text-rose-700"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
