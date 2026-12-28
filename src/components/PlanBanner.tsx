import React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UserProfile } from "@/types";
import { planStatus } from "../lib/plans";

/** Hinweis auf jeder Seite, wenn das Abo abgelaufen ist */
export function PlanBanner({ profile, onOpenPlan }: { profile: UserProfile | null; onOpenPlan: () => void }) {
  if (planStatus(profile) !== "expired") return null;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 print:hidden">
      <Lock className="h-4 w-4 shrink-0 text-amber-800" />
      <p className="min-w-[200px] flex-1 text-sm text-amber-950">
        Dein Abo ist abgelaufen. Deine eigenen Einheiten und Übungen kannst du weiter lesen, aus der Übungssammlung siehst du noch einige Probe-Übungen. Mit der Verlängerung ist alles wieder da.
      </p>
      <Button size="sm" variant="outline" className="shrink-0 bg-white" onClick={onOpenPlan}>Mein Abo</Button>
    </div>
  );
}
