import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "./AuthProvider";
import { MatchdayMeetingPlan, MeetingPhase, MatchdayTimelineItem, PeriodizationPlan, Team } from "@/types";
import { subscribeToMatchdayPlans, saveMatchdayPlan, deleteMatchdayPlan, subscribeToPeriodizationPlans, subscribeToTeams } from "@/lib/db";
import { MEETING_PRESETS, DEFAULT_TIMELINE_PRESET } from "../lib/meetingPresets";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { 
  ClipboardList, 
  Clock, 
  Calendar, 
  Shield, 
  Plus, 
  Trash2, 
  Printer, 
  Save, 
  Check, 
  ArrowRight, 
  Sparkles, 
  AlertCircle, 
  HelpCircle, 
  Users, 
  MapPin, 
  RotateCcw,
  FileText,
  ChevronDown,
  Layers,
  Flame,
  CheckCircle2,
  X
} from "lucide-react";

export function MatchdayPrepTab() {
  const { isSuperuser, profile, user } = useAuth();

  // Subscriptions & Lists
  const [plans, setPlans] = useState<MatchdayMeetingPlan[]>([]);
  const [periodizationPlans, setPeriodizationPlans] = useState<PeriodizationPlan[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Plan Selection & State
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [team, setTeam] = useState<string>(() => profile?.team || "1. Mannschaft");
  const [matchDate, setMatchDate] = useState<string>(() => {
    const today = new Date();
    return today.toISOString().split("T")[0];
  });
  const [opponent, setOpponent] = useState<string>("");
  const [isHomeMatch, setIsHomeMatch] = useState<boolean>(true);
  const [location, setLocation] = useState<string>("Heim: Platz 1");
  const [meetingDuration, setMeetingDuration] = useState<number>(12);
  const [meetingStartTime, setMeetingStartTime] = useState<string>("12:45");
  const [matchKickoffTime, setMatchKickoffTime] = useState<string>("14:00");
  const [weatherOrPitch, setWeatherOrPitch] = useState<string>("Rasen trocken / gute Verhältnisse");

  // The 3 Phases of the Locker Room Talk (Kabinenbesprechung)
  const [introduction, setIntroduction] = useState<MeetingPhase>({
    goal: MEETING_PRESETS.introduction.goals[0],
    method: MEETING_PRESETS.introduction.methods[0],
    notes: "- Ruhe im Raum herstellen, Blickkontakt zu jedem Spieler\n- Kopf frei vom Alltag: 'Heute zählt nur dieser Moment'",
    durationMinutes: 3,
  });

  const [mainPart, setMainPart] = useState<MeetingPhase>({
    goal: MEETING_PRESETS.mainPart.goals[0],
    method: MEETING_PRESETS.mainPart.methods[0],
    notes: "- Gegner steht im 4-4-2 flach: Raum im Rücken der 6er attackieren\n- Pressing-Auslöser: Rückpass auf den linken Innenverteidiger\n- Defensive Umschaltmomente: Sofortiges Gegenpressing in den ersten 5 Sekunden",
    durationMinutes: 7,
  });

  const [conclusion, setConclusion] = useState<MeetingPhase>({
    goal: MEETING_PRESETS.conclusion.goals[0],
    method: MEETING_PRESETS.conclusion.methods[0],
    notes: "- Mutig agieren, keine Angst vor Fehlern!\n- 'Wir gewinnen dieses Spiel über unsere Geschlossenheit!'\n- Kreis bilden, Schlachtruf",
    durationMinutes: 2,
  });

  // Timeline
  const [timeline, setTimeline] = useState<MatchdayTimelineItem[]>(DEFAULT_TIMELINE_PRESET);

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printMode, setPrintMode] = useState<"coach_cheat_sheet" | "team_locker_sheet">("coach_cheat_sheet");
  const [deleteConfirmPlanId, setDeleteConfirmPlanId] = useState<string | null>(null);
  const [isResetTimelineConfirmOpen, setIsResetTimelineConfirmOpen] = useState(false);
  const [prepNotice, setPrepNotice] = useState<{ type: "error" | "info"; text: string } | null>(null);

  // Load subscriptions
  useEffect(() => {
    const unsubPlans = subscribeToMatchdayPlans((fetched) => {
      setPlans(fetched);
      setLoading(false);
    });
    const unsubPeriodization = subscribeToPeriodizationPlans((fetched) => {
      setPeriodizationPlans(fetched);
    });
    const unsubTeams = subscribeToTeams((fetched) => {
      setTeams(fetched);
    });

    return () => {
      unsubPlans();
      unsubPeriodization();
      unsubTeams();
    };
  }, []);

  // Compute available team options
  const teamOptions = useMemo(() => {
    const defaultTeams = ["U19", "U17", "U16", "U15", "U14", "U13", "U12"];
    const dbTeamNames = teams.map((t) => t.name).filter(Boolean);
    const combined = Array.from(new Set([...defaultTeams, ...dbTeamNames]));
    return combined.sort();
  }, [teams]);

  // Load selected plan into state
  const handleSelectPlan = (plan: MatchdayMeetingPlan) => {
    setSelectedPlanId(plan.id);
    setTeam(plan.team || "U17");
    setMatchDate(plan.matchDate || new Date().toISOString().split("T")[0]);
    setOpponent(plan.opponent || "");
    setIsHomeMatch(plan.isHomeMatch ?? true);
    setLocation(plan.location || "");
    setMeetingDuration(plan.meetingDuration || 12);
    setMeetingStartTime(plan.meetingStartTime || "12:45");
    setMatchKickoffTime(plan.matchKickoffTime || "14:00");
    setWeatherOrPitch(plan.weatherOrPitch || "");

    setIntroduction(plan.introduction || {
      goal: MEETING_PRESETS.introduction.goals[0],
      method: MEETING_PRESETS.introduction.methods[0],
      notes: "",
      durationMinutes: 3,
    });
    setMainPart(plan.mainPart || {
      goal: MEETING_PRESETS.mainPart.goals[0],
      method: MEETING_PRESETS.mainPart.methods[0],
      notes: "",
      durationMinutes: 7,
    });
    setConclusion(plan.conclusion || {
      goal: MEETING_PRESETS.conclusion.goals[0],
      method: MEETING_PRESETS.conclusion.methods[0],
      notes: "",
      durationMinutes: 2,
    });
    setTimeline(plan.timeline && plan.timeline.length > 0 ? plan.timeline : DEFAULT_TIMELINE_PRESET);
  };

  const handleResetToNew = () => {
    setSelectedPlanId(null);
    setOpponent("");
    setLocation("Heim: Hauptplatz");
    setIntroduction({
      goal: MEETING_PRESETS.introduction.goals[0],
      method: MEETING_PRESETS.introduction.methods[0],
      notes: "- Ruhe im Raum herstellen, Blickkontakt zu jedem Spieler\n- Kopf frei vom Alltag: 'Heute zählt nur dieser Moment'",
      durationMinutes: 3,
    });
    setMainPart({
      goal: MEETING_PRESETS.mainPart.goals[0],
      method: MEETING_PRESETS.mainPart.methods[0],
      notes: "- Taktischer Schwerpunkt: Tiefenstaffelung & Gegenpressing nach Ballverlust\n- Rollenklarheit bei gegnerischem Spielaufbau",
      durationMinutes: 7,
    });
    setConclusion({
      goal: MEETING_PRESETS.conclusion.goals[0],
      method: MEETING_PRESETS.conclusion.methods[0],
      notes: "- Mutig agieren, keine Angst vor Fehlern!\n- 'Wir gewinnen dieses Spiel über unsere Geschlossenheit!'\n- Kreis bilden, Schlachtruf",
      durationMinutes: 2,
    });
    setTimeline(DEFAULT_TIMELINE_PRESET);
  };

  // Find linked training week from periodization
  const linkedPeriodizationData = useMemo(() => {
    if (!team || !matchDate || periodizationPlans.length === 0) return null;

    const teamPlan = periodizationPlans.find(
      (p) => p.team && p.team.trim().toLowerCase() === team.trim().toLowerCase()
    );
    if (!teamPlan) return null;

    // Search for matching week in plan
    for (const week of teamPlan.weeks || []) {
      const dayMatch = week.trainingDays?.some((d) => d.date === matchDate);
      if (dayMatch || (week.startDate && week.endDate && matchDate >= week.startDate && matchDate <= week.endDate)) {
        return {
          planTitle: teamPlan.title,
          weekNumber: week.weekNumber,
          weeklyGoal: week.weeklyGoal || week.mainTopic || "Schwerpunkt Spielaufbau & Pressing",
          gamePhase: week.gamePhase || "Mit Ball",
          tacticalPrinciples: week.tacticalPrinciples || [],
          learningGoal: week.learningGoal,
        };
      }
    }

    // Fallback: take latest or current week
    if (teamPlan.weeks && teamPlan.weeks.length > 0) {
      const fallbackWeek = teamPlan.weeks[teamPlan.weeks.length - 1];
      return {
        planTitle: teamPlan.title,
        weekNumber: fallbackWeek.weekNumber,
        weeklyGoal: fallbackWeek.weeklyGoal || fallbackWeek.mainTopic || "Taktischer Schwerpunkt",
        gamePhase: fallbackWeek.gamePhase || "Mit Ball",
        tacticalPrinciples: fallbackWeek.tacticalPrinciples || [],
        learningGoal: fallbackWeek.learningGoal,
      };
    }

    return null;
  }, [team, matchDate, periodizationPlans]);

  // Import weekly goal into main part notes
  const handleAdoptWeeklyGoal = () => {
    if (!linkedPeriodizationData) return;
    const addition = `\n\n📌 WOCHENTRAINING-TRANSFER (KW ${linkedPeriodizationData.weekNumber}):\n• Schwerpunkt: ${linkedPeriodizationData.weeklyGoal}\n• Spielphase: ${linkedPeriodizationData.gamePhase}${
      linkedPeriodizationData.tacticalPrinciples?.length
        ? `\n• Leitprinzipien: ${linkedPeriodizationData.tacticalPrinciples.join(", ")}`
        : ""
    }`;
    setMainPart((prev) => ({
      ...prev,
      notes: (prev.notes ? prev.notes.trim() + "\n" : "") + addition.trim(),
    }));
  };

  // Timeline handlers
  const handleAddTimelineItem = () => {
    const newItem: MatchdayTimelineItem = {
      id: `tl-${Date.now()}`,
      time: "13:30",
      title: "Neue Station",
      location: "Kabine",
      notes: "",
    };
    setTimeline([...timeline, newItem]);
  };

  const handleUpdateTimelineItem = (id: string, field: keyof MatchdayTimelineItem, value: string) => {
    setTimeline(timeline.map((item) => (item.id === id ? { ...item, [field]: value } : item)));
  };

  const handleRemoveTimelineItem = (id: string) => {
    setTimeline(timeline.filter((item) => item.id !== id));
  };

  const handleResetTimeline = () => {
    setIsResetTimelineConfirmOpen(true);
  };

  // Save handler
  const handleSave = async () => {
    setPrepNotice(null);
    if (!opponent.trim()) {
      setPrepNotice({ type: "error", text: "Bitte gib den Namen des Gegners ein." });
      return;
    }

    setIsSaving(true);
    try {
      const planToSave: Omit<MatchdayMeetingPlan, "id"> & { id?: string } = {
        ...(selectedPlanId ? { id: selectedPlanId } : {}),
        team,
        matchDate,
        opponent: opponent.trim(),
        isHomeMatch,
        location,
        meetingDuration,
        meetingStartTime,
        matchKickoffTime,
        weatherOrPitch,
        introduction,
        mainPart,
        conclusion,
        timeline,
        linkedWeeklyTopic: linkedPeriodizationData?.weeklyGoal,
        linkedPrinciples: linkedPeriodizationData?.tacticalPrinciples,
        createdBy: user?.uid || "superuser",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const savedId = await saveMatchdayPlan(planToSave);
      if (savedId) {
        setSelectedPlanId(savedId);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error("Fehler beim Speichern der Spieltagsvorbereitung:", err);
      setPrepNotice({ type: "error", text: "Fehler beim Speichern. Bitte versuche es erneut." });
    } finally {
      setIsSaving(false);
    }
  };

  // Delete plan handler
  const handleDeletePlan = async () => {
    if (!deleteConfirmPlanId) return;
    setPrepNotice(null);
    try {
      await deleteMatchdayPlan(deleteConfirmPlanId);
      if (selectedPlanId === deleteConfirmPlanId) {
        handleResetToNew();
      }
      setDeleteConfirmPlanId(null);
    } catch (err) {
      console.error("Fehler beim Löschen des Spieltagsplans:", err);
      setDeleteConfirmPlanId(null);
      setPrepNotice({ type: "error", text: "Konnte den Spieltagsplan nicht löschen." });
    }
  };

  // Trigger print
  const handleTriggerPrint = () => {
    window.print();
  };

  // Role Guard
  if (!isSuperuser) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4">
        <Card className="p-8 border border-amber-200 bg-amber-50/50 rounded-2xl text-center space-y-4">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Superuser-Bereich</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Die <strong>Spieltagsvorbereitung</strong> und didaktische Strukturierung der Kabinenbesprechung ist
            exklusiv für die sportliche Leitung und den Superuser freigeschaltet.
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* ----------------- TOP CONTROLS & HEADER ----------------- */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Superuser Cockpit</span>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-500">NLZ Matchday Talk</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">Spieltagsvorbereitung</h1>
            <p className="text-xs text-slate-500 mt-1">
              Didaktisch strukturierte Kabinenbesprechung (Einleitung, Hauptteil, Schluss) & Spieltags-Ablaufplan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetToNew}
              className="text-xs font-bold gap-1.5 border-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <Plus size={14} className="text-emerald-600" />
              Neuer Spieltag
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPrintModalOpen(true)}
              className="text-xs font-bold gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <Printer size={14} className="text-slate-600" />
              Drucken / Aushang
            </Button>

            <Button
              size="sm"
              onClick={handleSave}
              disabled={isSaving}
              className="text-xs font-bold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer"
            >
              {saveSuccess ? (
                <>
                  <Check size={14} className="text-white" />
                  Gespeichert!
                </>
              ) : (
                <>
                  <Save size={14} />
                  {isSaving ? "Speichern..." : "Spieltag speichern"}
                </>
              )}
            </Button>
          </div>
        </div>

        {prepNotice && (
          <div className={`rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center justify-between gap-2 border ${
            prepNotice.type === "error"
              ? "bg-rose-50 text-rose-800 border-rose-200"
              : "bg-slate-50 text-slate-700 border-slate-200"
          }`}>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{prepNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setPrepNotice(null)}
              className="p-1 rounded-lg hover:bg-white/60 text-slate-500 hover:text-slate-800 cursor-pointer"
              aria-label="Hinweis schließen"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Existing plans bar */}
        {plans.length > 0 && (
          <div className="flex items-center gap-2 pt-3 border-t border-slate-100 overflow-x-auto pb-1 text-xs">
            <span className="font-semibold text-slate-500 shrink-0">Gespeicherte Spieltage:</span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {plans.map((p) => {
                const isSelected = p.id === selectedPlanId;
                return (
                  <div
                    key={p.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <button
                      onClick={() => handleSelectPlan(p)}
                      className="text-left font-medium truncate max-w-[200px]"
                    >
                      {p.team} vs. {p.opponent} ({p.matchDate})
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteConfirmPlanId(p.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 transition-colors ml-1"
                      title="Spieltagsplan löschen"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Match Header Form Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 pt-2">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Mannschaft</label>
            <select
              value={team}
              onChange={(e) => setTeam(e.target.value)}
              className="w-full text-xs font-semibold rounded-lg border border-slate-200 bg-white p-2 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              {teamOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Spieldatum</label>
            <Input
              type="date"
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
              className="h-9 text-xs font-medium"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Gegner</label>
            <Input
              type="text"
              placeholder="z. B. VfL Bochum U17"
              value={opponent}
              onChange={(e) => {
                setOpponent(e.target.value);
                if (prepNotice && e.target.value.trim()) {
                  setPrepNotice(null);
                }
              }}
              className={`h-9 text-xs font-medium ${prepNotice && !opponent.trim() ? "border-rose-300 ring-1 ring-rose-300" : ""}`}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Spielort / Heimrecht</label>
            <div className="flex rounded-lg border border-slate-200 overflow-hidden h-9 p-0.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setIsHomeMatch(true)}
                className={`flex-1 text-xs font-semibold rounded-lg transition-colors ${
                  isHomeMatch ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Heim
              </button>
              <button
                type="button"
                onClick={() => setIsHomeMatch(false)}
                className={`flex-1 text-xs font-semibold rounded-lg transition-colors ${
                  !isHomeMatch ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Auswärts
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Anpfiff</label>
            <Input
              type="time"
              value={matchKickoffTime}
              onChange={(e) => setMatchKickoffTime(e.target.value)}
              className="h-9 text-xs font-medium"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Ort / Platz</label>
            <Input
              type="text"
              placeholder="z. B. Rasenplatz 1 / Hauptarena"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Besprechungsbeginn</label>
            <Input
              type="time"
              value={meetingStartTime}
              onChange={(e) => setMeetingStartTime(e.target.value)}
              className="h-9 text-xs font-medium"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Platz- / Wetternotiz</label>
            <Input
              type="text"
              placeholder="z. B. tiefer Rasen, nass, Regenjacke"
              value={weatherOrPitch}
              onChange={(e) => setWeatherOrPitch(e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        </div>
      </div>

      {/* ----------------- PERIODIZATION WEEKLY GOAL BRIDGE ----------------- */}
      {linkedPeriodizationData && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border border-emerald-200/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs print:hidden">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
              <Layers size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                <span>Trainingswoche {linkedPeriodizationData.weekNumber} ({team}) synchronisiert</span>
                <span className="text-emerald-400">·</span>
                <span className="text-emerald-700 font-semibold">{linkedPeriodizationData.gamePhase}</span>
              </div>
              <p className="text-xs text-slate-700 font-medium mt-0.5">
                Wochenschwerpunkt: <strong className="text-slate-900">{linkedPeriodizationData.weeklyGoal}</strong>
                {linkedPeriodizationData.tacticalPrinciples?.length > 0 && (
                  <span className="text-slate-600 ml-1">
                    ({linkedPeriodizationData.tacticalPrinciples.join(", ")})
                  </span>
                )}
              </p>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={handleAdoptWeeklyGoal}
            className="text-xs font-bold bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-100 hover:text-emerald-800 shrink-0 gap-1.5 cursor-pointer shadow-xs"
          >
            <Sparkles size={14} className="text-emerald-600" />
            In Hauptteil der Besprechung übernehmen
          </Button>
        </div>
      )}

      {/* ----------------- DIE 3 PHASEN DER KABINENBESPRECHUNG ----------------- */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              Dramaturgie der Kabinenbesprechung
            </h2>
            <span className="text-xs font-medium text-slate-500 font-mono tabular-nums">
              (Dauer: ca. {(introduction.durationMinutes || 3) + (mainPart.durationMinutes || 7) + (conclusion.durationMinutes || 2)} Min.)
            </span>
          </div>
          <div className="text-xs text-slate-400 hidden sm:block">
            NLZ-Standard: Maximal 10–12 Minuten, klare Reizreduktion
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* 1. EINLEITUNG */}
          <PhaseCard
            number="01"
            title="Einleitung"
            subtitle="Einstimmung & Fokus"
            badgeColor="text-slate-600 bg-slate-100"
            durationMinutes={introduction.durationMinutes || 3}
            onDurationChange={(val) => setIntroduction({ ...introduction, durationMinutes: val })}
            goal={introduction.goal}
            onGoalChange={(val) => setIntroduction({ ...introduction, goal: val })}
            placeholderGoal="z. B. Fokus & mentale Einstimmung"
            method={introduction.method}
            onMethodChange={(val) => setIntroduction({ ...introduction, method: val })}
            placeholderMethod="z. B. Ruhe, Ansprache, Blickkontakt"
            notes={introduction.notes}
            onNotesChange={(val) => setIntroduction({ ...introduction, notes: val })}
            placeholderNotes="Stichpunkte für die ersten 2-3 Minuten... z. B. 'Jeder atmet 30 Sekunden durch, Handys weg, voller Blickkontakt. Wir wissen genau, worauf es heute ankommt.'"
          />

          {/* 2. HAUPTTEIL */}
          <PhaseCard
            number="02"
            title="Hauptteil"
            subtitle="Taktik & Wochenthema"
            badgeColor="text-emerald-700 bg-emerald-100"
            durationMinutes={mainPart.durationMinutes || 7}
            onDurationChange={(val) => setMainPart({ ...mainPart, durationMinutes: val })}
            goal={mainPart.goal}
            onGoalChange={(val) => setMainPart({ ...mainPart, goal: val })}
            placeholderGoal="z. B. Taktische Schwerpunkte & Reizreduktion"
            method={mainPart.method}
            onMethodChange={(val) => setMainPart({ ...mainPart, method: val })}
            placeholderMethod="z. B. Taktiktafel, 2-3 Kernbotschaften"
            notes={mainPart.notes}
            onNotesChange={(val) => setMainPart({ ...mainPart, notes: val })}
            placeholderNotes="Maximal 2-3 Kernbotschaften... z. B. '1. Ballverlust Zone 3: sofortiges Nachsetzen im 3-Sekunden-Fenster. 2. Gegen deren 4-4-2: Flügelverlagerung mit offenem Fuß.'"
          />

          {/* 3. SCHLUSS */}
          <PhaseCard
            number="03"
            title="Schluss"
            subtitle="Commitment & Rausgehen"
            badgeColor="text-amber-700 bg-amber-100"
            durationMinutes={conclusion.durationMinutes || 2}
            onDurationChange={(val) => setConclusion({ ...conclusion, durationMinutes: val })}
            goal={conclusion.goal}
            onGoalChange={(val) => setConclusion({ ...conclusion, goal: val })}
            placeholderGoal="z. B. Emotionales Commitment & Energie"
            method={conclusion.method}
            onMethodChange={(val) => setConclusion({ ...conclusion, method: val })}
            placeholderMethod="z. B. Kreisbildung, Schlachtruf, Appell"
            notes={conclusion.notes}
            onNotesChange={(val) => setConclusion({ ...conclusion, notes: val })}
            placeholderNotes="Letzter Impuls vor dem Gang zum Aufwärmen... z. B. 'Gemeinsam als Einheit, mutig von der ersten Minute an! Kreis bilden, Schlachtruf.'"
          />
        </div>
      </div>

      {/* ----------------- ABLAUF-TIMELINE (MATCHDAY SCHEDULE) ----------------- */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-emerald-600" />
              <h3 className="text-base font-black text-slate-900 tracking-tight">
                Spieltags-Timeline (Ablauf vom Treffpunkt bis Anpfiff)
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Organisatorischer Zeitplan für Betreuer, Trainerteam und Spieler.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleResetTimeline}
              className="text-xs text-slate-500 hover:text-slate-700 gap-1 cursor-pointer"
            >
              <RotateCcw size={12} />
              Standardablauf
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAddTimelineItem}
              className="text-xs font-bold gap-1 border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <Plus size={14} className="text-emerald-600" />
              Station hinzufügen
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          {timeline.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50/70 border border-slate-200/80 hover:bg-slate-100/60 transition-colors"
            >
              <div className="w-6 text-center text-xs font-bold text-slate-400 font-mono">
                {idx + 1}.
              </div>

              <div className="w-24 shrink-0">
                <Input
                  type="time"
                  value={item.time}
                  onChange={(e) => handleUpdateTimelineItem(item.id, "time", e.target.value)}
                  className="h-8 text-xs font-bold text-slate-900 bg-white"
                />
              </div>

              <div className="flex-1 min-w-[150px]">
                <Input
                  type="text"
                  placeholder="Stationsname (z. B. Taktikbesprechung)"
                  value={item.title}
                  onChange={(e) => handleUpdateTimelineItem(item.id, "title", e.target.value)}
                  className="h-8 text-xs font-semibold text-slate-900 bg-white"
                />
              </div>

              <div className="w-32 hidden sm:block shrink-0">
                <Input
                  type="text"
                  placeholder="Ort (z. B. Kabine)"
                  value={item.location || ""}
                  onChange={(e) => handleUpdateTimelineItem(item.id, "location", e.target.value)}
                  className="h-8 text-xs text-slate-600 bg-white"
                />
              </div>

              <div className="flex-1 hidden md:block">
                <Input
                  type="text"
                  placeholder="Details / Bemerkungen"
                  value={item.notes || ""}
                  onChange={(e) => handleUpdateTimelineItem(item.id, "notes", e.target.value)}
                  className="h-8 text-xs text-slate-500 bg-white"
                />
              </div>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleRemoveTimelineItem(item.id)}
                className="h-8 w-8 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <Trash2 size={14} />
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* ----------------- DRUCK-VORSCHAU / MODAL ----------------- */}
      <Dialog open={isPrintModalOpen} onOpenChange={setIsPrintModalOpen}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl max-h-[90vh] flex flex-col gap-0 print:max-h-none print:border-none print:shadow-none">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 shrink-0 print:hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                  Druckausgabe & Kabinenaushang
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5 text-left">
                  Wähle zwischen dem kompakten Trainer-Spickzettel oder dem Kabinenaushang für das Team.
                </p>
              </div>

              <div className="inline-flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setPrintMode("coach_cheat_sheet")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    printMode === "coach_cheat_sheet"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Trainer-Spickzettel
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMode("team_locker_sheet")}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    printMode === "team_locker_sheet"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Kabinenaushang Team
                </button>
              </div>
            </div>
          </DialogHeader>

          {/* Printable Preview Container */}
          <div className="flex-1 overflow-y-auto p-6 bg-slate-50/40 print:p-0 print:bg-white print:overflow-visible">
            <div className="border border-slate-200/80 rounded-xl p-6 bg-white print:p-0 print:border-none">
            {printMode === "coach_cheat_sheet" ? (
              // 1. COACH CHEAT SHEET (DIN A4 COMPACT)
              <div className="space-y-5 text-slate-900 font-sans">
                {/* Header Strip */}
                <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-end">
                  <div>
                    <span className="text-[11px] font-black tracking-wider uppercase text-emerald-700">
                      MATCHDAY PREPARATION · TRAINER-LEITFADEN
                    </span>
                    <h1 className="text-2xl font-black text-slate-900 mt-0.5">
                      {team} vs. {opponent || "Gegner"}
                    </h1>
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 mt-1">
                      <span>📅 {matchDate}</span>
                      <span>·</span>
                      <span>⏰ Anpfiff: {matchKickoffTime} Uhr</span>
                      <span>·</span>
                      <span>📍 {isHomeMatch ? "Heimspiel" : "Auswärts"} ({location})</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-500 block">Besprechung</span>
                    <span className="text-lg font-black font-mono text-slate-900">{meetingStartTime} Uhr</span>
                  </div>
                </div>

                {/* 3 Phases Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                  {/* Phase 1 */}
                  <div className="border border-slate-300 rounded-xl p-3.5 space-y-2 bg-slate-50/40">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-xs font-black text-slate-900 uppercase">01. Einleitung</span>
                      <span className="text-[11px] font-bold text-slate-500 font-mono">{introduction.durationMinutes || 3} Min.</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Ziel:</span>
                      <p className="text-xs font-bold text-slate-800">{introduction.goal}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Methode:</span>
                      <p className="text-xs text-slate-700 font-medium">{introduction.method}</p>
                    </div>
                    <div className="pt-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Trainer-Notizen:</span>
                      <pre className="text-xs text-slate-900 whitespace-pre-wrap font-sans mt-0.5 leading-relaxed bg-white p-2 rounded-lg border border-slate-200">
                        {introduction.notes || "Keine Notizen hinterlegt."}
                      </pre>
                    </div>
                  </div>

                  {/* Phase 2 */}
                  <div className="border-2 border-emerald-600/40 rounded-xl p-3.5 space-y-2 bg-emerald-50/20">
                    <div className="flex items-center justify-between border-b border-emerald-200 pb-1.5">
                      <span className="text-xs font-black text-emerald-950 uppercase">02. Hauptteil</span>
                      <span className="text-[11px] font-bold text-emerald-700 font-mono">{mainPart.durationMinutes || 7} Min.</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Ziel:</span>
                      <p className="text-xs font-bold text-slate-800">{mainPart.goal}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Methode:</span>
                      <p className="text-xs text-slate-700 font-medium">{mainPart.method}</p>
                    </div>
                    <div className="pt-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Taktik & Wochenthema:</span>
                      <pre className="text-xs text-slate-900 whitespace-pre-wrap font-sans mt-0.5 leading-relaxed bg-white p-2 rounded-lg border border-slate-200">
                        {mainPart.notes || "Keine Notizen hinterlegt."}
                      </pre>
                    </div>
                  </div>

                  {/* Phase 3 */}
                  <div className="border border-slate-300 rounded-xl p-3.5 space-y-2 bg-slate-50/40">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-xs font-black text-slate-900 uppercase">03. Schluss</span>
                      <span className="text-[11px] font-bold text-slate-500 font-mono">{conclusion.durationMinutes || 2} Min.</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Ziel:</span>
                      <p className="text-xs font-bold text-slate-800">{conclusion.goal}</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Methode:</span>
                      <p className="text-xs text-slate-700 font-medium">{conclusion.method}</p>
                    </div>
                    <div className="pt-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Finaler Impuls:</span>
                      <pre className="text-xs text-slate-900 whitespace-pre-wrap font-sans mt-0.5 leading-relaxed bg-white p-2 rounded-lg border border-slate-200">
                        {conclusion.notes || "Keine Notizen hinterlegt."}
                      </pre>
                    </div>
                  </div>
                </div>

                {/* Timeline Strip */}
                <div className="border-t border-slate-200 pt-3">
                  <span className="text-xs font-black text-slate-900 uppercase tracking-wider block mb-2">
                    Ablauf-Timeline
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {timeline.slice(0, 8).map((item) => (
                      <div key={item.id} className="p-2 border border-slate-200 rounded-lg bg-slate-50 text-xs">
                        <span className="font-mono font-bold text-emerald-700">{item.time}</span>
                        <p className="font-semibold text-slate-900 truncate">{item.title}</p>
                        {item.location && <p className="text-[11px] text-slate-500 truncate">{item.location}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              // 2. TEAM LOCKER ROOM SHEET (FOR LOCKER DOOR / WALL)
              <div className="space-y-6 text-slate-900 p-2">
                <div className="text-center border-b-2 border-slate-900 pb-4">
                  <span className="text-xs font-black tracking-widest uppercase text-emerald-600 block">
                    KABINENAUSHANG · SPIELTAG
                  </span>
                  <h1 className="text-3xl font-black text-slate-900 mt-1">
                    {team} vs. {opponent || "Gegner"}
                  </h1>
                  <p className="text-sm font-bold text-slate-600 mt-1">
                    Anpfiff: <span className="font-mono">{matchKickoffTime} Uhr</span> · {location}
                  </p>
                </div>

                {/* Big Timeline Table */}
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 mb-2">
                    Zeitplan & Ablauf
                  </h3>
                  <div className="border border-slate-300 rounded-xl overflow-hidden divide-y divide-slate-200">
                    {timeline.map((item) => (
                      <div key={item.id} className="flex items-center justify-between p-3 text-sm">
                        <div className="flex items-center gap-4">
                          <span className="font-mono font-black text-emerald-700 text-base w-16">
                            {item.time}
                          </span>
                          <div>
                            <span className="font-bold text-slate-900">{item.title}</span>
                            {item.notes && <p className="text-xs text-slate-500">{item.notes}</p>}
                          </div>
                        </div>
                        {item.location && (
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg">
                            {item.location}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Team Focus */}
                <div className="border-2 border-slate-900 rounded-2xl p-4 bg-slate-50">
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 mb-1">
                    Schlüsselbotschaften für das Spiel
                  </h3>
                  <p className="text-sm font-bold text-slate-900 leading-relaxed whitespace-pre-wrap">
                    {mainPart.notes || "Voller Fokus auf die eigenen Stärken & geschlossenes Auftreten!"}
                  </p>
                </div>
              </div>
            )}
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between sm:justify-between w-full shrink-0 print:hidden">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPrintModalOpen(false)}
              className="text-xs font-medium rounded-xl h-9 px-4 border-slate-200 text-slate-700 cursor-pointer"
            >
              Schließen
            </Button>
            <Button
              size="sm"
              onClick={handleTriggerPrint}
              className="text-xs font-semibold gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-9 px-4 cursor-pointer"
            >
              <Printer size={14} />
              Jetzt drucken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ----------------- DELETE CONFIRMATION MODAL ----------------- */}
      <Dialog open={!!deleteConfirmPlanId} onOpenChange={(open) => !open && setDeleteConfirmPlanId(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 flex items-center justify-center shrink-0 mt-0.5">
                <Trash2 className="w-4.5 h-4.5" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight text-left">
                  Spieltagsplan wirklich löschen?
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5 text-left">
                  Aktion kann nicht rückgängig gemacht werden
                </p>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6">
            <p className="text-xs text-slate-600 leading-relaxed">
              Möchtest du diesen gespeicherten Spieltag unwiderruflich aus der Datenbank entfernen?
            </p>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeleteConfirmPlanId(null)}
              className="text-xs font-medium rounded-xl h-9 px-4 border-slate-200 text-slate-700 cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              size="sm"
              onClick={handleDeletePlan}
              className="text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-9 px-4 cursor-pointer"
            >
              Ja, Plan löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={isResetTimelineConfirmOpen}
        onClose={() => setIsResetTimelineConfirmOpen(false)}
        onConfirm={() => {
          setTimeline(DEFAULT_TIMELINE_PRESET);
          setIsResetTimelineConfirmOpen(false);
        }}
        title="Ablauf-Timeline zurücksetzen?"
        message="Möchtest du die Ablauf-Timeline wirklich auf die Standardwerte zurücksetzen?"
        confirmLabel="Zurücksetzen"
        cancelLabel="Abbrechen"
        variant="warning"
      />
    </div>
  );
}

interface PhaseCardProps {
  number: string;
  title: string;
  subtitle: string;
  badgeColor: string;
  durationMinutes: number;
  onDurationChange: (dur: number) => void;
  goal: string;
  onGoalChange: (g: string) => void;
  placeholderGoal?: string;
  method: string;
  onMethodChange: (m: string) => void;
  placeholderMethod?: string;
  notes: string;
  onNotesChange: (n: string) => void;
  placeholderNotes: string;
}

function PhaseCard({
  number,
  title,
  subtitle,
  badgeColor,
  durationMinutes,
  onDurationChange,
  goal,
  onGoalChange,
  placeholderGoal,
  method,
  onMethodChange,
  placeholderMethod,
  notes,
  onNotesChange,
  placeholderNotes,
}: PhaseCardProps) {
  return (
    <Card className="p-4 border border-slate-200 rounded-2xl bg-white shadow-xs flex flex-col justify-between space-y-4">
      <div className="space-y-3.5">
        {/* Phase Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-black text-emerald-600">{number}.</span>
              <h3 className="text-base font-black text-slate-900 tracking-tight">{title}</h3>
            </div>
            <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400">Dauer:</span>
            <div className="flex items-center gap-1">
              <Input
                type="number"
                min={1}
                max={30}
                value={durationMinutes}
                onChange={(e) => onDurationChange(parseInt(e.target.value) || 1)}
                className="w-12 h-7 text-xs font-bold text-center p-0.5"
              />
              <span className="text-xs font-semibold text-slate-500">Min.</span>
            </div>
          </div>
        </div>

        {/* Ziel Field (Freifeld) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold text-slate-700">1. Ziel der Phase</label>
            <span className="text-[10px] text-slate-400 font-medium">Was soll erreicht werden?</span>
          </div>

          <Input
            type="text"
            value={goal}
            onChange={(e) => onGoalChange(e.target.value)}
            placeholder={placeholderGoal || "Ziel formulieren..."}
            className="h-8 text-xs font-semibold text-slate-900 bg-white"
          />
        </div>

        {/* Methode Field (Freifeld) */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-[11px] font-bold text-slate-700">2. Methode</label>
            <span className="text-[10px] text-slate-400 font-medium">Wie wird es vermittelt?</span>
          </div>

          <Input
            type="text"
            value={method}
            onChange={(e) => onMethodChange(e.target.value)}
            placeholder={placeholderMethod || "Methode..."}
            className="h-8 text-xs text-slate-800 bg-white"
          />
        </div>

        {/* Notizen / Stichpunkte */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-slate-700">3. Trainer-Notizen & Kernpunkte</label>
            <span className="text-[10px] text-slate-400 font-medium">Spickzettel</span>
          </div>

          <textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder={placeholderNotes}
            rows={7}
            className="w-full text-xs font-sans text-slate-900 rounded-lg border border-slate-200 p-2.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 leading-relaxed resize-y"
          />
        </div>
      </div>
    </Card>
  );
}
