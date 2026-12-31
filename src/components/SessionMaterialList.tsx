import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { materialText, materialTitle, type SessionMaterial } from "../lib/sessionMaterial";

interface Props {
  material: SessionMaterial;
}

/** Hinweis auf Übungen, deren Material sich nicht auszählen lässt. Ohne ihn sähe die Liste vollständig aus. */
const uncounted = (material: SessionMaterial) => {
  const titles = material.exercises.filter((row) => row.incomplete).map(materialTitle);
  return titles.length ? `Nicht auszählbar: ${titles.join(", ")}` : "";
};

const hasMaterial = (material: SessionMaterial) => Object.keys(material.needed).length > 0;

/** Material der Einheit in einer Zeile. Ein Tipp zeigt, welche Übung was braucht. */
export function SessionMaterialList({ material }: Props) {
  const [open, setOpen] = useState(false);
  if (!hasMaterial(material)) return null;
  const allAtOnce = materialText(material.allAtOnce);
  const needed = materialText(material.needed);
  const missing = uncounted(material);

  return (
    <section aria-label="Material" className="rounded-xl border border-slate-200/80 bg-white shadow-2xs print:hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-12 w-full items-start gap-3 rounded-xl px-4 py-3 text-left cursor-pointer focus-visible:outline-3 focus-visible:outline-slate-900"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-slate-900"><span className="font-bold">Material:</span> <span className="font-semibold tabular-nums">{needed}</span></span>
          {missing && <span className="mt-0.5 block text-xs text-amber-800">{missing}</span>}
        </span>
        <ChevronDown aria-hidden="true" className={`mt-0.5 size-4 shrink-0 text-slate-600 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t border-slate-100 px-4 py-3">
          <ul className="divide-y divide-slate-100">
            {material.exercises.map((row) => (
              <li key={`${row.number}-${row.group || 0}`} className="py-2 first:pt-0 sm:flex sm:gap-4">
                <span className="block text-sm font-semibold text-slate-900 sm:w-2/5 sm:shrink-0">{materialTitle(row)}</span>
                <span className="block text-sm text-slate-700 tabular-nums">
                  {[materialText(row.count, row.coneColors), row.incomplete && "keine auswertbare Zeichnung"].filter(Boolean).join(", ") || "kein Material eingezeichnet"}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            Gezählt aus den Zeichnungen. Oben steht der höchste Bedarf einer Übung, weil Material weiterverwendet wird. Gruppen, die gleichzeitig trainieren, sind zusammengezählt.
            {allAtOnce !== needed && ` Baust du alles vorher auf, brauchst du ${allAtOnce}.`}
          </p>
        </div>
      )}
    </section>
  );
}

/** Dieselbe Liste als Zeile auf dem Ausdruck */
export function SessionMaterialPrint({ material }: Props) {
  if (!hasMaterial(material)) return null;
  const missing = uncounted(material);
  return (
    <p className="hidden print:block print:break-after-avoid text-xs text-slate-900">
      <strong>Material:</strong> {materialText(material.needed)}
      {missing && `. ${missing}`}
    </p>
  );
}
