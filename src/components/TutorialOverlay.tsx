import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Map, PenTool, Calendar, Search, ChevronRight, ChevronLeft, Check } from 'lucide-react';

const steps = [
  {
    title: "Willkommen bei CoachCanvas!",
    description: "Dein digitaler Trainingsplaner. Sammle Übungen, zeichne eigene Grafiken und plane komplette Trainingseinheiten.",
    icon: <Map className="w-16 h-16 text-emerald-500 mb-4" />
  },
  {
    title: "Übungen finden",
    description: "Im Reiter 'Sammlung' findest du alle Übungen. Nutze die Suchfunktion und Filter, um schnell das Passende für dein Training zu finden.",
    icon: <Search className="w-16 h-16 text-blue-500 mb-4" />
  },
  {
    title: "Grafiken zeichnen",
    description: "Erstelle professionelle Skizzen im Reiter 'Grafik erstellen'.\n\n💡 Profi-Tipp: Mache einen Rechtsklick auf eine gezeichnete Linie (z.B. Lauf oder Pass), um sie zu biegen!",
    icon: <PenTool className="w-16 h-16 text-orange-500 mb-4" />
  },
  {
    title: "Einheiten planen",
    description: "Stelle unter 'Einheiten' deine ausgewählten Übungen zu einem fertigen Trainingsplan zusammen und teile ihn mit deinem Team.",
    icon: <Calendar className="w-16 h-16 text-purple-500 mb-4" />
  }
];

export function TutorialOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const hasSeenTutorial = localStorage.getItem('coachcanvas_tutorial_seen');
    if (!hasSeenTutorial) {
      setIsOpen(true);
    }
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
      <DialogContent className="sm:max-w-md text-center p-6">
        <div className="flex flex-col items-center pt-6 pb-2">
          {steps[currentStep].icon}
          <DialogTitle className="text-2xl font-bold mb-4">{steps[currentStep].title}</DialogTitle>
          <DialogDescription className="text-base text-slate-600 whitespace-pre-line px-2">
            {steps[currentStep].description}
          </DialogDescription>
        </div>
        
        <div className="flex justify-center gap-2 mb-8 mt-4">
          {steps.map((_, idx) => (
            <div 
              key={idx} 
              className={`h-2 rounded-full transition-all duration-300 ${idx === currentStep ? 'w-8 bg-emerald-500' : 'w-2 bg-slate-200'}`} 
            />
          ))}
        </div>

        <DialogFooter className="flex sm:justify-between flex-row w-full gap-2">
          <Button 
            variant="outline" 
            onClick={prevStep} 
            disabled={currentStep === 0} 
            className="w-full sm:w-auto"
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> Zurück
          </Button>
          <Button 
            onClick={nextStep} 
            className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white"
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
