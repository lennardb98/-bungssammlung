import React, { useState } from "react";
import { BadgeCheck, Check, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { savePlan } from "@/lib/db";
import type { UserProfile } from "@/types";
import { PLAN_LABELS, planStatus } from "../lib/plans";
import { useAuth } from "./AuthProvider";
import { PageHeader } from "./PageHeader";

type Request = NonNullable<UserProfile["planRequest"]>;

const FEATURES: [name: string, planung: boolean, komplett: boolean][] = [
  ["Kalender und Trainingseinheiten planen", true, true],
  ["Übungssammlung", true, true],
  ["Eigene Übungen zeichnen", true, true],
  ["Wochenplanung", false, true],
  ["Kader und Anwesenheit", false, true],
  ["Spielzeit-Tracker", false, true],
  ["Turnier und Videoanalyse", false, true],
];

const REQUEST_SENT = "Deine Anfrage ist angekommen. Wir melden uns bei dir.";

/** „Mein Abo“: was enthalten ist, wie lange es läuft, und Wünsche an die Verwaltung */
export function PlanTab() {
  const { user, profile } = useAuth();
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!user || !profile?.plan) return null;

  const status = planStatus(profile);
  const hasPlus = profile.plan === "komplett" || profile.exercisePackage === "plus";
  const endsAt = profile.planEndsAt && new Date(profile.planEndsAt).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const runtime = !endsAt ? "Dein Abo läuft unbegrenzt." : status === "expired" ? `Dein Abo ist am ${endsAt} abgelaufen.` : `Dein Abo läuft bis ${endsAt}.`;

  const request = async (planRequest: Request) => {
    setSending(true);
    setFailed(false);
    try {
      await savePlan(user.uid, { planRequest });
    } catch (error) {
      console.error("Anfrage nicht gespeichert:", error);
      setFailed(true);
    } finally {
      setSending(false);
    }
  };
  const requestButton = (value: Request, label: string, primary = false) =>
    profile.planRequest === value ? (
      <p role="status" className="text-sm font-medium text-emerald-800">{REQUEST_SENT}</p>
    ) : (
      <Button className={`h-11 w-full ${primary ? "bg-emerald-700 text-white hover:bg-emerald-800" : ""}`} variant={primary ? "default" : "outline"} disabled={sending} onClick={() => request(value)}>{label}</Button>
    );

  const planCard = (plan: "planung" | "komplett", text: string) => {
    const current = profile.plan === plan;
    return (
      <section className={`flex flex-col rounded-2xl border bg-white p-5 shadow-2xs sm:p-6 ${current ? "border-emerald-600 ring-1 ring-emerald-600" : "border-slate-200/80"}`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">{PLAN_LABELS[plan]}</h2>
          {current && <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">Dein Abo</span>}
        </div>
        <p className="mt-1 text-sm text-slate-600">{text}</p>
        <ul className="mt-5 mb-6 flex-1 space-y-3">
          {FEATURES.map(([name, planung, komplett]) => {
            const included = plan === "komplett" ? komplett : planung;
            const detail = name !== "Übungssammlung" ? "" : plan === "komplett" ? " (Basis und Plus)" : !current ? " (je nach Paket)" : hasPlus ? " (Basis und Plus)" : " (Basis)";
            return (
              <li key={name} className={`flex gap-2.5 text-sm ${included ? "text-slate-900" : "text-slate-500"}`}>
                {included
                  ? <Check className="h-5 w-5 shrink-0 text-emerald-700" aria-label="enthalten" />
                  : <Minus className="h-5 w-5 shrink-0 text-slate-400" aria-label="nicht enthalten" />}
                <span>{name}{detail}</span>
              </li>
            );
          })}
        </ul>
        <div className="space-y-3">
          {current && <p className="text-sm font-medium text-slate-900">{runtime}</p>}
          {current && (status === "ending" || status === "expired") && requestButton("verlaengern", "Verlängerung anfragen", true)}
          {current && !hasPlus && requestButton("plus", "Plus-Übungen anfragen")}
          {!current && plan === "komplett" && requestButton("komplett", "Komplett-Abo anfragen", status !== "expired")}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader icon={<BadgeCheck />} title="Mein Abo" description="Was in deinem Abo enthalten ist" />
      <div className="grid gap-5 md:grid-cols-2">
        {planCard("planung", "Einheiten planen und passende Übungen finden.")}
        {planCard("komplett", "Alles für deine Mannschaft, vom Wochenplan bis zum Spieltag.")}
      </div>
      {failed && <p role="alert" className="text-sm font-medium text-rose-700">Die Anfrage konnte nicht gesendet werden. Bitte versuche es noch einmal.</p>}
    </div>
  );
}
