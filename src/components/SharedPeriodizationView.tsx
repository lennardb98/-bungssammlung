import React, { useEffect, useState, Component, ErrorInfo } from 'react';
import { getPeriodizationPlanByIdAsync, getExercisesByIdsAsync, getSessionByIdAsync, getUserProfilesByIdsAsync } from '@/lib/db';
import { Exercise, TrainingSession, UserProfile } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useAuth } from './AuthProvider';
import { 
  Calendar, 
  Users, 
  Clock, 
  Activity, 
  FileText, 
  BarChart2, 
  Layers, 
  Lightbulb, 
  TrendingUp, 
  Printer, 
  ArrowLeft,
  BookOpen,
  Info,
  ExternalLink,
  Share2,
  Check,
  X
} from 'lucide-react';

// MacroPhase layout type
interface MacroPhase {
  id: string;
  name: string;
  tacticalTheme: string;
  startWeek: number;
  endWeek: number;
  goals: string;
  color: string;
}

// MesoWeek layout type
interface MesoWeek {
  id: string;
  weekNumber: number;
  calendarWeek?: string;
  phaseId: string;
  tacticalFocus: string;
  technicalFocus: string;
  physicalLoad: 'Low' | 'Medium' | 'High';
  notes: string;
  exerciseIds: string[];
  sessionIds: string[];
}

function getWeekKW(week: MesoWeek, startDateStr?: string): string {
  if (week.calendarWeek) return week.calendarWeek;
  if (startDateStr) {
    try {
      const parts = startDateStr.split("-");
      if (parts.length === 3) {
        const start = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        const dayOfWeek = start.getDay();
        const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const firstMonday = new Date(start);
        firstMonday.setDate(start.getDate() + diff);
        const targetMonday = new Date(firstMonday);
        targetMonday.setDate(firstMonday.getDate() + (week.weekNumber - 1) * 7);
        const d = new Date(Date.UTC(targetMonday.getFullYear(), targetMonday.getMonth(), targetMonday.getDate()));
        const dayNum = d.getUTCDay() || 7;
        d.setUTCDate(d.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const kw = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
        return String(kw);
      }
    } catch {
      // ignore
    }
  }
  return String(week.weekNumber);
}

// PeriodizationPlan interface
interface PeriodizationPlan {
  id: string;
  title: string;
  team: string;
  startDate: string;
  endDate: string;
  description: string;
  phases: MacroPhase[];
  weeks: MesoWeek[];
  createdAt: number;
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean, error: Error | null }> {
  state = { hasError: false, error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("SharedPeriodizationView Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-rose-50 p-8">
          <h2 className="text-2xl font-bold text-rose-700 mb-4">Ein Fehler ist aufgetreten</h2>
          <p className="text-rose-600 mb-4">Der Periodisierungsplan konnte nicht geladen werden.</p>
          <pre className="bg-white p-4 rounded-lg border border-rose-200 text-sm text-rose-800 max-w-2xl overflow-auto">
            {this.state.error?.toString()}
          </pre>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

function SharedPeriodizationContent({ planId, planData }: { planId?: string; planData?: PeriodizationPlan & { exercises?: Exercise[]; sessions?: TrainingSession[] } }) {
  const { user } = useAuth();
  const [plan, setPlan] = useState<PeriodizationPlan | null>(planData || null);
  const [exercises, setExercises] = useState<Exercise[]>(planData?.exercises || []);
  const [sessions, setSessions] = useState<TrainingSession[]>(planData?.sessions || []);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(!planData);
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>(() => {
    if (planData?.weeks && planData.weeks.length > 0) {
      return { [planData.weeks[0].id]: true };
    }
    return {};
  });
  const [copied, setCopied] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [viewNotice, setViewNotice] = useState<string | null>(null);

  // Dialog inspection states
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);
  const [selectedSession, setSelectedSession] = useState<TrainingSession | null>(null);

  const handleShareClick = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (planData) {
      setPlan(planData);
      setExercises(planData.exercises || []);
      setSessions(planData.sessions || []);
      setLoading(false);
      return;
    }
    if (!planId) return;

    const loadPlanData = async () => {
      setLoading(true);
      setErrorDetails(null);
      try {
        const foundPlan = await getPeriodizationPlanByIdAsync(planId);
        if (foundPlan) {
          setPlan(foundPlan);

          // Automatically expand first week
          if (foundPlan.weeks && foundPlan.weeks.length > 0) {
            setExpandedWeeks({ [foundPlan.weeks[0].id]: true });
          }

          // Gather all exercise and session IDs
          const allExIds = Array.from(new Set(foundPlan.weeks?.flatMap((w: MesoWeek) => w.exerciseIds || []) || [])) as string[];
          const allSessionIds = Array.from(new Set(foundPlan.weeks?.flatMap((w: MesoWeek) => w.sessionIds || []) || [])) as string[];

          // Fetch exercises in parallel
          if (allExIds.length > 0) {
            try {
              const foundExercises = await getExercisesByIdsAsync(allExIds);
              setExercises(foundExercises);

              // Fetch trainer profiles for exercises
              const trainerIds = Array.from(new Set(foundExercises.map(ex => ex.trainerId).filter(Boolean))) as string[];
              if (trainerIds.length > 0) {
                const profiles = await getUserProfilesByIdsAsync(trainerIds);
                setAllUsers(profiles);
              }
            } catch (exErr: any) {
              console.error("Error loading exercises for periodization plan:", exErr);
              setErrorDetails(prev => (prev ? prev + "\n" : "") + "Fehler beim Laden von Übungen: " + (exErr.message || String(exErr)));
            }
          }

          // Fetch sessions in parallel
          if (allSessionIds.length > 0) {
            const sessionsPromises = allSessionIds.map(async (id) => {
              try {
                return await getSessionByIdAsync(id);
              } catch (e) {
                console.error("Error loading session:", id, e);
                return null;
              }
            });
            const fetchedSessions = await Promise.all(sessionsPromises);
            setSessions(fetchedSessions.filter(Boolean) as TrainingSession[]);
          }
        } else {
          setErrorDetails("Der angeforderte Periodisierungsplan existiert nicht in der Datenbank (oder wurde gelöscht).");
        }
      } catch (err: any) {
        console.error("Error loading shared periodization plan:", err);
        setErrorDetails(err?.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    loadPlanData();
  }, [planId]);

  const toggleWeekExpand = (weekId: string) => {
    setExpandedWeeks(prev => ({
      ...prev,
      [weekId]: !prev[weekId]
    }));
  };

  const expandAllWeeks = () => {
    if (!plan) return;
    const next: Record<string, boolean> = {};
    plan.weeks.forEach(w => {
      next[w.id] = true;
    });
    setExpandedWeeks(next);
  };

  const collapseAllWeeks = () => {
    setExpandedWeeks({});
  };

  const handlePrint = () => {
    setViewNotice(null);
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.error("Print failed:", e);
      setViewNotice(
        "Druckvorgang konnte nicht direkt im Vorschaufenster gestartet werden. Bitte klicke oben rechts auf 'In neuem Tab öffnen', um den Periodisierungsplan perfekt zu drucken oder als PDF zu speichern."
      );
    }
  };

  const getPlanAnalytics = () => {
    if (!plan) return { low: 0, med: 0, high: 0, themes: {} as Record<string, number> };
    
    let low = 0, med = 0, high = 0;
    const themes: Record<string, number> = {};

    plan.weeks.forEach(w => {
      // Physical Rating
      if (w.physicalLoad === "Low") low++;
      else if (w.physicalLoad === "Medium") med++;
      else if (w.physicalLoad === "High") high++;

      // Theme categorization matching the creator schema
      const text = (w.tacticalFocus || "").toLowerCase();
      let themeGroup = "Andere";
      if (text.includes("aufbau") || text.includes("spielaufbau") || text.includes("positionsspiel") || text.includes("ballbesitz")) {
        themeGroup = "Spielaufbau & Ballbesitz";
      } else if (text.includes("pressing") || text.includes("jagen") || text.includes("anlaufen")) {
        themeGroup = "Pressing & Gegenpressing";
      } else if (text.includes("umschalten") || text.includes("konter") || text.includes("transition")) {
        themeGroup = "Umschaltspiel";
      } else if (text.includes("verteidigen") || text.includes("kompakt") || text.includes("kette") || text.includes("verschieben")) {
        themeGroup = "Defensivverhalten";
      } else if (text.includes("flanke") || text.includes("abschluss") || text.includes("sturm") || text.includes("schusse")) {
        themeGroup = "Torabschluss & Flügelspiel";
      }

      themes[themeGroup] = (themes[themeGroup] || 0) + 1;
    });

    return { low, med, high, themes };
  };

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-emerald-50/30 font-semibold text-emerald-800">Lade Periodisierungsplan...</div>;
  }

  if (!plan) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-50/30 p-8 text-center space-y-4">
        <Layers className="w-16 h-16 text-slate-300" />
        <h2 className="text-xl font-bold text-slate-800">Periodisierungsplan nicht gefunden</h2>
        <p className="text-slate-500 max-w-md">Der angeforderte Link ist ungültig oder der Plan wurde gelöscht.</p>
        
        {errorDetails && (
          <div className="text-left bg-rose-50 text-rose-800 p-4 rounded-2xl border border-rose-100 max-w-lg w-full text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
            <span className="font-bold block mb-1">Fehlerdetails:</span>
            {errorDetails}
          </div>
        )}

        <Button onClick={() => window.location.search = ''} className="bg-emerald-600 hover:bg-emerald-700 rounded-xl text-xs font-bold shadow-md">
          Zurück zur App
        </Button>
      </div>
    );
  }

  const analytics = getPlanAnalytics();
  const isIframe = typeof window !== 'undefined' && window.self !== window.top;

  return (
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8 print:bg-white print:p-0">
      
      {/* HEADER SECTION (HIDDEN ON PRINT) */}
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8 print:hidden">
        <div className="flex items-center gap-4">
          <img 
            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
            alt="CoachCanvas Logo" 
            className="h-14 w-auto object-contain rounded-xl shadow-sm"
            referrerPolicy="no-referrer"
          />
          <div>
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-wider">Geteilter Periodisierungsplan</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button 
            onClick={handleShareClick}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2 shadow-md transition-all cursor-pointer h-11"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            {copied ? "Link kopiert!" : "Plan-Link teilen"}
          </Button>

          <Button 
            onClick={handlePrint}
            variant="outline"
            className="border-slate-200 hover:bg-slate-50 text-slate-755 font-extrabold text-xs px-4 py-2.5 rounded-2xl flex items-center gap-2 shadow-md transition-all cursor-pointer h-11"
          >
            <Printer className="w-4 h-4 text-slate-500" /> Plan drucken / PDF exportieren
          </Button>
          
          {user && (
            <Button 
              variant="outline"
              onClick={() => window.location.search = ''}
              className="border-slate-200 hover:bg-slate-50 text-slate-755 font-extrabold text-xs px-4 py-2.5 rounded-2xl flex items-center gap-1.5 h-11 transition-all cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Zurück zur App
            </Button>
          )}
        </div>
      </div>

      {viewNotice && (
        <div className="max-w-6xl mx-auto mb-6 p-4 rounded-2xl border border-amber-200 bg-amber-50/80 text-amber-900 flex items-center justify-between gap-3 text-xs font-medium shadow-2xs print:hidden">
          <div className="flex items-center gap-2.5">
            <Info className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{viewNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setViewNotice(null)}
            className="p-1 rounded-lg hover:bg-white/60 text-amber-700 hover:text-amber-950 cursor-pointer shrink-0"
            aria-label="Meldung schließen"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isIframe && (
        <div className="max-w-6xl mx-auto mb-8 p-5 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-start gap-4 shadow-sm shadow-amber-50/10 print:hidden">
          <div className="bg-amber-100 p-2.5 rounded-2xl text-amber-800 shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight flex items-center gap-2">
              Druckfunktion im Vorschaufenster eingeschränkt
            </h3>
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Da die Anwendung im Vorschaufenster (Vorschau-Frame) geladen ist, blockieren die meisten Browser (z.B. Chrome) den direkten Zugriff auf den Drucker.
              Klicke bitte ganz oben rechts im Editor auf das Symbol <strong>"In neuem Tab öffnen"</strong> (Viereck mit Pfeil-Icon). Dort funktioniert die Druck- und PDF-Export-Funktion einwandfrei!
            </p>
          </div>
        </div>
      )}

      {/* PRINT-ONLY HEADER */}
      <div className="hidden print:block text-center border-b pb-5 mb-8">
        <div className="flex justify-center mb-3">
          <img 
            src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
            alt="CoachCanvas Logo" 
            className="h-10 w-auto object-contain rounded-lg"
            referrerPolicy="no-referrer"
          />
        </div>
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">CoachCanvas Periodisierungsplan</h1>
        <h2 className="text-xl font-bold text-slate-800 mt-1">{plan.title}</h2>
        <p className="text-sm font-semibold text-slate-500 mt-1">
          Zielgruppe/Team: <strong className="text-slate-700">{plan.team || "Allgemein"}</strong> | Zeitraum: <strong className="text-slate-700">{plan.startDate || "n.V."} bis {plan.endDate || "n.V."}</strong>
        </p>
        {plan.description && <p className="text-xs text-slate-500 italic mt-2.5 max-w-2xl mx-auto">{plan.description}</p>}
      </div>

      {/* PLAN DETAILS CONTAINER */}
      <div className="max-w-6xl mx-auto space-y-6">
        
        {/* TOP COMPACT SUMMARY CARD (HIDDEN ON PRINT OR REDESIGNED SLIGHTLY) */}
        <Card className="border-emerald-100 shadow-sm rounded-2xl overflow-hidden print:border-slate-200">
          <CardHeader className="bg-white border-b border-emerald-50/60 pb-5 pt-6 print:pb-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-2xl font-black text-slate-800 tracking-tight">{plan.title}</CardTitle>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-2.5 text-xs text-slate-500 font-medium">
                  {plan.team && <span className="flex items-center gap-1"><Users className="w-4 h-4 text-slate-450" /> Team: <strong className="text-slate-700 font-semibold">{plan.team}</strong></span>}
                  {plan.startDate && <span className="flex items-center gap-1"><Calendar className="w-4 h-4 text-slate-450" /> Zeitraum: <strong className="text-slate-700 font-semibold">{plan.startDate} bis {plan.endDate}</strong></span>}
                  <span className="flex items-center gap-1"><Clock className="w-4 h-4 text-slate-450" /> Zyklenlänge: <strong className="text-slate-700 font-semibold">{plan.weeks?.length || 0} Wochen</strong></span>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-5 space-y-4 text-slate-600 text-sm leading-relaxed print:text-xs">
            {plan.description && (
              <div className="bg-slate-50/50 rounded-2xl border border-slate-100 p-4.5 print:bg-white print:border-none print:p-0">
                <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-400 block mb-1">Globale Konzeption & Zielsetzung</span>
                <p className="font-medium text-slate-700 whitespace-pre-line">{plan.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* BENTO STATS & MACROPHASES ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:grid-cols-1">
          
          {/* MacroPhases Timeline Column */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-150 p-6 space-y-5 shadow-sm print:border-slate-250 print:p-4">
            <div className="flex items-center gap-2">
              <Layers className="text-emerald-500 w-5 h-5 shrink-0" />
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">Makrophasierung & Teilziele</h3>
            </div>

            <div className="space-y-3.5">
              {plan.phases?.map((phase, idx) => (
                <div 
                  key={phase.id || idx}
                  className="p-4 rounded-2xl border bg-slate-50/30 text-left space-y-2 border-slate-100 transition-all hover:bg-slate-50/60 print:bg-white print:p-3 print:border-slate-200"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full shrink-0 ${
                      phase.color?.includes("blue") ? "bg-blue-500" :
                      phase.color?.includes("red") ? "bg-rose-500" :
                      phase.color?.includes("purple") ? "bg-purple-500" :
                      phase.color?.includes("amber") ? "bg-amber-500" : "bg-emerald-500"
                    }`} />
                    <h4 className="text-xs font-extrabold text-slate-800 truncate">{phase.name}</h4>
                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest ml-auto">
                      Phase {phase.startWeek} - {phase.endWeek}
                    </span>
                  </div>
                  <p className="text-[10px] text-emerald-700 font-extrabold leading-normal truncate">{phase.tacticalTheme}</p>
                  <p className="text-[11px] text-slate-500 font-semibold leading-relaxed line-clamp-2 print:line-clamp-none whitespace-pre-line">{phase.goals || "Keine Teilziele definiert."}</p>
                </div>
              ))}
              {(!plan.phases || plan.phases.length === 0) && (
                <p className="text-xs text-slate-400 italic">Keine Makrophasen hinterlegt.</p>
              )}
            </div>
          </div>

          {/* Intensity wave & Tactical group analytics */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-150 p-6 space-y-5 shadow-sm print:border-slate-250 print:p-4">
            <div className="flex items-center gap-2">
              <BarChart2 className="text-emerald-500 w-5 h-5 shrink-0" />
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">Periodisierungs-Intensität</h3>
            </div>

            {/* Load Wave curve layout (rendered perfectly in CSS bar chart) */}
            <div className="space-y-4">
              <div className="h-20 w-full flex items-end justify-between gap-1 border-b border-dashed border-slate-100 pb-2">
                {plan.weeks?.map((w, idx) => {
                  const kw = getWeekKW(w, plan.startDate);
                  let height = "h-1/3 bg-emerald-400";
                  if (w.physicalLoad === "Medium") height = "h-2/3 bg-amber-500";
                  else if (w.physicalLoad === "High") height = "h-full bg-rose-500";

                  return (
                    <div
                      key={w.id || idx}
                      className={`flex-1 rounded-t-lg relative group transition-all duration-300 ${height} max-w-[15px]`}
                      title={`KW ${kw}: Intensität ${w.physicalLoad}`}
                    >
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block transition-all z-50">
                        <div className="bg-slate-900 text-[9px] text-white px-2 py-1 rounded-lg shadow-lg whitespace-nowrap min-w-[80px] text-center font-bold">
                          KW {kw}: {w.physicalLoad}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1 pr-1">
                <span>{plan.weeks?.[0] ? `KW ${getWeekKW(plan.weeks[0], plan.startDate)}` : ""}</span>
                <span>Belastungsamplitude (Superkompensation)</span>
                <span>{plan.weeks?.length ? `KW ${getWeekKW(plan.weeks[plan.weeks.length - 1], plan.startDate)}` : ""}</span>
              </div>
            </div>

            {/* Tactical themes distribution breakdown */}
            <div className="space-y-1.5 border-t border-slate-100 pt-3.5">
              <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide block">Taktische Schwerpunkte Verteilung:</span>
              <div className="flex flex-wrap gap-1.5 pt-1.5">
                {Object.entries(analytics.themes).map(([themeGroup, count]) => (
                  <Badge key={themeGroup} variant="secondary" className="bg-slate-50 border border-slate-150 text-[10px] font-semibold text-slate-600 px-2.5 py-1">
                    {themeGroup}: <span className="font-extrabold text-emerald-600 ml-1">{count} KW</span>
                  </Badge>
                ))}
                {Object.keys(analytics.themes).length === 0 && (
                  <span className="text-[10px] text-slate-400 italic">Keine taktischen Schwerpunkte konfiguriert.</span>
                )}
              </div>
            </div>

          </div>

        </div>

        {/* WEEKS ACCORDION LIST */}
        <div className="space-y-4 pt-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-150 shadow-sm">
            <div className="flex items-center gap-2">
              <Calendar className="text-emerald-500 w-5.5 h-5.5 shrink-0" />
              <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">Mesozyklus: Wochen-Detailplanung</h3>
            </div>
            <div className="flex items-center gap-2 print:hidden shrink-0">
              <Button 
                onClick={expandAllWeeks} 
                variant="outline" 
                size="sm" 
                className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-8 px-3 text-[11px]"
              >
                Alle ausklappen
              </Button>
              <Button 
                onClick={collapseAllWeeks} 
                variant="outline" 
                size="sm" 
                className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-8 px-3 text-[11px]"
              >
                Alle einklappen
              </Button>
            </div>
          </div>

          <div className="space-y-3.5">
            {plan.weeks?.map((week, idx) => {
              const isExpanded = !!expandedWeeks[week.id];
              const matchedPhase = plan.phases?.find(p => week.weekNumber >= p.startWeek && week.weekNumber <= p.endWeek);
              const kw = getWeekKW(week, plan.startDate);

              // Styling physical load
              let badgeColor = "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-50";
              if (week.physicalLoad === "Medium") badgeColor = "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50";
              else if (week.physicalLoad === "High") badgeColor = "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50";

              return (
                <Card
                  key={week.id || idx}
                  className={`rounded-2xl border transition-all duration-300 print:break-inside-avoid print:shadow-none print:border-slate-200 ${
                    isExpanded 
                      ? "border-emerald-250 shadow-md shadow-emerald-50/10" 
                      : "border-slate-150 hover:border-slate-250 shadow-sm"
                  }`}
                >
                  
                  {/* WEEK HEADER (CLICKABLE ON RUNTIME, ALWAYS EXPANDED OR RENDERED GENTLY DURING PRINT) */}
                  <div
                    onClick={() => toggleWeekExpand(week.id)}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none bg-slate-50/40 hover:bg-slate-50/80 rounded-t-2xl transition-all print:bg-slate-50/60 print:border-b"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="bg-emerald-600 text-white font-black text-xs h-9 w-9 rounded-xl flex items-center justify-center shadow-sm shrink-0">
                        KW {kw}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap text-left">
                          <span className="text-xs font-extrabold text-slate-800">
                            KW {kw}
                          </span>
                          {matchedPhase && (
                            <Badge variant="outline" className="text-[9px] font-extrabold border-slate-200 max-w-[180px] truncate text-slate-500 uppercase px-1.5 h-4.5 py-0">
                              {matchedPhase.name}
                            </Badge>
                          )}
                          <Badge variant="outline" className={`text-[9px] font-extrabold px-1.5 py-0 h-4.5 uppercase ${badgeColor} tracking-wider`}>
                            Load: {week.physicalLoad || "Medium"}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-emerald-700 font-extrabold truncate mt-0.5 text-left">
                          Taktisch: <span className="text-slate-700 font-black">{week.tacticalFocus || "Kein Fokus"}</span>
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold truncate mt-0.5 text-left">
                          Technisch: <span className="text-slate-600 font-semibold">{week.technicalFocus || "Kein Fokus"}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 ml-12 md:ml-0 self-end md:self-auto print:hidden">
                      <span className="text-[10px] text-emerald-700 font-bold hover:underline">
                        {isExpanded ? "Details zuklappen ▲" : "Details einsehen ▼"}
                      </span>
                    </div>

                  </div>

                  {/* WEEK CONTENT PANE (VISIBILITY CONTROLLED BY EXPANSION AND STATE) */}
                  <div className={isExpanded ? "block" : "hidden print:block"}>
                    <CardContent className="p-5 border-t border-slate-100 space-y-5 bg-white text-left print:p-4">
                      
                      {/* Grid for parameters and resources */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-1">
                        
                        {/* Highlights & Notes Column */}
                        <div className="space-y-4">
                          <div className="space-y-1">
                            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-widest block">Taktischer Hauptschwerpunkt</label>
                            <div className="text-xs font-semibold text-slate-800 bg-slate-50/60 border border-slate-100 p-3 rounded-xl min-h-[36px] whitespace-pre-wrap">
                              {week.tacticalFocus || "Kein Taktischer Schwerpunkt hinterlegt"}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-extrabold text-slate-450 uppercase tracking-widest block">Technischer Schwerpunkt</label>
                            <div className="text-xs font-semibold text-slate-800 bg-slate-50/60 border border-slate-100 p-3 rounded-xl min-h-[36px] whitespace-pre-wrap">
                              {week.technicalFocus || "Kein Technischer Schwerpunkt hinterlegt"}
                            </div>
                          </div>

                          {week.notes && (
                            <div className="space-y-1">
                              <label className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-widest block flex items-center gap-1">
                                <Lightbulb className="w-3.5 h-3.5" /> Methodische Notizen & Coaching-Points
                              </label>
                              <div className="text-xs text-slate-650 bg-emerald-50/10 border border-emerald-100/50 p-3.5 rounded-xl min-h-[70px] leading-relaxed whitespace-pre-wrap font-medium">
                                {week.notes}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Linked exercises & sessions components */}
                        <div className="space-y-4">
                          
                          {/* Exercises list inside this week */}
                          <div className="space-y-2">
                            <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-400 block ml-0.5">
                              Verknüpfte Trainingsübungen ({(week.exerciseIds || []).length})
                            </span>
                            
                            <div className="space-y-1.5">
                              {(week.exerciseIds || []).map((exId, idx) => {
                                const matchedEx = exercises.find(e => e.id === exId);
                                if (!matchedEx) return null;

                                return (
                                  <div 
                                    key={exId || idx}
                                    onClick={() => setSelectedExercise(matchedEx)}
                                    className="flex items-center justify-between p-3.5 rounded-xl border border-slate-150 bg-white hover:border-emerald-500 hover:bg-emerald-50/10 transition-all cursor-pointer shadow-2xs group"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      {(matchedEx.imageCropped || matchedEx.image) ? (
                                        <img 
                                          src={matchedEx.imageCropped || matchedEx.image} 
                                          alt={matchedEx.name} 
                                          className="w-10 h-10 object-cover rounded-lg border border-slate-100 shrink-0" 
                                        />
                                      ) : (
                                        <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center shrink-0">
                                          <BookOpen className="w-5 h-5 text-emerald-600" />
                                        </div>
                                      )}
                                      <div className="min-w-0 text-left">
                                        <h5 className="text-xs font-bold text-slate-800 group-hover:text-emerald-800 transition-all truncate">
                                          {matchedEx.name}
                                        </h5>
                                        <p className="text-[9px] text-slate-405 font-bold truncate">
                                          {matchedEx.phase || "Einheit"} • {getTrainerName(matchedEx)}
                                        </p>
                                      </div>
                                    </div>
                                    
                                    <Badge variant="outline" className="text-[8px] font-black uppercase text-emerald-600 bg-emerald-50 border-emerald-150 h-5 shrink-0 select-none print:hidden flex items-center gap-0.5">
                                      Ansehen <ExternalLink className="w-2.5 h-2.5 stroke-[2.5]" />
                                    </Badge>
                                  </div>
                                );
                              })}

                              {(!week.exerciseIds || week.exerciseIds.length === 0) && (
                                <p className="text-[10px] text-slate-400 font-bold italic py-1 text-left ml-0.5">Keine Übungen mit dieser Woche verknüpft.</p>
                              )}
                            </div>
                          </div>

                          {/* Linked sessions inside this week */}
                          <div className="space-y-2">
                            <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-400 block ml-0.5">
                              Geplante Trainingseinheiten ({(week.sessionIds || []).length})
                            </span>

                            <div className="space-y-1.5">
                              {(week.sessionIds || []).map((sId, idx) => {
                                const matchedSession = sessions.find(s => s.id === sId);
                                if (!matchedSession) return null;

                                return (
                                  <div 
                                    key={sId || idx}
                                    onClick={() => {
                                      // Seamlessly navigate to the shared session page or open inspect dialog
                                      setSelectedSession(matchedSession);
                                    }}
                                    className="flex items-center justify-between p-3.5 rounded-xl border border-slate-150 bg-white hover:border-purple-500 hover:bg-purple-50/10 transition-all cursor-pointer shadow-2xs group"
                                  >
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-10 h-10 bg-purple-50 rounded-lg flex items-center justify-center shrink-0">
                                        <Calendar className="w-5 h-5 text-purple-600" />
                                      </div>
                                      <div className="min-w-0 text-left">
                                        <h5 className="text-xs font-bold text-slate-800 group-hover:text-purple-800 transition-all truncate">
                                          {matchedSession.title || "Trainingseinheit"}
                                        </h5>
                                        <p className="text-[9px] text-slate-405 font-bold truncate">
                                          {matchedSession.date || "n.V."} • {matchedSession.team || "Keine Gruppe"}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                                      <Badge variant="outline" className="text-[8px] font-black uppercase text-purple-600 bg-purple-50 border-purple-150 h-5 select-none flex items-center gap-0.5">
                                        Ansehen <ExternalLink className="w-2.5 h-2.5 stroke-[2.5]" />
                                      </Badge>
                                    </div>
                                  </div>
                                );
                              })}

                              {(!week.sessionIds || week.sessionIds.length === 0) && (
                                <p className="text-[10px] text-slate-400 font-bold italic py-1 text-left ml-0.5">Keine Trainingseinheiten für diese Woche geplant.</p>
                              )}
                            </div>
                          </div>

                        </div>

                      </div>
                    </CardContent>
                  </div>

                </Card>
              );
            })}
          </div>
        </div>

      </div>

      {/* ============================================== */}
      {/* EXERCISE DETAIL POPUP DIALOG */}
      {/* ============================================== */}
      <Dialog open={!!selectedExercise} onOpenChange={(open) => !open && setSelectedExercise(null)}>
        <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl bg-white max-h-[88vh] flex flex-col gap-0">
          {selectedExercise && (
            <>
              <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 shrink-0 text-left">
                <p className="text-[11px] font-medium text-slate-500 text-left">
                  {[
                    selectedExercise.phase || "Taktische Übung",
                    selectedExercise.type,
                    selectedExercise.players ? `${selectedExercise.players} Spieler` : null,
                    getTrainerName(selectedExercise)
                  ].filter(Boolean).join(" · ")}
                </p>
                <DialogTitle className="text-lg font-bold text-slate-900 tracking-tight mt-0.5 text-left">
                  {selectedExercise.name}
                </DialogTitle>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 scrollbar-thin">
                {/* Graphic container if exists */}
                {(selectedExercise.imageCropped || selectedExercise.image) && (
                  <div className="w-full bg-slate-50/60 border border-slate-200/80 rounded-xl p-3 flex justify-center">
                    <img 
                      src={selectedExercise.imageCropped || selectedExercise.image} 
                      alt={selectedExercise.name} 
                      className="max-h-[220px] object-contain rounded-lg" 
                    />
                  </div>
                )}

                {/* Attributes */}
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 py-3 border-y border-slate-100 text-left">
                  {selectedExercise.players && (
                    <div>
                      <dt className="text-[11px] text-slate-500 font-medium">Spieler</dt>
                      <dd className="text-xs font-semibold text-slate-900 mt-0.5 tabular-nums">{selectedExercise.players}</dd>
                    </div>
                  )}
                  {selectedExercise.type && (
                    <div>
                      <dt className="text-[11px] text-slate-500 font-medium">Typ</dt>
                      <dd className="text-xs font-semibold text-slate-900 mt-0.5">{selectedExercise.type}</dd>
                    </div>
                  )}
                  <div>
                    <dt className="text-[11px] text-slate-500 font-medium">Autor</dt>
                    <dd className="text-xs font-semibold text-slate-900 mt-0.5 truncate">{getTrainerName(selectedExercise)}</dd>
                  </div>
                  {selectedExercise.goal && selectedExercise.goal.length > 0 && (
                    <div className="col-span-2 sm:col-span-3 pt-1">
                      <dt className="text-[11px] text-slate-500 font-medium">Schwerpunkte / Ziele</dt>
                      <dd className="text-xs font-semibold text-slate-900 mt-0.5">
                        {selectedExercise.goal.join(" · ")}
                      </dd>
                    </div>
                  )}
                </dl>

                {/* Description blocks */}
                <div className="space-y-4 text-left text-xs text-slate-700">
                  {selectedExercise.procedure && (
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold text-slate-900">Ablaufbeschreibung</h4>
                      <p className="whitespace-pre-line leading-relaxed text-slate-600">{selectedExercise.procedure}</p>
                    </div>
                  )}

                  {selectedExercise.coaching && (
                    <div className="space-y-1 pt-3 border-t border-slate-100">
                      <h4 className="text-xs font-bold text-slate-900">Coaching-Schlüsselpunkte</h4>
                      <p className="whitespace-pre-line leading-relaxed text-slate-700">{selectedExercise.coaching}</p>
                    </div>
                  )}

                  {selectedExercise.variations && (
                    <div className="space-y-1 pt-3 border-t border-slate-100">
                      <h4 className="text-xs font-bold text-slate-900">Variationen & Erschwerung</h4>
                      <p className="whitespace-pre-line leading-relaxed text-slate-600">{selectedExercise.variations}</p>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ============================================== */}
      {/* SESSION DETAIL HIGHLIGHT DIALOG */}
      {/* ============================================== */}
      <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
        <DialogContent className="max-w-xl w-[95vw] p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl bg-white max-h-[85vh] flex flex-col gap-0">
          {selectedSession && (
            <>
              <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 shrink-0 text-left">
                <p className="text-[11px] font-medium text-slate-500 text-left">
                  Kompakte Session-Info · {selectedSession.team || "Allgemein"} · {selectedSession.date || "Unbekannt"}
                </p>
                <DialogTitle className="text-lg font-bold text-slate-900 tracking-tight mt-0.5 text-left">
                  {selectedSession.title}
                </DialogTitle>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                <dl className="grid grid-cols-2 gap-4 py-3 border-y border-slate-100 text-left">
                  <div>
                    <dt className="text-[11px] text-slate-500 font-medium">Mannschaft / Gruppe</dt>
                    <dd className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSession.team || "Allgemein"}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-slate-500 font-medium">Geplantes Datum</dt>
                    <dd className="text-xs font-semibold text-slate-900 mt-0.5 tabular-nums">{selectedSession.date || "Unbekannt"}</dd>
                  </div>
                </dl>

                {selectedSession.notes && (
                  <div className="space-y-1 text-left">
                    <h4 className="text-xs font-bold text-slate-900">Notizen des Trainers zur Einheit</h4>
                    <p className="text-xs whitespace-pre-line leading-relaxed text-slate-600">
                      {selectedSession.notes}
                    </p>
                  </div>
                )}
              </div>

              <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
                <p className="text-[11px] text-slate-500">Gesamtes Trainingsprogramm mit allen Übungen ansehen:</p>
                <Button
                  onClick={() => {
                    window.open(`?sharedSessionId=${selectedSession.id}`, "_blank");
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 font-semibold text-white text-xs h-9 px-4 rounded-xl flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Vollständige Einheit öffnen
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

    </div>
  );
}

export function SharedPeriodizationView({ planId, planData }: { planId?: string; planData?: PeriodizationPlan & { exercises?: Exercise[]; sessions?: TrainingSession[] } }) {
  return (
    <ErrorBoundary>
      <SharedPeriodizationContent planId={planId} planData={planData} />
    </ErrorBoundary>
  );
}
