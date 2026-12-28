import React, { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { savePlan } from "@/lib/db";
import type { UserProfile } from "@/types";
import { PACKAGE_LABELS, PLAN_LABELS, planEndFromDate, planEndToDate, planStatus, soloSetup, type PlanStatus } from "../lib/plans";

const field = "h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900";
const STATUS: Record<PlanStatus, [label: string, className: string]> = {
  none: ["Aktiv", "text-emerald-800 bg-emerald-50 border-emerald-200"],
  active: ["Aktiv", "text-emerald-800 bg-emerald-50 border-emerald-200"],
  ending: ["Endet bald", "text-amber-800 bg-amber-50 border-amber-200"],
  expired: ["Abgelaufen", "text-rose-800 bg-rose-50 border-rose-200"],
};
const REQUESTS = { basis: "Basis-Übungen", komplett: "Komplett-Abo", plus: "Plus-Übungen", verlaengern: "Verlängerung" };

interface PlansCardProps {
  users: UserProfile[];
  clubName: (clubId?: string) => string;
  onEdit: (user: UserProfile) => void;
  onMove: (user: UserProfile) => void;
}

/** Nutzer mit Abo, Übungspaket und Laufzeit. Jede Änderung wird sofort gespeichert. */
export function PlansCard({ users, clubName, onEdit, onMove }: PlansCardProps) {
  const [failed, setFailed] = useState("");
  const save = async (u: UserProfile, plan: Parameters<typeof savePlan>[1]) => {
    setFailed("");
    try {
      // Mit jeder Änderung am Abo ist auch der Wunsch des Kunden erledigt
      await savePlan(u.uid, { ...plan, ...(u.planRequest ? { planRequest: null } : {}) });
    } catch (error) {
      console.error("Abo nicht gespeichert:", error);
      setFailed(u.uid);
    }
  };
  const setPlan = (u: UserProfile, value: string) => save(u, value
    ? { plan: value as UserProfile["plan"], exercisePackage: value === "planung" ? u.exercisePackage || "basis" : null, ...(value === "komplett" ? soloSetup(u, users) : null) }
    : { plan: null, exercisePackage: null, planEndsAt: null });

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
              {["Nutzer", "Abo", "Übungen", "Läuft bis", "Status", ""].map((h) => <th key={h} className="px-4 py-3">{h || <span className="sr-only">Aktionen</span>}</th>)}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const name = u.displayName || u.email;
              const newcomer = u.role === "neuanmeldung";
              const [label, badge] = STATUS[planStatus(u)];
              const missing = u.plan === "komplett" ? soloSetup(u, users) : null;
              return (
                <tr key={u.uid} className="border-b border-slate-100 align-top last:border-0">
                  <td className="min-w-[180px] px-4 py-3.5">
                    <p className="font-semibold text-slate-900">{name}</p>
                    <p className="text-xs text-slate-600">{u.clubId ? clubName(u.clubId) : u.verein || "Kein Verein"}</p>
                    {u.clubId && !newcomer && u.role !== "superuser" && (
                      <button type="button" aria-label={`Verein von ${name} wechseln`} onClick={() => onMove(u)} className="cursor-pointer py-1 text-xs font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950">Verein wechseln</button>
                    )}
                    {u.planRequest && <p className="mt-1 w-fit rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">Angefragt: {REQUESTS[u.planRequest]}</p>}
                    {failed === u.uid && <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">Nicht gespeichert, bitte noch einmal versuchen.</p>}
                  </td>
                  {u.role === "superuser" ? <td colSpan={4} className="px-4 py-3.5 text-slate-600">Superuser, sieht immer alles</td>
                    : newcomer ? <td colSpan={4} className="px-4 py-3.5 text-slate-600">Neu angemeldet. Vergib zuerst über den Stift Rolle und Verein.</td> : (
                    <>
                      <td className="px-4 py-3.5">
                        <select aria-label={`Abo von ${name}`} className={`${field} w-[165px]`} value={u.plan || ""} onChange={(e) => setPlan(u, e.target.value)}>
                          <option value="">Verein (kein Abo)</option>
                          <option value="planung">{PLAN_LABELS.planung}</option>
                          <option value="komplett">{PLAN_LABELS.komplett}</option>
                        </select>
                        {missing && (
                          <div className="mt-1.5 w-[165px] text-xs text-slate-700">
                            Kader oder Wochenplanung sind noch gesperrt.
                            <button type="button" aria-label={`Kader und Wochenplanung für ${name} freischalten`} onClick={() => save(u, missing)} className="block cursor-pointer py-1 font-semibold text-emerald-800 underline underline-offset-2 hover:text-emerald-950">Freischalten</button>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.plan === "planung" ? (
                          <select aria-label={`Übungspaket von ${name}`} className={`${field} w-[145px]`} value={u.exercisePackage || "basis"} onChange={(e) => save(u, { exercisePackage: e.target.value as "basis" | "plus" })}>
                            <option value="basis">{PACKAGE_LABELS.basis}</option>
                            <option value="plus">{PACKAGE_LABELS.plus}</option>
                          </select>
                        ) : <span className="inline-flex h-9 items-center text-slate-600">{u.plan ? PACKAGE_LABELS.plus : "Wie bisher"}</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        {u.plan ? (
                          <div className="space-y-1">
                            {/* Halb getippte Daten zählen nicht, leeren gilt beim Verlassen des Feldes */}
                            <input type="date" aria-label={`Abo von ${name} läuft bis`} className={field} defaultValue={planEndToDate(u.planEndsAt)}
                              onChange={(e) => { const end = planEndFromDate(e.target.value); if (end) save(u, { planEndsAt: end }); }}
                              onBlur={(e) => { if (!e.target.value && !e.target.validity.badInput && u.planEndsAt) save(u, { planEndsAt: null }); }} />
                            {!u.planEndsAt && <p className="text-xs text-slate-600">Leer: unbegrenzt</p>}
                          </div>
                        ) : <span className="inline-flex h-9 items-center text-slate-600">unbegrenzt</span>}
                      </td>
                      <td className="px-4 py-3.5"><span className="inline-flex h-9 items-center"><span className={`whitespace-nowrap rounded-lg border px-2 py-1 text-xs font-semibold ${badge}`}>{label}</span></span></td>
                    </>
                  )}
                  <td className="px-4 py-3.5">
                    {u.role !== "superuser" && (
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`${name} bearbeiten`} onClick={() => onEdit(u)}><Pencil className="h-4 w-4" /></Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
        Nach dem Ablauf bleibt alles gespeichert. Eigene Einheiten und Übungen lassen sich weiter lesen, aber nicht ändern. Von den übrigen Übungen bleiben nur die Teaser sichtbar. Einzeltrainer bekommen zuerst über „Verein wechseln“ einen eigenen Verein. „Komplett“ macht sie dort automatisch zum Vereinsadmin und schaltet Kader und Wochenplanung frei.
      </p>
    </div>
  );
}
