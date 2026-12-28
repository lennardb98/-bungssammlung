import React, { useRef, useState } from "react";
import { Download, FileCheck, Loader2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";
import { changeExercisePictures, getRawExercisesFromServer, getSessionsAndPlansFromServer } from "@/lib/db";
import {
  createBackup, isPreviewSite, parseBackup, restorePictures, samePictures, sizeInMb, stripPictures,
  type Backup, type StoredExercise,
} from "../lib/pictureCleanup";

const mb = (value: number) => `${value.toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;

/** Mehrere Übungen gleichzeitig ändern, damit es nicht minutenlang dauert. */
async function changeAll(ids: string[], change: (id: string) => Promise<boolean>, onProgress: (done: number) => void) {
  let next = 0, done = 0, changed = 0, failed = 0;
  const worker = async () => {
    while (next < ids.length) {
      const id = ids[next++];
      try {
        if (await change(id)) changed++;
      } catch (error) {
        failed++;
        console.error("Übung konnte nicht geändert werden:", id, error);
      }
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  return { changed, failed };
}

/** Nur für Superuser: alte fertige Übungsbilder sichern und aus der Datenbank entfernen. */
export function PictureCleanupCard() {
  const [exercises, setExercises] = useState<StoredExercise[] | null>(null);
  const [sizes, setSizes] = useState<{ sessions: number; plans: number } | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const open = exercises?.filter((e) => stripPictures(e)) ?? [];
  const after = exercises ? sizeInMb(exercises.map((e) => ({ ...e, ...stripPictures(e) }))) : 0;
  // Nur entfernen, was unverändert in der geprüften Datei steht
  const saved = new Map<string, StoredExercise>(backup?.exercises.map((e) => [e.id, e]) ?? []);
  const secured = open.filter((e) => saved.has(e.id) && samePictures(saved.get(e.id)!, e));

  const run = async (label: string, action: () => Promise<void>) => {
    setBusy(label);
    setMessage(null);
    try {
      await action();
    } catch (error) {
      console.error(error);
      setMessage({ ok: false, text: error instanceof Error && !error.message.startsWith("{") ? error.message : "Das hat nicht geklappt. Bitte versuche es noch einmal." });
    } finally {
      setBusy("");
    }
  };

  const check = () => run("Übungen werden geprüft …", async () => {
    const [ex, other] = await Promise.all([getRawExercisesFromServer(), getSessionsAndPlansFromServer().catch(() => null)]);
    setExercises(ex);
    setSizes(other && { sessions: sizeInMb(other.sessions), plans: sizeInMb(other.plans) });
  });

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(createBackup(exercises!))], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `coachcanvas-uebungen-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const readFile = (file: File | undefined) => file && run("Sicherung wird geprüft …", async () => {
    setBackup(null);
    const read = parseBackup(await file.text());
    setBackup(read);
    setMessage({ ok: true, text: `Die Sicherung ist lesbar und enthält ${read.exercises.length} Übungen.` });
  });

  const remove = () => run("Alte Bilder werden entfernt …", async () => {
    const result = await changeAll(
      secured.map((e) => e.id),
      (id) => changeExercisePictures(id, (current) => (samePictures(current, saved.get(id)!) ? stripPictures(current) : null)),
      (done) => setBusy(`Alte Bilder werden entfernt … ${done} von ${secured.length}`),
    );
    setExercises(await getRawExercisesFromServer());
    setMessage({
      ok: result.failed === 0,
      text: `Bei ${result.changed} Übungen sind die alten Bilder entfernt.${result.failed ? ` ${result.failed} haben nicht geklappt, du kannst es noch einmal versuchen.` : ""} Hebe die Sicherung gut auf.`,
    });
  });

  const restore = () => run("Bilder werden wiederhergestellt …", async () => {
    const ids = backup!.exercises.map((e) => e.id);
    const result = await changeAll(
      ids,
      (id) => changeExercisePictures(id, (current) => restorePictures(current, saved.get(id)!)),
      (done) => setBusy(`Bilder werden wiederhergestellt … ${done} von ${ids.length}`),
    );
    setExercises(await getRawExercisesFromServer());
    setMessage({ ok: result.failed === 0, text: `Bei ${result.changed} Übungen sind die alten Bilder wieder da.${result.failed ? ` ${result.failed} haben nicht geklappt.` : ""}` });
  });

  return (
    <Card className="border-slate-200/80">
      <CardHeader>
        <CardTitle className="text-base">Übungen schneller laden</CardTitle>
        <p className="text-sm text-slate-600">
          Die App zeichnet Übungsbilder inzwischen selbst. Die alten fertigen Bilder werden nur noch mitgeladen und können weg. Hochgeladene Bilder bleiben.
        </p>
      </CardHeader>
      <CardContent className="space-y-4 text-sm text-slate-700">
        {isPreviewSite() ? (
          <p>Das geht nur auf der Live-Seite, wenn dort die neue Version veröffentlicht ist.</p>
        ) : !exercises ? (
          <Button onClick={check} disabled={!!busy}>Übungen prüfen</Button>
        ) : (
          <>
            <p>
              {exercises.length} Übungen, zusammen {mb(sizeInMb(exercises))}.{" "}
              {open.length > 0 ? `Bei ${open.length} gibt es alte Bilder. Ohne sie wären es ${mb(after)}.` : "Es gibt keine alten Bilder mehr."}
              {sizes && ` Zum Vergleich: Einheiten ${mb(sizes.sessions)}, Wochenpläne ${mb(sizes.plans)}.`}
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ""; }}
            />
            {open.length > 0 && (
              <ol className="space-y-4 list-decimal pl-5">
                <li>
                  <p className="mb-2">Sicherung auf dieses Gerät laden.</p>
                  <Button variant="outline" onClick={download} disabled={!!busy}><Download size={16} /> Sicherung herunterladen</Button>
                </li>
                <li>
                  <p className="mb-2">Die heruntergeladene Datei auswählen. So ist sicher, dass sie angekommen und lesbar ist.</p>
                  <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!!busy}><FileCheck size={16} /> Datei auswählen</Button>
                </li>
                <li>
                  <p className="mb-2">
                    Alte Bilder entfernen. Andere Trainer sollten die App danach einmal neu laden.
                    {backup && secured.length < open.length && ` ${open.length - secured.length} Übungen fehlen in der Sicherung oder wurden seitdem geändert und bleiben unverändert.`}
                  </p>
                  <HoldToDeleteButton variant="destructive" onHoldComplete={remove} disabled={!!busy || secured.length === 0}>
                    Alte Bilder entfernen{secured.length > 0 ? ` (${secured.length})` : ""}
                  </HoldToDeleteButton>
                </li>
              </ol>
            )}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <p className="w-full">Etwas sieht falsch aus? Wähle deine Sicherung aus und stelle die alten Bilder wieder her.</p>
              {open.length === 0 && (
                <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!!busy}><FileCheck size={16} /> Datei auswählen</Button>
              )}
              <Button variant="outline" onClick={restore} disabled={!!busy || !backup}><Undo2 size={16} /> Wiederherstellen</Button>
            </div>
          </>
        )}
        {busy && <p role="status" className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> {busy}</p>}
        {message && <p role="status" className={message.ok ? "font-medium text-emerald-800" : "font-medium text-rose-700"}>{message.text}</p>}
      </CardContent>
    </Card>
  );
}
