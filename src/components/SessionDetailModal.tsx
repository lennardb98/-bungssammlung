import React, { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { TrainingSession, Exercise, PeriodizationPlan } from "@/types";
import {
  Calendar,
  Users,
  FileText,
  Activity,
  Shield,
  Target,
  RefreshCcw,
  Lightbulb,
  Clock,
  Download,
  Share2,
  Edit,
  Trash2,
  Check,
  PenTool,
  ClipboardList,
  Megaphone
} from "lucide-react";
import { getSessionShareLink, generateSessionHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { parseGamePhase, GAME_PHASES_DATA } from "../lib/gamePhases";
import { getCategoryDurations, getCategoryLabel } from "../lib/sessionUtils";
import { subscribeToExercises, subscribeToPeriodizationPlans, updateSession } from "@/lib/db";
import { getTeamQuestions } from "./SessionsTab";
import { useAuth } from "./AuthProvider";

export interface SessionDetailModalProps {
  session: TrainingSession | null;
  isOpen?: boolean;
  onClose: () => void;
  onEditSession?: (session: TrainingSession) => void;
  onDeleteSession?: (sessionId: string) => void;
  exercises?: Exercise[];
  plans?: PeriodizationPlan[];
}

export function SessionDetailModal({
  session,
  isOpen,
  onClose,
  onEditSession,
  onDeleteSession,
  exercises: propExercises,
  plans: propPlans,
}: SessionDetailModalProps) {
  const { user, isSuperuser } = useAuth();
  const [currentSession, setCurrentSession] = useState<TrainingSession | null>(session);
  const [sessionDetailTab, setSessionDetailTab] = useState<"exercises" | "questions">("exercises");
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showCopiedNotice, setShowCopiedNotice] = useState(false);

  // Team questions state
  const [isEditingQs, setIsEditingQs] = useState(false);
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [tempQs, setTempQs] = useState<string[]>([]);

  // Local subscriptions if props not passed
  const [localExercises, setLocalExercises] = useState<Exercise[]>([]);
  const [localPlans, setLocalPlans] = useState<PeriodizationPlan[]>([]);

  useEffect(() => {
    setCurrentSession(session);
    setCurrentExerciseIndex(0);
    setSessionDetailTab("exercises");
    setIsEditingQs(false);
    setCopiedLink(false);
    setShowCopiedNotice(false);
  }, [session]);

  useEffect(() => {
    if (!propExercises || propExercises.length === 0) {
      const unsub = subscribeToExercises(setLocalExercises);
      return () => unsub();
    }
  }, [propExercises]);

  useEffect(() => {
    if (!propPlans || propPlans.length === 0) {
      const unsub = subscribeToPeriodizationPlans(setLocalPlans);
      return () => unsub();
    }
  }, [propPlans]);

  const allExercises = useMemo(() => {
    return propExercises && propExercises.length > 0 ? propExercises : localExercises;
  }, [propExercises, localExercises]);

  const allPlans = useMemo(() => {
    return propPlans && propPlans.length > 0 ? propPlans : localPlans;
  }, [propPlans, localPlans]);

  // Questions setup
  useEffect(() => {
    if (currentSession) {
      const teamName = currentSession.team || "Allgemein";
      const defaultQs = getTeamQuestions(teamName);
      const storageKey = `team_questions_${teamName}`;
      try {
        const saved = localStorage.getItem(storageKey);
        const qs = saved ? JSON.parse(saved) : defaultQs;
        setCustomQuestions(qs);
        setTempQs(qs);
      } catch {
        setCustomQuestions(defaultQs);
        setTempQs(defaultQs);
      }
      setIsEditingQs(false);
    }
  }, [currentSession]);

  // Weekly goal resolution
  const selectedSessionLinkedPlan = useMemo(() => {
    if (!currentSession?.periodizationLink?.planId) return null;
    return allPlans.find(p => p.id === currentSession.periodizationLink?.planId) || null;
  }, [currentSession?.periodizationLink?.planId, allPlans]);

  const selectedSessionLinkedWeek = useMemo(() => {
    if (!selectedSessionLinkedPlan) return null;
    return (
      (selectedSessionLinkedPlan.weeks || []).find(
        w => w.id === currentSession?.periodizationLink?.weekId || w.weekNumber === currentSession?.periodizationLink?.weekNumber
      ) || null
    );
  }, [selectedSessionLinkedPlan, currentSession?.periodizationLink?.weekId, currentSession?.periodizationLink?.weekNumber]);

  const selectedSessionWeeklyGoal = useMemo(() => {
    return (
      currentSession?.weeklyGoal ||
      currentSession?.periodizationLink?.weeklyGoal ||
      selectedSessionLinkedWeek?.weeklyGoal?.goalDescription ||
      selectedSessionLinkedWeek?.learningGoal ||
      selectedSessionLinkedWeek?.tacticalFocus ||
      ""
    );
  }, [currentSession, selectedSessionLinkedWeek]);

  if (!currentSession) return null;

  const showModal = isOpen !== undefined ? isOpen : Boolean(currentSession);

  const handleShare = () => {
    if (!currentSession) return;
    const sessionExs = (currentSession.exerciseIds || []).flatMap(id => {
      if (Array.isArray(id)) {
        return id.map(subId => allExercises.find(ex => ex.id === subId)).filter(Boolean);
      }
      return allExercises.find(ex => ex.id === id);
    }).filter(Boolean) as Exercise[];

    const url = getSessionShareLink(currentSession, sessionExs);
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setShowCopiedNotice(true);
    setTimeout(() => setCopiedLink(false), 2500);
    setTimeout(() => setShowCopiedNotice(false), 4500);
  };

  const handleDownloadOfflineHtml = () => {
    if (!currentSession) return;
    const sessionExs = (currentSession.exerciseIds || []).flatMap(id => {
      if (Array.isArray(id)) {
        return id.map(subId => allExercises.find(ex => ex.id === subId)).filter(Boolean);
      }
      return allExercises.find(ex => ex.id === id);
    }).filter(Boolean) as Exercise[];

    const html = generateSessionHtml(currentSession, sessionExs);
    const safeFilename = `${(currentSession.team || "Training").replace(/\s+/g, "_")}_${currentSession.date}.html`;
    downloadStandaloneHtml(safeFilename, html);
  };

  const renderCategoryDurationsBanner = (sess: TrainingSession) => {
    const cd = getCategoryDurations(sess, allExercises);
    const totalCd = (Number(cd.aufwaermen || 0) + Number(cd.athletik || 0) + Number(cd.spielen || 0) + Number(cd.ueben || 0));
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm mb-6 space-y-3 font-sans max-w-4xl mx-auto">
        <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" /> Geplante Brutto Trainingszeit
          </h3>
          <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
            Gesamt: {totalCd} Min.
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-amber-900">🔥 Aufwärmen</span>
            <span className="font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">{cd.aufwaermen || 0} Min.</span>
          </div>
          <div className="bg-teal-50/80 border border-teal-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-teal-900">🏃 Athletik</span>
            <span className="font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">{cd.athletik || 0} Min.</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-blue-900">⚽ Spielen</span>
            <span className="font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md">{cd.spielen || 0} Min.</span>
          </div>
          <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-indigo-900">🎯 Üben</span>
            <span className="font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded-md">{cd.ueben || 0} Min.</span>
          </div>
        </div>
      </div>
    );
  };

  const renderSingleExerciseContent = (item: string | string[], idx: number, _totalCount: number) => {
    if (!item) {
      return <div className="text-center text-slate-500 py-8 font-bold italic">Übung nicht gefunden.</div>;
    }

    if (Array.isArray(item)) {
      return (
        <div className="w-full mx-auto space-y-6">
          <div className="flex items-center justify-between border-b pb-2">
            <h2 className="text-lg md:text-xl font-bold text-emerald-900 flex items-center gap-2">
              <Users className="w-5 h-5" /> {idx + 1}. Gruppen-Split
            </h2>
          </div>
          <div className="flex flex-col md:flex-row gap-6">
            {item.map((splitId, splitIdx) => {
              if (typeof splitId !== 'string') return null;
              const specificNote = currentSession.exerciseNotes?.[splitId];
              if (splitId.startsWith('text:')) {
                const customText = splitId.substring(5);
                return (
                  <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-blue-200 rounded-xl p-4 bg-blue-50/10">
                    <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Gruppe {splitIdx + 1} (Freitext)</div>
                    {specificNote && (
                      <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 shadow-sm">
                        <h3 className="font-bold text-blue-900 mb-1 flex items-center gap-2 text-xs">
                          <FileText className="w-3 h-3" /> Notizen
                        </h3>
                        <p className="text-blue-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">{customText}</h3>
                      <div className="flex items-center gap-1.5">
                        {currentSession.exerciseCategories?.[splitId] ? (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[10px] font-medium border border-slate-200">
                            {getCategoryLabel(currentSession.exerciseCategories[splitId])}
                          </span>
                        ) : null}
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-[10px] font-medium">Freitext</span>
                      </div>
                    </div>
                    {currentSession.exerciseSketches?.[splitId] && (
                      <div className="rounded-lg overflow-hidden border border-slate-200 bg-white p-2 flex justify-center">
                        <img src={currentSession.exerciseSketches[splitId]} alt="Skizze" className="max-h-40 object-contain rounded" />
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4 text-xs font-mono mt-auto">
                      {currentSession.exerciseDurations?.[splitId] ? (
                        <div>
                          <span className="text-slate-500 block text-[10px] font-semibold uppercase">Dauer</span>
                          <span className="font-medium">{currentSession.exerciseDurations[splitId]} Min.</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }
              const ex = allExercises.find(e => e.id === splitId);
              if (!ex) return (
                <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-400 italic border rounded-xl border-dashed">
                  Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                </div>
              );
              return (
                <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-slate-200 rounded-xl p-4 bg-white">
                  <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Gruppe {splitIdx + 1}</div>
                  {specificNote && (
                    <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100 shadow-sm">
                      <h3 className="font-bold text-emerald-900 mb-1 flex items-center gap-2 text-xs">
                        <FileText className="w-3 h-3" /> Notizen
                      </h3>
                      <p className="text-emerald-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">{ex.name}</h3>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-[10px] font-medium">{ex.phase}</span>
                  </div>
                  {currentSession.exerciseSketches?.[splitId] ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center">
                        <span className="text-[10px] font-bold text-blue-600 mb-1 flex items-center gap-1">
                          <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                        </span>
                        <img src={currentSession.exerciseSketches[splitId]} alt={ex.name} className="max-w-full max-h-[150px] object-contain rounded" />
                      </div>
                    </div>
                  ) : ex.frames && ex.frames.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
                      {ex.frames.map((frame, fIdx) => (
                        <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                          <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                            <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                            <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : ex.image ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                        <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                      </div>
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-4 text-xs">
                    {ex.players && (
                      <div>
                        <span className="text-slate-500 block text-[10px] font-semibold uppercase">Spieler</span>
                        <span className="font-medium">{ex.players}</span>
                      </div>
                    )}
                    {ex.type && (
                      <div>
                        <span className="text-slate-500 block text-[10px] font-semibold uppercase">Typ</span>
                        <span className="font-medium">{ex.type}</span>
                      </div>
                    )}
                  </div>
                  {(() => {
                    const effectiveProcedure = currentSession.exerciseProcedure?.[splitId] !== undefined
                      ? currentSession.exerciseProcedure[splitId]
                      : ex.procedure;
                    const isCustomProcedure = currentSession.exerciseProcedure?.[splitId] !== undefined && currentSession.exerciseProcedure[splitId] !== ex.procedure;
                    const effectiveCoaching = currentSession.exerciseCoaching?.[splitId] !== undefined
                      ? currentSession.exerciseCoaching[splitId]
                      : ex.coaching;
                    const isCustomCoaching = currentSession.exerciseCoaching?.[splitId] !== undefined && currentSession.exerciseCoaching[splitId] !== ex.coaching;

                    return (
                      <div className="space-y-2 mt-2">
                        {effectiveProcedure && (
                          <div>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-slate-500 block text-[10px] font-semibold uppercase">Ablauf</span>
                              {isCustomProcedure && (
                                <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">Angepasst</span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-slate-700 text-xs leading-relaxed">{effectiveProcedure}</p>
                          </div>
                        )}
                        {effectiveCoaching && (
                          <div>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-slate-500 block text-[10px] font-semibold uppercase">Coachingpunkte</span>
                              {isCustomCoaching && (
                                <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">Angepasst</span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-slate-700 text-xs leading-relaxed">{effectiveCoaching}</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const exId = item as string;
    if (typeof exId !== 'string') return null;
    const specificNote = currentSession.exerciseNotes?.[exId];
    if (exId.startsWith('text:')) {
      const customText = exId.substring(5);
      return (
        <div className="w-full mx-auto space-y-4">
          {specificNote && (
            <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 shadow-sm animate-in fade-in-50 duration-200">
              <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-500" /> Notizen für diese Übung
              </h3>
              <p className="text-slate-700 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
            </div>
          )}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{idx + 1}. {customText}</h2>
            <div className="flex items-center gap-2">
              {currentSession.exerciseCategories?.[exId] ? (
                <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-medium border border-slate-200">
                  {getCategoryLabel(currentSession.exerciseCategories[exId])}
                </span>
              ) : null}
              <span className="px-3 py-1 bg-blue-100 text-blue-600 rounded-full text-xs font-medium">Freitext-Übung</span>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row gap-8 items-start w-full">
              <div className="w-full">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><FileText className="w-4 h-4 text-slate-400" /> Übungsbeschreibung (Freitext)</span>
                    <span className="font-medium text-slate-900 text-sm whitespace-pre-wrap leading-relaxed">{customText}</span>
                  </div>
                  {currentSession.exerciseSketches?.[exId] && (
                    <div className="col-span-2 rounded-xl overflow-hidden border border-slate-200 bg-white p-3 flex justify-center shadow-xs">
                      <img src={currentSession.exerciseSketches[exId]} alt="Skizze" className="max-h-64 object-contain rounded-lg" />
                    </div>
                  )}
                  {currentSession.exerciseDurations?.[exId] ? (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-400" /> Dauer</span>
                      <span className="font-medium text-slate-900">{currentSession.exerciseDurations[exId]} Min.</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const ex = allExercises.find(e => e.id === exId);
    if (!ex) return <div className="text-center text-slate-500 mt-10">Übung nicht gefunden</div>;
    return (
      <div className="w-full mx-auto space-y-4">
        {specificNote && (
          <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
            <h3 className="font-bold text-emerald-900 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Notizen für diese Übung
            </h3>
            <p className="text-emerald-800 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
          </div>
        )}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">{idx + 1}. {ex.name}</h2>
          <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">{ex.phase}</span>
        </div>
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left Column: Image */}
            {currentSession.exerciseSketches?.[exId] ? (
              <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                <div className="rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center">
                  <span className="text-xs font-bold text-blue-600 mb-1.5 flex items-center gap-1.5">
                    <PenTool size={13} /> Abgewandelte Skizze (für diese Einheit)
                  </span>
                  <img src={currentSession.exerciseSketches[exId]} alt={ex.name} className="max-w-full max-h-[220px] object-contain rounded-lg" />
                </div>
              </div>
            ) : ex.frames && ex.frames.length > 0 ? (
              <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full">
                {ex.frames.map((frame, fIdx) => (
                  <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                      <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                      <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : ex.image ? (
              <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                  <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                </div>
              </div>
            ) : null}

            {/* Right Column: Details Grid */}
            <div className={(ex.frames && ex.frames.length > 0) || ex.image ? "lg:w-1/2 w-full" : "w-full"}>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {ex.goal && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Trainingsziel</span>
                    <span className="font-medium text-slate-900">{ex.goal}</span>
                  </div>
                )}
                {ex.type && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> Trainingstyp</span>
                    <span className="font-medium text-slate-900">{ex.type}</span>
                  </div>
                )}
                {ex.players && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Spieleranzahl</span>
                    <span className="font-medium text-slate-900">{ex.players}</span>
                  </div>
                )}
                {ex.phase && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><RefreshCcw className="w-3.5 h-3.5" /> Trainingsphase</span>
                    <span className="font-medium text-slate-900">{ex.phase}</span>
                  </div>
                )}
                {currentSession.exerciseDurations?.[exId] ? (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Dauer</span>
                    <span className="font-medium text-slate-900">{currentSession.exerciseDurations[exId]} Min.</span>
                  </div>
                ) : null}
                {ex.gamePhase && (
                  <div className="flex flex-col gap-1 p-2.5 bg-blue-50/60 rounded-lg border border-blue-150 col-span-2">
                    <span className="text-[10px] font-semibold text-blue-700 uppercase tracking-wider flex items-center gap-1"><RefreshCcw className="w-3.5 h-3.5 text-blue-600" /> Spielphase</span>
                    {(() => {
                      const parsed = parseGamePhase(ex.gamePhase);
                      const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-blue-950">
                          {phaseData?.icon && <span>{phaseData.icon}</span>}
                          <span className="font-bold">{parsed.mainPhase || ex.gamePhase}</span>
                          {parsed.subPhases.length > 0 && (
                            <span className="text-blue-700 font-medium">› {parsed.subPhases.join(", ")}</span>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
                {ex.principle && (
                  <div className="flex flex-col gap-1.5 p-2.5 bg-indigo-50/60 rounded-lg border border-indigo-150 col-span-2">
                    <span className="text-[10px] font-semibold text-indigo-700 uppercase tracking-wider flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5 text-indigo-600" /> Prinzipien</span>
                    <div className="flex flex-wrap gap-1">
                      {(Array.isArray(ex.principle) ? ex.principle : (typeof ex.principle === 'string' && ex.principle.includes(',') ? ex.principle.split(',').map(s => s.trim()) : [ex.principle])).filter(Boolean).map((p, pIdx) => (
                        <span key={pIdx} className="text-xs font-semibold text-indigo-900 bg-white/90 border border-indigo-200/80 px-2 py-0.5 rounded shadow-2xs">
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full Width: Text Areas */}
          <div className="space-y-4">
            {(() => {
              const effectiveProcedure = currentSession.exerciseProcedure?.[exId] !== undefined
                ? currentSession.exerciseProcedure[exId]
                : ex.procedure;
              const isCustomProcedure = currentSession.exerciseProcedure?.[exId] !== undefined && currentSession.exerciseProcedure[exId] !== ex.procedure;
              const effectiveCoaching = currentSession.exerciseCoaching?.[exId] !== undefined
                ? currentSession.exerciseCoaching[exId]
                : ex.coaching;
              const isCustomCoaching = currentSession.exerciseCoaching?.[exId] !== undefined && currentSession.exerciseCoaching[exId] !== ex.coaching;

              return (
                <>
                  {effectiveProcedure && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <div className="flex items-center justify-between mb-1.5">
                        <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                          <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center"><ClipboardList className="w-3 h-3" /></div>
                          Ablauf
                        </h3>
                        {isCustomProcedure && (
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                            Für diese Einheit angepasst
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{effectiveProcedure}</p>
                    </div>
                  )}
                  {ex.variations && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-xs">
                        <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">🔄</div>
                        Variationsmöglichkeiten
                      </h3>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{ex.variations}</p>
                    </div>
                  )}
                  {effectiveCoaching && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <div className="flex items-center justify-between mb-1.5">
                        <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                          <div className="w-5 h-5 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center"><Megaphone className="w-3 h-3" /></div>
                          Coachingpunkte
                        </h3>
                        {isCustomCoaching && (
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                            Für diese Einheit angepasst
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{effectiveCoaching}</p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      </div>
    );
  };

  return (
    <Dialog open={showModal} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] h-[95vh] md:h-[85vh] p-0 flex flex-col overflow-hidden bg-slate-50">
        <DialogHeader className="p-4 md:p-6 bg-white border-b border-slate-100 shrink-0">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pr-8 gap-4">
            <div>
              <DialogTitle className="text-xl md:text-2xl font-bold text-slate-900">
                {currentSession.team ? `${currentSession.team} – Training` : (currentSession.title || "Trainingseinheit")}
              </DialogTitle>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-sm text-slate-500">
                <span className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  {currentSession.date ? new Date(currentSession.date + (currentSession.date.includes('T') ? '' : 'T00:00:00')).toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : ""}
                </span>
                {currentSession.team && <span className="font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/60">{currentSession.team}</span>}
                {currentSession.gamePhase && (() => {
                  const parsed = parseGamePhase(currentSession.gamePhase);
                  const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                  return (
                    <div className="inline-flex flex-wrap items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800">
                      {phaseData?.icon && <span>{phaseData.icon}</span>}
                      <span>{parsed.mainPhase || currentSession.gamePhase}</span>
                      {parsed.subPhases.length > 0 && (
                        <>
                          <span className="text-slate-400">›</span>
                          <span className="text-slate-600 font-medium">{parsed.subPhases.join(", ")}</span>
                        </>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Action buttons toolbar */}
            <div className="flex items-center gap-1 shrink-0 bg-slate-50 p-1 rounded-xl border border-slate-150">
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 md:px-3 text-xs text-slate-600 hover:text-cyan-600 hover:bg-cyan-50 gap-1 rounded-lg cursor-pointer font-semibold transition-all"
                title="Als eigenständige, offline-fähige HTML herunterladen"
                onClick={handleDownloadOfflineHtml}
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline HTML</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                className={`h-8 px-2 md:px-3 text-xs gap-1 rounded-lg cursor-pointer font-semibold transition-all ${
                  copiedLink ? "text-emerald-700 bg-emerald-50 font-bold" : "text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
                }`}
                title="Datenbankfreien Direkt-Link kopieren"
                onClick={handleShare}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? "Kopiert!" : "Teilen"}</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 md:px-3 text-xs text-blue-700 bg-blue-50/80 hover:text-blue-800 hover:bg-blue-100/90 gap-1.5 rounded-lg cursor-pointer font-bold transition-all border border-blue-200/80 shadow-2xs"
                title="Einheit im Editor bearbeiten"
                onClick={() => {
                  if (onEditSession) {
                    onEditSession(currentSession);
                  }
                  window.dispatchEvent(
                    new CustomEvent("coachcanvas:edit-session", {
                      detail: { sessionId: currentSession.id },
                    })
                  );
                  onClose();
                }}
              >
                <Edit className="w-3.5 h-3.5 text-blue-600" />
                <span className="inline">Bearbeiten</span>
              </Button>

              {onDeleteSession && (isSuperuser || (user?.uid && currentSession.createdBy === user.uid)) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 md:px-3 text-xs text-slate-600 hover:text-rose-600 hover:bg-rose-50 gap-1 rounded-lg cursor-pointer font-semibold transition-all"
                  title="Einheit löschen"
                  onClick={() => {
                    if (window.confirm(`Möchtest du die Trainingseinheit "${currentSession.title || 'Training'}" wirklich löschen?`)) {
                      onDeleteSession(currentSession.id);
                      onClose();
                    }
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Löschen</span>
                </Button>
              )}
            </div>
          </div>

          {/* Session Detail Tabs */}
          <div className="flex gap-4 mt-4 border-t border-slate-50 pt-3 shrink-0">
            <button
              type="button"
              onClick={() => setSessionDetailTab("exercises")}
              className={`flex items-center gap-1.5 pb-2 text-xs font-black uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
                sessionDetailTab === "exercises" ? "border-emerald-600 text-emerald-800" : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              ⚽ Ablauf & Übungen
            </button>
            <button
              type="button"
              onClick={() => setSessionDetailTab("questions")}
              className={`flex items-center gap-1.5 pb-2 text-xs font-black uppercase tracking-wider transition-all border-b-2 cursor-pointer ${
                sessionDetailTab === "questions" ? "border-emerald-600 text-emerald-800" : "border-transparent text-slate-400 hover:text-slate-700"
              }`}
            >
              ❓ Team-Fragen & Feedback
            </button>
          </div>
        </DialogHeader>

        {/* Floating Copied Notice Banner */}
        {showCopiedNotice && (
          <div className="bg-emerald-600 text-white text-xs font-bold px-4 py-2 flex items-center justify-between shrink-0 shadow-sm animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-200" />
              <span>Direkt-Link kopiert! Der datenbankfreie Freigabelink wurde in die Zwischenablage kopiert. Er benötigt kein Login und keine Datenbankberechtigungen.</span>
            </div>
            <button type="button" onClick={() => setShowCopiedNotice(false)} className="text-white/80 hover:text-white text-xs font-extrabold cursor-pointer ml-4">
              ✕
            </button>
          </div>
        )}

        <div className="flex-1 overflow-hidden flex flex-col relative">
          {sessionDetailTab === "exercises" && (
            <>
              {/* MOBILE / TABLET: STEPPER NAVIGATION */}
              <div
                className="flex-1 overflow-y-auto p-4 relative md:hidden flex flex-col"
                onTouchStart={(e) => {
                  const touch = e.touches[0];
                  (window as any).touchStartX = touch.clientX;
                }}
                onTouchEnd={(e) => {
                  const touch = e.changedTouches[0];
                  const touchEndX = touch.clientX;
                  const touchStartX = (window as any).touchStartX;
                  if (touchStartX - touchEndX > 50) {
                    if (currentExerciseIndex < (currentSession.exerciseIds?.length || 0) - 1) {
                      setCurrentExerciseIndex(prev => prev + 1);
                    }
                  } else if (touchEndX - touchStartX > 50) {
                    if (currentExerciseIndex > 0) {
                      setCurrentExerciseIndex(prev => prev - 1);
                    }
                  }
                }}
              >
                {/* Navigation banner */}
                <div className="flex justify-between items-center mb-4 sticky top-0 bg-slate-50 z-10 py-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentExerciseIndex(prev => Math.max(0, prev - 1))}
                    disabled={currentExerciseIndex === 0}
                  >
                    Zurück
                  </Button>
                  <span className="text-sm font-medium text-slate-600">
                    {currentExerciseIndex + 1} / {currentSession.exerciseIds?.length || 0}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentExerciseIndex(prev => Math.min((currentSession.exerciseIds?.length || 1) - 1, prev + 1))}
                    disabled={currentExerciseIndex === (currentSession.exerciseIds?.length || 1) - 1}
                  >
                    Weiter
                  </Button>
                </div>

                {renderCategoryDurationsBanner(currentSession)}

                {/* Wochendramaturgie / Taktische Schwerpunkte Banner (Mobile) */}
                {(currentSession.learningGoal || currentSession.principle || currentSession.dayFunction || currentSession.methodology || selectedSessionWeeklyGoal) && (
                  <div className="mb-4 p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs font-sans space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-emerald-600" /> Taktischer Fokus & Wochendramaturgie
                      </h4>
                      {(currentSession.periodizationLink?.calendarWeek || currentSession.periodizationLink?.weekNumber) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          KW {currentSession.periodizationLink.calendarWeek || currentSession.periodizationLink.weekNumber}
                        </span>
                      )}
                    </div>

                    {selectedSessionWeeklyGoal && (
                      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                          🎯 Übergeordnetes Ziel der Woche
                        </span>
                        <p className="text-xs font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                          {selectedSessionWeeklyGoal}
                        </p>
                      </div>
                    )}

                    {(currentSession.principle || currentSession.dayFunction || currentSession.methodology) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        {currentSession.principle && (
                          <div className="bg-emerald-50/60 p-2 rounded-lg border border-emerald-200/60">
                            <span className="text-[9px] uppercase font-bold text-emerald-700 block mb-1">Prinzipien</span>
                            <div className="flex flex-wrap gap-1">
                              {(Array.isArray(currentSession.principle) ? currentSession.principle : (typeof currentSession.principle === 'string' && currentSession.principle.includes(',') ? currentSession.principle.split(',').map(s => s.trim()) : [currentSession.principle])).filter(Boolean).map((p, pIdx) => (
                                <span key={pIdx} className="font-semibold text-emerald-900 bg-white/80 px-1.5 py-0.5 rounded border border-emerald-200/60 text-[10px]">
                                  {p}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {currentSession.dayFunction && (
                          <div className="bg-blue-50/60 p-2 rounded-lg border border-blue-200/60">
                            <span className="text-[9px] uppercase font-bold text-blue-700 block">Tagesfunktion</span>
                            <span className="font-semibold text-blue-900">{currentSession.dayFunction}</span>
                          </div>
                        )}
                        {currentSession.methodology && (
                          <div className="bg-purple-50/60 p-2 rounded-lg border border-purple-200/60">
                            <span className="text-[9px] uppercase font-bold text-purple-700 block">Methodik</span>
                            <span className="font-semibold text-purple-900">{currentSession.methodology}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {currentSession.learningGoal && (
                      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                          🎯 Lernziel des Trainings
                        </span>
                        <p className="text-xs font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                          {currentSession.learningGoal}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {(currentSession.notes || currentSession.athleticNotes || currentSession.goalkeeperNotes) && (
                  <div className="mb-6 space-y-3 font-sans">
                    {currentSession.notes && (
                      <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm">
                        <h3 className="font-bold text-blue-900 mb-1 flex items-center gap-2">
                          <FileText className="w-4 h-4" /> Generelle Notizen zur Einheit
                        </h3>
                        <p className="text-blue-800 whitespace-pre-wrap text-sm leading-relaxed">{currentSession.notes}</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {currentSession.athleticNotes && (
                        <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200/80 shadow-sm">
                          <h4 className="font-bold text-amber-900 text-sm mb-1 flex items-center gap-2">
                            <Activity className="w-4 h-4 text-amber-700" /> Athletiktraining
                          </h4>
                          <p className="text-amber-900 text-xs leading-relaxed whitespace-pre-wrap">{currentSession.athleticNotes}</p>
                        </div>
                      )}
                      {currentSession.goalkeeperNotes && (
                        <div className="bg-purple-50 p-3.5 rounded-xl border border-purple-200/80 shadow-sm">
                          <h4 className="font-bold text-purple-900 text-sm mb-1 flex items-center gap-2">
                            <Shield className="w-4 h-4 text-purple-700" /> Torwarttraining
                          </h4>
                          <p className="text-purple-900 text-xs leading-relaxed whitespace-pre-wrap">{currentSession.goalkeeperNotes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {((currentSession.exerciseIds || []).length) > 0 ? (
                  renderSingleExerciseContent(
                    (currentSession.exerciseIds || [])[currentExerciseIndex],
                    currentExerciseIndex,
                    currentSession.exerciseIds?.length || 0
                  )
                ) : (
                  <div className="text-center text-slate-500 mt-10">Keine Übungen in dieser Einheit.</div>
                )}
              </div>

              {/* DESKTOP / LARGE DEVICES: CONTINUOUS FLOW */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 relative hidden md:block select-text bg-slate-50">
                {renderCategoryDurationsBanner(currentSession)}

                {/* Wochendramaturgie / Taktische Schwerpunkte Banner */}
                {(currentSession.learningGoal || currentSession.principle || currentSession.dayFunction || currentSession.methodology || selectedSessionWeeklyGoal) && (
                  <div className="mb-4 p-4 sm:p-5 bg-white rounded-2xl border border-slate-200 shadow-xs max-w-4xl mx-auto font-sans space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-emerald-600" /> Taktischer Fokus & Wochendramaturgie
                      </h4>
                      {(currentSession.periodizationLink?.calendarWeek || currentSession.periodizationLink?.weekNumber) && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          KW {currentSession.periodizationLink.calendarWeek || currentSession.periodizationLink.weekNumber}
                          {currentSession.periodizationLink.dayName ? ` • ${currentSession.periodizationLink.dayName}` : ""}
                        </span>
                      )}
                    </div>

                    {selectedSessionWeeklyGoal && (
                      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3.5 sm:p-4 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                          🎯 Übergeordnetes Ziel der Woche
                        </span>
                        <p className="text-xs sm:text-[13px] font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                          {selectedSessionWeeklyGoal}
                        </p>
                      </div>
                    )}

                    {(currentSession.principle || currentSession.dayFunction || currentSession.methodology) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        {currentSession.principle && (
                          <div className="bg-emerald-50/60 p-2.5 rounded-xl border border-emerald-200/60">
                            <span className="text-[10px] uppercase font-bold text-emerald-700 block mb-1">Prinzipien</span>
                            <div className="flex flex-wrap gap-1">
                              {(Array.isArray(currentSession.principle) ? currentSession.principle : (typeof currentSession.principle === 'string' && currentSession.principle.includes(',') ? currentSession.principle.split(',').map(s => s.trim()) : [currentSession.principle])).filter(Boolean).map((p, pIdx) => (
                                <span key={pIdx} className="font-semibold text-emerald-900 bg-white/80 px-2 py-0.5 rounded border border-emerald-200/60 text-xs">
                                  {p}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                        {currentSession.dayFunction && (
                          <div className="bg-blue-50/60 p-2.5 rounded-xl border border-blue-200/60">
                            <span className="text-[10px] uppercase font-bold text-blue-700 block">Tagesfunktion</span>
                            <span className="font-semibold text-blue-900">{currentSession.dayFunction}</span>
                          </div>
                        )}
                        {currentSession.methodology && (
                          <div className="bg-purple-50/60 p-2.5 rounded-xl border border-purple-200/60">
                            <span className="text-[10px] uppercase font-bold text-purple-700 block">Methodik</span>
                            <span className="font-semibold text-purple-900">{currentSession.methodology}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {currentSession.learningGoal && (
                      <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3.5 sm:p-4 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                          🎯 Lernziel des Trainings
                        </span>
                        <p className="text-xs sm:text-[13px] font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                          {currentSession.learningGoal}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {(currentSession.notes || currentSession.athleticNotes || currentSession.goalkeeperNotes) && (
                  <div className="mb-6 space-y-3 max-w-4xl mx-auto font-sans">
                    {currentSession.notes && (
                      <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 shadow-sm">
                        <h3 className="font-bold text-blue-900 mb-1 flex items-center gap-2">
                          <FileText className="w-4 h-4" /> Generelle Notizen zur Einheit
                        </h3>
                        <p className="text-blue-800 whitespace-pre-wrap text-sm leading-relaxed">{currentSession.notes}</p>
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {currentSession.athleticNotes && (
                        <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200/80 shadow-sm">
                          <h4 className="font-bold text-amber-900 text-sm mb-1 flex items-center gap-2">
                            <Activity className="w-4 h-4 text-amber-700" /> Athletiktraining
                          </h4>
                          <p className="text-amber-900 text-xs leading-relaxed whitespace-pre-wrap">{currentSession.athleticNotes}</p>
                        </div>
                      )}
                      {currentSession.goalkeeperNotes && (
                        <div className="bg-purple-50 p-3.5 rounded-xl border border-purple-200/80 shadow-sm">
                          <h4 className="font-bold text-purple-900 text-sm mb-1 flex items-center gap-2">
                            <Shield className="w-4 h-4 text-purple-700" /> Torwarttraining
                          </h4>
                          <p className="text-purple-900 text-xs leading-relaxed whitespace-pre-wrap">{currentSession.goalkeeperNotes}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {((currentSession.exerciseIds || []).length) > 0 ? (
                  <div className="space-y-10 max-w-4xl mx-auto pb-16">
                    {(currentSession.exerciseIds || []).map((item, index) => (
                      <div key={index} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm relative hover:shadow-md hover:border-slate-300 transition-all">
                        <div className="absolute top-4 right-4 bg-slate-105 text-slate-500 text-xs font-black font-mono px-2.5 py-1 rounded-md">
                          ÜBUNG #{(index + 1).toString().padStart(2, '0')}
                        </div>

                        <div className="pt-2">
                          {renderSingleExerciseContent(
                            item,
                            index,
                            (currentSession.exerciseIds || []).length
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center text-slate-500 mt-10">Keine Übungen in dieser Einheit.</div>
                )}
              </div>
            </>
          )}

          {sessionDetailTab === "questions" && (
            <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50 space-y-6">
              <div className="max-w-3xl mx-auto space-y-6">
                {/* Header card with toggle to edit */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      📋 Fragenkatalog für {currentSession.team || "Allgemein"}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">Hier kannst du team-spezifische Feedbackfragen und Antworten zu dieser Trainingseinheit verwalten.</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {!isEditingQs ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-8 cursor-pointer"
                        onClick={() => {
                          setTempQs(customQuestions);
                          setIsEditingQs(true);
                        }}
                      >
                        Fragen anpassen
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-xs h-8 cursor-pointer"
                          onClick={() => setIsEditingQs(false)}
                        >
                          Abbrechen
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8 text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          onClick={() => {
                            const defaultQs = getTeamQuestions(currentSession.team);
                            localStorage.removeItem(`team_questions_${currentSession.team || "Allgemein"}`);
                            setCustomQuestions(defaultQs);
                            setTempQs(defaultQs);
                            setIsEditingQs(false);
                          }}
                        >
                          Zurücksetzen
                        </Button>
                        <Button
                          size="sm"
                          className="text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                          onClick={() => {
                            localStorage.setItem(`team_questions_${currentSession.team || "Allgemein"}`, JSON.stringify(tempQs));
                            setCustomQuestions(tempQs);
                            setIsEditingQs(false);
                          }}
                        >
                          Speichern
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {isEditingQs ? (
                  <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 mb-2">Fragen definieren:</h4>
                    {tempQs.map((q, idx) => (
                      <div key={idx} className="flex gap-3 items-center">
                        <span className="text-xs font-bold text-slate-400 w-5">#{idx + 1}</span>
                        <input
                          type="text"
                          value={q}
                          onChange={(e) => {
                            const next = [...tempQs];
                            next[idx] = e.target.value;
                            setTempQs(next);
                          }}
                          placeholder={`Frage ${idx + 1}`}
                          className="flex-1 text-sm border border-slate-250 p-2 rounded-xl focus:border-emerald-500 hover:border-slate-355 outline-none transition-all"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {customQuestions.map((q, idx) => {
                      if (!q || !q.trim()) return null;
                      const currentAnswers = (currentSession as any).teamAnswers || {};
                      return (
                        <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 hover:border-slate-300 transition-all font-sans">
                          <label className="block text-sm font-bold text-slate-800 leading-snug">
                            <span className="text-emerald-605 mr-1.5 font-mono">Q{idx + 1}.</span>
                            {q}
                          </label>
                          <textarea
                            rows={3}
                            placeholder="Deine Antwort, Erkenntreize oder Notiz hier eintragen... (wird beim Klicken außerhalb automatisch gespeichert)"
                            defaultValue={currentAnswers[q] || ""}
                            onBlur={async (e) => {
                              const nextAnswers = {
                                ...currentAnswers,
                                [q]: e.target.value
                              };

                              const nextSession = {
                                ...currentSession,
                                teamAnswers: nextAnswers
                              };
                              setCurrentSession(nextSession);

                              try {
                                await updateSession(currentSession.id, {
                                  teamAnswers: nextAnswers
                                } as any);
                              } catch (err) {
                                console.error("Antwort konnte nicht gespeichert werden:", err);
                              }
                            }}
                            className="w-full text-slate-700 bg-slate-50 border border-slate-200 hover:border-slate-350 focus:border-emerald-500 focus:bg-white text-sm p-3 rounded-xl outline-none transition-all resize-none font-medium leading-relaxed shadow-inner"
                          />
                        </div>
                      );
                    })}

                    {customQuestions.filter(q => q && q.trim()).length === 0 && (
                      <div className="text-center py-12 bg-white rounded-xl border border-slate-200 italic text-slate-400 select-none">
                        Keine Fragen definiert. Klicke oben auf "Fragen anpassen", um welche hinzufügen.
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
