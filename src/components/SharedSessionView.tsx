import { ExercisePicture } from "./ExercisePicture";
import { PlayExerciseButton } from "./ExercisePlayer";
import { hasPicture } from "../lib/exercisePictures";
import React, { useEffect, useState, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { getSessionByIdAsync, getExercisesByIdsAsync, getUserProfilesByIdsAsync, getPeriodizationPlanDocByIdAsync } from '@/lib/db';
import { Exercise, SessionReflection, TrainingSession, UserProfile, PeriodizationPlan } from '@/types';
import { getCategoryDurations, getCategoryLabel, parseFreetextExercise, isPdfDocument, getFreetextAttachmentKind } from '../lib/sessionUtils';
import { PdfViewerEmbed } from './PdfViewerEmbed';
import { getSessionShareLink } from '../lib/shareUtils';
import { SessionMaterialList, SessionMaterialPrint } from './SessionMaterialList';
import { buildSessionMaterial } from '../lib/sessionMaterial';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Calendar, MessageSquare, Users, FileText, Activity, Shield, Target, RefreshCcw, Lightbulb, Clock, Printer, Share2, Check, ArrowLeft, X, PenTool, ClipboardList, Zap, Brain, MapPin, Video, Compass, Sparkles, Sliders, MoreHorizontal, Minimize2, Maximize2, LayoutTemplate, ZoomIn, Pencil, Trash2, Download, Image as ImageIcon } from 'lucide-react';
import { CategoryMinutes } from './CategoryMinutes';
import { SessionTimelineBar, SessionTimelineEntry, useCurrentUnit } from './SessionTimeline';
import { buildTimeline } from '../lib/sessionTimeline';
import { PrintPortrait } from './PrintPortrait';
import { printNow } from '../lib/pdfExport';
import { useAuth } from './AuthProvider';
import { formatDateGerman, getISOWeekNumber, getGermanWeekdayName } from '../lib/dateUtils';
import { parseGamePhase, GAME_PHASES_DATA, getPhaseItems } from '../lib/gamePhases';
import { playersLabel, playersText } from "../lib/playerCount";

export type SketchSizeOption = 'compact' | 'standard' | 'large' | 'fullwidth';

const getSketchContainerClasses = (size: SketchSizeOption) => {
  switch (size) {
    case 'compact':
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/4 bg-slate-50 p-2.5 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/4 print:p-1.5 print:items-start print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center w-full max-w-sm',
        customSketchImg: 'max-w-full max-h-[160px] object-contain print:max-h-[95px] rounded-lg',
        frameImg: 'max-w-full max-h-[130px] object-contain print:max-h-[85px] mx-auto rounded-lg',
        standardImg: 'max-w-full max-h-[180px] object-contain print:max-h-[100px]',
        textWrapper: 'lg:w-3/4 p-5 flex flex-col print:w-3/4 print:p-3',
      };
    case 'large':
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/2 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/2 print:p-2.5 print:items-start print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center w-full max-w-lg',
        customSketchImg: 'max-w-full max-h-[300px] object-contain print:max-h-[190px] rounded-lg shadow-2xs',
        frameImg: 'max-w-full max-h-[240px] object-contain print:max-h-[155px] mx-auto rounded-lg shadow-2xs',
        standardImg: 'max-w-full max-h-[320px] object-contain print:max-h-[195px] shadow-2xs',
        textWrapper: 'lg:w-1/2 p-6 flex flex-col print:w-1/2 print:p-4',
      };
    case 'fullwidth':
      return {
        cardLayout: 'flex flex-col print:flex-col',
        sketchWrapper: 'w-full bg-slate-50 p-4 sm:p-6 flex flex-col items-center justify-center border-b border-slate-200 print:w-full print:p-3 print:border-b print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center w-full max-w-2xl',
        customSketchImg: 'max-w-full max-h-[400px] object-contain print:max-h-[270px] rounded-lg shadow-2xs',
        frameImg: 'max-w-full max-h-[340px] object-contain print:max-h-[230px] mx-auto rounded-lg shadow-2xs',
        standardImg: 'max-w-full max-h-[400px] object-contain print:max-h-[270px] rounded-lg shadow-2xs',
        textWrapper: 'w-full p-6 flex flex-col print:w-full print:p-4',
      };
    case 'standard':
    default:
      return {
        cardLayout: 'flex flex-col lg:flex-row print:flex-row',
        sketchWrapper: 'w-full lg:w-1/3 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/3 print:p-2 print:items-start print:border-b-0 print:border-r print:bg-white',
        customSketchBadge: 'rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center',
        customSketchImg: 'max-w-full max-h-[220px] object-contain print:max-h-[140px] rounded-lg',
        frameImg: 'max-w-full max-h-[180px] object-contain print:max-h-[110px] mx-auto rounded-lg',
        standardImg: 'max-w-full max-h-[250px] object-contain print:max-h-[140px]',
        textWrapper: 'lg:w-2/3 p-6 flex flex-col print:w-2/3 print:p-3',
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

const REFLECTION_LABELS: [keyof SessionReflection, string][] = [
  ["positive", "Das hat gut funktioniert"],
  ["improvement", "Hier gab es Anpassungsbedarf"],
  ["takeaway", "Erkenntnis für die nächste Einheit"],
];
const hasReflection = (r?: SessionReflection) => REFLECTION_LABELS.some(([key]) => r?.[key]?.trim());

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
        <div className="min-h-screen flex flex-col items-center justify-center bg-rose-50 p-8">
          <h2 className="text-2xl font-bold text-rose-700 mb-4">Ein Fehler ist aufgetreten</h2>
          <p className="text-rose-600 mb-4">Die Trainingseinheit konnte nicht geladen werden.</p>
          <pre className="bg-white p-4 rounded-lg border border-rose-200 text-sm text-rose-800 max-w-2xl overflow-auto">
            {this.state.error?.toString()}
          </pre>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

function MenuRow({ icon, onClick, danger, children }: { icon: React.ReactNode; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm font-semibold cursor-pointer [&_svg]:size-4 [&_svg]:shrink-0 ${danger ? "text-rose-700" : "text-slate-800"}`}>
      {icon}
      {children}
    </button>
  );
}

export interface SharedSessionViewProps {
  key?: React.Key;
  sessionId?: string;
  sessionData?: TrainingSession & { exercises?: Exercise[] };
  onClose?: () => void;
  onEditSession?: (session: TrainingSession) => void;
  onDeleteSession?: (sessionId: string) => void;
  isModal?: boolean;
  /** Zusätzlicher Inhalt unter dem Kopf (nur in der App, z. B. Anwesenheit) */
  extraPanel?: React.ReactNode;
}

function SharedSessionContent({ 
  sessionId, 
  sessionData, 
  onClose,
  onEditSession,
  onDeleteSession,
  isModal = false,
  extraPanel
}: SharedSessionViewProps) {
  const { user, isSuperuser } = useAuth();
  const [session, setSession] = useState<TrainingSession | null>(sessionData || null);
  const [exercises, setExercises] = useState<Exercise[]>(sessionData?.exercises || []);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(!sessionData);
  const [copied, setCopied] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [selectedFrames, setSelectedFrames] = useState<Record<string, number | 'all'>>({});
  const [linkedPlan, setLinkedPlan] = useState<PeriodizationPlan | null>(null);

  const [globalSketchSize, setGlobalSketchSize] = useState<SketchSizeOption>(() => {
    try {
      return (localStorage.getItem("shared_session_sketch_size") as SketchSizeOption) || 'standard';
    } catch {
      return 'standard';
    }
  });

  // Handy: Übungen zuerst, alles andere hinter dem Menü
  const [menuOpen, setMenuOpen] = useState(false);
  const [showLayout, setShowLayout] = useState(false);
  const [showAttendance, setShowAttendance] = useState(false);

  const [customExerciseSketchSizes, setCustomExerciseSketchSizes] = useState<Record<string, SketchSizeOption>>({});
  const [zoomedImage, setZoomedImage] = useState<{ src: string; title: string } | null>(null);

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

  /** Abgespielt wird, was die Einheit zeigt: die abgewandelte Skizze oder die ausgewählten Bilder der Übung */
  const renderPlayButton = (id: string, name: string, exercise?: Exercise, className?: string) => {
    if (session?.exerciseSketches?.[id]) {
      return <PlayExerciseButton exercise={{ canvasState: session.exerciseCanvasStates?.[id] }} name={name} className={className} />;
    }
    if (!exercise) return null;
    const selected = session?.exerciseSelectedFrames?.[id];
    return <PlayExerciseButton exercise={exercise} name={name} frame={typeof selected === "number" ? selected : undefined} className={className} />;
  };

  const renderExerciseSizeSelector = (exerciseId: string, effectiveSize: SketchSizeOption) => (
    <div className={`${showLayout ? "" : "max-sm:hidden"} flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-2xs print:hidden`}>
      <span className="text-slate-500 px-1 font-medium flex items-center gap-1" title="Skizzengröße für diese Übung anpassen">
        <Sliders className="w-2.5 h-2.5 text-slate-600" /> Skizze:
      </span>
      {(['compact', 'standard', 'large', 'fullwidth'] as const).map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => setCustomExerciseSketchSizes((prev) => ({ ...prev, [exerciseId]: opt }))}
          className={`px-1.5 py-0.5 rounded-lg font-medium cursor-pointer transition-colors ${
            effectiveSize === opt
              ? opt === 'fullwidth'
                ? 'bg-slate-900 text-white shadow-2xs font-semibold'
                : 'bg-white text-slate-900 shadow-2xs font-semibold'
              : 'text-slate-600 hover:text-slate-800 hover:bg-white/60'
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
          className="text-rose-500 hover:text-rose-700 hover:bg-rose-50 px-1 py-0.5 rounded-lg cursor-pointer font-bold ml-0.5"
          title="Auf globale Skizzengröße zurücksetzen"
        >
          ✕
        </button>
      )}
    </div>
  );

  useEffect(() => {
    const planId = session?.periodizationLink?.planId;
    if (planId && !linkedPlan) {
      getPeriodizationPlanDocByIdAsync(planId)
        .then((p) => {
          if (p) setLinkedPlan(p);
        })
        .catch(() => {
          // Graceful fallback if unauthenticated guest or permission denied
        });
    }
  }, [session?.periodizationLink?.planId, linkedPlan]);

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
  // KW und Wochentag kommen in erster Linie aus dem Datum der Einheit – gespeicherte Verknüpfungen können veraltet sein
  const dateKw = session?.date ? getISOWeekNumber(session.date) : null;
  const calendarWeek = (dateKw ? String(dateKw) : undefined) || session?.periodizationLink?.calendarWeek || (linkedWeek?.calendarWeek != null ? String(linkedWeek.calendarWeek) : undefined);
  const dayName = (session?.date ? getGermanWeekdayName(session.date) : "") || session?.periodizationLink?.dayName || linkedDay?.dayName;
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
      return { label: 'Hoch (High)', className: 'bg-rose-50 text-rose-700 border-rose-200' };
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
      } else if (allExIds.length > 0) {
        setLoading(true);
        getExercisesByIdsAsync(allExIds)
          .then((foundExercises) => {
            setExercises(foundExercises);
            const trainerIds = Array.from(new Set(foundExercises.map(ex => ex.trainerId).filter(Boolean))) as string[];
            if (trainerIds.length > 0) {
              getUserProfilesByIdsAsync(trainerIds).then(setAllUsers).catch(() => {});
            }
          })
          .catch((exErr) => {
            console.error("Error loading exercises for sessionData:", exErr);
          })
          .finally(() => {
            setLoading(false);
          });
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
  }, [sessionId, sessionData]);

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

  const handlePrint = () => {
    printNow([session?.team, session?.date, "Trainingseinheit"].filter(Boolean).join("_"));
  };

  const timeline = useMemo(() => (session ? buildTimeline(session, exercises) : []), [session, exercises]);
  const current = useCurrentUnit(timeline, session?.date, session?.startTime);
  const material = useMemo(() => (session ? buildSessionMaterial(session, exercises) : null), [session, exercises]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50/60 text-slate-600 font-medium text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <span>Lade Trainingseinheit...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50/60 p-8 text-center space-y-4">
        <div className="w-14 h-14 text-slate-500 flex items-center justify-center bg-white rounded-2xl border border-slate-200/80 shadow-2xs">
          <FileText className="w-7 h-7 text-slate-500" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 tracking-tight">Trainingseinheit nicht gefunden</h2>
        <p className="text-slate-600 text-sm max-w-md">Die Trainingseinheit konnte nicht geladen werden oder existiert nicht mehr.</p>
        
        {errorDetails && (
          <div className="text-left bg-rose-50 text-rose-800 p-4 rounded-xl border border-rose-200 max-w-lg w-full text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
            <span className="font-bold block mb-1">Fehlerdetails:</span>
            {errorDetails}
          </div>
        )}

        <Button 
          variant="outline" 
          onClick={() => window.location.search = ''} 
          className="bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs h-9 px-4 rounded-lg shadow-2xs mt-2"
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
    <div className="min-h-full w-full bg-slate-50/60 p-4 md:p-6 lg:p-8 print:p-0 print:bg-white">
      <PrintPortrait />
      <div className="max-w-5xl mx-auto space-y-6 print:space-y-0">
        
        {/* Handy: kurzer Kopf, damit die erste Übung gleich zu sehen ist */}
        <div className="sm:hidden print:hidden">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold leading-snug tracking-tight text-slate-900 break-words">{learningGoal || (session.team ? `${session.team} – Training` : session.title) || "Trainingseinheit"}</h1>
              <p className="mt-0.5 text-sm text-slate-600">
                {[
                  session.team,
                  session.date && `${dayName ? `${dayName.slice(0, 2)} ` : ""}${formatDateGerman(session.date)}`,
                  totalDuration > 0 && `${totalDuration} Min.`,
                  pitch,
                  playerCount && playersLabel({ players: String(playerCount) }),
                ].filter(Boolean).join(", ")}
              </p>
            </div>
            <Button variant="outline" size="icon" aria-label="Weitere Aktionen" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} className="size-10 shrink-0 bg-white cursor-pointer">
              <MoreHorizontal className="size-5" />
            </Button>
            {onClose && (
              <Button variant="outline" size="icon" aria-label="Schließen" onClick={onClose} className="size-10 shrink-0 bg-white cursor-pointer">
                <X className="size-5" />
              </Button>
            )}
          </div>

          {menuOpen && (
            <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {onEditSession && <MenuRow icon={<Pencil />} onClick={() => onEditSession(session)}>Einheit bearbeiten</MenuRow>}
              <MenuRow icon={copied ? <Check /> : <Share2 />} onClick={handleShareClick}>{copied ? "Link kopiert!" : "Einheit teilen"}</MenuRow>
              <MenuRow icon={<Printer />} onClick={handlePrint}>Drucken</MenuRow>
              <MenuRow icon={<Sliders />} onClick={() => { setShowLayout((s) => !s); setMenuOpen(false); }}>{showLayout ? "Skizzengröße ausblenden" : "Skizzengröße anpassen"}</MenuRow>
              {onDeleteSession && isSuperuser && <MenuRow icon={<Trash2 />} danger onClick={() => onDeleteSession(session.id)}>Einheit löschen</MenuRow>}
              {!onClose && <MenuRow icon={<ArrowLeft />} onClick={() => { window.location.search = ''; }}>{user ? "Zurück zur App" : "Anmelden"}</MenuRow>}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {extraPanel && (
              <Button variant="outline" aria-expanded={showAttendance} onClick={() => setShowAttendance((s) => !s)} className="h-10 bg-white px-3 text-sm cursor-pointer">
                <Users /> Anwesenheit
              </Button>
            )}
            {timeline.length > 0 && (
              <Button variant="outline" onClick={() => document.getElementById("einheit-ziele")?.scrollIntoView({ block: "start", behavior: "instant" })} className="h-10 bg-white px-3 text-sm cursor-pointer">
                <Target /> Ziele und Notizen
              </Button>
            )}
          </div>
        </div>

        {/* Top Header */}
        <div className="max-sm:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3.5">
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-11 w-auto object-contain rounded-xl border border-slate-200/80 shadow-2xs"
              referrerPolicy="no-referrer"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Coach<span className="text-emerald-700">Canvas</span></h1>
                <span className="text-2xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60">
                  {isModal ? "Detailansicht" : "Geteilt"}
                </span>
              </div>
              <p className="text-xs text-slate-600 font-medium hidden sm:block">
                Trainingseinheiten planen, anpassen und drucken
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onEditSession && session && (
              <Button 
                onClick={() => onEditSession(session)}
                variant="default"
                className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-2xs transition-colors h-9 px-3.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Einheit bearbeiten
              </Button>
            )}

            {onDeleteSession && session && isSuperuser && (
              <Button 
                onClick={() => onDeleteSession(session.id)}
                variant="outline"
                className="flex items-center gap-1.5 border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-rose-700 font-semibold text-xs rounded-lg h-9 px-2.5 transition-colors cursor-pointer"
                title="Einheit löschen"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              </Button>
            )}

            <Button 
              onClick={handleShareClick}
              variant="default"
              className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs rounded-lg shadow-2xs transition-colors h-9 px-3.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {copied ? "Link kopiert!" : "Einheit teilen"}
            </Button>

            <Button 
              onClick={handlePrint} 
              variant="outline" 
              className="flex items-center gap-1.5 bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs h-9 px-3.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              Drucken
            </Button>

            {onClose ? (
              <Button 
                variant="outline"
                onClick={onClose}
                className="flex items-center gap-1.5 bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs h-9 px-3 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-slate-600" />
                Schließen
              </Button>
            ) : (
              <Button 
                variant="outline"
                onClick={() => window.location.search = ''}
                className="flex items-center gap-1.5 bg-white border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs rounded-lg shadow-2xs h-9 px-3 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                {user ? "Zurück zur App" : "Anmelden"}
              </Button>
            )}
          </div>
        </div>

        {extraPanel && <div className={showAttendance ? "" : "max-sm:hidden"}>{extraPanel}</div>}

        {/* Print & Layout Control Toolbar */}
        <div className={`${showLayout ? "" : "max-sm:hidden"} bg-white border border-slate-200/80 rounded-xl p-3 sm:p-3.5 shadow-2xs print:hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-3`}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200/60">
              <Sliders className="w-4 h-4 text-slate-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-900">Skizzengröße & Drucklayout</span>
                <span className="text-2xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60">
                  Wird direkt mitgedruckt
                </span>
                {hasCustomExerciseOverrides && (
                  <span className="text-2xs font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-lg border border-purple-200/70">
                    Einheiten individuell angepasst
                  </span>
                )}
              </div>
              <p className="text-2xs text-slate-600 mt-0.5">
                Passe die Anordnung und Detailgröße der Zeichnungen für Klemmbrett und Ausdruck an.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end overflow-hidden">
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/70 gap-0.5 overflow-x-auto max-w-full pb-0.5 scrollbar-none">
              <button
                type="button"
                onClick={() => handleGlobalSketchSizeChange('compact')}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'compact'
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'standard'
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'large'
                    ? 'bg-white text-slate-900 shadow-2xs font-semibold'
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
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  globalSketchSize === 'fullwidth'
                    ? 'bg-slate-900 text-white shadow-2xs font-semibold'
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
                Zurücksetzen
              </Button>
            )}

            <Button
              onClick={handlePrint}
              variant="default"
              className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs h-8 px-3 rounded-lg shadow-2xs gap-1.5 cursor-pointer ml-1 inline-flex items-center"
            >
              <Printer className="w-3.5 h-3.5" />
              Drucken
            </Button>
          </div>
        </div>

        {material && <SessionMaterialList material={material} />}

        <SessionTimelineBar units={timeline} startTime={session.startTime} current={current} />

        <Card className="border border-slate-200/80 shadow-2xs rounded-xl bg-white overflow-hidden print:shadow-none print:border-none print:ring-0 print:py-0 print:gap-0 print:rounded-none print:bg-white">
          <CardHeader className="max-sm:hidden print:block bg-white border-b border-slate-100 p-5 sm:p-6 print:p-0 print:pb-2 print:bg-white print:border-b-2 print:border-slate-300">
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  {(calendarWeek || weekNumber) && (
                    <span className="inline-flex items-center gap-1 font-bold text-xs bg-slate-900 text-white px-2 py-0.5 rounded-lg shadow-2xs">
                      KW {calendarWeek || weekNumber}{dayName ? ` · ${dayName}` : ''}
                    </span>
                  )}
                  {planTitle && (
                    <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60">
                      {planTitle}
                    </span>
                  )}
                  {dayFunction && (
                    <span className="text-xs font-medium text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-lg shadow-2xs">
                      {dayFunction}
                    </span>
                  )}
                  {gamePhase && (() => {
                    const items = getPhaseItems(gamePhase);
                    if (items.length === 0) {
                      return (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-lg">
                          {gamePhase}
                        </span>
                      );
                    }
                    return (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {items.map((item, idx) => (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                              item.config?.color?.badgePill || "text-blue-900 bg-blue-50 border-blue-200/70"
                            }`}
                          >
                            {item.config?.icon && <span>{item.config.icon}</span>}
                            <span>{item.phase}</span>
                            {item.subPhases.length > 0 && (
                              <span className="opacity-80 font-normal">› {item.subPhases.join(", ")}</span>
                            )}
                          </span>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                <CardTitle className="text-2xl sm:text-3xl text-slate-900 print:text-xl font-bold tracking-tight">
                  {session.team ? `${session.team} – Training` : (typeof session.title === 'string' && session.title ? session.title : 'Trainingseinheit')}
                </CardTitle>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-xs sm:text-sm text-slate-600 print:text-xs print:mt-1">
                  {session.date && typeof session.date === 'string' && <span className="flex items-center gap-1.5 font-medium"><Calendar className="w-3.5 h-3.5 text-slate-500" /> {formatDateGerman(session.date)}</span>}
                  {session.team && typeof session.team === 'string' && <span className="flex items-center gap-1.5 font-medium"><Users className="w-3.5 h-3.5 text-slate-500" /> {session.team}</span>}
                  {(totalDuration as number) > 0 && <span className="flex items-center gap-1.5 font-medium"><Clock className="w-3.5 h-3.5 text-slate-500" /> {totalDuration} Min. {plannedDuration && Number(plannedDuration) !== totalDuration ? `(Soll: ${plannedDuration} Min.)` : ''}</span>}
                  {pitch && <span className="flex items-center gap-1.5 font-medium"><MapPin className="w-3.5 h-3.5 text-slate-500" /> {pitch}</span>}
                  {playerCount && <span className="flex items-center gap-1.5 font-medium"><Users className="w-3.5 h-3.5 text-slate-500" /> {playersLabel({ players: String(playerCount) })}</span>}
                </div>
              </div>

              {/* Intensity and Cognitive Badges in Header */}
              <div className="flex sm:flex-col items-end gap-1.5 shrink-0 print:hidden">
                {intensity && getIntensityBadge(intensity) && (
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border shadow-2xs ${getIntensityBadge(intensity)!.className}`}>
                    Belastung: {getIntensityBadge(intensity)!.label}
                  </span>
                )}
                {cognitiveLoad && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 border border-purple-200/70 shadow-2xs">
                    Kognitiv: {cognitiveLoad}
                  </span>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 max-sm:p-4 max-sm:flex max-sm:flex-col max-sm:gap-6 max-sm:space-y-0 space-y-6 print:block print:space-y-2.5 print:px-0 print:pt-2.5">
            <h2 id="einheit-ziele" className="sm:hidden print:hidden scroll-mt-36 border-t border-slate-200 pt-5 text-lg font-bold text-slate-900">Ziele und Notizen</h2>
            {/* WOCHENDRAMATURGIE & METHODIK */}
            {hasDramaturgy && (
              <div className="bg-slate-50/70 p-4 sm:p-5 rounded-xl border border-slate-200/70 space-y-4 font-sans print:p-2.5 print:space-y-2 print:shadow-none print:break-inside-avoid print:border-slate-300">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-3 print:pb-1.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100/80">
                      <ClipboardList className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-2">
                        Wochendramaturgie & Methodik
                      </h3>
                      {(calendarWeek || dayName || planTitle) && (
                        <p className="text-2xs font-medium text-slate-600">
                          {planTitle && <span>{planTitle} · </span>}
                          {(calendarWeek || weekNumber) && <span>KW {calendarWeek || weekNumber}</span>}
                          {(calendarWeek || weekNumber) && dayName && <span> · </span>}
                          {dayName && <span>{dayName}</span>}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {dayFunction && (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-slate-900 text-white shadow-2xs">
                        {dayFunction}
                      </span>
                    )}
                    {intensity && getIntensityBadge(intensity) && (
                      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${getIntensityBadge(intensity)!.className}`}>
                        {getIntensityBadge(intensity)!.label}
                      </span>
                    )}
                    {cognitiveLoad && (
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200/70">
                        {cognitiveLoad}
                      </span>
                    )}
                  </div>
                </div>

                {/* ÜBERGEORDNETES ZIEL DER WOCHE */}
                {weeklyGoal && (
                  <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 border-l-4 border-l-emerald-600 shadow-2xs space-y-1 print:p-2 print:space-y-0">
                    <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-700" />
                      Übergeordnetes Ziel der Woche
                    </div>
                    <p className="text-xs sm:text-[13px] font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap break-words">
                      {weeklyGoal}
                    </p>
                  </div>
                )}

                {/* Taktische Ausrichtung & Leitplanken (Grid) */}
                {(gamePhase || principle || methodology) && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2">
                    {gamePhase && (
                      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-1.5 shadow-2xs print:shadow-none print:p-2 print:space-y-0.5">
                        <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <RefreshCcw className="w-3.5 h-3.5 text-blue-600" />
                          Spielphase & Schwerpunkt
                        </div>
                        {(() => {
                          const items = getPhaseItems(gamePhase);
                          if (items.length === 0) {
                            return (
                              <div className="text-xs text-slate-900 font-semibold">
                                <span>{gamePhase}</span>
                              </div>
                            );
                          }
                          return (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg border ${
                                    item.config?.color?.badgePill || "text-blue-900 bg-blue-50 border-blue-200/70"
                                  }`}
                                >
                                  {item.config?.icon && <span>{item.config.icon}</span>}
                                  <span>{item.phase}</span>
                                  {item.subPhases.length > 0 && (
                                    <span className="opacity-80 font-normal">› {item.subPhases.join(", ")}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {principle && (
                      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-1.5 shadow-2xs print:shadow-none print:p-2 print:space-y-0.5">
                        <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <Compass className="w-3.5 h-3.5 text-blue-600" />
                          Taktische Prinzipien
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {(Array.isArray(principle)
                            ? principle
                            : (typeof principle === 'string' && principle.includes(',') ? principle.split(',').map(s => s.trim()) : [principle])
                          ).filter(Boolean).map((p, pIdx) => (
                            <span key={pIdx} className="text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200/80 px-2 py-0.5 rounded-lg shadow-2xs">
                              {p}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {methodology && (
                      <div className="bg-white border border-slate-200/80 rounded-xl p-3.5 space-y-1 shadow-2xs print:shadow-none print:p-2 print:space-y-0.5">
                        <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                          Methodische Hinweise
                        </div>
                        <p className="text-xs font-medium text-slate-800 leading-relaxed">
                          {methodology}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Rahmenbedingungen Matrix */}
                {(pitch || plannedDuration || playerCount || coachTeam || videoInput) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 pt-1 print:pt-0">
                    {pitch && (
                      <div className="bg-white border border-slate-200/70 rounded-xl p-2.5 print:px-2 print:py-1">
                        <span className="text-xs font-semibold text-slate-500 block">Platz</span>
                        <span className="text-xs font-bold text-slate-800">{pitch}</span>
                      </div>
                    )}
                    {plannedDuration && (
                      <div className="bg-white border border-slate-200/70 rounded-xl p-2.5 print:px-2 print:py-1">
                        <span className="text-xs font-semibold text-slate-500 block">⏱ Dauer</span>
                        <span className="text-xs font-bold text-slate-800">{plannedDuration} Min.</span>
                      </div>
                    )}
                    {playerCount && (
                      <div className="bg-white border border-slate-200/70 rounded-xl p-2.5 print:px-2 print:py-1">
                        <span className="text-xs font-semibold text-slate-500 block">Spieler</span>
                        <span className="text-xs font-bold text-slate-800">{playerCount}</span>
                      </div>
                    )}
                    {coachTeam && (
                      <div className="bg-white border border-slate-200/70 rounded-xl p-2.5 print:px-2 print:py-1">
                        <span className="text-xs font-semibold text-slate-500 block">Trainer</span>
                        <span className="text-xs font-bold text-slate-800">{coachTeam}</span>
                      </div>
                    )}
                    {videoInput && (
                      <div className="bg-white border border-slate-200/70 rounded-xl p-2.5 print:px-2 print:py-1">
                        <span className="text-xs font-semibold text-slate-500 block">Video</span>
                        <span className="text-xs font-bold text-slate-800">{videoInput}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Spezialtrainer & Begleitende Inhalte */}
                {(athletics || goalkeeper) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 print:grid-cols-2 print:gap-2 print:pt-0">
                    {athletics && (
                      <div className="bg-teal-50/60 border border-teal-200/70 rounded-xl p-2.5 flex items-start gap-2 print:px-2 print:py-1">
                        <Activity className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-xs font-bold text-teal-800 block">Athletik-Input</span>
                          <span className="text-xs font-medium text-teal-950">{athletics}</span>
                        </div>
                      </div>
                    )}
                    {goalkeeper && (
                      <div className="bg-purple-50/60 border border-purple-200/70 rounded-xl p-2.5 flex items-start gap-2 print:px-2 print:py-1">
                        <Shield className="w-4 h-4 text-purple-700 mt-0.5 shrink-0" />
                        <div>
                          <span className="text-xs font-bold text-purple-800 block">Torwart-Input</span>
                          <span className="text-xs font-medium text-purple-950">{goalkeeper}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* LERNZIEL DES TRAININGS */}
                {learningGoal && (
                  <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80 border-l-4 border-l-emerald-600 shadow-2xs space-y-1 print:p-2 print:space-y-0">
                    <div className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-emerald-700" />
                      Lernziel des Trainings
                    </div>
                    <p className="text-xs sm:text-[13px] font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap break-words">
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
                <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200/80 shadow-2xs space-y-3 font-sans print:p-2 print:space-y-1.5 print:break-inside-avoid print:shadow-none">
                  <div className="flex justify-between items-center border-b border-slate-100 pb-2.5 print:border-0 print:pb-0">
                    <h3 className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" /> Geplante Brutto-Trainingszeit
                    </h3>
                    <span className="text-xs font-semibold bg-slate-100 text-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-200/60 tabular-nums">
                      Gesamt: {totalCd} Min.
                    </span>
                  </div>
                  <CategoryMinutes durations={cd} />
                </div>
              );
            })()}
            {/* Nur in der App: nicht im geteilten Link und nicht auf dem Ausdruck */}
            {isModal && hasReflection(session.reflection) && (
              <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs space-y-3 print:hidden">
                <h3 className="font-semibold text-slate-800 flex items-center gap-2 text-xs"><MessageSquare className="w-3.5 h-3.5 text-slate-500"/> Rückblick</h3>
                {REFLECTION_LABELS.map(([key, label]) => session.reflection?.[key]?.trim() ? (
                  <div key={key}>
                    <h4 className="text-xs font-medium text-slate-600">{label}</h4>
                    <p className="text-slate-900 text-sm whitespace-pre-wrap leading-relaxed">{session.reflection[key]}</p>
                  </div>
                ) : null)}
              </div>
            )}
            {(session.notes || session.athleticNotes || session.goalkeeperNotes) && (
              <div className="space-y-3 print:space-y-2">
                {session.notes && typeof session.notes === 'string' && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-2xs print:p-2 print:bg-slate-50/40 print:text-xs">
                    <h3 className="font-semibold text-slate-800 mb-1.5 flex items-center gap-2 text-xs print:mb-1"><FileText className="w-3.5 h-3.5 text-slate-500"/> Notizen zur Einheit</h3>
                    <p className="text-slate-600 text-sm whitespace-pre-wrap leading-relaxed print:text-xs print:text-slate-800">{session.notes}</p>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print:grid-cols-2 print:gap-2">
                  {session.athleticNotes && typeof session.athleticNotes === 'string' && (
                    <div className={`bg-amber-50/60 p-3 rounded-xl border border-amber-200/70 text-xs print:p-2 ${hasDramaturgy && athletics === session.athleticNotes ? "print:hidden" : ""}`}>
                      <h4 className="font-bold text-amber-900 mb-1 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-amber-700"/> Athletiktraining</h4>
                      <p className="text-amber-800 whitespace-pre-wrap">{session.athleticNotes}</p>
                    </div>
                  )}
                  {session.goalkeeperNotes && typeof session.goalkeeperNotes === 'string' && (
                    <div className={`bg-purple-50/60 p-3 rounded-xl border border-purple-200/70 text-xs print:p-2 ${hasDramaturgy && goalkeeper === session.goalkeeperNotes ? "print:hidden" : ""}`}>
                      <h4 className="font-bold text-purple-900 mb-1 flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-purple-700"/> Torwarttraining</h4>
                      <p className="text-purple-800 whitespace-pre-wrap">{session.goalkeeperNotes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="max-sm:order-first space-y-6 print:space-y-2.5">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5 print:pb-1 print:break-after-avoid print:border-slate-200">
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight print:text-base">
                  Übungsablauf ({(session.exerciseIds || []).length} { (session.exerciseIds || []).length === 1 ? 'Übung' : 'Übungen' })
                </h3>
                <span className="text-xs font-medium text-slate-600 hidden sm:inline-block">
                  Gesamtdauer: {totalDuration} Min.
                </span>
              </div>
              
              {material && <SessionMaterialPrint material={material} />}
              {(session.exerciseIds || []).map((item, index) => {
                const card = (() => {
                if (!item) return null;
                if (Array.isArray(item)) {
                  return (
                    <Card key={`split-${index}`} className="overflow-hidden border border-slate-200/80 rounded-xl shadow-2xs bg-white print:py-0 print:gap-0 print:ring-0 print:break-inside-avoid print:bg-white print:border-slate-300">
                      <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2 print:py-2 print:px-4 print:bg-slate-50 print:border-slate-200">
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-emerald-700 print:w-3.5 print:h-3.5" />
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 print:text-sm">{index + 1}. Gruppen-Split</h4>
                        </div>
                        <span className="text-2xs font-semibold text-slate-600 bg-white border border-slate-200/70 px-2 py-0.5 rounded-lg">
                          {item.length} parallele Gruppen
                        </span>
                      </div>
                      <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-100 print:flex-row print:divide-y-0 print:divide-x print:divide-slate-200">
                        {item.map((splitId, splitIdx) => {
                          if (typeof splitId !== 'string') return null;
                          
                          if (splitId.startsWith('text:')) {
                            const { title: customText } = parseFreetextExercise(splitId);
                            const currentSketchOrPdf = session.exerciseSketches?.[splitId];
                            const attachmentKind = getFreetextAttachmentKind(currentSketchOrPdf, session.exerciseCanvasStates?.[splitId]);
                            return (
                              <div key={splitIdx} className="md:w-1/2 p-5 sm:p-6 flex flex-col bg-slate-50/30 print:w-1/2 print:p-4 print:bg-white">
                                <div className="text-xs font-bold text-blue-600 mb-3 print:mb-2 print:text-[10px]">Gruppe {splitIdx + 1} (Handnotiz)</div>
                                <div className="flex items-start gap-3 mb-4 print:mb-2">
                                  <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0 print:w-7 print:h-7">
                                    <FileText className="w-4 h-4 print:w-3.5 print:h-3.5" />
                                  </div>
                                  <div>
                                    <h5 className="text-sm sm:text-base font-bold text-slate-900 print:text-sm">{customText}</h5>
                                    <p className="text-xs text-slate-600 italic print:text-[10px]">
                                      {session.exerciseCategories?.[splitId] ? `${getCategoryLabel(session.exerciseCategories[splitId])} · ` : ''}Freitext Übung
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap justify-end ml-auto">
                                    {session.exerciseDurations?.[splitId] ? (
                                      <div className="bg-slate-100 text-slate-800 border border-slate-200/70 px-2 py-0.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap print:text-[10px]">
                                        <Clock className="w-3 h-3 text-slate-600" /> {session.exerciseDurations[splitId]} Min.
                                      </div>
                                    ) : null}
                                    {renderExerciseSizeSelector(splitId, getEffectiveSketchSize(splitId))}
                                  </div>
                                </div>
                                {currentSketchOrPdf && (
                                  attachmentKind === 'pdf' ? (
                                    <div className="mb-3">
                                      <PdfViewerEmbed
                                        pdfUrl={currentSketchOrPdf}
                                        title={customText ? `PDF: ${customText}` : `Gruppe ${splitIdx + 1}`}
                                        isCompact={true}
                                        heightClass="h-64 sm:h-72"
                                      />
                                    </div>
                                  ) : (
                                    <div className="mb-3 rounded-xl overflow-hidden border border-slate-200/80 bg-white p-2 flex justify-center relative group print:p-1.5 print:break-inside-avoid">
                                      <img
                                        src={currentSketchOrPdf}
                                        alt={customText ? `Anhang: ${customText}` : `Gruppe ${splitIdx + 1}`}
                                        referrerPolicy="no-referrer"
                                        onClick={() => setZoomedImage({ src: currentSketchOrPdf, title: customText || `Gruppe ${splitIdx + 1}` })}
                                        className={`${getSplitSketchImgClasses(getEffectiveSketchSize(splitId))} rounded-lg cursor-zoom-in`}
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setZoomedImage({ src: currentSketchOrPdf, title: customText || `Gruppe ${splitIdx + 1}` })}
                                        className="print:hidden absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/90 hover:bg-white text-slate-700 border border-slate-200 shadow-2xs text-2xs font-semibold opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer"
                                        title="Bild vergrößern"
                                      >
                                        <ZoomIn className="w-3 h-3" /> Zoom
                                      </button>
                                    </div>
                                  )
                                )}
                                {renderPlayButton(splitId, customText || `Gruppe ${splitIdx + 1}`, undefined, "mb-3 self-center")}
                                {session.exerciseNotes?.[splitId] && (
                                  <div className="mt-2 p-3 bg-white border border-slate-200/80 rounded-lg text-xs sm:text-sm text-slate-600 italic print:p-2 print:text-xs print:border-slate-200">
                                    {session.exerciseNotes[splitId]}
                                  </div>
                                )}
                              </div>
                            );
                          }

                          const ex = exercises.find(e => e.id === splitId);
                          if (!ex) return (
                            <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-500 italic print:w-1/2 print:p-4 print:text-xs">
                              Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                            </div>
                          );
                          const notes = session.exerciseNotes?.[splitId];
                          const splitEffectiveSize = getEffectiveSketchSize(splitId);
                          const splitImgClass = getSplitSketchImgClasses(splitEffectiveSize);

                          return (
                            <div key={splitIdx} className="md:w-1/2 p-5 sm:p-6 flex flex-col print:w-1/2 print:p-4">
                              <div className="text-xs font-bold text-emerald-700 mb-3 print:mb-2 print:text-[10px]">Gruppe {splitIdx + 1}</div>
                              <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-2 mb-4 print:mb-2">
                                <div>
                                  <h5 className="text-sm sm:text-base font-bold text-slate-900 print:text-sm">{typeof ex.name === 'string' ? ex.name : 'Übung'}</h5>
                                  <p className="text-xs text-slate-600 print:text-[10px] mt-0.5">
                                    {typeof ex.phase === 'string' ? ex.phase : ''} · {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} · {getTrainerName(ex)}
                                  </p>
                                  {(ex.gamePhase || ex.principle) && (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-2xs">
                                      {ex.gamePhase && (() => {
                                        const items = getPhaseItems(ex.gamePhase);
                                        if (items.length === 0) {
                                          return (
                                            <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-1.5 py-0.5 rounded-lg text-2xs">
                                              {ex.gamePhase}
                                            </span>
                                          );
                                        }
                                        return items.map((item, idx) => (
                                          <span
                                            key={idx}
                                            className={`inline-flex items-center gap-1 font-semibold px-1.5 py-0.5 rounded-lg border text-2xs ${
                                              item.config?.color?.badgePill || "text-blue-900 bg-blue-50 border-blue-200/60"
                                            }`}
                                          >
                                            {item.config?.icon && <span>{item.config.icon}</span>}
                                            <span>{item.phase}</span>
                                            {item.subPhases.length > 0 && (
                                              <span className="opacity-80 font-normal">› {item.subPhases.join(", ")}</span>
                                            )}
                                          </span>
                                        ));
                                      })()}
                                      {ex.principle && (
                                        <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-1.5 py-0.5 rounded-lg">
                                          <Compass className="w-2.5 h-2.5 text-blue-600" />
                                          {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap justify-end">
                                  {session.exerciseDurations?.[splitId] ? (
                                    <div className="bg-slate-100 text-slate-800 border border-slate-200/70 px-2.5 py-0.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap print:text-[10px]">
                                      <Clock className="w-3 h-3 text-slate-600" /> {session.exerciseDurations[splitId]} Min.
                                    </div>
                                  ) : null}
                                  {renderExerciseSizeSelector(splitId, splitEffectiveSize)}
                                </div>
                              </div>
                              {session.exerciseSketches?.[splitId] ? (
                                <div className="mb-4 flex justify-center">
                                  <div className="rounded-xl overflow-hidden border border-blue-200 bg-blue-50/40 p-2 inline-flex flex-col items-center">
                                    <span className="text-2xs font-bold text-blue-600 mb-1 flex items-center gap-1 print:text-[8px]">
                                      <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                                    </span>
                                    <img src={session.exerciseSketches[splitId]} alt={ex.name} className={`${splitImgClass} rounded-lg`} />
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
                                        <div key={fIdx} className="w-full flex flex-col justify-center bg-white border border-slate-200/70 rounded-lg p-2 relative print:p-1 print:border-slate-200">
                                          <span className="text-2xs font-bold text-slate-500 mb-1 block print:text-[8px]">Bild {fIdx + 1}</span>
                                          <ExercisePicture of={frame} alt={`${ex.name} - Bild ${fIdx + 1}`} className={`${splitImgClass} mx-auto rounded-lg`} />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : hasPicture(ex) ? (
                                <div className="mb-4 flex justify-center bg-white border border-slate-200/70 rounded-lg p-2 print:mb-2 print:p-1 print:border-slate-200">
                                  <ExercisePicture of={ex} alt={ex.name} className={splitImgClass} />
                                </div>
                              ) : null}
                              {renderPlayButton(splitId, ex.name, ex, "mb-4 self-center")}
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
                                          <span className="text-xs font-semibold text-slate-600 block print:text-[9px]">Ablauf</span>
                                          {isCustomProc && (
                                            <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded-lg print:text-[8px]">Angepasst</span>
                                          )}
                                        </div>
                                        <div className="max-h-[120px] overflow-y-auto pr-2 custom-scrollbar text-xs sm:text-sm text-slate-700 whitespace-pre-wrap tabular-nums print:text-xs print:text-slate-800">
                                          {effectiveProcedure}
                                        </div>
                                      </div>
                                    )}
                                    {effectiveCoaching && typeof effectiveCoaching === 'string' && (
                                      <div className="mb-3 print:mb-1.5">
                                        <div className="flex items-center justify-between mb-1 print:mb-0.5">
                                          <span className="text-xs font-semibold text-emerald-700 block print:text-[9px]">Coaching</span>
                                          {isCustomCoach && (
                                            <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded-lg print:text-[8px]">Angepasst</span>
                                          )}
                                        </div>
                                        <div className="max-h-[100px] overflow-y-auto pr-2 custom-scrollbar text-xs sm:text-sm text-slate-700 whitespace-pre-wrap font-medium border-l-2 border-emerald-400 pl-2.5 italic print:text-xs print:border-emerald-300 print:text-slate-800">
                                          {effectiveCoaching}
                                        </div>
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                              {notes && typeof notes === 'string' && (
                                <div className="mt-auto pt-3 border-t border-slate-100 print:pt-1.5 print:border-slate-200">
                                  <span className="text-xs font-semibold text-amber-700 mb-1 flex items-center gap-1 print:text-[9px] print:mb-0.5"><FileText className="w-3 h-3" /> Trainer-Notizen</span>
                                  <div className="max-h-[80px] overflow-y-auto pr-2 custom-scrollbar text-xs text-amber-900 bg-amber-50/70 p-2.5 rounded-lg border border-amber-200/60 whitespace-pre-wrap print:p-1.5 print:text-[11px]">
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
                  const { title: customText } = parseFreetextExercise(id);
                  const notes = session.exerciseNotes?.[id];
                  const textEffectiveSize = getEffectiveSketchSize(id);
                  const currentSketchOrPdf = session.exerciseSketches?.[id];
                  const attachmentKind = getFreetextAttachmentKind(currentSketchOrPdf, session.exerciseCanvasStates?.[id]);
                  return (
                    <Card key={`custom-${index}`} className="overflow-hidden border border-slate-200/80 rounded-xl shadow-2xs bg-white print:py-0 print:gap-0 print:ring-0 print:break-inside-avoid print:bg-white print:border-slate-300">
                      <div className="p-5 sm:p-6 flex flex-col print:p-4">
                        <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-2 mb-4 print:mb-2">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center print:w-8 print:h-8 shrink-0">
                              <FileText className="w-5 h-5 print:w-4 print:h-4" />
                            </div>
                            <div>
                              <h4 className="text-base sm:text-lg font-bold text-slate-900 print:text-sm">{index + 1}. {customText}</h4>
                              <p className="text-xs text-slate-600 print:text-[10px]">
                                {session.exerciseCategories?.[id] ? `${getCategoryLabel(session.exerciseCategories[id])} · ` : ''}Freitext-Element
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            {session.exerciseDurations?.[id] ? (
                              <div className="bg-slate-100 text-slate-800 border border-slate-200/70 px-2.5 py-0.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap print:text-xs">
                                <Clock className="w-3.5 h-3.5 text-slate-600" /> {session.exerciseDurations[id]} Min.
                              </div>
                            ) : null}
                            {renderExerciseSizeSelector(id, textEffectiveSize)}
                          </div>
                        </div>
                        
                        {currentSketchOrPdf && (
                          attachmentKind === 'pdf' ? (
                            <div className="mb-4">
                              <PdfViewerEmbed
                                pdfUrl={currentSketchOrPdf}
                                title={customText ? `PDF: ${customText}` : "Übungsdokument (PDF)"}
                                heightClass={textEffectiveSize === 'large' || textEffectiveSize === 'fullwidth' ? "h-[450px] sm:h-[550px]" : "h-[360px] sm:h-[420px]"}
                              />
                            </div>
                          ) : (
                            <div className="mb-4 rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50/50 p-3 flex justify-center relative group print:bg-white print:p-2 print:break-inside-avoid">
                              <img
                                src={currentSketchOrPdf}
                                alt={customText ? `Anhang: ${customText}` : "Freitext-Anhang"}
                                referrerPolicy="no-referrer"
                                onClick={() => setZoomedImage({ src: currentSketchOrPdf, title: customText || "Freitext-Anhang" })}
                                className={`${getTextSketchImgClasses(textEffectiveSize)} rounded-lg cursor-zoom-in`}
                              />
                              <button
                                type="button"
                                onClick={() => setZoomedImage({ src: currentSketchOrPdf, title: customText || "Freitext-Anhang" })}
                                className="print:hidden absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/95 hover:bg-white text-slate-700 border border-slate-200 shadow-2xs text-xs font-semibold opacity-90 group-hover:opacity-100 transition-opacity cursor-pointer"
                                title="Bild vergrößern"
                              >
                                <ZoomIn className="w-3.5 h-3.5" /> Vergrößern
                              </button>
                            </div>
                          )
                        )}
                        
                        {renderPlayButton(id, customText || "Freitext-Übung", undefined, "mb-3 self-center")}
                        {notes && (
                          <div className="mt-2 pt-3 border-t border-slate-100 print:pt-2 print:border-slate-200">
                             <span className="text-xs font-semibold text-slate-600 mb-1.5 block flex items-center gap-1.5 print:text-[10px]"><FileText className="w-3.5 h-3.5 text-slate-500" /> Notizen</span>
                             <p className="text-slate-700 text-sm whitespace-pre-wrap italic bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/70 print:p-2.5 print:text-xs">{notes}</p>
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
                  <Card key={`${id}-${index}`} className="overflow-hidden border border-slate-200/80 rounded-xl shadow-2xs bg-white hover:border-slate-300/80 transition-colors print:py-0 print:gap-0 print:ring-0 print:break-inside-avoid print:border-slate-300">
                    {/* Top Header bar for fullwidth layout */}
                    {effectiveSize === 'fullwidth' && (
                      <div className="p-4 sm:p-5 border-b border-slate-100 bg-white flex flex-col sm:flex-row justify-between items-start gap-3 print:p-3 print:border-b">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base sm:text-lg font-bold text-slate-900 print:text-sm">{index + 1}. {typeof ex.name === 'string' ? ex.name : 'Übung'}</h4>
                            <span className="text-2xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200/60 print:hidden">
                              Fokus-Skizze
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 print:text-xs mt-0.5">
                            {typeof ex.phase === 'string' ? ex.phase : ''} · {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} · {getTrainerName(ex)}
                          </p>
                          {(ex.gamePhase || ex.principle) && (
                            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                              {ex.gamePhase && (() => {
                                const items = getPhaseItems(ex.gamePhase);
                                if (items.length === 0) {
                                  return (
                                    <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-lg text-2xs">
                                      {ex.gamePhase}
                                    </span>
                                  );
                                }
                                return items.map((item, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-lg border text-2xs ${
                                      item.config?.color?.badgePill || "text-blue-900 bg-blue-50 border-blue-200/60"
                                    }`}
                                  >
                                    {item.config?.icon && <span>{item.config.icon}</span>}
                                    <span>{item.phase}</span>
                                    {item.subPhases.length > 0 && (
                                      <span className="opacity-80 font-normal">› {item.subPhases.join(", ")}</span>
                                    )}
                                  </span>
                                ));
                              })()}
                              {ex.principle && (
                                <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-lg text-2xs">
                                  <Compass className="w-3 h-3 text-blue-600" />
                                  {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-end">
                          {session.exerciseDurations?.[id] ? (
                            <div className="bg-slate-100 text-slate-800 border border-slate-200/70 px-2.5 py-0.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap print:text-xs">
                              <Clock className="w-3.5 h-3.5 text-slate-600" /> {session.exerciseDurations[id]} Min.
                            </div>
                          ) : null}
                          {renderExerciseSizeSelector(id, effectiveSize)}
                        </div>
                      </div>
                    )}

                    <div className={sizeClasses.cardLayout}>
                      {session.exerciseSketches?.[id] ? (
                        <div className={`${sizeClasses.sketchWrapper} flex-col gap-3`}>
                          <div className={sizeClasses.customSketchBadge}>
                            <span className="text-xs font-bold text-blue-600 mb-1.5 flex items-center gap-1.5 print:text-[10px]">
                              <PenTool size={13} /> Abgewandelte Skizze (für diese Einheit)
                            </span>
                            <img src={session.exerciseSketches[id]} alt={ex.name} className={sizeClasses.customSketchImg} />
                          </div>
                          {renderPlayButton(id, ex.name)}
                        </div>
                      ) : ex.frames && ex.frames.length > 0 ? (
                        <div className={`${sizeClasses.sketchWrapper} flex-col gap-3.5`}>
                          <div className={`flex flex-col gap-3.5 w-full ${effectiveSize === 'fullwidth' && (session.exerciseSelectedFrames?.[id] ?? 'all') === 'all' && ex.frames.length > 1 ? 'print:grid print:grid-cols-2 print:gap-2' : ''}`}>
                            {ex.frames.map((frame, fIdx) => {
                              const selectedFrameValue = session.exerciseSelectedFrames?.[id] !== undefined 
                                ? session.exerciseSelectedFrames[id] 
                                : 'all';
                              const isHidden = selectedFrameValue !== 'all' && selectedFrameValue !== fIdx;
                              if (isHidden) return null;
                              return (
                                <div key={fIdx} className="w-full flex flex-col justify-center bg-white border border-slate-200/70 rounded-lg p-2 relative print:p-1 print:border-slate-200">
                                  <span className="text-2xs font-bold text-slate-500 mb-1 block print:text-[8px]">Bild {fIdx + 1}</span>
                                  <ExercisePicture of={frame} alt={`${ex.name} - Bild ${fIdx + 1}`} className={sizeClasses.frameImg} />
                                </div>
                              );
                            })}
                          </div>
                          {renderPlayButton(id, ex.name, ex)}
                        </div>
                      ) : hasPicture(ex) ? (
                        <div className={`${sizeClasses.sketchWrapper} flex-col gap-3`}>
                          <ExercisePicture of={ex} alt={ex.name} className={sizeClasses.standardImg} />
                          {renderPlayButton(id, ex.name, ex)}
                        </div>
                      ) : null}

                      <div className={sizeClasses.textWrapper}>
                        {effectiveSize !== 'fullwidth' && (
                          <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-2 mb-4 print:mb-2">
                            <div>
                              <h4 className="text-base sm:text-lg font-bold text-slate-900 print:text-sm">{index + 1}. {typeof ex.name === 'string' ? ex.name : 'Übung'}</h4>
                              <p className="text-xs text-slate-600 print:text-xs mt-0.5">
                                {typeof ex.phase === 'string' ? ex.phase : ''} · {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} · {getTrainerName(ex)}
                              </p>
                              {(ex.gamePhase || ex.principle) && (
                                <div className="flex flex-wrap items-center gap-1.5 mt-2 text-xs">
                                  {ex.gamePhase && (() => {
                                    const items = getPhaseItems(ex.gamePhase);
                                    if (items.length === 0) {
                                      return (
                                        <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-lg text-2xs">
                                          {ex.gamePhase}
                                        </span>
                                      );
                                    }
                                    return items.map((item, idx) => (
                                      <span
                                        key={idx}
                                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-lg border text-2xs ${
                                          item.config?.color?.badgePill || "text-blue-900 bg-blue-50 border-blue-200/60"
                                        }`}
                                      >
                                        {item.config?.icon && <span>{item.config.icon}</span>}
                                        <span>{item.phase}</span>
                                        {item.subPhases.length > 0 && (
                                          <span className="opacity-80 font-normal">› {item.subPhases.join(", ")}</span>
                                        )}
                                      </span>
                                    ));
                                  })()}
                                  {ex.principle && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-blue-900 bg-blue-50 border border-blue-200/60 px-2 py-0.5 rounded-lg text-2xs">
                                      <Compass className="w-3 h-3 text-blue-600" />
                                      {Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap justify-end">
                              {session.exerciseDurations?.[id] ? (
                                <div className="bg-slate-100 text-slate-800 border border-slate-200/70 px-2.5 py-0.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap print:text-xs">
                                  <Clock className="w-3.5 h-3.5 text-slate-600" /> {session.exerciseDurations[id]} Min.
                                </div>
                              ) : null}
                              {renderExerciseSizeSelector(id, effectiveSize)}
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4 mb-4 print:flex print:gap-5 print:mb-1.5">
                          {ex.players && typeof ex.players === 'string' && (
                            <div className="flex flex-col gap-0.5 print:flex-row print:items-baseline print:gap-1.5">
                              <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 print:text-[10px]"><Users className="w-3 h-3" /> Spieler</span>
                              <span className="text-xs sm:text-sm font-medium text-slate-800 print:text-xs">{playersText(ex)}</span>
                            </div>
                          )}
                          {ex.type && typeof ex.type === 'string' && (
                            <div className="flex flex-col gap-0.5 print:flex-row print:items-baseline print:gap-1.5">
                              <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 print:text-[10px]"><Activity className="w-3 h-3" /> Typ</span>
                              <span className="text-xs sm:text-sm font-medium text-slate-800 print:text-xs">{ex.type}</span>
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
                            <div className={effectiveSize === 'fullwidth' ? 'mb-0' : 'mb-4 print:mb-2'}>
                              <div className="flex items-center justify-between mb-1.5 print:mb-0.5">
                                <span className="text-xs font-semibold text-slate-600 block print:text-[10px]">Ablauf</span>
                                {isCustomProc && (
                                  <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full print:text-[9px]">Für diese Einheit angepasst</span>
                                )}
                              </div>
                              <div className="max-h-[300px] overflow-y-auto pr-3 custom-scrollbar text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed tabular-nums print:leading-snug print:text-xs print:text-slate-800">
                                {effectiveProcedure}
                              </div>
                            </div>
                          ) : null;

                          const contentCoaching = effectiveCoaching && typeof effectiveCoaching === 'string' ? (
                            <div className={effectiveSize === 'fullwidth' ? 'mb-0' : 'mb-4 print:mb-2'}>
                              <div className="flex items-center justify-between mb-1.5 print:mb-0.5">
                                <span className="text-xs font-semibold text-emerald-700 block print:text-[10px]">Coaching-Punkte</span>
                                {isCustomCoach && (
                                  <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full print:text-[9px]">Für diese Einheit angepasst</span>
                                )}
                              </div>
                              <div className="max-h-[200px] overflow-y-auto pr-3 custom-scrollbar text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed font-medium border-l-3 border-emerald-500 pl-3 italic print:pl-2 print:pr-0 print:leading-snug print:text-xs print:border-emerald-300 print:text-slate-800">
                                {effectiveCoaching}
                              </div>
                            </div>
                          ) : null;

                          const contentVariations = ex.variations && typeof ex.variations === 'string' ? (
                            <div className="mb-4 print:mb-2">
                              <span className="text-xs font-semibold text-amber-700 mb-1 block print:text-[10px] print:mb-0.5">Variationen</span>
                              <div className="max-h-[150px] overflow-y-auto pr-3 custom-scrollbar text-xs sm:text-sm text-slate-700 whitespace-pre-wrap leading-relaxed opacity-90 print:pr-0 print:leading-snug print:text-xs print:text-slate-800">
                                {ex.variations}
                              </div>
                            </div>
                          ) : null;

                          if (effectiveSize === 'fullwidth') {
                            return (
                              <>
                                {(contentAblauf || contentCoaching) && (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2 print:gap-3 mb-4 print:mb-2">
                                    <div>{contentAblauf}</div>
                                    <div>{contentCoaching}</div>
                                  </div>
                                )}
                                {contentVariations}
                              </>
                            );
                          }

                          return (
                            <>
                              {contentAblauf}
                              {/* Im Druck nebeneinander, damit mehr Übungen auf eine Seite passen */}
                              <div className={effectiveSize !== 'large' && contentCoaching && contentVariations ? "print:grid print:grid-cols-2 print:gap-3" : ""}>
                                {contentCoaching}
                                {contentVariations}
                              </div>
                            </>
                          );
                        })()}

                        {notes && typeof notes === 'string' && (
                          <div className="mt-auto pt-4 border-t border-slate-100 print:pt-2 print:border-slate-200">
                            <span className="text-xs font-semibold text-amber-700 mb-1.5 flex items-center gap-1.5 print:text-[10px]"><FileText className="w-3.5 h-3.5 text-amber-600" /> Trainer-Notizen zur Einheit</span>
                            <div className="max-h-[150px] overflow-y-auto pr-3 custom-scrollbar text-xs sm:text-sm text-amber-900 bg-amber-50/70 p-3.5 rounded-xl border border-amber-200/60 whitespace-pre-wrap print:p-2.5 print:text-xs">
                              {notes}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                );
                })();
                const unit = timeline.find((u) => u.index === index);
                return unit ? (
                  <SessionTimelineEntry key={index} unit={unit} startTime={session.startTime} isCurrent={current?.index === index}>
                    {card}
                  </SessionTimelineEntry>
                ) : null;
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Image / Screenshot Zoom Lightbox */}
      <Dialog open={!!zoomedImage} onOpenChange={(open) => { if (!open) setZoomedImage(null); }}>
        <DialogContent className="max-w-5xl w-[94vw] max-h-[92vh] p-0 flex flex-col overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0 print:hidden">
          <DialogHeader className="px-5 py-3.5 pr-12 bg-white border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-sm font-bold tracking-tight flex items-center gap-2.5 text-slate-900 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200/80 text-blue-600 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </span>
              <span className="truncate">{zoomedImage?.title || "Bildvorschau"}</span>
            </DialogTitle>
            {zoomedImage && (
              <a
                href={zoomedImage.src}
                download={`${(zoomedImage.title || "freitext-bild").toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.jpg`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Herunterladen
              </a>
            )}
          </DialogHeader>
          <div className="flex-1 bg-slate-50/70 p-4 flex items-center justify-center overflow-auto">
            {zoomedImage && (
              <img
                src={zoomedImage.src}
                alt={zoomedImage.title || "Bildvorschau"}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[76vh] object-contain rounded-lg border border-slate-200/80 bg-white shadow-xs"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SharedSessionView({ 
  sessionId, 
  sessionData, 
  onClose,
  onEditSession,
  onDeleteSession,
  isModal,
  extraPanel
}: SharedSessionViewProps) {
  return (
    <ErrorBoundary>
      <SharedSessionContent 
        sessionId={sessionId} 
        sessionData={sessionData} 
        onClose={onClose}
        onEditSession={onEditSession}
        onDeleteSession={onDeleteSession}
        isModal={isModal}
        extraPanel={extraPanel}
      />
    </ErrorBoundary>
  );
}
