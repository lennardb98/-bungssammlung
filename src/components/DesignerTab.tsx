import React, { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { saveExercise, updateExercise, getExercisesAsync } from "@/lib/db";
import { DesignerToolbar } from "./designer/DesignerToolbar";
import { DesignerCanvas } from "./designer/DesignerCanvas";
import { Save, Layout, ClipboardList, FolderOpen, Users, Target } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { Exercise } from "@/types";
import { generateFrameImages } from "@/lib/canvasUtils";

interface DesignerTabProps {
  editExercise?: Exercise | null;
  onSaveComplete?: () => void;
}

export function DesignerTab({ editExercise, onSaveComplete }: DesignerTabProps) {
  // Canvas State
  const [frames, setFrames] = useState<{id: string, elements: any[]}[]>([{ id: 'frame-1', elements: [] }]);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const elements = frames[currentFrameIndex]?.elements || [];
  const setElements = React.useCallback((newElements: any[] | ((prev: any[]) => any[])) => {
    setFrames(prevFrames => {
      const newFrames = [...prevFrames];
      if (!newFrames[currentFrameIndex]) return prevFrames;
      const currentElements = newFrames[currentFrameIndex].elements;
      newFrames[currentFrameIndex].elements = typeof newElements === 'function' ? newElements(currentElements) : newElements;
      return newFrames;
    });
  }, [currentFrameIndex]);

  const [selectedTool, setSelectedTool] = useState('select');
  const [coneColor, setConeColor] = useState('#f97316');
  const [playerColor, setPlayerColor] = useState('#ef4444');
  const [lineColor, setLineColor] = useState('#000000');
  const [goalType, setGoalType] = useState('7m');
  const [showConePicker, setShowConePicker] = useState(false);
  const [showPlayerPicker, setShowPlayerPicker] = useState(false);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [showLinePicker, setShowLinePicker] = useState(false);
  const [fieldType, setFieldType] = useState('full');
  const [useGrid, setUseGrid] = useState(false);

  // Form State
  const [name, setName] = useState("");
  const [trainer, setTrainer] = useState("");
  const [goal, setGoal] = useState("");
  const [type, setType] = useState("");
  const [players, setPlayers] = useState("");
  const [phase, setPhase] = useState("");
  const [principle, setPrinciple] = useState("");
  const [methods, setMethods] = useState("");
  const [procedure, setProcedure] = useState("");
  const [variations, setVariations] = useState("");
  const [coaching, setCoaching] = useState("");

  const [existingTypes, setExistingTypes] = useState<string[]>([]);
  const [existingPrinciples, setExistingPrinciples] = useState<string[]>([]);
  const [existingMethods, setExistingMethods] = useState<string[]>([]);
  const [existingTrainers, setExistingTrainers] = useState<string[]>([]);
  const [existingGoals, setExistingGoals] = useState<string[]>([]);

  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const canvasRef = useRef<any>(null);

  useEffect(() => {
    const loadData = async () => {
      const exercises = await getExercisesAsync();
      setExistingTypes(Array.from(new Set(exercises.map(e => e.type).filter(Boolean))));
      setExistingPrinciples(Array.from(new Set(exercises.map(e => e.principle).filter(Boolean))));
      setExistingMethods(Array.from(new Set(exercises.map(e => e.methods).filter(Boolean))));
      setExistingTrainers(Array.from(new Set(exercises.map(e => e.trainer).filter(Boolean))) as string[]);
      setExistingGoals(Array.from(new Set(exercises.map(e => e.goal).filter(Boolean))));
    };
    loadData();
  }, []);

  useEffect(() => {
    if (editExercise) {
      setName(editExercise.name || "");
      setTrainer(editExercise.trainer || "");
      setGoal(editExercise.goal || "");
      setType(editExercise.type || "");
      setPlayers(editExercise.players || "");
      setPhase(editExercise.phase || "");
      setPrinciple(editExercise.principle || "");
      setMethods(editExercise.methods || "");
      setProcedure(editExercise.procedure || "");
      setVariations(editExercise.variations || "");
      setCoaching(editExercise.coaching || "");
      
      if (editExercise.frames && editExercise.frames.length > 0) {
        const loadedFrames = editExercise.frames.map((f, i) => {
          let els = [];
          try { 
            const parsed = JSON.parse(f.canvasState);
            els = parsed.elements || parsed;
          } catch (e) {}
          return { id: `frame-${i}`, elements: els };
        });
        setFrames(loadedFrames);
        setCurrentFrameIndex(0);
        try {
          const firstParsed = JSON.parse(editExercise.frames[0].canvasState);
          if (firstParsed.fieldType) setFieldType(firstParsed.fieldType);
        } catch (e) {}
      } else if (editExercise.canvasState) {
        try {
          const parsed = JSON.parse(editExercise.canvasState);
          const els = parsed.elements || parsed;
          setFrames([{ id: 'frame-1', elements: els }]);
          if (parsed.fieldType) setFieldType(parsed.fieldType);
        } catch (e) {
          console.error("Failed to parse canvas state", e);
        }
      } else {
        setFrames([{ id: 'frame-1', elements: [] }]);
      }
    }
  }, [editExercise]);

  const handleSaveToDatabase = async () => {
    if (!name || !trainer || !goal || !type || !players || !phase || !principle || !procedure || !coaching) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlende Angaben",
        message: "Bitte fülle alle Felder aus, bevor du die Übung speicherst.",
        type: 'error'
      });
      return;
    }

    const framesData = frames.map(f => {
      const { dataUrl, croppedDataUrl } = generateFrameImages(f.elements, fieldType);
      return {
        image: dataUrl,
        imageCropped: croppedDataUrl,
        canvasState: JSON.stringify({ elements: f.elements, fieldType })
      };
    });

    if (framesData.length === 0 || !framesData[0].image) {
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Fehler beim Erstellen der Grafik.",
        type: 'error'
      });
      return;
    }

    const firstFrame = framesData[0];
    const image = firstFrame.image;
    const imageCropped = firstFrame.imageCropped;
    const canvasState = firstFrame.canvasState;

    try {
      if (editExercise) {
        await updateExercise(editExercise.id, {
          name, trainer, goal, type, players, phase, principle, methods, procedure, variations, coaching, image, imageCropped, canvasState, frames: framesData
        });
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich aktualisiert.",
          type: 'success'
        });
        if (onSaveComplete) onSaveComplete();
      } else {
        await saveExercise({
          name, trainer, goal, type, players, phase, principle, methods, procedure, variations, coaching, image, imageCropped, canvasState, frames: framesData
        });
        // Reset form
        setName("");
        setTrainer("");
        setGoal("");
        setType("");
        setPlayers("");
        setPhase("");
        setPrinciple("");
        setMethods("");
        setProcedure("");
        setVariations("");
        setCoaching("");
        setElements([]);
        
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Übung erfolgreich zur Sammlung hinzugefügt.",
          type: 'success'
        });
      }

      if (type && !existingTypes.includes(type)) setExistingTypes(prev => [...prev, type]);
      if (principle && !existingPrinciples.includes(principle)) setExistingPrinciples(prev => [...prev, principle]);
      if (methods && !existingMethods.includes(methods)) setExistingMethods(prev => [...prev, methods]);
      if (trainer && !existingTrainers.includes(trainer)) setExistingTrainers(prev => [...prev, trainer]);
      if (goal && !existingGoals.includes(goal)) setExistingGoals(prev => [...prev, goal]);

    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Übung.",
        type: 'error'
      });
    }
  };

  return (
    <div className="space-y-8">
      <Popup 
        isOpen={popupConfig.isOpen} 
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">{editExercise ? "Grafik bearbeiten" : "Grafik erstellen"}</h2>
          <p className="text-muted-foreground">{editExercise ? "Bearbeite die Grafik und Details deiner Übung." : "Zeichne eine Übung und speichere sie direkt in der Datenbank."}</p>
        </div>
        <div className="flex gap-2">
          {editExercise && (
            <Button variant="outline" onClick={() => onSaveComplete && onSaveComplete()} className="rounded-xl shadow-sm transition-all">
              Abbrechen
            </Button>
          )}
          <Button onClick={handleSaveToDatabase} className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-all">
            <Save size={16} /> {editExercise ? "Übung aktualisieren" : "Als Übung speichern"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col xl:flex-row gap-8">
        {/* Left Column: Designer */}
        <div className="flex-1 flex flex-col items-center">
          <DesignerToolbar
            fieldType={fieldType} setFieldType={setFieldType}
            useGrid={useGrid} setUseGrid={setUseGrid}
            selectedTool={selectedTool} setSelectedTool={setSelectedTool}
            coneColor={coneColor} setConeColor={setConeColor}
            playerColor={playerColor} setPlayerColor={setPlayerColor}
            lineColor={lineColor} setLineColor={setLineColor}
            goalType={goalType} setGoalType={setGoalType}
            showConePicker={showConePicker} setShowConePicker={setShowConePicker}
            showPlayerPicker={showPlayerPicker} setShowPlayerPicker={setShowPlayerPicker}
            showGoalPicker={showGoalPicker} setShowGoalPicker={setShowGoalPicker}
            showLinePicker={showLinePicker} setShowLinePicker={setShowLinePicker}
          />
          <DesignerCanvas
            ref={canvasRef}
            elements={elements} setElements={setElements}
            selectedTool={selectedTool}
            coneColor={coneColor}
            playerColor={playerColor}
            lineColor={lineColor}
            goalType={goalType}
            fieldType={fieldType}
            useGrid={useGrid}
          />

          {/* Frames UI */}
          <div className="w-full max-w-[800px] mt-4 flex items-center gap-2 overflow-x-auto pb-2">
            {frames.map((frame, idx) => (
              <div 
                key={frame.id} 
                className={`relative flex-shrink-0 w-24 h-16 rounded-lg border-2 cursor-pointer overflow-hidden transition-all ${currentFrameIndex === idx ? 'border-emerald-500 shadow-md' : 'border-slate-200 hover:border-emerald-300'}`}
                onClick={() => setCurrentFrameIndex(idx)}
              >
                <div className="absolute inset-0 bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
                  Bild {idx + 1}
                </div>
                {frames.length > 1 && (
                  <button 
                    className="absolute top-1 right-1 bg-white/80 hover:bg-red-100 text-red-600 rounded-full w-5 h-5 flex items-center justify-center z-10"
                    onClick={(e) => {
                      e.stopPropagation();
                      const newFrames = frames.filter((_, i) => i !== idx);
                      setFrames(newFrames);
                      if (currentFrameIndex >= newFrames.length) {
                        setCurrentFrameIndex(newFrames.length - 1);
                      } else if (currentFrameIndex > idx) {
                        setCurrentFrameIndex(currentFrameIndex - 1);
                      }
                    }}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            
            <button 
              className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex flex-col items-center justify-center text-slate-500 hover:text-emerald-600 transition-all"
              onClick={() => {
                const newFrame = { id: `frame-${Date.now()}`, elements: JSON.parse(JSON.stringify(elements)) };
                setFrames([...frames, newFrame]);
                setCurrentFrameIndex(frames.length);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-[10px] font-bold uppercase mt-1">Duplizieren</span>
            </button>
            
            <button 
              className="flex-shrink-0 w-24 h-16 rounded-lg border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex flex-col items-center justify-center text-slate-500 hover:text-emerald-600 transition-all"
              onClick={() => {
                const newFrame = { id: `frame-${Date.now()}`, elements: [] };
                setFrames([...frames, newFrame]);
                setCurrentFrameIndex(frames.length);
              }}
            >
              <span className="text-xl leading-none">+</span>
              <span className="text-[10px] font-bold uppercase mt-1">Neu</span>
            </button>
          </div>
        </div>

        {/* Right Column: Form */}
        <div className="w-full xl:w-[400px] shrink-0">
          <Card>
            <CardHeader>
              <CardTitle>Übungsdetails</CardTitle>
              <CardDescription>Fülle die Informationen für die Datenbank aus.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Name der Übung *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="z.B. 4v4 auf 2 Tore" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainer</Label>
                  <ComboboxInput options={existingTrainers} value={trainer} onValueChange={setTrainer} placeholder="Wählen..." />
                </div>
                <div className="space-y-2">
                  <Label>Spieleranzahl</Label>
                  <Input value={players} onChange={e => setPlayers(e.target.value)} placeholder="z.B. 8-12" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsziel</Label>
                  <ComboboxInput options={existingGoals} value={goal} onValueChange={setGoal} placeholder="Wählen..." />
                </div>
                <div className="space-y-2">
                  <Label>Kategorie</Label>
                  <ComboboxInput options={existingTypes} value={type} onValueChange={setType} placeholder="Wählen..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Trainingsphase</Label>
                  <Select value={phase} onValueChange={setPhase}>
                    <SelectTrigger><SelectValue placeholder="Wählen..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Aufwärmen">Aufwärmen</SelectItem>
                      <SelectItem value="Hauptteil">Hauptteil</SelectItem>
                      <SelectItem value="Schlussteil">Schlussteil</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Spielprinzip</Label>
                  <ComboboxInput options={existingPrinciples} value={principle} onValueChange={setPrinciple} placeholder="Wählen..." />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Ablauf</Label>
                <Textarea value={procedure} onChange={e => setProcedure(e.target.value)} placeholder="Wie läuft die Übung ab?" rows={4} />
              </div>

              <div className="space-y-2">
                <Label>Variationsmöglichkeiten (Optional)</Label>
                <Textarea value={variations} onChange={e => setVariations(e.target.value)} placeholder="Welche Variationen gibt es?" rows={3} />
              </div>

              <div className="space-y-2">
                <Label>Coachingpunkte</Label>
                <Textarea value={coaching} onChange={e => setCoaching(e.target.value)} placeholder="Worauf ist zu achten?" rows={3} />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
