import React, { useEffect, useState, Component, ErrorInfo, ReactNode } from 'react';
import { getSessionByIdAsync, getExercisesByIdsAsync, getUserProfilesByIdsAsync } from '@/lib/db';
import { Exercise, TrainingSession, UserProfile } from '@/types';
import { getCategoryDurations, getCategoryLabel } from '../lib/sessionUtils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, Users, FileText, Activity, Shield, Target, RefreshCcw, Lightbulb, Clock, Printer, Share2, Check, ArrowLeft, X, PenTool } from 'lucide-react';
import { useAuth } from './AuthProvider';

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

function SharedSessionContent({ sessionId, sessionData, onClose }: { sessionId?: string; sessionData?: TrainingSession & { exercises?: Exercise[] }; onClose?: () => void }) {
  const { user } = useAuth();
  const [session, setSession] = useState<TrainingSession | null>(sessionData || null);
  const [exercises, setExercises] = useState<Exercise[]>(sessionData?.exercises || []);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(!sessionData);
  const [copied, setCopied] = useState(false);
  const [errorDetails, setErrorDetails] = useState<string | null>(null);
  const [selectedFrames, setSelectedFrames] = useState<Record<string, number | 'all'>>({});

  useEffect(() => {
    if (sessionData) {
      setSession(sessionData);
      setExercises(sessionData.exercises || []);
      setLoading(false);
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
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    <div className="min-h-screen bg-emerald-50/30 p-4 md:p-8 print:p-0 print:bg-white">
      <div className="max-w-4xl mx-auto space-y-8 print:space-y-4">
        
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 print:hidden">
          <div className="flex items-center gap-4">
            <img 
              src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
              alt="CoachCanvas Logo" 
              className="h-14 w-auto object-contain rounded-xl"
              referrerPolicy="no-referrer"
            />
            <div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
              <p className="text-slate-500 font-medium hidden sm:block">Geteilte Trainingseinheit</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              onClick={handleShareClick}
              variant="default"
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all h-10 px-4"
            >
              {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copied ? "Link kopiert!" : "Einheit teilen"}
            </Button>

            <Button 
              onClick={handlePrint} 
              variant="outline" 
              className="flex items-center gap-2 border-slate-250 hover:bg-slate-50 text-slate-705 font-bold rounded-xl h-10 px-4 transition-all"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              Drucken
            </Button>

            {onClose ? (
              <Button 
                variant="outline"
                onClick={onClose}
                className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-10 px-3 transition-all cursor-pointer"
              >
                <X className="w-4 h-4 text-slate-500" />
                Schließen
              </Button>
            ) : user ? (
              <Button 
                variant="outline"
                onClick={() => window.location.search = ''}
                className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl h-10 px-3 transition-all cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                Zurück zur App
              </Button>
            ) : null}
          </div>
        </div>

        <Card className="border-emerald-100 shadow-sm print:shadow-none print:border-none print:bg-white">
          <CardHeader className="bg-emerald-50/50 border-b border-emerald-100 pb-6 print:pb-4 print:bg-white print:border-b-2 print:border-emerald-250">
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-2xl text-emerald-950 print:text-xl">{typeof session.title === 'string' ? session.title : 'Trainingseinheit'}</CardTitle>
                <div className="flex gap-4 mt-2 text-sm text-emerald-700 print:text-xs">
                  {session.date && typeof session.date === 'string' && <span className="flex items-center gap-1"><Calendar className="w-4 h-4" /> {session.date}</span>}
                  {session.team && typeof session.team === 'string' && <span className="flex items-center gap-1"><Users className="w-4 h-4" /> {session.team}</span>}
                  {(totalDuration as number) > 0 && <span className="flex items-center gap-1"><Clock className="w-4 h-4" /> {totalDuration} Min.</span>}
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-8 print:space-y-4 print:pt-4">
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
                                  {session.exerciseDurations?.[splitId] ? (
                                    <div className="ml-auto bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 print:text-[10px] print:bg-slate-100 print:text-slate-700">
                                      <Clock className="w-3 h-3" /> {session.exerciseDurations[splitId]} Min.
                                    </div>
                                  ) : null}
                                </div>
                                {session.exerciseSketches?.[splitId] && (
                                  <div className="mb-3 rounded-lg overflow-hidden border border-blue-100 bg-white p-2 flex justify-center">
                                    <img src={session.exerciseSketches[splitId]} alt="Skizze" className="max-h-40 object-contain rounded" />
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
                          return (
                            <div key={splitIdx} className="md:w-1/2 p-6 flex flex-col print:w-1/2 print:p-4">
                              <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-4 print:mb-2 print:text-[10px]">Gruppe {splitIdx + 1}</div>
                              <div className="flex justify-between items-start mb-4 print:mb-2">
                                <div>
                                  <h5 className="text-base font-bold text-slate-900 print:text-sm">{typeof ex.name === 'string' ? ex.name : 'Übung'}</h5>
                                  <p className="text-xs text-slate-500 print:text-[10px]">
                                    {typeof ex.phase === 'string' ? ex.phase : ''} • {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} • {getTrainerName(ex)}
                                  </p>
                                </div>
                                {session.exerciseDurations?.[splitId] ? (
                                  <div className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1 print:text-[10px] print:bg-slate-100 print:text-slate-700">
                                    <Clock className="w-3 h-3" /> {session.exerciseDurations[splitId]} Min.
                                  </div>
                                ) : null}
                              </div>
                              {session.exerciseSketches?.[splitId] ? (
                                <div className="mb-4 flex justify-center">
                                  <div className="rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center">
                                    <span className="text-[10px] font-bold text-blue-600 mb-1 flex items-center gap-1 print:text-[8px]">
                                      <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                                    </span>
                                    <img src={session.exerciseSketches[splitId]} alt={ex.name} className="max-h-[140px] object-contain print:max-h-[90px] rounded" />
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
                                          <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-h-[140px] object-contain print:max-h-[90px] mx-auto rounded" />
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              ) : (ex.imageCropped || ex.image) ? (
                                <div className="mb-4 flex justify-center bg-white border border-slate-100 rounded-lg p-2 print:mb-2 print:p-1 print:border-slate-200">
                                  <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-h-[150px] object-contain print:max-h-[90px]" />
                                </div>
                              ) : null}
                              {ex.procedure && typeof ex.procedure === 'string' && (
                                <div className="mb-3 print:mb-1.5">
                                  <span className="text-xs font-semibold text-slate-500 uppercase mb-1 block print:text-[9px] print:mb-0.5">Ablauf</span>
                                  <div className="max-h-[120px] overflow-y-auto pr-2 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap tabular-nums print:text-xs print:text-slate-800">
                                    {ex.procedure}
                                  </div>
                                </div>
                              )}
                              {ex.coaching && typeof ex.coaching === 'string' && (
                                <div className="mb-3 print:mb-1.5">
                                  <span className="text-xs font-semibold text-emerald-600 uppercase mb-1 block print:text-[9px] print:mb-0.5">Coaching</span>
                                  <div className="max-h-[100px] overflow-y-auto pr-2 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap font-medium border-l-2 border-emerald-100 pl-2 italic print:text-xs print:border-emerald-200 print:text-slate-800">
                                    {ex.coaching}
                                  </div>
                                </div>
                              )}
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
                          {session.exerciseDurations?.[id] ? (
                            <div className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 print:text-xs print:bg-slate-100 print:text-slate-750">
                              <Clock className="w-4 h-4" /> {session.exerciseDurations[id]} Min.
                            </div>
                          ) : null}
                        </div>
                        
                        {session.exerciseSketches?.[id] && (
                          <div className="mb-4 rounded-xl overflow-hidden border border-blue-100 bg-white p-3 flex justify-center">
                            <img src={session.exerciseSketches[id]} alt="Skizze" className="max-h-56 object-contain rounded-lg" />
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

                return (
                  <Card key={`${id}-${index}`} className="overflow-hidden border-slate-200 shadow-sm print:break-inside-avoid print:border-slate-200">
                    <div className="flex flex-col lg:flex-row print:flex-row">
                      {session.exerciseSketches?.[id] ? (
                        <div className="w-full lg:w-1/3 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/3 print:p-2 print:border-b-0 print:border-r print:bg-white">
                          <div className="rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center">
                            <span className="text-xs font-bold text-blue-600 mb-1.5 flex items-center gap-1.5 print:text-[10px]">
                              <PenTool size={13} /> Abgewandelte Skizze (für diese Einheit)
                            </span>
                            <img src={session.exerciseSketches[id]} alt={ex.name} className="max-w-full max-h-[220px] object-contain print:max-h-[140px] rounded-lg" />
                          </div>
                        </div>
                      ) : ex.frames && ex.frames.length > 0 ? (
                        <div className="w-full lg:w-1/3 bg-slate-50 p-4 flex flex-col gap-3.5 border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/3 print:p-2 print:border-b-0 print:border-r print:bg-white">
                          <div className="flex flex-col gap-3.5">
                            {ex.frames.map((frame, fIdx) => {
                              const selectedFrameValue = session.exerciseSelectedFrames?.[id] !== undefined 
                                ? session.exerciseSelectedFrames[id] 
                                : 'all';
                              const isHidden = selectedFrameValue !== 'all' && selectedFrameValue !== fIdx;
                              if (isHidden) return null;
                              return (
                                <div key={fIdx} className="w-full flex flex-col justify-center bg-white border border-slate-100 rounded-lg p-2 relative print:p-1 print:border-slate-200">
                                  <span className="text-[10px] font-bold text-slate-400 mb-1 block print:text-[8px]">Bild {fIdx + 1}</span>
                                  <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[180px] object-contain print:max-h-[110px] mx-auto rounded" />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (ex.imageCropped || ex.image) ? (
                        <div className="w-full lg:w-1/3 bg-slate-50 p-4 flex items-center justify-center border-b lg:border-b-0 lg:border-r border-slate-200 print:w-1/3 print:p-2 print:border-b-0 print:border-r print:bg-white">
                          <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[250px] object-contain print:max-h-[140px]" />
                        </div>
                      ) : null}
                      <div className="lg:w-2/3 p-6 flex flex-col print:w-2/3 print:p-4">
                        <div className="flex justify-between items-start mb-4 print:mb-2">
                          <div>
                            <h4 className="text-lg font-bold text-slate-900 print:text-base">{index + 1}. {typeof ex.name === 'string' ? ex.name : 'Übung'}</h4>
                            <p className="text-sm text-slate-500 print:text-xs">
                              {typeof ex.phase === 'string' ? ex.phase : ''} • {Array.isArray(ex.goal) ? ex.goal.join(", ") : (ex.goal || '')} • {getTrainerName(ex)}
                            </p>
                          </div>
                          {session.exerciseDurations?.[id] ? (
                            <div className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full text-sm font-semibold flex items-center gap-1 print:text-xs print:bg-slate-100 print:text-slate-700">
                              <Clock className="w-4 h-4" /> {session.exerciseDurations[id]} Min.
                            </div>
                          ) : null}
                        </div>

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

                        {ex.procedure && typeof ex.procedure === 'string' && (
                          <div className="mb-5 print:mb-2.5">
                            <span className="text-xs font-semibold text-slate-500 uppercase mb-1.5 block print:text-[10px] print:mb-0.5">Ablauf</span>
                            <div className="max-h-[300px] overflow-y-auto pr-3 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap leading-relaxed tabular-nums print:text-xs print:text-slate-800">
                              {ex.procedure}
                            </div>
                          </div>
                        )}

                        {ex.coaching && typeof ex.coaching === 'string' && (
                          <div className="mb-5 print:mb-2.5">
                            <span className="text-xs font-semibold text-emerald-600 uppercase mb-1.5 block print:text-[10px] print:mb-0.5">Coaching-Punkte</span>
                            <div className="max-h-[200px] overflow-y-auto pr-3 custom-scrollbar text-sm text-slate-700 whitespace-pre-wrap leading-relaxed font-medium border-l-4 border-emerald-100 pl-4 italic print:text-xs print:border-emerald-200 print:text-slate-800">
                              {ex.coaching}
                            </div>
                          </div>
                        )}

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
      </div>
    </div>
  );
}

export function SharedSessionView({ sessionId, sessionData, onClose }: { sessionId?: string; sessionData?: TrainingSession & { exercises?: Exercise[] }; onClose?: () => void }) {
  return (
    <ErrorBoundary>
      <SharedSessionContent sessionId={sessionId} sessionData={sessionData} onClose={onClose} />
    </ErrorBoundary>
  );
}
