import React from "react";
import { Minus, Plus, X } from "lucide-react";

const MAX = 40;
const FIRST = 12;

interface PlayerCountFilterProps {
  value: number | null;
  onChange: (value: number | null) => void;
  className?: string;
}

/** „Wie viele Spieler hast du?“ Leer heißt: egal. */
export function PlayerCountFilter({ value, onChange, className = "" }: PlayerCountFilterProps) {
  const step = (by: number) => onChange(value === null ? FIRST : Math.min(MAX, Math.max(1, value + by)));
  const button = "flex h-full w-11 sm:w-7 shrink-0 items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-40 disabled:cursor-default";
  return (
    <div role="group" aria-label="Spieleranzahl" className={`flex h-10 sm:h-[34px] w-full items-center overflow-hidden rounded-lg border bg-white ${value === null ? "border-slate-200" : "border-emerald-600"} ${className}`}>
      <button type="button" className={`${button} border-r border-slate-200`} onClick={() => step(-1)} disabled={value === 1} aria-label="Ein Spieler weniger">
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        maxLength={2}
        value={value ?? ""}
        placeholder="Alle"
        aria-label="Wie viele Spieler hast du?"
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          onChange(n > 0 ? Math.min(MAX, n) : null);
        }}
        className="h-full min-w-0 flex-1 bg-transparent text-center text-sm font-semibold tabular-nums text-slate-900 outline-none placeholder:font-medium placeholder:text-slate-600 focus-visible:bg-slate-50"
      />
      {value !== null && (
        <button type="button" className={`${button} !w-8 sm:!w-5 text-slate-500`} onClick={() => onChange(null)} aria-label="Spieleranzahl zurücksetzen">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
      <button type="button" className={`${button} border-l border-slate-200`} onClick={() => step(1)} disabled={value === MAX} aria-label="Ein Spieler mehr">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
