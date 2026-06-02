import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Exercise } from '@/types';
import { Target, Activity, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, User, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import jsPDF from 'jspdf';

interface ExercisePreviewDialogProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
}

export function ExercisePreviewDialog({ exercise, isOpen, onClose }: ExercisePreviewDialogProps) {
  if (!exercise) return null;

  const downloadPDF = (ex: Exercise) => {
    const doc = new jsPDF();
    
    doc.setFontSize(20);
    doc.text(ex.name || 'Ohne Titel', 20, 20);
    
    doc.setFontSize(12);
    let yPos = 30;
    
    if (ex.phase) { doc.text(`Phase: ${ex.phase}`, 20, yPos); yPos += 10; }
    if (ex.goal) { 
      const goals = Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal;
      doc.text(`Ziel: ${goals}`, 20, yPos); 
      yPos += 10; 
    }
    if (ex.type) { doc.text(`Typ: ${ex.type}`, 20, yPos); yPos += 10; }
    if (ex.players) { doc.text(`Spieler: ${ex.players}`, 20, yPos); yPos += 10; }
    if (ex.principle) { 
      const principles = Array.isArray(ex.principle) ? ex.principle.join(", ") : ex.principle;
      doc.text(`Prinzip: ${principles}`, 20, yPos); 
      yPos += 10; 
    }
    
    if (ex.frames && ex.frames.length > 0) {
      ex.frames.forEach((frame, idx) => {
        if (yPos > 200) {
          doc.addPage();
          yPos = 20;
        }
        try {
          doc.text(`Bild ${idx + 1}`, 20, yPos);
          yPos += 5;
          doc.addImage(frame.image, 'PNG', 20, yPos, 170, 100);
          yPos += 110;
        } catch (e) {
          console.error(`Fehler beim Einfügen von Bild ${idx + 1} in PDF`, e);
        }
      });
    } else if (ex.image) {
      try {
        doc.addImage(ex.image, 'PNG', 20, yPos, 170, 100);
        yPos += 110;
      } catch (e) {
        console.error("Fehler beim Einfügen des Bildes in PDF", e);
      }
    }
    
    const addSection = (title: string, content: string) => {
      if (!content) return;
      if (yPos > 250) { doc.addPage(); yPos = 20; }
      doc.setFontSize(14);
      doc.text(title, 20, yPos);
      yPos += 10;
      doc.setFontSize(12);
      const splitText = doc.splitTextToSize(content, 170);
      doc.text(splitText, 20, yPos);
      yPos += (splitText.length * 7) + 10;
    };
    
    addSection('Ablauf', ex.procedure || '');
    addSection('Variationen', ex.variations || '');
    addSection('Coachingpunkte', ex.coaching || '');
    
    doc.save(`${ex.name ? ex.name.replace(/\s+/g, '_') : 'Uebung'}.pdf`);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <div className="flex flex-col bg-white text-slate-900 p-6">
            <DialogHeader className="pb-4 shrink-0 border-b border-slate-100 mb-6">
              <DialogTitle className="text-2xl text-slate-900">{exercise.name}</DialogTitle>
              {exercise.trainer && <p className="text-sm flex items-center gap-1 mt-1 text-slate-500"><User className="w-4 h-4"/> Trainer: {exercise.trainer}</p>}
            </DialogHeader>
            <div className="space-y-8">
              <div className="flex flex-col lg:flex-row gap-8 items-start">
                {/* Image Section */}
                {exercise.frames && exercise.frames.length > 0 ? (
                  <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full">
                    {exercise.frames.map((frame, fIdx) => (
                      <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                        <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                          <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                          <img src={frame.imageCropped || frame.image} alt={`${exercise.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[300px] object-contain" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : exercise.image ? (
                  <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                      <img src={exercise.imageCropped || exercise.image} alt={exercise.name} className="max-w-full max-h-[300px] object-contain" />
                    </div>
                  </div>
                ) : null}
                
                {/* Details Grid */}
                <div className={(exercise.frames && exercise.frames.length > 0) || exercise.image ? "lg:w-1/2 w-full" : "w-full"}>
                  <div className="grid grid-cols-2 gap-4">
                    {exercise.goal && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Target className="w-4 h-4" /> Trainingsziel</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(exercise.goal) ? exercise.goal : [exercise.goal]).map((g, i) => (
                            <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm">{g}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {exercise.type && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Activity className="w-4 h-4" /> Trainingstyp</span>
                        <span className="font-medium text-slate-900">{exercise.type}</span>
                      </div>
                    )}
                    {exercise.players && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Users className="w-4 h-4" /> Spieleranzahl</span>
                        <span className="font-medium text-slate-900">{exercise.players}</span>
                      </div>
                    )}
                    {exercise.phase && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><RefreshCcw className="w-4 h-4" /> Trainingsphase</span>
                        <span className="font-medium text-slate-900">{exercise.phase}</span>
                      </div>
                    )}
                    {exercise.principle && (
                      <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Lightbulb className="w-4 h-4" /> Prinzip</span>
                        <div className="flex flex-wrap gap-1.5">
                          {(Array.isArray(exercise.principle) ? exercise.principle : [exercise.principle]).map((p, i) => (
                            <span key={i} className="font-medium text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 text-sm">{p}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Text Sections */}
              <div className="space-y-6 pb-6">
                {exercise.procedure && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs"><ClipboardList className="w-4 h-4" /></div>
                      Ablauf
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.procedure}</p>
                  </div>
                )}

                {exercise.variations && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-xs">🔄</div>
                      Variationsmöglichkeiten
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.variations}</p>
                  </div>
                )}

                {exercise.coaching && (
                  <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center text-xs"><Megaphone className="w-4 h-4" /></div>
                      Coachingpunkte
                    </h3>
                    <p className="text-slate-600 whitespace-pre-wrap text-sm leading-relaxed">{exercise.coaching}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0 flex justify-end gap-3">
          <Button onClick={onClose} variant="outline">Schließen</Button>
          <Button onClick={() => downloadPDF(exercise)} variant="default" className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700">
            <Download className="w-4 h-4" />
            Als PDF herunterladen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
