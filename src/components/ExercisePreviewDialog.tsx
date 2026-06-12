import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Exercise } from '@/types';
import { Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, User, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ExercisePreviewDialogProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ExercisePreviewDialog({ exercise, isOpen, onClose }: ExercisePreviewDialogProps) {
  if (!exercise) return null;

  const isIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handlePrint = () => {
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.error("Print failed:", e);
      alert(
        "Druckvorgang konnte nicht direkt im Vorschaufenster gestartet werden.\n\n" +
        "Bitte klicke oben rechts auf den Button 'In neuem Tab öffnen', um die Anwendung zu maximieren. Dort kannst du die Übung perfekt drucken oder als PDF abspeichern!"
      );
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden print:max-h-none print:h-auto print:overflow-visible print:border-none print:shadow-none bg-white">
        <div className="flex-1 overflow-y-auto print:overflow-visible print:h-auto">
          <div className="flex flex-col bg-white text-slate-900 p-6 print:p-0">
            {/* Print-Only Brand Header */}
            <div className="hidden print:flex items-center justify-between border-b border-slate-200 pb-4 mb-6">
              <div className="flex items-center gap-2.5">
                <img 
                  src="https://i.postimg.cc/50VWc56S/8146469B-2904-4F27-866C-3FFAC116FFD3-1-102-o.jpg" 
                  alt="CoachCanvas Logo" 
                  className="h-10 w-auto object-contain rounded-xl"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight">Coach<span className="text-emerald-500">Canvas</span></h1>
                  <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-wider">Digitales Trainingsarchiv</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-slate-700">Übungsdatenblatt</p>
                <p className="text-[10px] font-medium text-slate-400">Gedruckt am {new Date().toLocaleDateString('de-DE')}</p>
              </div>
            </div>

            <DialogHeader className="pb-4 shrink-0 border-b border-slate-100 mb-6 print:border-b-2 print:border-slate-200 print:mb-4">
              <DialogTitle className="text-2xl text-slate-900 print:text-xl print:font-black">{exercise.name}</DialogTitle>
              {exercise.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {exercise.trainer}</p>}
            </DialogHeader>

            {isIframe && (
              <div className="mb-6 p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex items-start gap-3.5 print:hidden">
                <div className="bg-amber-100 p-2 rounded-xl text-amber-800 shrink-0 mt-0.5">
                  <Printer className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-extrabold text-slate-900 text-sm leading-none flex items-center gap-1.5 label-text-color">
                    Hinweis: Drucken im Vorschaufenster eingeschränkt
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                    Da diese App im AI Studio Vorschaufenster (iframe) läuft, blockiert der Webbrowser standardmäßig den Druckbefehl.
                    Um die Übung perfekt zu drucken oder als PDF zu speichern, klicke bitte oben rechts auf den Button <strong>"In neuem Tab öffnen"</strong> ↗️. 
                    Dort kannst du anschließend ganz bequem auf "Übung drucken" klicken und das PDF erstellen!
                  </p>
                </div>
              </div>
            )}
            <div className="space-y-8 print:space-y-6">
              <div className="flex flex-col lg:flex-row gap-8 items-start print:flex-col print:gap-6">
                {/* Image Section */}
                {exercise.frames && exercise.frames.length > 0 ? (
                  <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full print:grid print:grid-cols-2 print:gap-3 print:w-full print:overflow-visible print:pb-0">
                    {exercise.frames.map((frame, fIdx) => (
                      <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative print:w-full print:h-auto print:break-inside-avoid">
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative print:bg-white print:border-slate-300 print:w-full print:justify-center">
                          <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400 print:text-slate-500">Bild {fIdx + 1}</span>
                          <img src={frame.imageCropped || frame.image} alt={`${exercise.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain print:max-h-[220px]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : exercise.image ? (
                  <div className="lg:w-1/2 shrink-0 flex justify-center w-full print:w-full print:justify-start">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex print:bg-white print:border-slate-300">
                      <img src={exercise.imageCropped || exercise.image} alt={exercise.name} className="max-w-full max-h-[300px] object-contain print:max-h-[320px]" />
                    </div>
                  </div>
                ) : null}
                
                {/* Details Grid */}
                <div className={(exercise.frames && exercise.frames.length > 0) || exercise.image ? "lg:w-1/2 w-full print:w-full" : "w-full"}>
                  <div className="grid grid-cols-2 gap-4 print:gap-3">
                    {exercise.goal && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Target className="w-4 h-4" /> Trainingsziel</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(exercise.goal) ? exercise.goal : [exercise.goal]).map((g, i) => (
                            <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm print:border-slate-300">{g}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {exercise.type && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Activity className="w-4 h-4" /> Trainingstyp</span>
                        <span className="font-medium text-slate-900">{exercise.type}</span>
                      </div>
                    )}
                    {exercise.players && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Users className="w-4 h-4" /> Spieleranzahl</span>
                        <span className="font-medium text-slate-900">{exercise.players}</span>
                      </div>
                    )}
                    {exercise.phase && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 print:bg-slate-50/50 print:border-slate-200">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><RefreshCcw className="w-4 h-4" /> Trainingsphase</span>
                        <span className="font-medium text-slate-900">{exercise.phase}</span>
                      </div>
                    )}
                    {exercise.principle && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> Prinzip</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(exercise.principle) ? exercise.principle : [exercise.principle]).map((p, i) => (
                            <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm print:border-slate-300">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Text Sections */}
              <div className="space-y-6 pb-6 print:space-y-4 print:pb-0">
                {exercise.procedure && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                      <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs print:bg-emerald-50"><ClipboardList className="w-4 h-4" /></div>
                      Ablauf
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.procedure}</p>
                  </div>
                )}

                {exercise.variations && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                      <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs print:bg-amber-50">🔄</div>
                      Variationsmöglichkeiten
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.variations}</p>
                  </div>
                )}

                {exercise.coaching && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                      <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs print:bg-purple-50"><Megaphone className="w-4 h-4" /></div>
                      Coachingpunkte
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.coaching}</p>
                  </div>
                )}
              </div>

              {/* Print-Only Brand Footer */}
              <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-4 text-slate-400 text-[10px]">
                <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
                <div>https://coachcanvas.de</div>
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end gap-3 print:hidden">
          <Button onClick={onClose} variant="outline">Schließen</Button>
          <Button onClick={handlePrint} variant="default" className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all">
            <Printer className="w-4 h-4" />
            Übung drucken
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
