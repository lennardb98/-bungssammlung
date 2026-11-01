import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Exercise } from '@/types';
import { getExerciseShareLink, generateExerciseHtml, downloadStandaloneHtml } from '../lib/shareUtils';
import { Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, User, Share2, Check, Plus, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExerciseRatings } from './ExerciseRatings';
import { parseGamePhase, GAME_PHASES_DATA, getPhaseItems } from '../lib/gamePhases';

interface ExercisePreviewDialogProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
  onToggleSelect?: (exercise: Exercise) => void;
  isSelected?: boolean;
  selectLabel?: string;
}

export function ExercisePreviewDialog({ exercise, isOpen, onClose, onToggleSelect, isSelected, selectLabel }: ExercisePreviewDialogProps) {
  if (!exercise) return null;

  const [copied, setCopied] = useState(false);

  const handleShare = () => {
    try {
      const url = getExerciseShareLink(exercise);
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error("Failed to copy link:", e);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[96vw] sm:w-[92vw] md:w-[88vw] lg:w-[82vw] xl:max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden print:max-h-none print:h-auto print:overflow-visible print:border-none print:shadow-none bg-white rounded-3xl z-[70]">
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

            <DialogHeader className="pb-4 pr-8 shrink-0 border-b border-slate-100 mb-6 print:border-b-2 print:border-slate-200 print:mb-4">
              <DialogTitle className="text-2xl text-slate-900 print:text-xl print:font-black">{exercise.name}</DialogTitle>
              {exercise.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {exercise.trainer}</p>}
            </DialogHeader>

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
                    {exercise.gamePhase && (() => {
                      const items = getPhaseItems(exercise.gamePhase);
                      return (
                        <div className="flex flex-col gap-1.5 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2 print:bg-slate-50/50 print:border-slate-200">
                          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                            <RefreshCcw className="w-4 h-4" /> Spielphase & Unterphasen
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {items.length === 0 ? (
                              <span className="font-bold text-xs text-slate-800">{exercise.gamePhase}</span>
                            ) : (
                              items.map((item, idx) => (
                                <div key={idx} className="flex flex-wrap items-center gap-1.5">
                                  <span className={`inline-flex items-center gap-1 font-bold rounded-md px-2 py-0.5 border text-xs ${
                                    item.config?.color?.badge || "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  }`}>
                                    <span>{item.config?.icon || "🔄"}</span>
                                    <span>{item.phase}</span>
                                  </span>
                                  {item.subPhases.map((s, sIdx) => (
                                    <span key={sIdx} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-xs">
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })()}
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
                {exercise.organization && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm print:border-slate-200 print:p-4 print:shadow-none print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2 print:text-sm">
                      <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs print:bg-blue-50"><Boxes className="w-4 h-4" /></div>
                      Organisation
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.organization}</p>
                  </div>
                )}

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

              {/* Ratings and comments section */}
              <ExerciseRatings exercise={exercise} />

              {/* Print-Only Brand Footer */}
              <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-4 text-slate-400 text-[10px]">
                <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
                <div>https://coachcanvas.de</div>
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            {onToggleSelect && (
              <Button
                type="button"
                onClick={() => onToggleSelect(exercise)}
                className={`flex items-center gap-2 font-bold rounded-xl transition-all h-10 px-4 cursor-pointer ${
                  isSelected
                    ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                }`}
              >
                {isSelected ? (
                  <>
                    <Check className="w-4 h-4 text-amber-700" />
                    In Einheit enthalten (Klicken zum Entfernen)
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    {selectLabel || "In Einheit übernehmen"}
                  </>
                )}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={onClose} variant="outline" className="rounded-xl font-semibold">Schließen</Button>
            <Button 
              onClick={() => {
                const html = generateExerciseHtml(exercise);
                downloadStandaloneHtml(`${exercise.name.replace(/\s+/g, "_")}.html`, html);
              }} 
              variant="outline" 
              className="flex items-center gap-2 border-emerald-250 hover:bg-emerald-50 text-emerald-800 font-bold rounded-xl transition-all h-10 px-4"
              title="Als eigenständige, offline-fähige HTML-Datei herunterladen"
            >
              <span className="text-sm">📥</span> HTML exportieren
            </Button>
            <Button onClick={handleShare} variant="default" className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md transition-all">
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  Link kopiert!
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  Übung teilen
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
