import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { joinPlayers, keepersText, readPlayers } from "../lib/playerCount";

interface PlayersInputProps {
  /** Gespeicherter Text, z. B. „12 + 2 TW“ */
  value: string;
  onChange: (value: string) => void;
}

const split = (value: string) => {
  const { field, keepers } = readPlayers({ players: value });
  return { field, keepers: keepers ? keepersText(keepers) : "" };
};

/** Zwei Felder für die Spielerzahl. Bleibt „Torhüter“ leer, gilt die erste Zahl als Gesamtzahl. */
export function PlayersInput({ value, onChange }: PlayersInputProps) {
  const [parts, setParts] = useState(() => split(value));
  const sent = useRef(value);

  // Von außen geändert (andere Übung geladen, Formular geleert): neu aufteilen. Beim Tippen bleibt die Eingabe unverändert.
  useEffect(() => {
    if (value === sent.current) return;
    sent.current = value;
    setParts(split(value));
  }, [value]);

  const change = (next: { field: string; keepers: string }) => {
    setParts(next);
    sent.current = joinPlayers(next.field, next.keepers);
    onChange(sent.current);
  };

  const read = readPlayers({ players: value });
  const hint = parts.keepers || !parts.field.trim() ? "" :
    read.keepers ? `Gilt als ${read.field} Feldspieler und ${keepersText(read.keepers)} TW.` : "Ohne Angabe bei Torhüter gilt die Zahl für alle zusammen.";

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-[3fr_2fr] gap-2">
        <label className="space-y-1">
          <span className="block text-xs text-slate-600">Feldspieler</span>
          <Input value={parts.field} onChange={(e) => change({ ...parts, field: e.target.value })} placeholder="z.B. 12 oder 8-12" className="h-9 text-xs sm:text-sm" />
        </label>
        <label className="space-y-1">
          <span className="block text-xs text-slate-600">Torhüter</span>
          <Input value={parts.keepers} inputMode="numeric" maxLength={3} onChange={(e) => change({ ...parts, keepers: e.target.value.replace(/[^\d-]/g, "") })} placeholder="z.B. 2" className="h-9 text-xs sm:text-sm" />
        </label>
      </div>
      {hint && <p className="text-xs text-slate-600">{hint}</p>}
    </div>
  );
}
