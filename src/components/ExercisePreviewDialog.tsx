import { ExercisePicture } from "./ExercisePicture";
import { PlayExerciseButton } from "./ExercisePlayer";
import { hasPicture } from "../lib/exercisePictures";
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Exercise } from '@/types';
import { getExerciseShareLink, generateExerciseHtml, downloadStandaloneHtml } from '../lib/shareUtils';
import { Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, Share2, Check, Plus, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ExerciseRatings } from './ExerciseRatings';
import { parseGamePhase, GAME_PHASES_DATA, getPhaseItems } from '../lib/gamePhases';
import { playersLabel, playersText } from "../lib/playerCount";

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
      <DialogContent className="w-[96vw] sm:w-[92vw] md:w-[88vw] lg:w-[82vw] xl:max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden print:max-h-none print:h-auto print:overflow-visible print:border-none print:shadow-none bg-white rounded-2xl border border-slate-200/80 shadow-xl z-[70] gap-0">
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
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">Coach<span className="text-emerald-700">Canvas</span></h1>
                  <p className="text-2xs font-semibold text-slate-500">Digitales Trainingsarchiv</p>
                </div>
              </div>
              <div className="text-right tabular-nums">
                <p className="text-xs font-bold text-slate-700">Übungsdatenblatt</p>
                <p className="text-2xs font-medium text-slate-500">Gedruckt am {new Date().toLocaleDateString('de-DE')}</p>
              </div>
            </div>

            <DialogHeader className="pb-4 pr-10 shrink-0 border-b border-slate-100 mb-6 print:border-b-2 print:border-slate-200 print:mb-4">
              <div className="flex items-center gap-2 text-xs text-slate-600 font-medium mb-1">
                {exercise.type && <span>{exercise.type}</span>}
                {exercise.type && exercise.players && <span aria-hidden="true">·</span>}
                {exercise.players && <span className="tabular-nums">{playersLabel(exercise)}</span>}
                {(exercise.type || exercise.players) && exercise.trainer && <span aria-hidden="true">·</span>}
                {exercise.trainer && <span>Trainer: {exercise.trainer}</span>}
              </div>
              <DialogTitle className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 print:text-xl">{exercise.name}</DialogTitle>
            </DialogHeader>

            <div className="space-y-6 print:space-y-6">
              <div className="flex flex-col lg:flex-row gap-6 items-start print:flex-col print:gap-6">
                {/* Image Section */}
                {exercise.frames && exercise.frames.length > 0 ? (
                  <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full print:grid print:grid-cols-2 print:gap-3 print:w-full print:overflow-visible print:pb-0">
                    {exercise.frames.map((frame, fIdx) => (
                      <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative print:w-full print:h-auto print:break-inside-avoid">
                        <div className="rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50/60 p-2 inline-flex relative print:bg-white print:border-slate-300 print:w-full print:justify-center">
                          <span className="absolute top-1.5 left-2 text-2xs font-semibold text-slate-500 tabular-nums print:text-slate-600">Bild {fIdx + 1}</span>
                          <ExercisePicture of={frame} alt={`${exercise.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain print:max-h-[220px]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : hasPicture(exercise) ? (
                  <div className="lg:w-1/2 shrink-0 flex justify-center w-full print:w-full print:justify-start">
                    <div className="rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50/60 p-2 inline-flex print:bg-white print:border-slate-300">
                      <ExercisePicture of={exercise} alt={exercise.name} className="max-w-full max-h-[300px] object-contain print:max-h-[320px]" />
                    </div>
                  </div>
                ) : null}
                
                {/* Details Grid */}
                <div className={hasPicture(exercise) ? "lg:w-1/2 w-full print:w-full" : "w-full"}>
                  <PlayExerciseButton exercise={exercise} name={exercise.name} className="mb-4 w-full sm:w-auto" />
                  <dl className="divide-y divide-slate-100 border-y border-slate-100">
                    {exercise.goal && (
                      <div className="py-3 flex flex-col gap-1">
                        <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5"><Target className="w-3.5 h-3.5 text-slate-500" /> Trainingsziel</dt>
                        <dd className="text-sm font-medium text-slate-900">
                          {(Array.isArray(exercise.goal) ? exercise.goal : [exercise.goal]).join(" · ")}
                        </dd>
                      </div>
                    )}
                    {(exercise.type || exercise.players) && (
                      <div className="py-3 grid grid-cols-2 gap-4">
                        {exercise.type && (
                          <div className="flex flex-col gap-1">
                            <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5 text-slate-500" /> Trainingstyp</dt>
                            <dd className="text-sm font-medium text-slate-900">{exercise.type}</dd>
                          </div>
                        )}
                        {exercise.players && (
                          <div className="flex flex-col gap-1">
                            <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-slate-500" /> Spieleranzahl</dt>
                            <dd className="text-sm font-medium text-slate-900 tabular-nums">{playersText(exercise)}</dd>
                          </div>
                        )}
                      </div>
                    )}
                    {exercise.gamePhase && (() => {
                      const items = getPhaseItems(exercise.gamePhase);
                      return (
                        <div className="py-3 flex flex-col gap-1">
                          <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                            <RefreshCcw className="w-3.5 h-3.5 text-slate-500" /> Spielphase &amp; Unterphasen
                          </dt>
                          <dd className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-800">
                            {items.length === 0 ? (
                              <span className="font-semibold text-slate-800">{exercise.gamePhase}</span>
                            ) : (
                              items.map((item, idx) => (
                                <div key={idx} className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">
                                    {item.phase}
                                  </span>
                                  {item.subPhases.length > 0 && (
                                    <span className="text-slate-600">
                                      ({item.subPhases.join(", ")})
                                    </span>
                                  )}
                                </div>
                              ))
                            )}
                          </dd>
                        </div>
                      );
                    })()}
                    {exercise.phase && (
                      <div className="py-3 flex flex-col gap-1">
                        <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5"><RefreshCcw className="w-3.5 h-3.5 text-slate-500" /> Trainingsphase</dt>
                        <dd className="text-sm font-medium text-slate-900">{exercise.phase}</dd>
                      </div>
                    )}
                    {exercise.principle && (
                      <div className="py-3 flex flex-col gap-1">
                        <dt className="text-xs font-medium text-slate-600 flex items-center gap-1.5"><Lightbulb className="w-3.5 h-3.5 text-slate-500" /> Prinzip</dt>
                        <dd className="text-sm font-medium text-slate-900">
                          {(Array.isArray(exercise.principle) ? exercise.principle : [exercise.principle]).join(" · ")}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Text Sections */}
              <div className="divide-y divide-slate-100 border-t border-slate-100 pb-2 print:space-y-4 print:divide-y-0 print:border-t-0 print:pb-0">
                {exercise.organization && (
                  <div className="py-4 print:border print:border-slate-200 print:rounded-xl print:p-4 print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-2 text-sm">
                      <Boxes className="w-4 h-4 text-slate-600" />
                      Organisation
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.organization}</p>
                  </div>
                )}

                {exercise.procedure && (
                  <div className="py-4 print:border print:border-slate-200 print:rounded-xl print:p-4 print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-2 text-sm">
                      <ClipboardList className="w-4 h-4 text-emerald-700" />
                      Ablauf
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.procedure}</p>
                  </div>
                )}

                {exercise.variations && (
                  <div className="py-4 print:border print:border-slate-200 print:rounded-xl print:p-4 print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-2 text-sm">
                      <RefreshCcw className="w-4 h-4 text-slate-600" />
                      Variationsmöglichkeiten
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.variations}</p>
                  </div>
                )}

                {exercise.coaching && (
                  <div className="py-4 print:border print:border-slate-200 print:rounded-xl print:p-4 print:break-inside-avoid">
                    <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-2 text-sm">
                      <Megaphone className="w-4 h-4 text-slate-600" />
                      Coachingpunkte
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed print:text-xs print:text-slate-800">{exercise.coaching}</p>
                  </div>
                )}
              </div>

              {/* Ratings and comments section */}
              <ExerciseRatings exercise={exercise} />

              {/* Print-Only Brand Footer */}
              <div className="hidden print:flex items-center justify-between border-t border-slate-200 pt-4 text-slate-500 text-2xs">
                <div>Erstellt mit CoachCanvas – Die Trainer-Plattform</div>
                <div>https://coachcanvas.de</div>
              </div>
            </div>
          </div>
        </div>
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            {onToggleSelect && (
              <Button
                type="button"
                onClick={() => onToggleSelect(exercise)}
                className={`flex items-center gap-2 font-semibold rounded-xl transition-colors h-9 px-4 text-xs cursor-pointer ${
                  isSelected
                    ? "bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200"
                    : "bg-emerald-700 hover:bg-emerald-800 text-white"
                }`}
              >
                {isSelected ? (
                  <>
                    <Check className="w-4 h-4 text-amber-700" />
                    In Einheit enthalten (Entfernen)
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
            <Button onClick={onClose} variant="outline" className="rounded-xl font-medium text-xs h-9 cursor-pointer">Schließen</Button>
            <Button 
              onClick={() => {
                const html = generateExerciseHtml(exercise);
                downloadStandaloneHtml(`${exercise.name.replace(/\s+/g, "_")}.html`, html);
              }} 
              variant="outline" 
              className="flex items-center gap-1.5 border-slate-200 hover:bg-slate-100 text-slate-700 font-medium rounded-xl transition-colors h-9 px-3.5 text-xs cursor-pointer"
              title="Als eigenständige, offline-fähige HTML-Datei herunterladen"
            >
              HTML exportieren
            </Button>
            <Button onClick={handleShare} variant="default" className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl transition-colors h-9 px-4 text-xs cursor-pointer">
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
