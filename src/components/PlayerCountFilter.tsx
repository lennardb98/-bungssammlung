import React from "react";
import { Minus, Plus, X } from "lucide-react";
import type { PlayerSearch } from "../lib/playerCount";

interface StepperProps {
  caption: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  /** Erster Wert beim Tippen auf Minus und Plus */
  first: [minus: number, plus: number];
  placeholder: string;
  unit: [one: string, less: string, more: string];
}

function Stepper({ caption, label, value, onChange, min, max, first, placeholder, unit }: StepperProps) {
  const step = (by: number) => onChange(value === null ? first[by < 0 ? 0 : 1] : Math.min(max, Math.max(min, value + by)));
  const button = "flex h-full w-11 sm:w-7 shrink-0 items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-default";
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <span className="ml-0.5 flex h-5 items-center whitespace-nowrap text-xs font-semibold text-slate-600">{caption}</span>
      <div role="group" aria-label={caption} className={`flex h-10 sm:h-[34px] w-full items-center overflow-hidden rounded-lg border bg-white ${value === null ? "border-slate-200" : "border-emerald-600"}`}>
        <button type="button" className={`${button} border-r border-slate-200`} onClick={() => step(-1)} disabled={value === min} aria-label={`${unit[0]} ${unit[1]}`}>
          <Minus className="h-4 w-4" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          maxLength={String(max).length}
          value={value ?? ""}
          placeholder={placeholder}
          aria-label={label}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "");
            onChange(digits === "" || Number(digits) < min ? null : Math.min(max, Number(digits)));
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-center text-sm font-semibold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-600 focus-visible:bg-slate-50"
        />
        {value !== null && (
          <button type="button" className={`${button} !w-8 sm:!w-5 text-slate-500`} onClick={() => onChange(null)} aria-label={`${caption} zurücksetzen`}>
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button type="button" className={`${button} border-l border-slate-200`} onClick={() => step(1)} disabled={value === max} aria-label={`${unit[0]} ${unit[2]}`}>
          <Plus className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

interface PlayerCountFilterProps {
  value: PlayerSearch;
  onChange: (value: PlayerSearch) => void;
  className?: string;
}

/** „Wie viele Spieler hast du?“ Leer heißt: egal. Ohne Torhüter-Angabe ist die erste Zahl die Gesamtzahl. */
export function PlayerCountFilter({ value, onChange, className = "" }: PlayerCountFilterProps) {
  const split = value.keepers !== null;
  return (
    <div className={`flex gap-2 ${className}`}>
      <Stepper
        caption={split ? "Feldspieler" : "Spieler gesamt"}
        label={split ? "Wie viele Feldspieler hast du?" : "Wie viele Spieler hast du?"}
        value={value.players}
        onChange={(players) => onChange({ ...value, players })}
        min={1} max={40} first={[12, 12]} placeholder="Alle" unit={["Ein Spieler", "weniger", "mehr"]}
      />
      <Stepper
        caption="Torhüter"
        label="Wie viele Torhüter hast du?"
        value={value.keepers}
        onChange={(keepers) => onChange({ ...value, keepers })}
        min={0} max={9} first={[0, 1]} placeholder="Egal" unit={["Ein Torhüter", "weniger", "mehr"]}
      />
    </div>
  );
}

/** Hinweis an einer Übung, für die Torhüter fehlen */
export function NeedsKeepers({ count }: { count: number | undefined }) {
  if (!count) return null;
  return <span className="whitespace-nowrap rounded-lg border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-2xs font-semibold text-amber-800">braucht {count} TW</span>;
}
