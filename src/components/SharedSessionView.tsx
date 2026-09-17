import React, { useEffect, useState, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { getSessionByIdAsync, getExercisesByIdsAsync, getUserProfilesByIdsAsync, getPeriodizationPlanDocByIdAsync, updateSession } from '@/lib/db';
import { Exercise, TrainingSession, UserProfile, PeriodizationPlan } from '@/types';
import { getCategoryDurations, getCategoryLabel } from '../lib/sessionUtils';
import { getSessionShareLink, generateSessionHtml, downloadStandaloneHtml } from '../lib/shareUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, Users, FileText, Activity, Shield, Target, RefreshCcw, Lightbulb, Clock, Printer, Share2, Check, ArrowLeft, X, PenTool, ClipboardList, Zap, Brain, MapPin, Video, Compass, Sparkles, Sliders, Minimize2, Maximize2, LayoutTemplate, ZoomIn, Edit, Trash2, Download } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { parseGamePhase, GAME_PHASES_DATA } from '../lib/gamePhases';
import { getTeamQuestions } from './SessionsTab';

export type SketchSizeOption = 'compact' | 'standard' | 'large' | 'fullwidth';

const getSketchContainerClasses = (size: SketchSizeOption) => {
  switch (size) {
    case 'compact':
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/4 bg-slate-50 p-2.5 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/4 print:p-1.5 print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center w-full max-w-sm',
        customSketchImg: 'max-w-full max-h-[160px] object-contain print:max-h-[95px] rounded',
        frameImg: 'max-w-full max-h-[130px] object-contain print:max-h-[85px] mx-auto rounded',
        standardImg: 'max-w-full max-h-[180px] object-contain print:max-h-[100px]',
        textWrapper: 'lg:w-3/4 p-5 flex flex-col print:w-3/4 print:p-3',
      };
    case 'large':
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/2 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/2 print:p-2.5 print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center w-full max-w-lg',
        customSketchImg: 'max-w-full max-h-[300px] object-contain print:max-h-[190px] rounded-lg shadow-2xs',
        frameImg: 'max-w-full max-h-[240px] object-contain print:max-h-[155px] mx-auto rounded shadow-2xs',
        standardImg: 'max-w-full max-h-[320px] object-contain print:max-h-[195px] shadow-2xs',
        textWrapper: 'lg:w-1/2 p-6 flex flex-col print:w-1/2 print:p-4',
      };
    case 'fullwidth':
      return {
        cardLayout: 'flex flex-col print:flex-col',
        sketchWrapper: 'w-full bg-slate-50 p-4 sm:p-6 flex flex-col items-center justify-center border-b border-slate-200 print:w-full print:p-3 print:border-b print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center w-full max-w-2xl',
        customSketchImg: 'max-w-full max-h-[400px] object-contain print:max-h-[270px] rounded-lg shadow-2xs',
        frameImg: 'max-w-full max-h-[340px] object-contain print:max-h-[230px] mx-auto rounded shadow-2xs',
        standardImg: 'max-w-full max-h-[400px] object-contain print:max-h-[270px] rounded-lg shadow-2xs',
        textWrapper: 'w-full p-6 flex flex-col print:w-full print:p-4',
      };
    case 'standard':
    default:
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/3 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/3 print:p-2 print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center',
        customSketchImg: 'max-w-full max-h-[220px] object-contain print:max-h-[140px] rounded-lg',
        frameImg: 'max-w-full max-h-[180px] object-contain print:max-h-[110px] mx-auto rounded',
        standardImg: 'max-w-full max-h-[250px] object-contain print:max-h-[140px]',
        textWrapper: 'lg:w-2/3 p-6 flex flex-col print:w-2/3 print:p-4',
      };
  }
};

const getSplitSketchImgClasses = (size: SketchSizeOption) => {
  switch (size) {
    case 'compact':
      return 'max-h-[105px] object-contain print:max-h-[70px]';
    case 'large':
      return 'max-h-[190px] object-contain print:max-h-[125px]';
    case 'fullwidth':
      return 'max-h-[250px] object-contain print:max-h-[165px]';
    case 'standard':
    default:
      return 'max-h-[145px] object-contain print:max-h-[90px]';
  }
};

const getTextSketchImgClasses = (size: SketchSizeOption) => {
  switch (size) {
    case 'compact':
      return 'max-h-36 print:max-h-[90px] object-contain rounded-lg';
    case 'large':
      return 'max-h-72 print:max-h-[180px] object-contain rounded-lg';
    case 'fullwidth':
      return 'max-h-96 print:max-h-[240px] object-contain rounded-lg';
    case 'standard':
    default:
      return 'max-h-56 print:max-h-[140px] object-contain rounded-lg';
  }
};

class ErrorBoundary extends React.Component<any, any> {
  state = { hasError: false, error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("SharedSessionView Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 p-8">
          <h2 className="text-2xl font-bold text-red-700 mb-4">Ein Fehler ist aufgetreten</h2>
          <p className="text-red-600 mb-4">Die Trainingseinheit konnte nicht geladen werden.</p>
          <pre className="bg-white p-4 rounded border border-red-200 text-sm text-red-800 max-w-2xl overflow-auto">
            {this.state.error?.toString()}
          </pre>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

export interface SharedSessionViewProps {
  sessionId?: string;
  sessionData?: TrainingSession & { exercises?: Exercise[] };
  initialExercises?: Exercise[];
  plans?: PeriodizationPlan[];
  onClose?: () => void;
  onEditSession?: (session: TrainingSession) => void;
  onDeleteSession?: (sessionId: string) => void;
  isModal?: boolean;
  showQuestionsTab?: boolean;
}

function SharedSessionContent({
  sessionId,
  sessionData,
  initialExercises,
  plans,
  onClose,
  onEditSession,
  onDeleteSession,
  isModal = false,
  showQuestionsTab = false,
}: SharedSessionViewProps) {
  const { user } = useAuth();
  const [session, setSession] = useState<TrainingSession | null>(sessionData || null);
  const [exercises, setExercises] = useState<Exercise[]>(sessionData?.exercises || initialExercises || []);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(!sessionData);
  const [copied, setCopied] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [selectedFrames, setSelectedFrames] = useState<Record<string, number | 'all'>>({});
  const [linkedPlan, setLinkedPlan] = useState<PeriodizationPlan | null>(null);

  // Tab state for questions & feedback
  const [activeTab, setActiveTab] = useState<'exercises' | 'questions'>('exercises');
  const [isEditingQs, setIsEditingQs] = useState(false);
  const [customQuestions, setCustomQuestions] = useState<string[]>(() => {
    const team = sessionData?.team || "Allgemein";
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`team_questions_${team}`) : null;
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return getTeamQuestions(team);
  });
  const [tempQs, setTempQs] = useState<string[]>(customQuestions);

  useEffect(() => {
    const team = session?.team || sessionData?.team || "Allgemein";
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`team_questions_${team}`) : null;
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCustomQuestions(parsed);
        setTempQs(parsed);
        return;
      } catch (e) {}
    }
    const def = getTeamQuestions(team);
    setCustomQuestions(def);
    setTempQs(def);
  }, [session?.team, sessionData?.team]);

  const [globalSketchSize, setGlobalSketchSize] = useState<SketchSizeOption>(() => {
    try {
      return (localStorage.getItem("shared_session_sketch_size") as SketchSizeOption) || 'standard';
    } catch {
      return 'standard';
    }
  });

  const [customExerciseSketchSizes, setCustomExerciseSketchSizes] = useState<Record<string, SketchSizeOption>>({});

  const handleGlobalSketchSizeChange = (size: SketchSizeOption) => {
    setGlobalSketchSize(size);
    try {
      localStorage.setItem("shared_session_sketch_size", size);
    } catch {}
  };

  const getEffectiveSketchSize = (exerciseId: string): SketchSizeOption => {
    return customExerciseSketchSizes[exerciseId] || globalSketchSize;
  };

  const hasCustomExerciseOverrides = Object.keys(customExerciseSketchSizes).length > 0;

  const renderExerciseSizeSelector = (exerciseId: string, effectiveSize: SketchSizeOption) => (
    <div className="flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-lg border border-slate-200 text-[10px] print:hidden">
      <span className="text-slate-400 px-1 font-semibold flex items-center gap-1" title="Skizzengröße für diese Übung anpassen">
        <Sliders className="w-2.5 h-2.5 text-slate-500" /> Skizze:
      </span>
      {(['compact', 'standard', 'large', 'fullwidth'] as const).map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => setCustomExerciseSketchSizes((prev) => ({ ...prev, [exerciseId]: opt }))}
          className={`px-1.5 py-0.5 rounded font-bold cursor-pointer transition-colors ${
            effectiveSize === opt
              ? opt === 'fullwidth'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'bg-white text-emerald-800 shadow-2xs'
              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-200/50'
          }`}
          title={`Skizze auf ${opt === 'compact' ? 'Kompakt (klein)' : opt === 'standard' ? 'Standard (1/3)' : opt === 'large' ? 'Groß (1/2)' : 'Fokus Skizze (Volle Breite oben)'} stellen`}
        >
          {opt === 'compact' ? 'Klein' : opt === 'standard' ? 'Std' : opt === 'large' ? 'Groß' : 'Fokus'}
        </button>
      ))}
      {customExerciseSketchSizes[exerciseId] && (
        <button
          type="button"
          onClick={() => {
            setCustomExerciseSketchSizes((prev) => {
              const n = { ...prev };
              delete n[exerciseId];
              return n;
            });
          }}
          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-1 py-0.5 rounded cursor-pointer font-bold ml-0.5"
          title="Auf globale Skizzengröße zurücksetzen"
        >
          ✕
        </button>
      )}
    </div>
  );

  useEffect(() => {
    const planId = session?.periodizationLink?.planId;
    if (planId) {
      if (plans && plans.length > 0) {
        const found = plans.find((p) => p.id === planId);
        if (found) {
          setLinkedPlan(found);
          return;
        }
      }
      if (!linkedPlan) {
        getPeriodizationPlanDocByIdAsync(planId)
          .then((p) => {
            if (p) setLinkedPlan(p);
          })
          .catch(() => {
            // Graceful fallback if unauthenticated guest or permission denied
          });
      }
    }
  }, [session?.periodizationLink?.planId, linkedPlan, plans]);

  // Resolve linked week & day if periodization link is present
  const linkedWeek = useMemo(() => {
    if (!linkedPlan || !session?.periodizationLink) return null;
    return (
      (linkedPlan.weeks || []).find(
        (w) =>
          w.id === session.periodizationLink?.weekId ||
          w.weekNumber === session.periodizationLink?.weekNumber
      ) || null
    );
  }, [linkedPlan, session?.periodizationLink]);

  const linkedDay = useMemo(() => {
    if (!linkedWeek || !session?.periodizationLink) return null;
    return (
      (linkedWeek.trainingDays || []).find(
        (d) =>
          d.id === session.periodizationLink?.dayId ||
          d.dayName === session.periodizationLink?.dayName
      ) || null
    );
  }, [linkedWeek, session?.periodizationLink]);

  // Dramaturgy fields with comprehensive fallbacks
  const weeklyGoal = session?.weeklyGoal || session?.periodizationLink?.weeklyGoal || (typeof linkedWeek?.weeklyGoal === 'string' ? linkedWeek.weeklyGoal : linkedWeek?.weeklyGoal?.goalDescription) || linkedWeek?.learningGoal;
  const learningGoal = session?.learningGoal || linkedDay?.learningGoal || (linkedDay as any)?.dailyGoal || (linkedDay as any)?.focus || linkedWeek?.learningGoal || linkedWeek?.tacticalFocus;
  const dayFunction = session?.dayFunction || linkedDay?.dayFunction;
  const gamePhase = session?.gamePhase || linkedDay?.gamePhase || linkedWeek?.gamePhase;
  const principle = session?.principle || linkedDay?.principle || linkedWeek?.principle || (Array.isArray(linkedWeek?.weeklyGoalDetails?.principles) ? linkedWeek.weeklyGoalDetails.principles.join(", ") : undefined);
  const methodology = session?.methodology || linkedDay?.methodology || linkedWeek?.methodology;
  const intensity = session?.intensity || linkedDay?.intensity;
  const cognitiveLoad = session?.cognitiveLoad || linkedDay?.cognitiveLoad;
  const pitch = session?.pitch || linkedDay?.pitch;
  const playerCount = session?.playerCount || linkedDay?.playerCount;
  const coachTeam = session?.coachTeam || linkedDay?.coachTeam;
  const videoInput = session?.videoInput || linkedDay?.videoInput;
  const plannedDuration = session?.durationMinutes || linkedDay?.durationMinutes;
  const athletics = session?.athletics || linkedDay?.athletics || (linkedDay as any)?.specialistInput || session?.athleticNotes;
  const goalkeeper = session?.goalkeeper || linkedDay?.goalkeeper || session?.goalkeeperNotes;
  const tacticalFocus = linkedWeek?.tacticalFocus;
  const planTitle = linkedPlan?.title;

  // Week and day identification
  const calendarWeek = session?.periodizationLink?.calendarWeek || linkedWeek?.calendarWeek || (session?.periodizationLink?.weekNumber ? String(session.periodizationLink.weekNumber) : undefined);
  const dayName = session?.periodizationLink?.dayName || linkedDay?.dayName;
  const weekNumber = session?.periodizationLink?.weekNumber || linkedWeek?.weekNumber;

  const hasDramaturgy = Boolean(
    weeklyGoal ||
    learningGoal ||
    dayFunction ||
    gamePhase ||
    principle ||
    methodology ||
    intensity ||
    cognitiveLoad ||
    pitch ||
    playerCount ||
    coachTeam ||
    videoInput ||
    plannedDuration ||
    session?.periodizationLink
  );

  const getIntensityBadge = (val?: string) => {
    if (!val) return null;
    const lower = val.toLowerCase();
    if (lower.includes('high') || lower.includes('hoch')) {
      return { label: 'Hoch (High)', className: 'bg-red-50 text-red-700 border-red-200' };
    }
    if (lower.includes('medium') || lower.includes('mittel')) {
      return { label: 'Mittel (Medium)', className: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    if (lower.includes('low') || lower.includes('niedrig') || lower.includes('gering')) {
      return { label: 'Gering (Low)', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    if (lower.includes('recovery') || lower.includes('reg') || lower.includes('erholung')) {
      return { label: 'Regeneration', className: 'bg-blue-50 text-blue-700 border-blue-200' };
    }
    return { label: val, className: 'bg-slate-100 text-slate-700 border-slate-200' };
  };

  useEffect(() => {
    if (sessionData) {
      setSession(sessionData);
      const allExIds = (sessionData.exerciseIds || []).flatMap(item => 
        Array.isArray(item) ? item : [item]
      ).filter(id => typeof id === 'string' && !id.startsWith('text:')) as string[];

      if (sessionData.exercises && sessionData.exercises.length > 0) {
        setExercises(sessionData.exercises);
        setLoading(false);
      } else if (initialExercises && initialExercises.length > 0) {
        const matched = allExIds.map(id => initialExercises.find(ex => ex.id === id)).filter(Boolean) as Exercise[];
        if (matched.length > 0 || allExIds.length === 0) {
          setExercises(matched);
          setLoading(false);
        } else {
          getExercisesByIdsAsync(allExIds).then(res => {
            setExercises(res);
            setLoading(false);
          }).catch(() => setLoading(false));
        }
      } else if (allExIds.length > 0) {
        getExercisesByIdsAsync(allExIds).then(res => {
          setExercises(res);
          setLoading(false);
        }).catch(() => setLoading(false));
      } else {
        setExercises([]);
        setLoading(false);
      }
      return;
    }
    if (!sessionId) return;

    const loadSessionData = async () => {
      setLoading(true);
      setErrorDetails(null);
      try {
        const foundSession = await getSessionByIdAsync(sessionId);
        if (foundSession) {
          setSession(foundSession);
          
          // Flatten exercise IDs (handle potential grouped splits)
          const allExIds = (foundSession.exerciseIds || []).flatMap(item => 
            Array.isArray(item) ? item : [item]
          ).filter(id => typeof id === 'string' && !id.startsWith('text:')) as string[];
          
          if (allExIds.length > 0) {
            try {
              const foundExercises = await getExercisesByIdsAsync(allExIds);
              setExercises(foundExercises);
              
              // Get unique trainer IDs
              const trainerIds = Array.from(new Set(foundExercises.map(ex => ex.trainerId).filter(Boolean))) as string[];
              if (trainerIds.length > 0) {
                const profiles = await getUserProfilesByIdsAsync(trainerIds);
                setAllUsers(profiles);
              }
            } catch (exErr: any) {
              console.error("Error loading exercises for session:", exErr);
              // Store exercise error info, but don't fail session load completely
              setErrorDetails(prev => (prev ? prev + "\n" : "") + "Fehler beim Laden der Übungen: " + (exErr.message || String(exErr)));
            }
          }
        } else {
          setErrorDetails("Die angeforderte Trainingseinheit existiert nicht in der Datenbank.");
        }
      } catch (err: any) {
        console.error("Error loading shared session data:", err);
        setErrorDetails(err?.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    loadSessionData();
  }, [sessionId, sessionData, initialExercises]);

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

  const handleShareClick = () => {
    if (session) {
      const url = getSessionShareLink(session, exercises);
      navigator.clipboard.writeText(url);
    } else {
      navigator.clipboard.writeText(window.location.href);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadOfflineHtml = () => {
    if (!session) return;
    const html = generateSessionHtml(session, exercises);
    const safeFilename = `${(session.team || "Training").replace(/\s+/g, "_")}_${session.date || "Einheit"}.html`;
    downloadStandaloneHtml(safeFilename, html);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-emerald-50/30">Lade Trainingseinheit...</div>;
  }

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-50/30 p-8 text-center space-y-4">
        <div className="w-16 h-16 text-slate-300 flex items-center justify-center bg-slate-100 rounded-full">
          <FileText className="w-8 h-8 text-slate-400" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Trainingseinheit nicht gefunden</h2>
        <p className="text-slate-500 max-w-md">Die Trainingseinheit konnte nicht geladen werden oder existiert nicht.</p>
        
        {errorDetails && (
          <div className="text-left bg-red-50 text-red-800 p-4 rounded-2xl border border-red-100 max-w-lg w-full text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
            <span className="font-bold block mb-1">Fehlerdetails:</span>
            {errorDetails}
          </div>
        )}

        <Button 
          variant="outline" 
          onClick={() => window.location.search = ''} 
          className="border-slate-200 mt-4 rounded-xl"
        >
          Zurück zur Startseite
        </Button>
      </div>
    );
  }

  const totalDuration = (session.exerciseIds || []).reduce((sum, item) => {
    if (Array.isArray(item)) {
      const maxGroup = item.reduce((max, splitId) => {
        return Math.max(max, Number(session.exerciseDurations?.[splitId] || 0));
      }, 0);
      return sum + maxGroup;
    }
    return sum + Number(session.exerciseDurations?.[item || ''] || 0);
  }, 0);

  return (
    <div className="min-h-screen bg-emerald-50/30 p-3 sm:p-4 md:p-8 print:p-0 print:bg-white">
      <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 print:space-y-4">
        
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 sm:mb-8 print:hidden">
          <div className="flex items-center gap-3 sm:gap-4">
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-12 sm:h-14 w-auto object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
              <p className="text-slate-500 font-medium text-xs sm:text-sm">
                {isModal ? "Trainingseinheit Details" : "Geteilte Trainingseinheit"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onEditSession && session && (
              <Button 
                onClick={() => {
                  onEditSession(session);
                  window.dispatchEvent(
                    new CustomEvent("coachcanvas:edit-session", {
                      detail: { sessionId: session.id },
                    })
                  );
                  if (onClose) onClose();
                }}
                variant="default"
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xs transition-all h-9 sm:h-10 px-3 sm:px-4 cursor-pointer text-xs sm:text-sm"
                title="Trainingseinheit bearbeiten"
              >
                <Edit className="w-4 h-4" />
                <span>Bearbeiten</span>
              </Button>
            )}

            <Button 
              onClick={handleShareClick}
              variant="default"
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs transition-all h-9 sm:h-10 px-3 sm:px-4 cursor-pointer text-xs sm:text-sm"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? "Kopiert!" : "Teilen"}</span>
            </Button>

            <Button 
              onClick={handleDownloadOfflineHtml}
              variant="outline"
              className="flex items-center gap-1.5 border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-9 sm:h-10 px-3 transition-all cursor-pointer text-xs sm:text-sm"
              title="Als eigenständige, offline-fähige HTML Datei herunterladen"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">Offline HTML</span>
            </Button>

            <Button 
              onClick={handlePrint} 
              variant="outline" 
              className="flex items-center gap-1.5 border-slate-300 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-9 sm:h-10 px-3 transition-all cursor-pointer text-xs sm:text-sm"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>Drucken</span>
            </Button>

            {onDeleteSession && session && (
              <Button 
                variant="ghost"
                onClick={() => {
                  if (window.confirm(`Möchtest du die Trainingseinheit "${session.title || 'Training'}" wirklich löschen?`)) {
                    onDeleteSession(session.id);
                    if (onClose) onClose();
                  }
                }}
                className="flex items-center gap-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 font-bold rounded-xl h-9 sm:h-10 px-3 transition-all cursor-pointer text-xs sm:text-sm"
                title="Trainingseinheit löschen"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Löschen</span>
              </Button>
            )}

            {onClose ? (
              <Button 
                variant="outline"
                onClick={onClose}
                className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-100 text-slate-700 font-bold rounded-xl h-9 sm:h-10 px-3 transition-all cursor-pointer text-xs sm:text-sm"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>Schließen</span>
              </Button>
            ) : user ? (
              <Button 
                variant="outline"
                onClick={() => window.location.search = ''}
                className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-9 sm:h-10 px-3 transition-all cursor-pointer text-xs sm:text-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                <span>Zurück zur App</span>
              </Button>
            ) : null}
          </div>
        </div>

        {/* Optional Tab Switcher for Questions / Feedback */}
        {showQuestionsTab && (
          <div className="flex items-center gap-2 mb-4 print:hidden">
            <button
              type="button"
              onClick={() => setActiveTab("exercises")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === "exercises"
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-emerald-50/50 border border-slate-200"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Ablauf & Übungen</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("questions")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === "questions"
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "bg-white text-slate-700 hover:bg-emerald-50/50 border border-slate-200"
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>Team-Fragen & Feedback</span>
            </button>
          </div>
        )}

        {activeTab === "questions" ? (
          <div className="space-y-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  📋 Fragenkatalog für {session.team || "Allgemein"}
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
                        const defaultQs = getTeamQuestions(session.team);
                        if (typeof window !== 'undefined') {
                          localStorage.removeItem(`team_questions_${session.team || "Allgemein"}`);
                        }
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
                        if (typeof window !== 'undefined') {
                          localStorage.setItem(`team_questions_${session.team || "Allgemein"}`, JSON.stringify(tempQs));
                        }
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
                      className="flex-1 text-sm border border-slate-200 p-2 rounded-xl focus:border-emerald-500 hover:border-slate-300 outline-none transition-all"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {customQuestions.map((q, idx) => {
                  if (!q || !q.trim()) return null;
                  const currentAnswers = (session as any).teamAnswers || {};
                  return (
                    <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 hover:border-slate-300 transition-all font-sans">
                      <label className="block text-sm font-bold text-slate-800 leading-snug">
                        <span className="text-emerald-600 mr-1.5 font-mono">Q{idx + 1}.</span>
                        {q}
                      </label>
                      <textarea
                        rows={3}
                        placeholder="Deine Antwort, Erkenntnisse oder Notiz hier eintragen... (wird beim Verlassen des Feldes automatisch gespeichert)"
                        defaultValue={currentAnswers[q] || ""}
                        onBlur={async (e) => {
                          const nextAnswers = {
                            ...currentAnswers,
                            [q]: e.target.value
                          };

                          const nextSession = {
                            ...session,
                            teamAnswers: nextAnswers
                          };
                          setSession(nextSession);

                          try {
                            await updateSession(session.id, {
                              teamAnswers: nextAnswers
                            } as any);
                          } catch (err) {
                            console.error("Antwort konnte nicht gespeichert werden:", err);
                          }
                        }}
                        className="w-full text-slate-700 bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-emerald-500 focus:bg-white text-sm p-3 rounded-xl outline-none transition-all resize-none font-medium leading-relaxed shadow-inner"
                      />
                    </div>
                  );
                })}

                {customQuestions.filter(q => q && q.trim()).length === 0 && (
                  <div className="text-center py-12 bg-white rounded-xl border border-slate-200 italic text-slate-400 select-none">
                    Keine Fragen definiert. Klicke oben auf "Fragen anpassen", um welche hinzuzufügen.
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* Print & Layout Control Toolbar */}
        <div className="bg-white border border-emerald-100 rounded-2xl p-4 shadow-sm print:hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-bold text-slate-900">Skizzengröße & Drucklayout</span>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  Wird direkt mitgedruckt
                </span>
                {hasCustomExerciseOverrides && (
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                    Einheiten individuell angepasst
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Passe die Größe und Anordnung der Übungszeichnungen für den Ausdruck oder das Klemmbrett an.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end overflow-hidden">
            <div className="flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/90 gap-1 overflow-x-auto max-w-full pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => handleGlobalSketchSizeChange('compact')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'compact'
                    ? 'bg-white text-emerald-800 shadow-xs border border-emerald-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
                title="Kompakt: Kleine Skizze am Rand – spart Papier und Druckseiten"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Kompakt</span>
              </button>

              <button
                type="button"
                onClick={() => handleGlobalSketchSizeChange('standard')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'standard'
                    ? 'bg-white text-emerald-800 shadow-xs border border-emerald-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
                title="Standard: Ausgewogene Spaltenansicht (1/3 Skizze, 2/3 Beschreibung)"
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
                <span>Standard</span>
              </button>

              <button
                type="button"
                onClick={() => handleGlobalSketchSizeChange('large')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'large'
                    ? 'bg-white text-emerald-800 shadow-xs border border-emerald-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
                title="Groß: 1/2 Seitenbreite für die Skizze – Details deutlich besser lesbar"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                <span>Groß</span>
              </button>

              <button
                type="button"
                onClick={() => handleGlobalSketchSizeChange('fullwidth')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'fullwidth'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
                title="Fokus Skizze: Maximale Breite oben, Ablauf & Coaching darunter – ideal für Taktik- und Spielformen"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Fokus Skizze</span>
              </button>
            </div>

            {hasCustomExerciseOverrides && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCustomExerciseSketchSizes({})}
                className="h-8 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 px-2 cursor-pointer font-medium"
                title="Alle individuellen Skizzengrößen zurücksetzen"
              >
                Auf Standard zurücksetzen
              </Button>
            )}

            <Button
              onClick={handlePrint}
              variant="default"
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold h-9 px-3.5 rounded-xl shadow-xs gap-1.5 cursor-pointer ml-1"
            >
              <Printer className="w-4 h-4" />
              Jetzt drucken
            </Button>
          </div>
        </div>

        <Card className="border-emerald-100 shadow-sm print:shadow-none print:border-none print:bg-white">
          <CardHeader className="bg-emerald-50/50 border-b border-emerald-100 pb-6 print:pb-4 print:bg-white print:border-b-2 print:border-emerald-250">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  {(calendarWeek || weekNumber) && (
                    <span className="inline-flex items-center gap-1 font-extrabold text-xs bg-emerald-800 text-white px-2.5 py-0.5 rounded-md shadow-2xs">
                      KW {calendarWeek || weekNumber}{dayName ? ` • ${dayName}` : ''}
                    </span>
                  )}
                  {planTitle && (
                    <span className="text-xs font-bold text-emerald-800/80 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                      📋 {planTitle}
                    </span>
                  )}
                  {dayFunction && (
                    <span className="text-xs font-bold text-slate-800 bg-white border border-slate-200 px-2 py-0.5 rounded-md shadow-2xs">
                      {dayFunction}
                    </span>
                  )}
                  {gamePhase && (() => {
                    const parsed = parseGamePhase(gamePhase);
                    const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                    return (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 rounded-md shadow-2xs">
                        {phaseData?.icon && <span>{phaseData.icon}</span>}
                        <span>{parsed.mainPhase || gamePhase}</span>
                        {parsed.subPhases.length > 0 && (
                          <span className="text-blue-700 font-medium">› {parsed.subPhases.join(", ")}</span>
                        )}
                      </span>
                    );
                  })()}
                </div>
                <CardTitle className="text-2xl text-emerald-950 print:text-xl font-black">{session.team ? `${session.team} – Training` : (typeof session.title === 'string' && session.title ? session.title : 'Trainingseinheit')}</CardTitle>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-sm text-emerald-700 print:text-xs">
                  {session.date && typeof session.date === 'string' && <span className="flex items-center gap-1 font-semibold"><Calendar className="w-4 h-4 text-emerald-600" /> {session.date}</span>}
                  {session.team && typeof session.team === 'string' && <span className="flex items-center gap-1 font-semibold"><Users className="w-4 h-4 text-emerald-600" /> {session.team}</span>}
                  {(totalDuration as number) > 0 && <span className="flex items-center gap-1 font-semibold"><Clock className="w-4 h-4 text-emerald-600" /> {totalDuration} Min. {plannedDuration && Number(plannedDuration) !== totalDuration ? `(Soll: ${plannedDuration} Min.)` : ''}</span>}
                  {pitch && <span className="flex items-center gap-1 font-semibold"><MapPin className="w-4 h-4 text-emerald-600" /> {pitch}</span>}
                  {playerCount && <span className="flex items-center gap-1 font-semibold"><Users className="w-4 h-4 text-emerald-600" /> {playerCount} Spieler</span>}
                </div>
              </div>

              {/* Intensity and Cognitive Badges in Header */}
              <div className="flex sm:flex-col items-end gap-1.5 shrink-0 print:hidden">
                {intensity && getIntensityBadge(intensity) && (
                  <span className={`text-xs font-black px-3 py-1 rounded-full border shadow-2xs ${getIntensityBadge(intensity)!.className}`}>
                    ⚡ Belastung: {getIntensityBadge(intensity)!.label}
                  </span>
                )}
                {cognitiveLoad && (
                  <span className="text-xs font-black px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 shadow-2xs">
                    🧠 Kognitiv: {cognitiveLoad}
                  </span>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6 print:space-y-4 print:pt-4">
            {/* WOCHENDRAMATURGIE & METHODIK */}
            {hasDramaturgy && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4 font-sans print:p-3 print:shadow-none print:break-inside-avoid print:border-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-slate-800 tracking-tight flex items-center gap-2">
                        Wochendramaturgie & Methodik
                      </h3>
                      {(calendarWeek || dayName || planTitle) && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {planTitle && <span>{planTitle} • </span>}
                          {(calendarWeek || weekNumber) && <span>KW {calendarWeek || weekNumber}</span>}
                          {(calendarWeek || weekNumber) && dayName && <span> • </span>}
                          {dayName && <span>{dayName}</span>}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {dayFunction && (
                      <span className="text-xs font-black px-2.5 py-1 rounded-full bg-slate-900 text-white shadow-2xs">
                        📋 {dayFunction}
                      </span>
                    )}
                    {intensity && getIntensityBadge(intensity) && (
                      <span className={`text-xs font-black px-2.5 py-1 rounded-full border ${getIntensityBadge(intensity)!.className}`}>
                        ⚡ {getIntensityBadge(intensity)!.label}
                      </span>
                    )}
                    {cognitiveLoad && (
                      <span className="text-xs font-black px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        🧠 Kognitiv: {cognitiveLoad}
                      </span>
                    )}
                  </div>
                </div>

                {/* ÜBERGEORDNETES ZIEL DER WOCHE */}
                {weeklyGoal && (
                  <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3.5 sm:p-4 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-600" />
                      Übergeordnetes Ziel der Woche
                    </div>
                    <p className="text-xs sm:text-[13px] font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                      {weeklyGoal}
                    </p>
                  </div>
                )}

                {/* Taktische Ausrichtung & Leitplanken (Grid) */}
                {(gamePhase || principle || methodology) && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {gamePhase && (
                      <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-3.5 space-y-1.5 shadow-2xs print:shadow-none">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                          <RefreshCcw className="w-3.5 h-3.5 text-blue-600" />
                          Spielphase & Schwerpunkt
                        </div>
                        {(() => {
                          const parsed = parseGamePhase(gamePhase);
                          const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                          return (
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-blue-950 font-bold">
                              {phaseData?.icon && <span>{phaseData.icon}</span>}
                              <span>{parsed.mainPhase || gamePhase}</span>
                              {parsed.subPhases.length > 0 && (
                                <span className="text-blue-700 font-semibold">› {parsed.subPhases.join(", ")}</span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {principle && (
                      <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3.5 space-y-1.5 shadow-2xs print:shadow-none">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-indigo-600" />
                          Taktische Prinzipien
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {(Array.isArray(principle)
                            ? principle
                            : (typeof principle === 'string' && principle.includes(',') ? principle.split(',').map(s => s.trim()) : [principle])
                          ).filter(Boolean).map((p, pIdx) => (
                            <span key={pIdx} className="text-xs font-semibold text-indigo-950 bg-white/90 border border-indigo-200 px-2 py-0.5 rounded shadow-2xs">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {methodology && (
                      <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3.5 space-y-1 shadow-2xs print:shadow-none">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          Methodische Hinweise & Formen
                        </div>
                        <p className="text-xs font-bold text-amber-950 leading-relaxed">
                          {methodology}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Rahmenbedingungen Matrix */}
                {(pitch || plannedDuration || playerCount || coachTeam || videoInput) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-1">
                    {pitch && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">📍 Platz</span>
                        <span className="text-xs font-extrabold text-slate-800">{pitch}</span>
                      </div>
                    )}
                    {plannedDuration && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">⏱ Geplante Dauer</span>
                        <span className="text-xs font-extrabold text-slate-800">{plannedDuration} Min.</span>
                      </div>
                    )}
                    {playerCount && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">👥 Spieler</span>
                        <span className="text-xs font-extrabold text-slate-800">{playerCount}</span>
                      </div>
                    )}
                    {coachTeam && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">👥 Trainerteam</span>
                        <span className="text-xs font-extrabold text-slate-800">{coachTeam}</span>
                      </div>
                    )}
                    {videoInput && (
                      <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">📹 Video-Input</span>
                        <span className="text-xs font-extrabold text-slate-800">{videoInput}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Spezialtrainer & Begleitende Inhalte */}
                {(athletics || goalkeeper) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                    {athletics && (
                      <div className="bg-teal-50/70 border border-teal-200/70 rounded-xl p-2.5 flex items-start gap-2">
                        <Activity className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-[10px] font-extrabold text-teal-800 uppercase tracking-wider block">🏃 Athletik-Input</span>
                          <span className="text-xs font-bold text-teal-950">{athletics}</span>
                        </div>
                      </div>
                    )}
                    {goalkeeper && (
                      <div className="bg-purple-50/70 border border-purple-200/70 rounded-xl p-2.5 flex items-start gap-2">
                        <Shield className="w-4 h-4 text-purple-700 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-[10px] font-extrabold text-purple-800 uppercase tracking-wider block">🧤 Torwart-Input</span>
                          <span className="text-xs font-bold text-purple-950">{goalkeeper}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* LERNZIEL DES TRAININGS - genau wie Wochenziel, unter den Infos */}
                {learningGoal && (
                  <div className="bg-gradient-to-r from-emerald-50 via-teal-50/50 to-emerald-50/30 p-3.5 sm:p-4 rounded-xl border border-emerald-200/90 shadow-2xs space-y-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-600" />
                      Lernziel des Trainings
                    </div>
                    <p className="text-xs sm:text-[13px] font-bold text-emerald-950 leading-relaxed whitespace-pre-wrap break-words">
                      {learningGoal}
                    </p>
                  </div>
                )}
              </div>
            )}
            {(() => {
              const cd = getCategoryDurations(session, exercises);
              const totalCd = (Number(cd.aufwaermen || 0) + Number(cd.athletik || 0) + Number(cd.spielen || 0) + Number(cd.ueben || 0));
              return (
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3 font-sans print:p-3 print:shadow-none">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-emerald-600" /> Geplante Brutto Trainingszeit
                    </h3>
                    <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                      Gesamt: {totalCd} Min.
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                    <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm print:shadow-none print:border">
                      <span className="font-semibold text-amber-900">🔥 Aufwärmen</span>
                      <span className="font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">{cd.aufwaermen || 0} Min.</span>
                    </div>
                    <div className="bg-teal-50/80 border border-teal-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm print:shadow-none print:border">
                      <span className="font-semibold text-teal-900">🏃 Athletik</span>
                      <span className="font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">{cd.athletik || 0} Min.</span>
                    </div>
                    <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm print:shadow-none print:border">
                      <span className="font-semibold text-blue-900">⚽ Spielen</span>
                      <span className="font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md">{cd.spielen || 0} Min.</span>
                    </div>
                    <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm print:shadow-none print:border">
                      <span className="font-semibold text-indigo-900">🎯 Üben</span>
                      <span className="font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded-md">{cd.ueben || 0} Min.</span>
                    </div>
                  </div>
                </div>
              );
            })()}
            {(session.notes || session.athleticNotes || session.goalkeeperNotes) && (
              <div className="space-y-3 print:space-y-2">
                {session.notes && typeof session.notes === 'string' && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 print:p-3 print:bg-slate-50/40 print:text-xs">
                    <h3 className="font-semibold text-slate-700 mb-2 flex items-center gap-2 print:mb-1"><FileText className="w-4 h-4"/> Notizen zur Einheit</h3>
                    <p className="text-slate-600 whitespace-pre-wrap">{session.notes}</p>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {session.athleticNotes && typeof session.athleticNotes === 'string' && (
                    <div className="bg-amber-50/80 p-3 rounded-xl border border-amber-200/80 text-xs">
                      <h4 className="font-bold text-amber-900 mb-1 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-amber-700"/> Athletiktraining</h4>
                      <p className="text-amber-800 whitespace-pre-wrap">{session.athleticNotes}</p>
                    </div>
                  )}
                  {session.goalkeeperNotes && typeof session.goalkeeperNotes === 'string' && (
                    <div className="bg-purple-50/80 p-3 rounded-xl border border-purple-200/80 text-xs">
                      <h4 className="font-bold text-purple-900 mb-1 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-purple-700"/> Torwarttraining</h4>
                      <p className="text-purple-800 whitespace-pre-wrap">{session.goalkeeperNotes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-6 print:space-y-4">
              <h3 className="text-xl font-bold text-slate-800 border-b pb-2 print:text-lg print:pb-1.5 print:border-slate-200">Übungen ({(session.exerciseIds || []).length})</h3>
              
              {(session.exerciseIds || []).map((item, index) => {
                if (!item) return null;
                if (Array.isArray(item)) {
                  return (
                    <Card key={`split-${index}`} className="overflow-hidden border-emerald-200 shadow-sm bg-emerald-50/30 print:break-inside-avoid print:bg-white print:border-slate-200">
                      <div className="p-4 border-b border-emerald-100 bg-emerald-50 flex items-center gap-2 print:py-2 print:px-4 print:bg-slate-50 print:border-slate-200">
                        <Users className="w-5 h-5 text-emerald-600 print:w-4 print:h-4" />
                        <h4 className="text-lg font-bold text-emerald-900 print:text-base">{index + 1}. Gruppen-Split</h4>
                      </div>
                      <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-emerald-100 print:flex-row print:divide-y-0 print:divide-x print:divide-slate-200">
                        {item.map((splitId, splitIdx) => {
                          if (typeof splitId !== 'string') return null;
                          
                          if (splitId.startsWith('text:')) {
                            const customText = splitId.substring(5);
                            return (
                              <div key={splitIdx} className="md:w-1/2 p-6 flex flex-col bg-blue-50/20 print:w-1/2 print:p-4 print:bg-white">
                                <div className="text-xs font-bold text-blue-600 uppercase tracking-wider mb-4 print:mb-2 print:text-[10px]">Gruppe {splitIdx + 1} (Handnotiz)</div>
                                <div className="flex items-start gap-3 mb-4 print:mb-2">
                                  <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center shrink-0 print:w-8 print:h-8">
                                    <FileText className="w-6 h-6 text-blue-600 print:w-5 print:h-5" />
                                  </div>
                                  <div>
                                    <h5 className="text-base font-bold text-slate-800 print:text-sm">{customText}</h5>
                                    <p className="text-xs text-slate-500 italic print:text-[10px]">
                                      {session.exerciseCategories?.[splitId] ? `${getCategoryLabel(session.exerciseCategories[splitId])} • ` : ''}Freitext Übung
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap justify-end ml-auto">
                                    {session.exerciseDurations?.[splitId] ? (
                                      <div className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 print:text-[10px] print:bg-slate-100 print:text-slate-700">
                                        <Clock className="w-3 h-3" /> {session.exerciseDurations[splitId]} Min.
                                      </div>
                                    ) : null}
                                    {renderExerciseSizeSelector(splitId, getEffectiveSketchSize(splitId))}
                                  </div>
                                </div>
                                {session.exerciseSketches?.[splitId] && (
                                  <div className="mb-3 rounded-lg overflow-hidden border border-blue-100 bg-white p-2 flex justify-center">
                                    <img src={session.exerciseSketches[splitId]} alt="Skizze" className={`${getSplitSketchImgClasses(getEffectiveSketchSize(splitId))} rounded`} />
                                  </div>
                                )}
                                {session.exerciseNotes?.[splitId] && (
                                  <div className="mt-2 p-3 bg-white border border-blue-100 rounded-lg text-sm text-slate-600 italic print:p-2 print:text-xs print:border-slate-200">
                                    {session.exerciseNotes[splitId]}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          const ex = exercises.find(e => e.id === splitId);
                          if (!ex) return (
                            <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-400 italic print:w-1/2 print:p-4 print:text-xs">
                              Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                            </div>
                          );
                          const notes = session.exerciseNotes?.[splitId];
                          const splitEffectiveSize = getEffectiveSketchSize(splitId);
                          const splitImgClass = getSplitSketchImgClasses(splitEffectiveSize);

                          return (
                            <div key={splitIdx} className="md:w-1/2 p-6 flex flex-col print:w-1/2 print:p-4">
                              <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-4 print:mb-2 print:text-[10px]">Gruppe {splitIdx + 1}</div>
                              <div className="flex justify-between items-start mb-4 print:mb-2">
                                <div>
                                  <h5 className="text-base font-bold text-slate-900 print:text-sm">{typeof ex.name === 'string' ? ex.name : 'Übung'}</h5>
                                  <p className="text-xs text-slate-500 print:text-[10px]">
                                    {typeof ex.phase === 'string' ? ex.phase : ''} • {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} • {getTrainerName(ex)}
                                  </p>
                                  {(ex.gamePhase || ex.principle) && (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[11px]">
                                      {ex.gamePhase && (() => {
                                        const parsed = parseGamePhase(ex.gamePhase);
                                        const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                                        return (
                                          <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-1.5 py-0.5 rounded">
                                            {phaseData?.icon && <span>{phaseData.icon}</span>}
                                            {parsed.mainPhase}
                                          </span>
                                        );
                                      })()}
                                      {ex.principle && (
                                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200/60 px-1.5 py-0.5 rounded">
                                          <Compass className="w-2.5 h-2.5 text-indigo-600" />
                                          {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap justify-end">
                                  {session.exerciseDurations?.[splitId] ? (
                                    <div className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 print:text-[10px] print:bg-slate-100 print:text-slate-700">
                                      <Clock className="w-3 h-3" /> {session.exerciseDurations[splitId]} Min.
                                    </div>
                                  ) : null}
                                  {renderExerciseSizeSelector(splitId, splitEffectiveSize)}
                                </div>
                              </div>
                              {session.exerciseSketches?.[splitId] ? (
                                <div className="mb-4 flex justify-center">
                                  <div className="rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-blue-600 mb-1 flex items-center gap-1 print:text-[8px]">
                                      <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                                    </span>
                                    <img src={session.exerciseSketches[splitId]} alt={ex.name} className={`${splitImgClass} rounded`} />
                                  </div>
                                </div>
                              ) : ex.frames && ex.frames.length > 0 ? (
                                <div className="mb-4 space-y-3 print:mb-2">
                                  <div className="flex flex-col gap-2.5">
                                    {ex.frames.map((frame, fIdx) => {
                                      const selectedFrameValue = session.exerciseSelectedFrames?.[splitId] !== undefined 
                                        ? session.exerciseSelectedFrames[splitId] 
                                        : 'all';
                                      const isHidden = selectedFrameValue !== 'all' && selectedFrameValue !== fIdx;
                                      if (isHidden) return null;
                                      return (
                                        <div key={fIdx} className="w-full flex flex-col justify-center bg-white border border-slate-100 rounded-lg p-2 relative print:p-1 print:border-slate-200">
                                          <span className="text-[10px] font-bold text-slate-400 mb-1 block print:text-[8px]">Bild {fIdx + 1}</span>
                                          <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className={`${splitImgClass} mx-auto rounded`} />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (ex.imageCropped || ex.image) ? (
                                <div className="mb-4 flex justify-center bg-white border border-slate-100 rounded-lg p-2 print:mb-2 print:p-1 print:border-slate-200">
                                  <img src={ex.imageCropped || ex.image} alt={ex.name} className={splitImgClass} />
                                </div>
                              ) : null}
                              {(() => {
                                const effectiveProcedure = session.exerciseProcedure?.[splitId] !== undefined
                                  ? session.exerciseProcedure[splitId]
                                  : ex.procedure;
                                const isCustomProc = session.exerciseProcedure?.[splitId] !== undefined && session.exerciseProcedure[splitId] !== ex.procedure;
                                const effectiveCoaching = session.exerciseCoaching?.[splitId] !== undefined
                                  ? session.exerciseCoaching[splitId]
                                  : ex.coaching;
                                const isCustomCoach = session.exerciseCoaching?.[splitId] !== undefined && session.exerciseCoaching[splitId] !== ex.coaching;

                                return (
                                  <>
                                    {effectiveProcedure && typeof effectiveProcedure === 'string' && (
                                      <div className="mb-3 print:mb-1.5">
                                        <div className="flex items-center justify-between mb-1 print:mb-0.5">
                                          <span className="text-xs font-semibold text-slate-500 uppercase block print:text-[9px]">Ablauf</span>
                                          {isCustomProc && (
                                            <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded print:text-[8px]">Angepasst</span>
                                          )}
                                        </div>
                                        <div className="max-h-[120px] overflow-y-auto pr-2 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap tabular-nums print:text-xs print:text-slate-800">
                                          {effectiveProcedure}
                                        </div>
                                      </div>
                                    )}
                                    {effectiveCoaching && typeof effectiveCoaching === 'string' && (
                                      <div className="mb-3 print:mb-1.5">
                                        <div className="flex items-center justify-between mb-1 print:mb-0.5">
                                          <span className="text-xs font-semibold text-emerald-600 uppercase block print:text-[9px]">Coaching</span>
                                          {isCustomCoach && (
                                            <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded print:text-[8px]">Angepasst</span>
                                          )}
                                        </div>
                                        <div className="max-h-[100px] overflow-y-auto pr-2 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap font-medium border-l-2 border-emerald-100 pl-2 italic print:text-xs print:border-emerald-200 print:text-slate-800">
                                          {effectiveCoaching}
                                        </div>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                              {notes && typeof notes === 'string' && (
                                <div className="mt-auto pt-3 border-t border-slate-100 print:pt-1.5 print:border-slate-200">
                                  <span className="text-xs font-semibold text-amber-600 uppercase mb-1 flex items-center gap-1 print:text-[9px] print:mb-0.5"><FileText className="w-3 h-3" /> Trainer-Notizen</span>
                                  <div className="max-h-[80px] overflow-y-auto pr-2 custom-scrollbar text-xs text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-100 whitespace-pre-wrap print:p-1.5 print:text-[11px] print:bg-amber-50/30 print:border-amber-100">
                                    {notes}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </Card>
                  );
                }

                const id = item as string;
                if (typeof id !== 'string') return null;
                
                if (id.startsWith('text:')) {
                  const customText = id.substring(5);
                  const notes = session.exerciseNotes?.[id];
                  const textEffectiveSize = getEffectiveSketchSize(id);
                  return (
                    <Card key={`custom-${index}`} className="overflow-hidden border-blue-200 shadow-sm bg-blue-50/10 print:break-inside-avoid print:bg-white print:border-slate-200">
                      <div className="p-6 flex flex-col print:p-4">
                        <div className="flex justify-between items-start mb-4 print:mb-2">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center print:w-9 print:h-9">
                              <FileText className="w-6 h-6 text-blue-600 print:w-5 print:h-5" />
                            </div>
                            <div>
                              <h4 className="text-lg font-bold text-slate-900 print:text-base">{index + 1}. {customText}</h4>
                              <p className="text-sm text-blue-600 font-medium print:text-xs">
                                {session.exerciseCategories?.[id] ? `${getCategoryLabel(session.exerciseCategories[id])} • ` : ''}Freitext-Element
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            {session.exerciseDurations?.[id] ? (
                              <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 print:text-xs print:bg-slate-100 print:text-slate-750">
                                <Clock className="w-4 h-4" /> {session.exerciseDurations[id]} Min.
                              </div>
                            ) : null}
                            {renderExerciseSizeSelector(id, textEffectiveSize)}
                          </div>
                        </div>
                        
                        {session.exerciseSketches?.[id] && (
                          <div className="mb-4 rounded-xl overflow-hidden border border-blue-100 bg-white p-3 flex justify-center">
                            <img src={session.exerciseSketches[id]} alt="Skizze" className={getTextSketchImgClasses(textEffectiveSize)} />
                          </div>
                        )}
                        
                        {notes && (
                          <div className="mt-2 pt-4 border-t border-blue-100 print:pt-2 print:border-slate-200">
                             <span className="text-xs font-semibold text-blue-600 uppercase mb-2 block flex items-center gap-1.5 print:text-[10px] print:mb-1"><FileText className="w-4 h-4" /> Notizen</span>
                             <p className="text-slate-600 whitespace-pre-wrap italic bg-white p-4 rounded-xl border border-blue-100 print:p-3 print:text-xs print:border-slate-200">{notes}</p>
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                }

                const ex = exercises.find(e => e.id === id);
                if (!ex) return null;
                const notes = session.exerciseNotes?.[id];
                const effectiveSize = getEffectiveSketchSize(id);
                const sizeClasses = getSketchContainerClasses(effectiveSize);

                return (
                  <Card key={`${id}-${index}`} className="overflow-hidden border-slate-200 shadow-sm print:break-inside-avoid print:border-slate-200">
                    {/* Top Header bar for fullwidth layout */}
                    {effectiveSize === 'fullwidth' && (
                      <div className="p-4 sm:p-5 border-b border-slate-200 bg-white flex flex-col sm:flex-row justify-between items-start gap-3 print:p-3 print:border-b">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-lg font-bold text-slate-900 print:text-base">{index + 1}. {typeof ex.name === 'string' ? ex.name : 'Übung'}</h4>
                            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60 print:hidden">
                              Fokus-Skizze (Volle Breite)
                            </span>
                          </div>
                          <p className="text-sm text-slate-500 print:text-xs mt-0.5">
                            {typeof ex.phase === 'string' ? ex.phase : ''} • {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} • {getTrainerName(ex)}
                          </p>
                          {(ex.gamePhase || ex.principle) && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                              {ex.gamePhase && (() => {
                                const parsed = parseGamePhase(ex.gamePhase);
                                const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                                return (
                                  <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-md">
                                    {phaseData?.icon && <span>{phaseData.icon}</span>}
                                    {parsed.mainPhase}
                                    {parsed.subPhases.length > 0 && <span className="text-blue-700 font-normal">› {parsed.subPhases.join(", ")}</span>}
                                  </span>
                                );
                              })()}
                              {ex.principle && (
                                <span className="inline-flex items-center gap-1 font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200/60 px-2 py-0.5 rounded-md">
                                  <Compass className="w-3 h-3 text-indigo-600" />
                                  {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          {session.exerciseDurations?.[id] ? (
                            <div className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 print:text-xs print:bg-slate-100 print:text-slate-700">
                              <Clock className="w-4 h-4" /> {session.exerciseDurations[id]} Min.
                            </div>
                          ) : null}
                          {renderExerciseSizeSelector(id, effectiveSize)}
                        </div>
                      </div>
                    )}

                    <div className={sizeClasses.cardLayout}>
                      {session.exerciseSketches?.[id] ? (
                        <div className={sizeClasses.sketchWrapper}>
                          <div className={sizeClasses.customSketchBadge}>
                            <span className="text-xs font-bold text-blue-600 mb-1.5 flex items-center gap-1.5 print:text-[10px]">
                              <PenTool size={13} /> Abgewandelte Skizze (für diese Einheit)
                            </span>
                            <img src={session.exerciseSketches[id]} alt={ex.name} className={sizeClasses.customSketchImg} />
                          </div>
                        </div>
                      ) : ex.frames && ex.frames.length > 0 ? (
                        <div className={`${sizeClasses.sketchWrapper} flex-col gap-3.5`}>
                          <div className="flex flex-col gap-3.5 w-full">
                            {ex.frames.map((frame, fIdx) => {
                              const selectedFrameValue = session.exerciseSelectedFrames?.[id] !== undefined 
                                ? session.exerciseSelectedFrames[id] 
                                : 'all';
                              const isHidden = selectedFrameValue !== 'all' && selectedFrameValue !== fIdx;
                              if (isHidden) return null;
                              return (
                                <div key={fIdx} className="w-full flex flex-col justify-center bg-white border border-slate-100 rounded-lg p-2 relative print:p-1 print:border-slate-200">
                                  <span className="text-[10px] font-bold text-slate-400 mb-1 block print:text-[8px]">Bild {fIdx + 1}</span>
                                  <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className={sizeClasses.frameImg} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (ex.imageCropped || ex.image) ? (
                        <div className={sizeClasses.sketchWrapper}>
                          <img src={ex.imageCropped || ex.image} alt={ex.name} className={sizeClasses.standardImg} />
                        </div>
                      ) : null}

                      <div className={sizeClasses.textWrapper}>
                        {effectiveSize !== 'fullwidth' && (
                          <div className="flex justify-between items-start mb-4 print:mb-2">
                            <div>
                              <h4 className="text-lg font-bold text-slate-900 print:text-base">{index + 1}. {typeof ex.name === 'string' ? ex.name : 'Übung'}</h4>
                              <p className="text-sm text-slate-500 print:text-xs">
                                {typeof ex.phase === 'string' ? ex.phase : ''} • {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} • {getTrainerName(ex)}
                              </p>
                              {(ex.gamePhase || ex.principle) && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                                  {ex.gamePhase && (() => {
                                    const parsed = parseGamePhase(ex.gamePhase);
                                    const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                                    return (
                                      <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-md">
                                        {phaseData?.icon && <span>{phaseData.icon}</span>}
                                        {parsed.mainPhase}
                                        {parsed.subPhases.length > 0 && <span className="text-blue-700 font-normal">› {parsed.subPhases.join(", ")}</span>}
                                      </span>
                                    );
                                  })()}
                                  {ex.principle && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-indigo-900 bg-indigo-50 border border-indigo-200/60 px-2 py-0.5 rounded-md">
                                      <Compass className="w-3 h-3 text-indigo-600" />
                                      {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap justify-end">
                              {session.exerciseDurations?.[id] ? (
                                <div className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 print:text-xs print:bg-slate-100 print:text-slate-700">
                                  <Clock className="w-4 h-4" /> {session.exerciseDurations[id]} Min.
                                </div>
                              ) : null}
                              {renderExerciseSizeSelector(id, effectiveSize)}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4 mb-4 print:gap-2 print:mb-2">
                          {ex.players && typeof ex.players === 'string' && (
                            <div className="flex flex-col gap-1 print:gap-0">
                              <span className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1 print:text-[10px]"><Users className="w-3 h-3" /> Spieler</span>
                              <span className="text-sm font-medium print:text-xs">{ex.players}</span>
                            </div>
                          )}
                          {ex.type && typeof ex.type === 'string' && (
                            <div className="flex flex-col gap-1 print:gap-0">
                              <span className="text-xs font-semibold text-slate-500 uppercase flex items-center gap-1 print:text-[10px]"><Activity className="w-3 h-3" /> Typ</span>
                              <span className="text-sm font-medium print:text-xs">{ex.type}</span>
                            </div>
                          )}
                        </div>

                        {(() => {
                          const effectiveProcedure = session.exerciseProcedure?.[id] !== undefined
                            ? session.exerciseProcedure[id]
                            : ex.procedure;
                          const isCustomProc = session.exerciseProcedure?.[id] !== undefined && session.exerciseProcedure[id] !== ex.procedure;
                          const effectiveCoaching = session.exerciseCoaching?.[id] !== undefined
                            ? session.exerciseCoaching[id]
                            : ex.coaching;
                          const isCustomCoach = session.exerciseCoaching?.[id] !== undefined && session.exerciseCoaching[id] !== ex.coaching;

                          const contentAblauf = effectiveProcedure && typeof effectiveProcedure === 'string' ? (
                            <div className={effectiveSize === 'fullwidth' ? 'mb-0' : 'mb-5 print:mb-2.5'}>
                              <div className="flex items-center justify-between mb-1.5 print:mb-0.5">
                                <span className="text-xs font-semibold text-slate-500 uppercase block print:text-[10px]">Ablauf</span>
                                {isCustomProc && (
                                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full print:text-[9px]">Für diese Einheit angepasst</span>
                                )}
                              </div>
                              <div className="max-h-[300px] overflow-y-auto pr-3 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap leading-relaxed tabular-nums print:text-xs print:text-slate-800">
                                {effectiveProcedure}
                              </div>
                            </div>
                          ) : null;

                          const contentCoaching = effectiveCoaching && typeof effectiveCoaching === 'string' ? (
                            <div className={effectiveSize === 'fullwidth' ? 'mb-0' : 'mb-5 print:mb-2.5'}>
                              <div className="flex items-center justify-between mb-1.5 print:mb-0.5">
                                <span className="text-xs font-semibold text-emerald-600 uppercase block print:text-[10px]">Coaching-Punkte</span>
                                {isCustomCoach && (
                                  <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full print:text-[9px]">Für diese Einheit angepasst</span>
                                )}
                              </div>
                              <div className="max-h-[200px] overflow-y-auto pr-3 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap leading-relaxed font-medium border-l-4 border-emerald-100 pl-4 italic print:text-xs print:border-emerald-200 print:text-slate-800">
                                {effectiveCoaching}
                              </div>
                            </div>
                          ) : null;

                          if (effectiveSize === 'fullwidth' && (contentAblauf || contentCoaching)) {
                            return (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2 print:gap-3 mb-5 print:mb-2.5">
                                <div>{contentAblauf}</div>
                                <div>{contentCoaching}</div>
                              </div>
                            );
                          }

                          return (
                            <>
                              {contentAblauf}
                              {contentCoaching}
                            </>
                          );
                        })()}

                        {ex.variations && typeof ex.variations === 'string' && (
                          <div className="mb-5 print:mb-2.5">
                            <span className="text-xs font-semibold text-amber-600 uppercase mb-1.5 block print:text-[10px] print:mb-0.5">Variationen</span>
                            <div className="max-h-[150px] overflow-y-auto pr-3 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap leading-relaxed opacity-90 print:text-xs print:text-slate-800">
                              {ex.variations}
                            </div>
                          </div>
                        )}

                        {notes && typeof notes === 'string' && (
                          <div className="mt-auto pt-5 border-t border-slate-100 print:pt-2.5 print:border-slate-200">
                            <span className="text-xs font-semibold text-amber-600 uppercase mb-2 flex items-center gap-1.5 print:text-[10px] print:mb-1"><FileText className="w-4 h-4" /> Trainer-Notizen zur Einheit</span>
                            <div className="max-h-[150px] overflow-y-auto pr-3 custom-scrollbar text-sm text-amber-900 bg-amber-50/50 p-4 rounded-xl border border-amber-100 whitespace-pre-wrap print:p-2.5 print:text-xs print:bg-amber-50/20 print:border-amber-100">
                              {notes}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
        </>
        )}
      </div>
    </div>
  );
}

export function SharedSessionView(props: SharedSessionViewProps) {
  return (
    <ErrorBoundary>
      <SharedSessionContent {...props} />
    </ErrorBoundary>
  );
}

