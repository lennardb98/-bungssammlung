import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { saveTeam } from "@/lib/db";

/** Erste Mannschaft anlegen, für Kunden mit eigenem Verein */
export function FirstTeamForm() {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setFailed(false);
    try {
      await saveTeam({ name });
    } catch (error) {
      console.error("Mannschaft nicht angelegt:", error);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="mx-auto w-full max-w-sm space-y-3 text-left">
      <label htmlFor="first-team" className="block text-sm font-semibold text-slate-900">Name der Mannschaft</label>
      <div className="flex gap-2">
        <input id="first-team" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. U13" maxLength={60}
          className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900" />
        <Button type="submit" disabled={saving || !name.trim()} className="h-11 bg-emerald-700 px-5 text-white hover:bg-emerald-800">{saving ? "Speichert …" : "Anlegen"}</Button>
      </div>
      {failed && <p role="alert" className="text-sm font-medium text-rose-700">Die Mannschaft konnte nicht angelegt werden. Bitte versuche es noch einmal.</p>}
    </form>
  );
}
