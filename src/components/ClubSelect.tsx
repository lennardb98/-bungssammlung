import React from "react";
import { Input } from "@/components/ui/input";
import type { Club } from "@/types";
import { clubIdFromName } from "../lib/clubs";

export const NEW_CLUB = "__neu";

/** Verein aus dem eingetippten Namen. Gibt es ihn schon, kommt eine Meldung. */
export function newClubFrom(name: string, clubs: Club[]): { club?: Club; error?: string } {
  const id = clubIdFromName(name);
  if (!id) return {};
  if (clubs.some((c) => c.id === id || clubIdFromName(c.name) === id)) return { error: "Diesen Verein gibt es schon." };
  return { club: { id, name: name.trim() } };
}

interface ClubSelectProps {
  label: string;
  clubs: Club[];
  value: string;
  onChange: (value: string) => void;
  name: string;
  onName: (name: string) => void;
  disabled?: boolean;
}

/** Vorhandenen Verein wählen oder einen neuen eintippen */
export function ClubSelect({ label, clubs, value, onChange, name, onName, disabled }: ClubSelectProps) {
  return (
    <div className="space-y-2">
      <select aria-label={label} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {!value && <option value="">Verein wählen</option>}
        {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        <option value={NEW_CLUB}>Neuer Verein …</option>
      </select>
      {value === NEW_CLUB && <Input aria-label="Name des neuen Vereins" placeholder="Name des neuen Vereins" value={name} disabled={disabled} onChange={(e) => onName(e.target.value)} />}
    </div>
  );
}
