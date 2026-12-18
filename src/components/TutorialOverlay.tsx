import { COOKIE_CONSENT_EVENT } from "./CookieBanner";
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Map, PenTool, Calendar, Search, ChevronRight, ChevronLeft, Check } from 'lucide-react';

const steps = [
  {
    title: "Willkommen bei CoachCanvas!",
    description: "Dein digitaler Trainingsplaner. Sammle Übungen, zeichne eigene Grafiken und plane komplette Trainingseinheiten.",
    icon: <Map className="w-5 h-5 text-emerald-600" />
  },
  {
    title: "Übungen finden",
    description: "Unter 'Übungssammlung' (Toolbox) findest du alle Übungen. Nutze die Suchfunktion und Filter, um schnell das Passende für dein Training zu finden.",
    icon: <Search className="w-5 h-5 text-slate-700" />
  },
  {
    title: "Grafiken zeichnen",
    description: "Erstelle professionelle Skizzen über 'Neue Übung' in der Übungssammlung.\n\nProfi-Tipp: Mache einen Rechtsklick auf eine gezeichnete Linie (z. B. Lauf oder Pass), um sie zu biegen.",
    icon: <PenTool className="w-5 h-5 text-slate-700" />
  },
  {
    title: "Einheiten planen",
    description: "Stelle im 'Kalender' deine ausgewählten Übungen zu einem fertigen Trainingsplan zusammen und teile ihn mit deinem Team.",
    icon: <Calendar className="w-5 h-5 text-emerald-600" />
  }
];

export function TutorialOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem('coachcanvas_tutorial_seen');
    if (hasSeenTutorial) return;

    // Erst den Cookie-Hinweis bestätigen lassen, dann die Einführung zeigen –
    // sonst liegen beim ersten Login zwei Fenster übereinander.
    if (localStorage.getItem('coachcanvas_cookie_consent')) {
      setIsOpen(true);
      return;
    }
    const openAfterConsent = () => setIsOpen(true);
    window.addEventListener(COOKIE_CONSENT_EVENT, openAfterConsent);
    return () => window.removeEventListener(COOKIE_CONSENT_EVENT, openAfterConsent);
  }, []);

  const handleClose = () => {
    localStorage.setItem('coachcanvas_tutorial_seen', 'true');
    setIsOpen(false);
  };

  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleClose();
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
        <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
              {steps[currentStep].icon}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 tabular-nums">
                Schritt {currentStep + 1} von {steps.length}
              </div>
              <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                {steps[currentStep].title}
              </DialogTitle>
            </div>
          </div>
        </DialogHeader>

        <div className="px-6 py-5 space-y-5">
          <DialogDescription className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {steps[currentStep].description}
          </DialogDescription>

          <div className="flex items-center gap-1.5">
            {steps.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentStep(idx)}
                aria-label={`Schritt ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                  idx === currentStep ? 'w-7 bg-emerald-600' : 'w-2 bg-slate-200 hover:bg-slate-300'
                }`}
              />
            ))}
          </div>
        </div>

        <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-row items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={prevStep}
            disabled={currentStep === 0}
            className="rounded-xl text-xs font-semibold h-9 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Zurück
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={nextStep}
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold h-9 px-4 cursor-pointer"
          >
            {currentStep === steps.length - 1 ? (
              <>Loslegen <Check className="w-4 h-4 ml-1" /></>
            ) : (
              <>Weiter <ChevronRight className="w-4 h-4 ml-1" /></>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
