import React, { useState, useEffect } from "react";
import { 
  Shield, 
  ArrowRight, 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  Users, 
  Calendar, 
  Pencil, 
  Sparkles, 
  Database,
  Check,
  ChevronRight,
  Dumbbell
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { 
  renameTeamGlobally, 
  renameMultipleTeamsGlobally, 
  subscribeToTeams, 
  subscribeToSessions,
  subscribeToPeriodizationPlans,
  subscribeToUsers,
  RenameTeamResult 
} from "@/lib/db";
import { Team, TrainingSession, PeriodizationPlan, UserProfile } from "@/types";

export const PRESET_TEAM_MIGRATIONS = [
  { oldName: "U16 SV Meppen 26/27", newName: "NLZ Emsland U16" },
  { oldName: "SVM U15", newName: "NLZ Emsland U15" },
  { oldName: "SVM U14 26/27", newName: "NLZ Emsland U14" },
];

export function TeamRenamingManager() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [plans, setPlans] = useState<PeriodizationPlan[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Selected custom rename state
  const [selectedOldName, setSelectedOldName] = useState("");
  const [customNewName, setCustomNewName] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPresetProcessing, setIsPresetProcessing] = useState(false);
  
  // Results
  const [migrationResults, setMigrationResults] = useState<RenameTeamResult[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Dialog
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  useEffect(() => {
    const unsubTeams = subscribeToTeams(setTeams);
    const unsubSessions = subscribeToSessions(setSessions);
    const unsubPlans = subscribeToPeriodizationPlans(setPlans);
    const unsubUsers = subscribeToUsers(setUsers);

    return () => {
      unsubTeams();
      unsubSessions();
      unsubPlans();
      unsubUsers();
    };
  }, []);

  // Helper to count occurrences for any team name
  const getTeamStats = (name: string) => {
    const clean = name.trim().toLowerCase();
    if (!clean) return { sessionCount: 0, planCount: 0, userCount: 0 };
    
    const sessionCount = sessions.filter(s => String(s.team || '').trim().toLowerCase() === clean).length;
    const planCount = plans.filter(p => String(p.team || '').trim().toLowerCase() === clean).length;
    const userCount = users.filter(u => {
      const uTeam = String(u.team || '').trim().toLowerCase();
      const sTeams = (u.visibleSessionTeams || []).map(t => String(t).trim().toLowerCase());
      const pTeams = (u.visiblePeriodizationTeams || []).map(t => String(t).trim().toLowerCase());
      return uTeam === clean || sTeams.includes(clean) || pTeams.includes(clean);
    }).length;

    return { sessionCount, planCount, userCount };
  };

  const handleExecutePresetMigration = async () => {
    setIsPresetProcessing(true);
    setErrorMessage(null);
    setMigrationResults(null);
    try {
      const results = await renameMultipleTeamsGlobally(PRESET_TEAM_MIGRATIONS);
      setMigrationResults(results);
    } catch (error) {
      console.error("Fehler bei der Team-Migration:", error);
      setErrorMessage(error instanceof Error ? error.message : "Fehler beim Umbenennen der Mannschaften.");
    } finally {
      setIsPresetProcessing(false);
    }
  };

  const handleExecuteCustomRename = async () => {
    if (!selectedOldName || !customNewName) return;
    setIsProcessing(true);
    setErrorMessage(null);
    try {
      const result = await renameTeamGlobally(selectedOldName, customNewName);
      setMigrationResults([result]);
      setSelectedOldName("");
      setCustomNewName("");
      setIsConfirmDialogOpen(false);
    } catch (error) {
      console.error("Fehler bei individueller Umbenennung:", error);
      setErrorMessage(error instanceof Error ? error.message : "Fehler beim Umbenennen.");
    } finally {
      setIsProcessing(false);
    }
  };

  const customStats = selectedOldName ? getTeamStats(selectedOldName) : null;

  return (
    <Card className="border-emerald-200 shadow-sm bg-white overflow-hidden" id="team-renaming-manager">
      <CardHeader className="bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/40 border-b border-emerald-100 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-xl font-black text-slate-900 flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-xs">
                <Database className="w-5 h-5" />
              </div>
              Mannschaften rückwirkend umbenennen
            </CardTitle>
            <CardDescription className="text-xs text-slate-600 mt-1">
              Aktualisiert den Mannschaftsnamen konsistent in allen bestehenden Trainingseinheiten, Periodisierungsplänen, Teams und Nutzerberechtigungen.
            </CardDescription>
          </div>
          <Badge variant="outline" className="border-emerald-200 bg-white text-emerald-800 text-[11px] font-bold px-3 py-1 self-start sm:self-auto rounded-xl">
            {teams.length} Mannschaften in DB
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        {/* PRESET MIGRATION: 3 REQUESTED TEAMS */}
        <div className="bg-emerald-50/60 border border-emerald-200/90 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <h4 className="text-sm font-extrabold text-emerald-950">
                  Angefragte NLZ-Umbenennungen (3 Teams)
                </h4>
              </div>
              <p className="text-xs text-slate-600">
                Die folgenden drei Mannschaften können per Klick vollständig in allen alten und neuen Daten umbenannt werden:
              </p>
            </div>
            <Button
              onClick={handleExecutePresetMigration}
              disabled={isPresetProcessing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-4 rounded-xl shadow-xs shrink-0 cursor-pointer"
              id="btn-execute-nlz-renaming"
            >
              {isPresetProcessing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  Aktualisiere Datenbank...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5 mr-1.5" />
                  Alle 3 jetzt rückwirkend umbenennen
                </>
              )}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {PRESET_TEAM_MIGRATIONS.map((mig, idx) => {
              const oldStats = getTeamStats(mig.oldName);
              const newStats = getTeamStats(mig.newName);
              const isAlreadyNew = newStats.sessionCount > 0 || newStats.planCount > 0;
              return (
                <div 
                  key={idx} 
                  className="bg-white rounded-xl border border-emerald-200/70 p-3.5 shadow-2xs space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                    <span>Schritt {idx + 1}</span>
                    {oldStats.sessionCount + oldStats.planCount > 0 ? (
                      <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-amber-200">
                        {oldStats.sessionCount} Einheiten • {oldStats.planCount} Pläne
                      </span>
                    ) : isAlreadyNew ? (
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full text-[10px] font-extrabold border border-emerald-200">
                        Bereits {newStats.sessionCount + newStats.planCount} Einträge
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Bereit</span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-700 line-through truncate" title={mig.oldName}>
                      {mig.oldName}
                    </div>
                    <div className="flex items-center gap-1 text-emerald-600">
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-xs font-black text-emerald-900 truncate" title={mig.newName}>
                        {mig.newName}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* FEEDBACK BANNER */}
        {migrationResults && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-4.5 text-emerald-950 space-y-2 animate-in fade-in">
            <div className="flex items-center gap-2 font-black text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Umbenennung erfolgreich in der Datenbank ausgeführt!</span>
            </div>
            <div className="space-y-1 pl-6 text-xs font-medium text-emerald-900">
              {migrationResults.map((res, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold">{res.oldName}</span>
                  <ArrowRight className="w-3 h-3 text-emerald-600" />
                  <span className="font-extrabold text-emerald-800">{res.newName}</span>:
                  <span className="text-emerald-700 font-semibold">
                    {res.updatedSessions} Einheit(en), {res.updatedPlans} Periodisierungsplan/-pläne, {res.updatedUsers} Nutzerprofil(e) aktualisiert.
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {errorMessage && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs font-semibold text-rose-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* CUSTOM INDIVIDUAL RENAME SECTION */}
        <div className="pt-2 border-t border-slate-100">
          <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Pencil className="w-3.5 h-3.5 text-slate-500" />
            Einzelne Mannschaft individuell umbenennen
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Aktuelle Mannschaft auswählen</label>
              <select
                className="w-full h-10 px-3 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                value={selectedOldName}
                onChange={(e) => setSelectedOldName(e.target.value)}
                id="select-team-to-rename"
              >
                <option value="">-- Mannschaft wählen --</option>
                {teams.map(t => (
                  <option key={t.id} value={t.name}>{t.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Neuer Name</label>
              <Input
                type="text"
                placeholder="z.B. NLZ Emsland U16"
                className="h-10 text-xs rounded-xl"
                value={customNewName}
                onChange={(e) => setCustomNewName(e.target.value)}
                id="input-new-team-name"
              />
            </div>

            <div>
              <Button
                type="button"
                onClick={() => setIsConfirmDialogOpen(true)}
                disabled={!selectedOldName || !customNewName.trim() || isProcessing}
                className="w-full h-10 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl cursor-pointer"
                id="btn-open-rename-dialog"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    Wird umbenannt...
                  </>
                ) : (
                  "Mannschaft umbenennen"
                )}
              </Button>
            </div>
          </div>

          {customStats && selectedOldName && (
            <div className="mt-3 text-[11px] text-slate-500 font-medium flex items-center gap-4 bg-slate-50 p-2.5 rounded-xl border border-slate-200/60">
              <span className="font-bold text-slate-700">Gefundene Verknüpfungen für „{selectedOldName}“:</span>
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-emerald-600" /> {customStats.sessionCount} Einheiten
              </span>
              <span className="flex items-center gap-1">
                <Dumbbell className="w-3 h-3 text-purple-600" /> {customStats.planCount} Periodisierungspläne
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3 text-blue-600" /> {customStats.userCount} Trainer/Profile
              </span>
            </div>
          )}
        </div>

        {/* LIST OF TEAMS WITH QUICK ACTIONS */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
              Aktuell registrierte Mannschaften ({teams.length})
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
            {teams.map(t => {
              const stats = getTeamStats(t.name);
              return (
                <div 
                  key={t.id}
                  className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-white hover:border-slate-300 transition-all text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-bold text-slate-800 block truncate" title={t.name}>
                      {t.name}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {stats.sessionCount} Einheiten • {stats.planCount} Pläne
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[11px] text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 font-bold px-2 rounded-lg cursor-pointer"
                    onClick={() => {
                      setSelectedOldName(t.name);
                      setCustomNewName(t.name);
                    }}
                  >
                    <Pencil className="w-3 h-3 mr-1" />
                    Ändern
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>

      {/* CONFIRMATION DIALOG */}
      <Dialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0 mt-0.5">
                <Database className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                  Mannschaft rückwirkend umbenennen?
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Systemweite Aktualisierung bestätigen
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4">
            <DialogDescription className="text-xs text-slate-600 leading-relaxed text-left">
              Bist du sicher, dass du <strong className="text-slate-900">„{selectedOldName}“</strong> in <strong className="text-emerald-700">„{customNewName}“</strong> umbenennen möchtest?
            </DialogDescription>

            {customStats && (
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 space-y-2 text-xs text-slate-700">
                <div className="text-slate-500 text-[11px] font-semibold">Auswirkungen</div>
                <ul className="space-y-1 text-slate-700 list-disc list-inside tabular-nums">
                  <li><strong className="text-slate-900">{customStats.sessionCount}</strong> Trainingseinheiten werden aktualisiert</li>
                  <li><strong className="text-slate-900">{customStats.planCount}</strong> Periodisierungspläne werden aktualisiert</li>
                  <li><strong className="text-slate-900">{customStats.userCount}</strong> Trainer-Freigaben & Zuordnungen werden angepasst</li>
                  <li>Der Mannschaftseintrag selbst wird umbenannt</li>
                </ul>
              </div>
            )}
          </div>

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isProcessing}
              onClick={() => setIsConfirmDialogOpen(false)}
              className="border-slate-200 text-slate-700 rounded-xl h-9 px-4 text-xs font-medium cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              disabled={isProcessing}
              onClick={handleExecuteCustomRename}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-9 px-4 text-xs font-semibold cursor-pointer"
            >
              {isProcessing ? "Wird ausgeführt..." : "Jetzt umbenennen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
