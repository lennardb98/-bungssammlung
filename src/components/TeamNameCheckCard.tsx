/**
 * Superuser: findet Einheiten, Pläne und Trainer-Profile, deren Mannschaftsname anders geschrieben ist als
 * die angelegte Mannschaft. Freigegebene Trainer würden diese Einheiten sonst nicht sehen.
 */
import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSessionsAndPlansFromServer } from "@/lib/db";
import { oddTeamNames } from "../lib/teamAccess";
import type { Team, UserProfile } from "@/types";

type Finding = { where: string; name: string; meant?: string };

export function TeamNameCheckCard({ users, teams }: { users: UserProfile[]; teams: Team[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [findings, setFindings] = useState<Finding[] | null>(null);

  const check = async () => {
    setBusy(true);
    setError("");
    try {
      const { sessions, plans } = await getSessionsAndPlansFromServer();
      const teamsOf = (docs: unknown[]) => docs.map((d) => (d as { team?: string }).team);
      const found = (one: string, many: string, names: (string | undefined)[]) =>
        oddTeamNames(names, teams).map((o) => ({ where: `${o.count} ${o.count === 1 ? one : many}`, name: o.name, meant: o.meant }));
      setFindings([
        ...found("Einheit", "Einheiten", teamsOf(sessions)),
        ...found("Wochenplan", "Wochenpläne", teamsOf(plans)),
        ...users.filter((u) => u.role !== "superuser").flatMap((u) =>
          oddTeamNames([u.team, ...(u.assignedTeams || []), ...(u.visibleSessionTeams || []), ...(u.visiblePeriodizationTeams || [])], teams)
            .map((o) => ({ where: `Profil von ${u.displayName || u.email}`, name: o.name, meant: o.meant }))),
      ]);
    } catch (err) {
      console.error("Mannschaftsnamen konnten nicht geprüft werden:", err);
      setError("Die Prüfung hat nicht geklappt. Bitte noch einmal versuchen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListChecks className="w-5 h-5 text-emerald-500" />
          Mannschaftsnamen prüfen
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-slate-600">
          Ein Trainer sieht nur Einheiten, bei denen die Mannschaft genauso geschrieben ist wie in der Freigabe. Die Prüfung zeigt Abweichungen und ändert nichts.
        </p>
        <Button variant="outline" onClick={check} disabled={busy || teams.length === 0}>{busy ? "Prüfe …" : "Jetzt prüfen"}</Button>
        <div aria-live="polite" className="text-sm">
          {error && <p className="text-rose-700">{error}</p>}
          {findings?.length === 0 && <p className="font-semibold text-emerald-700">Alles in Ordnung, alle Namen passen.</p>}
          {!!findings?.length && (
            <ul className="space-y-1 text-slate-700">
              {findings.map((f, i) => (
                <li key={i}>
                  {f.where}: „{f.name}“ {f.meant ? `statt „${f.meant}“` : "gibt es nicht als Mannschaft"}
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
