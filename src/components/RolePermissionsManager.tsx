import React, { useState, useEffect } from "react";
import { UserProfile, Team, UserRole, RoleDefaultPermissions } from "@/types";
import { subscribeToRolePermissions, saveRolePermission, applyRolePermissionsToUsersOfRole } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MultiSelectDropdown } from "./MultiSelectDropdown";
import { ShieldCheck, CheckCircle2, RefreshCw, Sparkles, Folder, Calendar, Layers } from "lucide-react";

interface RolePermissionsManagerProps {
  users: UserProfile[];
  teams: Team[];
}

const MANAGED_ROLES: { id: UserRole; title: string; subtitle: string }[] = [
  { id: "cheftrainer", title: "Cheftrainer", subtitle: "Sportliche Leitung & NLZ-Konzepte" },
  { id: "trainer", title: "Trainer", subtitle: "Jahrgangs- & Mannschaftstrainer" },
  { id: "vereinsadmin", title: "Vereinsadmin", subtitle: "Vereinsverwaltung & Organisation" },
  { id: "admin", title: "Admin", subtitle: "System- & Plattformadministrator" },
  { id: "neuanmeldung", title: "Neuanmeldung", subtitle: "Neu registrierte, unbestätigte Nutzer" },
];

export function RolePermissionsManager({ users, teams }: RolePermissionsManagerProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>("cheftrainer");
  const [roleConfigs, setRoleConfigs] = useState<Record<string, RoleDefaultPermissions>>({});
  const [activeConfig, setActiveConfig] = useState<RoleDefaultPermissions>({
    role: "cheftrainer",
    canSeeAllExercises: true,
    canSeeAllSessions: true,
    canSeeAllPeriodizations: true,
    visibleExerciseCreators: [],
    visibleSessionCreators: [],
    visibleSessionTeams: [],
    visiblePeriodizationCreators: [],
    visiblePeriodizationTeams: []
  });

  const [savingStatus, setSavingStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Subscribe to configured role permissions in database
  useEffect(() => {
    const unsub = subscribeToRolePermissions((perms) => {
      setRoleConfigs(perms);
    });
    return () => unsub();
  }, []);

  // When selectedRole or roleConfigs change, load current role's configuration
  useEffect(() => {
    const existing = roleConfigs[selectedRole];
    if (existing) {
      setActiveConfig({ ...existing });
    } else {
      // Default fallbacks if not yet explicitly saved in DB
      const defaultSeeAll = selectedRole === "admin" || selectedRole === "vereinsadmin" || selectedRole === "cheftrainer";
      setActiveConfig({
        role: selectedRole,
        canSeeAllExercises: defaultSeeAll,
        canSeeAllSessions: defaultSeeAll,
        canSeeAllPeriodizations: defaultSeeAll,
        visibleExerciseCreators: [],
        visibleSessionCreators: [],
        visibleSessionTeams: [],
        visiblePeriodizationCreators: [],
        visiblePeriodizationTeams: []
      });
    }
  }, [selectedRole, roleConfigs]);

  const countForSelectedRole = users.filter((u) => u.role === selectedRole).length;

  const handleSaveDefaults = async () => {
    setIsSaving(true);
    setSavingStatus(null);
    try {
      await saveRolePermission(activeConfig);
      setSavingStatus({
        type: "success",
        text: `Standard-Sichtbarkeiten für Rolle "${selectedRole.toUpperCase()}" erfolgreich gespeichert!`
      });
    } catch (e: any) {
      setSavingStatus({
        type: "error",
        text: e.message || "Fehler beim Speichern der Rollen-Standards."
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyToAllUsers = async () => {
    setIsApplying(true);
    setSavingStatus(null);
    try {
      // First save the role permission document
      await saveRolePermission(activeConfig);

      // Then apply to all existing users with that role
      const affected = await applyRolePermissionsToUsersOfRole(selectedRole, {
        canSeeAllExercises: activeConfig.canSeeAllExercises,
        canSeeAllSessions: activeConfig.canSeeAllSessions,
        canSeeAllPeriodizations: activeConfig.canSeeAllPeriodizations,
        visibleExerciseCreators: activeConfig.visibleExerciseCreators || [],
        visibleSessionCreators: activeConfig.visibleSessionCreators || [],
        visibleSessionTeams: activeConfig.visibleSessionTeams || [],
        visiblePeriodizationCreators: activeConfig.visiblePeriodizationCreators || [],
        visiblePeriodizationTeams: activeConfig.visiblePeriodizationTeams || []
      });

      setSavingStatus({
        type: "success",
        text: `Erfolgreich auf ${affected} Nutzer mit der Rolle "${selectedRole.toUpperCase()}" angewendet!`
      });
    } catch (e: any) {
      setSavingStatus({
        type: "error",
        text: e.message || "Fehler beim Anwenden auf bestehende Nutzer."
      });
    } finally {
      setIsApplying(false);
    }
  };

  const creatorOptions = users.map((u) => ({
    value: u.uid,
    label: u.displayName || u.email.split("@")[0]
  }));

  const teamOptions = teams.map((t) => ({
    value: t.name,
    label: t.name
  }));

  return (
    <Card className="border-slate-200 shadow-sm overflow-hidden mb-6">
      <CardHeader className="bg-gradient-to-r from-slate-900 to-slate-800 text-white pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-white">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              Sichtbarkeits-Regeln nach Nutzerrolle
            </CardTitle>
            <CardDescription className="text-slate-300 text-xs mt-1">
              Konfiguriere granular, welche Übungen, Einheiten und Periodisierungen die einzelnen Nutzerrollen sehen dürfen.
            </CardDescription>
          </div>
          <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold px-2.5 py-1 self-start sm:self-auto">
            Rollen-Standards
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-6 space-y-6">
        {/* Role Tabs */}
        <div>
          <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-2">
            Nutzerrolle auswählen:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {MANAGED_ROLES.map((r) => {
              const count = users.filter((u) => u.role === r.id).length;
              const isSelected = selectedRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setSelectedRole(r.id);
                    setSavingStatus(null);
                  }}
                  className={`p-3 rounded-lg text-left transition-all border flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? "bg-emerald-50/80 border-emerald-500 shadow-sm ring-1 ring-emerald-500"
                      : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span
                      className={`text-xs font-bold ${
                        isSelected ? "text-emerald-900" : "text-slate-900"
                      }`}
                    >
                      {r.title}
                    </span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        isSelected
                          ? "bg-emerald-200 text-emerald-900"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 line-clamp-1 leading-tight">
                    {r.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Permissions Configuration Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 1. Übungen */}
          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Folder className="w-4 h-4 text-blue-600" />
                  Übungen
                </span>
                <Badge
                  variant={activeConfig.canSeeAllExercises ? "default" : "outline"}
                  className={`text-[10px] ${
                    activeConfig.canSeeAllExercises
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 border-slate-300"
                  }`}
                >
                  {activeConfig.canSeeAllExercises ? "Alle Übungen" : "Eingeschränkt"}
                </Badge>
              </div>

              {/* Mode switch */}
              <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveConfig((prev) => ({ ...prev, canSeeAllExercises: true }))}
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    activeConfig.canSeeAllExercises
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Alle Übungen
                </button>
                <button
                  type="button"
                  onClick={() => setActiveConfig((prev) => ({ ...prev, canSeeAllExercises: false }))}
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    !activeConfig.canSeeAllExercises
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Gewählte Ersteller
                </button>
              </div>

              {!activeConfig.canSeeAllExercises && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    Sichtbar von bestimmten Erstellern:
                  </span>
                  <MultiSelectDropdown
                    label="Übungs-Ersteller"
                    placeholder="Ersteller auswählen..."
                    options={creatorOptions}
                    selected={activeConfig.visibleExerciseCreators || []}
                    onChange={(val) =>
                      setActiveConfig((prev) => ({ ...prev, visibleExerciseCreators: val }))
                    }
                  />
                  <p className="text-[10px] text-slate-400 italic">
                    Eigene Übungen des Nutzers bleiben stets für ihn sichtbar.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 2. Trainingseinheiten */}
          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  Trainingseinheiten
                </span>
                <Badge
                  variant={activeConfig.canSeeAllSessions ? "default" : "outline"}
                  className={`text-[10px] ${
                    activeConfig.canSeeAllSessions
                      ? "bg-purple-600 text-white"
                      : "text-slate-600 border-slate-300"
                  }`}
                >
                  {activeConfig.canSeeAllSessions ? "Alle Einheiten" : "Eingeschränkt"}
                </Badge>
              </div>

              {/* Mode switch */}
              <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveConfig((prev) => ({ ...prev, canSeeAllSessions: true }))}
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    activeConfig.canSeeAllSessions
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Alle Einheiten
                </button>
                <button
                  type="button"
                  onClick={() => setActiveConfig((prev) => ({ ...prev, canSeeAllSessions: false }))}
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    !activeConfig.canSeeAllSessions
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Teams / Ersteller
                </button>
              </div>

              {!activeConfig.canSeeAllSessions && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Für Mannschaften (Teams):
                    </span>
                    <MultiSelectDropdown
                      label="Mannschaften"
                      placeholder="Mannschaften auswählen..."
                      options={teamOptions}
                      selected={activeConfig.visibleSessionTeams || []}
                      onChange={(val) =>
                        setActiveConfig((prev) => ({ ...prev, visibleSessionTeams: val }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Von bestimmten Erstellern:
                    </span>
                    <MultiSelectDropdown
                      label="Einheiten-Ersteller"
                      placeholder="Ersteller auswählen..."
                      options={creatorOptions}
                      selected={activeConfig.visibleSessionCreators || []}
                      onChange={(val) =>
                        setActiveConfig((prev) => ({ ...prev, visibleSessionCreators: val }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Periodisierungen */}
          <div className="bg-slate-50/70 p-4 rounded-xl border border-slate-200 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200/60">
                <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  Periodisierungen
                </span>
                <Badge
                  variant={activeConfig.canSeeAllPeriodizations ? "default" : "outline"}
                  className={`text-[10px] ${
                    activeConfig.canSeeAllPeriodizations
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 border-slate-300"
                  }`}
                >
                  {activeConfig.canSeeAllPeriodizations ? "Alle Pläne" : "Eingeschränkt"}
                </Badge>
              </div>

              {/* Mode switch */}
              <div className="flex bg-slate-200/80 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() =>
                    setActiveConfig((prev) => ({ ...prev, canSeeAllPeriodizations: true }))
                  }
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    activeConfig.canSeeAllPeriodizations
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Alle Pläne
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveConfig((prev) => ({ ...prev, canSeeAllPeriodizations: false }))
                  }
                  className={`flex-1 py-1.5 rounded-md transition-all cursor-pointer ${
                    !activeConfig.canSeeAllPeriodizations
                      ? "bg-white text-slate-900 shadow-sm font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Teams / Ersteller
                </button>
              </div>

              {!activeConfig.canSeeAllPeriodizations && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Für Mannschaften (Teams):
                    </span>
                    <MultiSelectDropdown
                      label="Mannschaften"
                      placeholder="Mannschaften auswählen..."
                      options={teamOptions}
                      selected={activeConfig.visiblePeriodizationTeams || []}
                      onChange={(val) =>
                        setActiveConfig((prev) => ({ ...prev, visiblePeriodizationTeams: val }))
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-600 block">
                      Von bestimmten Erstellern:
                    </span>
                    <MultiSelectDropdown
                      label="Plan-Ersteller"
                      placeholder="Ersteller auswählen..."
                      options={creatorOptions}
                      selected={activeConfig.visiblePeriodizationCreators || []}
                      onChange={(val) =>
                        setActiveConfig((prev) => ({ ...prev, visiblePeriodizationCreators: val }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Status Message */}
        {savingStatus && (
          <div
            className={`p-3 rounded-lg text-xs font-semibold flex items-center gap-2 ${
              savingStatus.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savingStatus.text}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-xs text-slate-500">
            Aktuell sind <strong className="text-slate-800">{countForSelectedRole} Nutzer</strong> mit der Rolle{" "}
            <span className="font-bold uppercase text-slate-700">{selectedRole}</span> hinterlegt.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSaving || isApplying}
              onClick={handleSaveDefaults}
              className="font-bold border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              {isSaving ? "Speichere..." : `Standard für ${selectedRole} speichern`}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isApplying || isSaving || countForSelectedRole === 0}
              onClick={handleApplyToAllUsers}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${isApplying ? "animate-spin" : ""}`} />
              {isApplying
                ? "Wende an..."
                : `Auf alle ${countForSelectedRole} ${selectedRole}-Nutzer anwenden`}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
