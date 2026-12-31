import { ExercisePicture } from "./ExercisePicture";
import { PlayExerciseButton } from "./ExercisePlayer";
import { hasPicture } from "../lib/exercisePictures";
import React, { useEffect, useState, Component, ErrorInfo } from 'react';
import { getExerciseByIdAsync, getUserProfilesByIdsAsync } from '@/lib/db';
import { Exercise, UserProfile } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, User, Printer, Share2, Check, ArrowLeft, Boxes } from 'lucide-react';
import { ExercisePrintSheet } from './ExercisePrintSheet';
import { printNow } from '../lib/pdfExport';
import { useAuth } from './AuthProvider';
import { playersText } from "../lib/playerCount";

class ErrorBoundary extends React.Component<any, any> {
  state = { hasError: false, error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("SharedExerciseView Error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-rose-50 p-8">
          <h2 className="text-2xl font-bold text-rose-700 mb-4">Ein Fehler ist aufgetreten</h2>
          <p className="text-rose-600 mb-4">Die Übungsdatei konnte nicht geladen werden.</p>
          <pre className="bg-white p-4 rounded-lg border border-rose-200 text-sm text-rose-800 max-w-2xl overflow-auto">
            {this.state.error?.toString()}
          </pre>
        </div>
      );
    }
    return (this as any).props.children;
  }
}

function SharedExerciseContent({ exerciseId, exerciseData }: { exerciseId?: string; exerciseData?: Exercise }) {
  const { user } = useAuth();
  const [exercise, setExercise] = useState<Exercise | null>(exerciseData || null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(!exerciseData);
  const [copied, setCopied] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);

  useEffect(() => {
    if (exerciseData) {
      setExercise(exerciseData);
      setLoading(false);
      return;
    }
    if (!exerciseId) return;

    const loadExerciseData = async () => {
      setLoading(true);
      setErrorDetails(null);
      try {
        const foundEx = await getExerciseByIdAsync(exerciseId);
        if (foundEx) {
          setExercise(foundEx);
          if (foundEx.trainerId) {
            try {
              const profiles = await getUserProfilesByIdsAsync([foundEx.trainerId]);
              if (profiles.length > 0) {
                setProfile(profiles[0]);
              }
            } catch (pErr) {
              console.error("Error loading profile for exercise:", pErr);
            }
          }
        } else {
          setErrorDetails("Die angeforderte Übung existiert nicht in der Datenbank.");
        }
      } catch (err: any) {
        console.error("Error loading shared exercise data:", err);
        setErrorDetails(err?.message || String(err));
      } finally {
        setLoading(false);
      }
    };

    loadExerciseData();
  }, [exerciseId, exerciseData]);

  const handleShareClick = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    printNow(exercise?.name);
  };

  const getTrainerName = () => {
    if (!exercise) return "";
    return profile ? (profile.displayName || profile.email) : (exercise.trainer || "Unbekannt");
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-emerald-50/30">Lade Übung...</div>;
  }

  if (!exercise) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-emerald-50/30 p-8 text-center space-y-4">
        <div className="w-16 h-16 text-slate-300 flex items-center justify-center bg-slate-100 rounded-full">
          <Target className="w-8 h-8 text-slate-500" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Übung wurde nicht gefunden</h2>
        <p className="text-slate-600 max-w-md">Die Übung konnte nicht geladen werden oder existiert nicht.</p>

        {errorDetails && (
          <div className="text-left bg-rose-50 text-rose-800 p-4 rounded-2xl border border-rose-100 max-w-lg w-full text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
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

  return (
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-8 print:space-y-4">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-4">
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-14 w-auto object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
              <p className="text-slate-600 font-medium">Geteilte Trainingsübung</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              onClick={handleShareClick}
              variant="default"
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-md transition-all h-10 px-4"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? "Link kopiert!" : "Übung teilen"}
            </Button>

            <Button 
              onClick={handlePrint} 
              variant="outline" 
              className="flex items-center gap-2 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-10 px-4 transition-all"
            >
              <Printer className="w-4 h-4 text-slate-600" />
              Drucken
            </Button>

            {(
              <Button 
                variant="outline"
                onClick={() => window.location.search = ''}
                className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-10 px-3 transition-all"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-600" />
                {user ? "Zurück zur App" : "Anmelden"}
              </Button>
            )}
          </div>
        </div>

        <ExercisePrintSheet exercise={exercise} trainerName={getTrainerName()} />

        <Card className="border-slate-200 shadow-sm overflow-hidden bg-white print:hidden">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-6">
            <CardTitle className="text-3xl text-slate-900 font-black tracking-tight">{exercise.name}</CardTitle>
            {getTrainerName() && (
              <p className="text-sm flex items-center gap-1.5 mt-1.5 text-slate-600 font-medium">
                <User className="w-4 h-4 text-slate-500" /> Trainer: {getTrainerName()}
              </p>
            )}
          </CardHeader>
          <CardContent className="pt-8 space-y-8">
            <div className="flex flex-col lg:flex-row gap-8 items-start">
              {/* Image Section */}
              {exercise.frames && exercise.frames.length > 0 ? (
                <div className="lg:w-1/2 shrink-0 w-full flex flex-col gap-3">
                  <div className="flex flex-col gap-3">
                    {exercise.frames.map((frame, fIdx) => (
                      <div key={fIdx} className="w-full flex justify-center relative">
                        <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 flex flex-col relative">
                          <span className="text-2xs font-bold text-slate-500 mb-1 block tabular-nums">Bild {fIdx + 1}</span>
                          <ExercisePicture of={frame} alt={`${exercise.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain mx-auto rounded-lg" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : hasPicture(exercise) ? (
                <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                    <ExercisePicture of={exercise} alt={exercise.name} className="max-w-full max-h-[350px] object-contain" />
                  </div>
                </div>
              ) : null}

              {/* Details Grid */}
              <div className={hasPicture(exercise) ? "lg:w-1/2 w-full" : "w-full"}>
                <PlayExerciseButton exercise={exercise} name={exercise.name} className="mb-4 w-full sm:w-auto" />
                <div className="grid grid-cols-2 gap-4">
                  {exercise.goal && (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><Target className="w-4 h-4 text-emerald-700" /> Trainingsziel</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(Array.isArray(exercise.goal) ? exercise.goal : [exercise.goal]).map((g, i) => (
                          <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200 text-sm">{g}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {exercise.type && (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><Activity className="w-4 h-4 text-blue-500" /> Trainingstyp</span>
                      <span className="font-medium text-slate-900">{exercise.type}</span>
                    </div>
                  )}

                  {exercise.players && (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><Users className="w-4 h-4 text-blue-500" /> Spieleranzahl</span>
                      <span className="font-medium text-slate-900">{playersText(exercise)}</span>
                    </div>
                  )}

                  {exercise.phase && (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><RefreshCcw className="w-4 h-4 text-amber-500" /> Trainingsphase</span>
                      <span className="font-medium text-slate-900">{exercise.phase}</span>
                    </div>
                  )}

                  {exercise.principle && (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><Lightbulb className="w-4 h-4 text-purple-500" /> Prinzip</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(Array.isArray(exercise.principle) ? exercise.principle : [exercise.principle]).map((p, i) => (
                          <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded-lg border border-slate-200 text-sm">{p}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Text Sections */}
            <div className="space-y-6 pb-6">
              {exercise.organization && (
                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs"><Boxes className="w-4 h-4" /></div>
                    Organisation
                  </h3>
                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.organization}</p>
                </div>
              )}

              {exercise.procedure && (
                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs"><ClipboardList className="w-4 h-4" /></div>
                    Ablauf
                  </h3>
                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.procedure}</p>
                </div>
              )}

              {exercise.variations && (
                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs">🔄</div>
                    Variationsmöglichkeiten
                  </h3>
                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.variations}</p>
                </div>
              )}

              {exercise.coaching && (
                <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                  <h3 className="font-bold text-slate-900 mb-2.5 flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs"><Megaphone className="w-4 h-4" /></div>
                    Coachingpunkte
                  </h3>
                  <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.coaching}</p>
                </div>
              )}
            </div>

          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function SharedExerciseView({ exerciseId, exerciseData }: { exerciseId?: string; exerciseData?: Exercise }) {
  return (
    <ErrorBoundary>
      <SharedExerciseContent exerciseId={exerciseId} exerciseData={exerciseData} />
    </ErrorBoundary>
  );
}
